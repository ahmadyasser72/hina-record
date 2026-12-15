import { fromBinary, toBinary } from "@bufbuild/protobuf";
import {
	AbortTaskRunError,
	schedules,
	schemaTask,
	tags,
} from "@trigger.dev/sdk";
import { sql } from "drizzle-orm";
import { isEqual, mapValues, shuffle, sum, sumBy, uniq } from "es-toolkit";
import z from "zod";

import { bangDream, type GbpCredentials } from "#root/fetch.ts";
import { db, GBP, redis, type PlayerProfileJSON } from "@hina-record/shared/db";
import {
	type NewProfileSnapshot,
	profileSnapshots,
} from "@hina-record/shared/db/schema";
import {
	GbpBandByCharacter,
	GbpCharacter,
	MusicDifficulty,
} from "@hina-record/shared/db/types";
import { stripFormat } from "@hina-record/shared/format";
import {
	UserProfileSchema,
	type UserProfile,
} from "@hina-record/shared/gbp/gen/profile_pb";
import type { MasterCharacterSituation } from "@hina-record/shared/gbp/gen/suite_master_pb";
import { isExist } from "@hina-record/shared/helpers";

export const updateProfiles = schedules.task({
	id: "schedule-update-profiles",
	cron: "0 0 * * *",
	ttl: "1d",
	retry: { maxAttempts: 1 },
	run: async ({ timestamp }) => {
		const [uids, version] = await redis()
			.pipeline()
			.zrange(GBP.players, 0, -1)
			.get(GBP.version)
			.exec<[number[], string]>();
		if (!version) return;

		const chunks = [] as number[][];
		const shuffled = shuffle(uids);
		for (let idx = 0; idx < shuffled.length; idx += 1) {
			const n = idx % 24;
			chunks[n] ??= [];
			chunks[n].push(shuffled[idx]);
		}

		const now = timestamp.toTemporalInstant();
		await updateProfile.batchTrigger(
			chunks.map((uids, idx) => ({
				options: { delay: new Date(now.add({ hours: idx }).epochMilliseconds) },
				payload: { uids, version },
			})),
		);
	},
});

export const updateProfile = schemaTask({
	id: "update-profile",
	schema: z.object({ uids: z.array(z.coerce.string()), version: z.string() }),
	concurrency: { total: 1 },
	retry: { maxAttempts: 1 },
	ttl: "1h",

	onStartAttempt: async ({ ctx }) => {
		const credentials = await redis().hgetall(GBP.credentials.rolling);
		if (!credentials)
			throw new AbortTaskRunError("BanG Dream credentials are missing.");
		ctx.task.credentials = credentials;
	},
	onComplete: async ({ ctx }) => {
		await redis().hset(GBP.credentials.rolling, {
			token: (ctx.task.credentials as GbpCredentials).token,
		});
	},

	run: async (payload, { ctx }) => {
		const { uids, version } = payload;
		const credentials = ctx.task.credentials as GbpCredentials;

		const [previousSnapshots, hashes] = await redis()
			.pipeline()
			.mget(...uids.map((uid) => `${GBP.playersJSON}:${uid}`))
			.hmget(GBP.responses, ...uids.map(GBP.hashFor.profile))
			.exec<[(PlayerProfileJSON | null)[], Partial<Record<string, number>>]>()
			.then(([snapshots, hashes]) => [snapshots, hashes ?? {}] as const);

		const now = Temporal.Now.instant();
		const snapshots = [] as NewProfileSnapshot[];
		const profiles = new Map<string, UserProfile>();
		for (let idx = 0; idx < uids.length; idx += 1) {
			const uid = uids[idx];
			const previousSnapshot = previousSnapshots[idx];
			const profile = await bangDream.profile(version, credentials, uid);
			credentials.token = profile.response.token;

			const { data, response } = profile;
			const key = GBP.hashFor.profile(uid);
			if (previousSnapshot && hashes[key] === response.hash) continue;
			else hashes[key] = response.hash;

			snapshots.push({
				uid,
				timestamp: now,
				previousId: previousSnapshot?.id,
				data,
			});
			profiles.set(uid, data);
		}
		if (snapshots.length === 0) return;

		const changed = await db()
			.insert(profileSnapshots)
			.values(snapshots)
			.onConflictDoUpdate({
				target: [profileSnapshots.timestamp, profileSnapshots.uid],
				set: { data: sql.raw(`excluded.${profileSnapshots.data.name}`) },
			})
			.returning({ id: profileSnapshots.id, uid: profileSnapshots.uid });
		if (changed.length === 0) return;

		const situationsMap = await redis().json.get<
			Record<`$.entries.${number}`, [MasterCharacterSituation]>
		>(
			`${GBP.master}:masterCharacterSituationMap`,
			...uniq(
				profiles
					.values()
					.map(({ userProfileSituation }) => userProfileSituation?.situationId)
					.filter((id) => !!id)
					.toArray(),
			).map((id) => `$.entries.${id}`),
		);

		await tags.add(`upsert_${changed.length}`);
		await redis()
			.pipeline()
			.zadd(
				GBP.players,
				...(changed.map(({ uid, id }) => ({ member: uid, score: id })) as [
					{ member: string; score: number },
				]),
			)
			.hset(GBP.responses, hashes)
			.mset(
				Object.fromEntries(
					changed.map(({ uid, id }) => {
						const profile = profiles.get(uid)!;
						const bytes = toBinary(UserProfileSchema, profile, {
							writeUnknownFields: false,
						});
						const data = fromBinary(UserProfileSchema, bytes, {
							readUnknownFields: false,
						});

						const json = {
							id,
							data,
							avatar: (() => {
								if (!data.userProfileSituation?.situationId) return;

								const { situationId, illust } = data.userProfileSituation;
								const [situation] = situationsMap![`$.entries.${situationId}`];
								return {
									$typeName: "TrackerProfileAvatar",
									situationId,
									illust,
									characterId: situation.characterId,
									bandId:
										GbpBandByCharacter[situation.characterId as GbpCharacter],
									rarity: situation.rarity,
									attribute: situation.attribute,
									prefix: situation.prefix,
									resourceSetName: situation.resourceSetName,
								};
							})(),

							username: stripFormat(data.userName),
							introduction: stripFormat(data.introduction),
							timestamp: now.toString(),

							rank: {
								player: data.rank,
								bands: isExist(data.bandRankMap?.entries)
									? {
											hidden: false,
											total: sum(Object.values(data.bandRankMap.entries)),
											...data.bandRankMap.entries,
										}
									: { hidden: true },
								characters: isExist(data.userCharacterRankMap?.entries)
									? {
											hidden: false,
											total: sumBy(
												Object.values(data.userCharacterRankMap.entries),
												({ rank }) => rank,
											),
											...mapValues(
												data.userCharacterRankMap.entries,
												({ rank }) => rank,
											),
										}
									: { hidden: true },
							},

							rating: {
								bands: isExist(data.userDeckTotalRatingMap?.entries)
									? {
											hidden: false,
											total: sumBy(
												Object.values(data.userDeckTotalRatingMap.entries),
												({ score }) => score,
											),
											...mapValues(
												data.userDeckTotalRatingMap.entries,
												({ score }) => score,
											),
										}
									: { hidden: true },
								musics: (() => {
									if (!data.userHighScoreRating) return { hidden: true };

									const {
										$typeName: _,
										$unknown: __,
										...musics
									} = data.userHighScoreRating;

									let total = 0;
									const totalFor = {} as Record<string, number>;
									for (const key in musics) {
										const value = musics[key as keyof typeof musics];
										if (isExist(value)) {
											totalFor[key] = sumBy(
												value.entries,
												({ rating }) => rating,
											);

											total += totalFor[key];
										}
									}

									if (total === 0) return { hidden: true };

									return {
										hidden: false,
										total,

										0: totalFor.userOtherHighScoreMusicList,
										1: totalFor.userPoppinPartyHighScoreMusicList,
										2: totalFor.userAfterglowHighScoreMusicList,
										3: totalFor.userHelloHappyWorldHighScoreMusicList,
										4: totalFor.userPastelPalettesHighScoreMusicList,
										5: totalFor.userRoseliaHighScoreMusicList,
										18: totalFor.userRaiseASuilenHighScoreMusicList,
										21: totalFor.userMorfonicaHighScoreMusicList,
										45: totalFor.userMyGOScoreMusicList,
									} as never;
								})(),
							},

							musicClear: (() => {
								if (!isExist(data.userMusicClearInfoMap?.entries))
									return { hidden: true };

								const musicClearItem = {
									hidden: true as boolean,
									total: 0,
									easy: 0,
									normal: 0,
									hard: 0,
									expert: 0,
									special: 0,
								} satisfies PlayerProfileJSON["musicClear"]["cleared"];

								const musicClear = {
									hidden: true as boolean,
									total: 0,
									cleared: { ...musicClearItem },
									fullCombo: { ...musicClearItem },
									allPerfect: { ...musicClearItem },
								} satisfies PlayerProfileJSON["musicClear"];

								for (const difficulty of MusicDifficulty) {
									const {
										clearedMusicCount: cleared,
										fullComboMusicCount: fullCombo,
										allPerfectMusicCount: allPerfect,
									} = data.userMusicClearInfoMap.entries[difficulty];

									if (cleared) {
										musicClear.hidden = false;
										musicClear.total += cleared;
										musicClear.cleared.hidden = false;
										musicClear.cleared[difficulty] = cleared;
										musicClear.cleared.total += cleared;
									}

									if (fullCombo) {
										musicClear.hidden = false;
										musicClear.total += fullCombo;
										musicClear.fullCombo.hidden = false;
										musicClear.fullCombo[difficulty] = fullCombo;
										musicClear.fullCombo.total += fullCombo;
									}

									if (allPerfect) {
										musicClear.hidden = false;
										musicClear.total += allPerfect;
										musicClear.allPerfect.hidden = false;
										musicClear.allPerfect[difficulty] = allPerfect;
										musicClear.allPerfect.total += allPerfect;
									}
								}

								return musicClear;
							})(),

							stageChallenge: isExist(
								data.stageChallengeAchievementConditionsMap?.entries,
							)
								? {
										hidden: false,
										total: sum(
											Object.values(
												data.stageChallengeAchievementConditionsMap.entries,
											),
										),
										...data.stageChallengeAchievementConditionsMap.entries,
									}
								: { hidden: true },
						} satisfies Omit<PlayerProfileJSON, "changes">;

						const changes = [] as string[];
						const previous = previousSnapshots[uids.indexOf(uid)];
						if (!previous) {
							changes.push("new");
						} else {
							const keys = ["username", "introduction", "avatar"] as const;
							for (const key of keys) {
								if (!isEqual(json[key], previous[key])) changes.push(key);
							}

							const changed = (
								get: (value: typeof json | PlayerProfileJSON) => unknown,
							) => !isEqual(get(json), get(previous));

							if (
								changed((it) => it.data.mainUserDeck) ||
								changed((it) => it.data.mainDeckUserSituations)
							)
								changes.push("deck");

							if (json.rank.player !== previous.rank.player)
								changes.push("rank.player");
							if (changed((it) => it.rank.bands)) changes.push("rank.bands");
							if (changed((it) => it.rank.characters))
								changes.push("rank.characters");
							if (changed((it) => it.rating.bands))
								changes.push("rating.bands");
							if (changed((it) => it.rating.musics))
								changes.push("rating.musics");
							if (changed((it) => it.musicClear)) changes.push("musicClear");
							if (changed((it) => it.stageChallenge))
								changes.push("stageChallenge");
						}

						return [
							`${GBP.playersJSON}:${uid}`,
							{ ...json, changes } satisfies PlayerProfileJSON,
						];
					}),
				),
			)
			.exec();
	},
});
