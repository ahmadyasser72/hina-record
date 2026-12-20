import { create, type MessageInitShape, toBinary } from "@bufbuild/protobuf";
import {
	AbortTaskRunError,
	metadata,
	schedules,
	schemaTask,
	tags,
	wait,
	type TaskPayload,
} from "@trigger.dev/sdk";
import { sql } from "drizzle-orm";
import { uniq, zip } from "es-toolkit";
import { pick } from "es-toolkit/fp";
import z from "zod";

import { bangDream, type GbpCredentials } from "#root/fetch.ts";
import { createId, db, GBP, redis } from "@hina-record/shared/db";
import {
	type Tracker,
	trackerSnapshots,
	trackerSnapshotsTop,
	trackerSnapshotsTopProfiles,
	trackerSnapshotsTopSessions,
	trackerSnapshotsToTop,
} from "@hina-record/shared/db/schema";
import {
	GbpBandByCharacter,
	type GbpCharacter,
} from "@hina-record/shared/db/schema/types";
import {
	UserSituationListSchema,
	type UserProfile,
} from "@hina-record/shared/gbp/gen/profile_pb";
import type {
	MasterAreaItem,
	MasterCharacterSituation,
	MasterSituationParameterSchema,
	MasterSituationSkill,
	MasterSkill,
} from "@hina-record/shared/gbp/gen/suite_master_pb";
import {
	type TrackerProfileAvatarSchema,
	type TrackerProfileBandMemberSchema,
	TrackerProfileSchema,
} from "@hina-record/shared/gbp/gen/tracker_profile_pb";
import type { RankingUser } from "@hina-record/shared/gbp/gen/tracker_ranking_pb";
import { xxhash } from "@hina-record/shared/hash";

export const updateTracker = schedules.task({
	id: "update-tracker",
	cron: "* * * * *",
	ttl: "1m",
	retry: { maxAttempts: 1 },

	onStartAttempt: async ({ ctx }) => {
		ctx.task.hash = {};
	},
	onComplete: async ({ ctx }) => {
		const hashes = ctx.task.hash as Record<string, number>;
		if (Object.keys(hashes).length > 0) {
			metadata.set("hash.update", hashes);
			await redis().hsetex(
				GBP.responses,
				{ expiration: { ex: 60 * 60 * 24 * 7 } },
				hashes,
			);
		}

		await metadata.flush();
	},

	run: async ({ timestamp }, { ctx }) => {
		const now = timestamp
			.toTemporalInstant()
			.round({ smallestUnit: "minute", roundingMode: "ceil" });
		const delay = Temporal.Now.instant().until(now).seconds;
		if (delay > 5) await wait.for({ seconds: delay });

		const [version, maintenance] = await redis().mget<
			[string | null, true | null]
		>(GBP.version, GBP.maintenance);
		if (!version || maintenance) return;

		const references = await db().query.trackerReferences.findMany({
			columns: { id: true, type: true, name: true, data: true },
			where: {
				startAt: { lte: now },
				endAt: { gte: now.subtract({ minutes: 30 }) },
			},
		});
		if (references.length === 0) return;

		metadata.set("reference", references.map(pick(["id", "name"])));

		const [credentials, topHashes] = await redis()
			.pipeline()
			.hgetall(GBP.credentials.static)
			.hmget(
				GBP.responses,
				...references.flatMap(({ id, type, data }) => {
					const keyFor = GBP.hashFor.ranking(id);
					const keys = [keyFor.full, keyFor.top({ musicId: 0 })] as string[];

					if (type === "medley") keys.push(keyFor.top({ musicId: 1 }));
					else if (data.metadata.value && "musics" in data.metadata.value)
						keys.push(
							...data.metadata.value.musics.map(({ id: musicId }) =>
								keyFor.top({ musicId }),
							),
						);

					return keys;
				}),
			)
			.exec<[GbpCredentials | null, Record<string, number | null> | null]>();
		if (!credentials)
			throw new AbortTaskRunError("BanG Dream credentials are missing.");

		metadata.set("hash.ranking", topHashes);
		const updateHash = (key: string, value: number) => {
			(ctx.task.hash as Record<string, number>)[key] = value;
		};

		const snapshots = [] as Tracker.NewSnapshot[];
		for (const reference of references.slice()) {
			const ranking = await bangDream.ranking(version, credentials, reference);
			await tags.add(`${reference.type}_${ranking.response.hash}`);

			const keyFor = GBP.hashFor.ranking(reference.id);
			if (ranking.response.hash === topHashes?.[keyFor.full]) {
				references.splice(references.indexOf(reference), 1);
				await tags.add(`${reference.type}_unchanged`);
				continue;
			}

			const snapshot = {
				id: createId(),
				referenceId: reference.id,
				timestamp: now,
				data: ranking.data,
			} satisfies Tracker.NewSnapshot;
			updateHash(keyFor.full, ranking.response.hash);

			snapshots.push(snapshot);
		}
		if (snapshots.length === 0) return;

		const deckHashes = await redis().hmget<Record<string, number | null>>(
			GBP.responses,
			...snapshots.flatMap(({ referenceId, data }) => {
				if (!data?.snapshot.value?.top?.entries) return [];

				const keyFor = GBP.hashFor.ranking(referenceId);
				const keys = [] as string[];
				keys.push(
					...data.snapshot.value.top.entries.map(({ uid }) =>
						keyFor.userDeck({ uid, musicId: 0 }),
					),
				);

				if ("musics" in data.snapshot.value) {
					keys.push(
						...data.snapshot.value.musics.flatMap(
							({ id: musicId, top }) =>
								top?.entries.map(({ uid }) =>
									keyFor.userDeck({ uid, musicId }),
								) ?? [],
						),
					);
				} else if (
					"topMusic" in data.snapshot.value &&
					data.snapshot.value.topMusic
				) {
					keys.push(
						...data.snapshot.value.topMusic.entries.map(({ uid }) =>
							keyFor.userDeck({ uid, musicId: 1 }),
						),
					);
				}

				return keys;
			}),
		);
		metadata.set(`hash.deck`, deckHashes);

		const syncProfiles = [] as TaskPayload<
			typeof updateTrackerProfile
		>["users"];
		const top = [] as {
			values: Tracker.NewSnapshotTop[];
			snapshot: Tracker.NewSnapshot;
			sessions: Tracker.NewSnapshotTopSession[];
		}[];
		for (const [snapshot, reference] of zip(snapshots, references)) {
			if (!snapshot.data?.snapshot.value?.top?.entries) continue;

			const values = [] as (typeof top)[number]["values"];
			const sessions = [] as (typeof top)[number]["sessions"];

			const getPreviousSnapshot = ({
				musicId,
				uid,
			}: Pick<Tracker.SnapshotTop, "musicId" | "uid">) =>
				db().query.trackerSnapshotsTop.findFirst({
					columns: {
						id: true,
						uid: true,
						point: true,
						pointGain: true,
						lastPlayed: true,
					},
					where: { referenceId: reference.id, musicId, uid },
					orderBy: { id: "desc" },
					with: {
						sessions: {
							columns: { id: false },
							orderBy: { id: "desc" },
							limit: musicId === 0 ? 1 : 0,
						},
					},
				});

			const keyFor = GBP.hashFor.ranking(reference.id);
			const pushIfHashNotMatch = async (users: RankingUser[], musicId = 0) => {
				const topKey = keyFor.top({ musicId });
				const newHash = xxhash.h32(
					users
						.map(({ uid, name, point }) => [uid, name, point].join("|"))
						.join("\n"),
				);

				if (newHash === topHashes?.[topKey]) return;

				updateHash(topKey, newHash);
				const previousSnapshots = await db().batch(
					users.map(({ uid }) => getPreviousSnapshot({ musicId, uid })) as [
						ReturnType<typeof getPreviousSnapshot>,
					],
				);

				for (let idx = 0; idx < users.length; idx += 1) {
					const user = users[idx];
					const previous = previousSnapshots[idx];
					const point = Number(user.point);
					const pointGain = previous ? point - previous.point : 0;

					if (musicId === 0 && pointGain > 0) {
						const session =
							previous?.sessions.length &&
							now.since(previous.sessions[0].endAt).total("minutes") <= 30
								? previous.sessions[0]
								: {
										referenceId: reference.id,
										uid: user.uid,
										startAt: now,
										endAt: now,
										games: [],
									};

						session.games.push([now, pointGain]);
						session.endAt = now;
						sessions.push(session);
					}

					const value = {
						id: createId(),
						referenceId: reference.id,
						snapshotId: snapshot.id,
						musicId,
						uid: user.uid,
						name: user.name,
						rank: user.rank,
						point,
						pointGain,
						timestamp: snapshot.timestamp,
						lastPlayed: pointGain > 0 ? now : (previous?.lastPlayed ?? now),
					} satisfies Tracker.NewSnapshotTop;

					if ((!previous || pointGain > 0) && user.userSituationList) {
						const deckKey = keyFor.userDeck({ musicId, uid: user.uid });
						const deckHash = xxhash.h32Raw(
							toBinary(UserSituationListSchema, user.userSituationList),
						);

						if (deckHashes?.[deckKey] !== deckHash) {
							syncProfiles.push({
								referenceId: reference.id,
								musicId,
								uid: user.uid,
							});
							updateHash(deckKey, deckHash);
						}
					}

					values.push(value);
				}
			};

			await Promise.all([
				pushIfHashNotMatch(snapshot.data.snapshot.value.top.entries),
				...("musics" in snapshot.data.snapshot.value
					? snapshot.data.snapshot.value.musics.map(
							({ id, top }) => top && pushIfHashNotMatch(top.entries, id),
						)
					: []),
				"topMusic" in snapshot.data.snapshot.value &&
					snapshot.data.snapshot.value.topMusic &&
					pushIfHashNotMatch(snapshot.data.snapshot.value.topMusic.entries, 1),
			]);

			if (values.length > 0 || now.toZonedDateTimeISO("UTC").minute === 0)
				top.push({ snapshot, values, sessions });
			else await tags.add(`${reference.type}_noop`);
		}
		if (top.length === 0) return;

		const upsert = ({ snapshot, values, sessions }: (typeof top)[number]) =>
			[
				db()
					.insert(trackerSnapshots)
					.values(snapshot)
					.returning({ id: trackerSnapshots.id }),
				sessions.length > 0
					? db()
							.insert(trackerSnapshotsTopSessions)
							.values(sessions)
							.onConflictDoUpdate({
								target: [
									trackerSnapshotsTopSessions.referenceId,
									trackerSnapshotsTopSessions.uid,
									trackerSnapshotsTopSessions.startAt,
								],
								set: {
									endAt: sql.raw(
										`excluded.${trackerSnapshotsTopSessions.endAt.name}`,
									),
									games: sql.raw(
										`excluded.${trackerSnapshotsTopSessions.games.name}`,
									),
								},
							})
					: db().run(sql`SELECT 1`),
				...(values.length > 0
					? [
							db()
								.insert(trackerSnapshotsTop)
								.values(values)
								.onConflictDoUpdate({
									target: [
										trackerSnapshotsTop.referenceId,
										trackerSnapshotsTop.musicId,
										trackerSnapshotsTop.uid,
										trackerSnapshotsTop.rank,
										trackerSnapshotsTop.name,
										trackerSnapshotsTop.point,
									],
									set: {
										uid: sql.raw(`excluded.${trackerSnapshotsTop.uid.name}`),
									},
								})
								.returning({
									id: trackerSnapshotsTop.id,
									snapshotId: trackerSnapshotsTop.snapshotId,
								}),
						]
					: []),
			] as const;

		// metadata.set(
		// 	"upsert",
		// 	zip(top.map(pick(["values"])), references.map(pick(["snapshots"]))) as never,
		// );
		const results = await db().batch(
			top.flatMap(upsert) as [...ReturnType<typeof upsert>],
		);

		let inserted = 0;
		const junctions = [] as (typeof trackerSnapshotsToTop.$inferInsert)[];
		for (let idx = 0; idx < results.length; idx += 3) {
			type R<I extends 0 | 2> = Awaited<ReturnType<typeof upsert>[I]>;
			const [snapshot] = results[idx] as R<0>;
			const upserted = results[idx + 2] as R<2>;
			if (!upserted) continue;

			for (let jdx = 0; jdx < upserted.length; jdx += 1) {
				const value = upserted[jdx];
				junctions.push({ snapshotId: snapshot.id, topId: value.id });
				if (value.snapshotId === snapshot.id) inserted += 1;
			}
		}

		if (inserted > 0) {
			await tags.add(`insert_${inserted}`);
			// metadata.set("upsert.results", chunk(results, 3).map(pick([0, 2])) as never);
			await db().insert(trackerSnapshotsToTop).values(junctions);
		}

		if (syncProfiles.length > 0)
			await updateTrackerProfile.trigger({ version, users: syncProfiles });
	},
});

export const updateTrackerProfile = schemaTask({
	id: "update-tracker-profile",
	schema: z.object({
		version: z.string(),
		users: z.array(
			z.object({
				referenceId: z.templateLiteral([
					z.enum(["event", "monthly"]),
					":",
					z.number(),
				]),
				musicId: z.number(),
				uid: z.string(),
			}),
		),
	}),
	concurrency: { total: 1 },
	retry: { maxAttempts: 1 },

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

	run: async ({ version, users }, { ctx }) => {
		const credentials = ctx.task.credentials as GbpCredentials;
		const now = ctx.attempt.startedAt.toTemporalInstant();

		const uids = uniq(users.map(({ uid }) => uid));
		const profiles = new Map<string, UserProfile>();
		const areaItemIds = new Set<number>();
		const situationIds = new Set<number>();

		for (let idx = 0; idx < uids.length; idx += 1) {
			const uid = uids[idx];
			const profile = await bangDream.profile(version, credentials, uid);
			credentials.token = profile.response.token;

			profiles.set(uid, profile.data);

			if (profile.data.enabledUserAreaItems?.entries) {
				const e = profile.data.enabledUserAreaItems.entries;
				for (let idx = 0; idx < e.length; idx += 1)
					areaItemIds.add(e[idx].areaItemId);
			}

			if (profile.data.userProfileSituation?.situationId)
				situationIds.add(profile.data.userProfileSituation.situationId);

			if (profile.data.mainDeckUserSituations?.entries) {
				const e = profile.data.mainDeckUserSituations.entries;
				for (let idx = 0; idx < e.length; idx += 1)
					situationIds.add(e[idx].situationId);
			}
		}

		const [
			[areaItemsMap, situationsMap, situationSkillsMap, skillsList],
			referencesMap,
		] = await Promise.all([
			redis()
				.pipeline()
				.json.get(
					`${GBP.master}:masterAreaItemMap`,
					...Array.from(areaItemIds).map((id) => `$.entries.${id}`),
				)
				.json.get(
					`${GBP.master}:masterCharacterSituationMap`,
					...Array.from(situationIds).map((id) => `$.entries.${id}`),
				)
				.json.get(
					`${GBP.master}:masterSituationSkillMap`,
					...Array.from(situationIds).map((id) => `$.entries.${id}`),
				)
				.json.get(`${GBP.master}:masterSkillList`, "$.entries")
				.exec<
					[
						Record<`$.entries.${number}`, [MasterAreaItem]>,
						Record<`$.entries.${number}`, [MasterCharacterSituation]>,
						Record<`$.entries.${number}`, [MasterSituationSkill]>,
						[MasterSkill[]],
					]
				>(),
			db()
				.query.trackerReferences.findMany({
					columns: { id: true, data: true },
					where: {
						id: { in: uniq(users.map(({ referenceId }) => referenceId)) },
					},
				})
				.then((references) =>
					Object.fromEntries(references.map(({ id, data }) => [id, data])),
				),
		]);

		const skills = new Map(
			skillsList[0].map((skill) => [
				`${skill.id}:${skill.level}` as const,
				skill,
			]),
		);

		const values = [] as Tracker.NewSnapshotTopProfile[];
		for (let idx = 0; idx < users.length; idx += 1) {
			const user = users[idx];
			const profile = profiles.get(user.uid)!;
			const reference = referencesMap[user.referenceId];

			let avatar = {} as MessageInitShape<typeof TrackerProfileAvatarSchema>;
			if (profile.userProfileSituation?.situationId) {
				const { situationId, illust } = profile.userProfileSituation;
				const [situation] = situationsMap[`$.entries.${situationId}`];
				avatar = {
					situationId,
					illust,
					characterId: situation.characterId,
					bandId: GbpBandByCharacter[situation.characterId as GbpCharacter],
					rarity: situation.rarity,
					attribute: situation.attribute,
					prefix: situation.prefix,
					resourceSetName: situation.resourceSetName,
				};
			}

			const areaItems =
				profile.enabledUserAreaItems?.entries
					.map(({ areaItemId }) => areaItemsMap[`$.entries.${areaItemId}`][0])
					.sort(
						(a, b) =>
							a.targetBandIds.length - b.targetBandIds.length ||
							a.targetBandIds[0] - b.targetBandIds[0],
					) ?? [];

			const members = [] as MessageInitShape<
				typeof TrackerProfileBandMemberSchema
			>[];
			if (profile.mainDeckUserSituations?.entries) {
				for (const value of profile.mainDeckUserSituations.entries) {
					const [situation] = situationsMap[`$.entries.${value.situationId}`];
					const [situationSkill] =
						situationSkillsMap[`$.entries.${situation.situationSkillId}`];

					const bandId =
						GbpBandByCharacter[situation.characterId as GbpCharacter];
					const areaItemsMultiplier = {
						performance: 100,
						technique: 100,
						visual: 100,
					} satisfies MessageInitShape<typeof MasterSituationParameterSchema>;
					for (const areaItem of areaItems) {
						if (
							areaItem.targetBandIds.includes(bandId) &&
							areaItem.targetAttributes.includes(situation.attribute)
						) {
							if (areaItem.performance)
								areaItemsMultiplier.performance += areaItem.performance;
							if (areaItem.technique)
								areaItemsMultiplier.technique += areaItem.technique;
							if (areaItem.visual)
								areaItemsMultiplier.visual += areaItem.visual;
						}
					}

					let eventPointBonus = 0;
					const eventPowerBonus = {
						performance: 0,
						technique: 0,
						visual: 0,
					} satisfies MessageInitShape<typeof MasterSituationParameterSchema>;
					if (
						reference.metadata.case &&
						reference.metadata.case !== "monthly"
					) {
						const { data } = reference.metadata.value;
						if (data) {
							let attributeBonus = 0;
							for (const { attribute, percent } of data.attributes) {
								if (situation.attribute === attribute) {
									attributeBonus = percent;
									break;
								}
							}

							let characterBonus = 0;
							for (const { characterId, percent } of data.characters) {
								if (situation.characterId === characterId) {
									characterBonus = percent;
									break;
								}
							}

							let matchBonus = 0;
							if (attributeBonus && characterBonus) {
								if (data.eventAttributeAndCharacterBonus?.pointPercent)
									matchBonus =
										data.eventAttributeAndCharacterBonus.pointPercent;
							}

							let memberBonus = 0;
							if (data.members) {
								for (let k in data.members.entries) {
									const { situationId, percent } = data.members.entries[k];
									if (value.situationId === situationId) {
										memberBonus = percent;
										break;
									}
								}
							}

							let limitBreakBonus = 0;
							if (value.limitBreakRank > 0 && data.limitBreaks?.entries) {
								limitBreakBonus =
									data.limitBreaks.entries[situation.rarity].entries[
										value.limitBreakRank
									].percent;
							}

							const totalBonus =
								attributeBonus +
								characterBonus +
								matchBonus +
								memberBonus +
								limitBreakBonus;
							eventPointBonus += totalBonus;

							if (data.eventAttributeAndCharacterBonus?.parameterPercent) {
								eventPowerBonus.performance += totalBonus;
								eventPowerBonus.technique += totalBonus;
								eventPowerBonus.visual += totalBonus;
								if (
									"eventCharacterParameterBonus" in data &&
									data.eventCharacterParameterBonus
								) {
									eventPowerBonus.performance +=
										data.eventCharacterParameterBonus.performance;
									eventPowerBonus.technique +=
										data.eventCharacterParameterBonus.technique;
									eventPowerBonus.visual +=
										data.eventCharacterParameterBonus.visual;
								}
							}
						}
					}

					members.push({
						value,
						power: situation.parameterMap[value.level],
						skill: skills.get(`${situationSkill.skillId}:${value.skillLevel}`),
						skillName: situationSkill.name,
						characterId: situation.characterId,
						bandId,
						rarity: situation.rarity,
						attribute: situation.attribute,
						prefix: situation.prefix,
						resourceSetName: situation.resourceSetName,

						eventPointBonus,
						powerBonus: {
							card: {
								performance: value.userAppendParameter?.performance,
								technique: value.userAppendParameter?.technique,
								visual: value.userAppendParameter?.visual,
							},
							potential: {
								performance:
									value.userAppendParameter?.characterPotentialPerformance,
								technique:
									value.userAppendParameter?.characterPotentialTechnique,
								visual: value.userAppendParameter?.characterPotentialVisual,
							},
							mission: {
								performance:
									value.userAppendParameter?.characterBonusPerformance,
								technique: value.userAppendParameter?.characterBonusTechnique,
								visual: value.userAppendParameter?.characterBonusVisual,
							},

							areaItemsMultiplier,
							event: eventPowerBonus,
						},
					});
				}
			}

			const data = create(TrackerProfileSchema, {
				uid: user.uid,
				name: profile.userName,
				level: profile.rank,
				introduction: profile.introduction,
				titles: profile.userProfileDegreeMap
					? Object.values(profile.userProfileDegreeMap.entries).map(
							({ degreeId }) => degreeId,
						)
					: undefined,
				avatar,
				band: { name: profile.mainUserDeck?.deckName, members, areaItems },
			});

			values.push({
				...user,
				data,
				hash: xxhash.h32Raw(toBinary(TrackerProfileSchema, data)),
				updated: now,
			});
		}

		const result = await db()
			.insert(trackerSnapshotsTopProfiles)
			.values(values)
			.onConflictDoNothing();

		if (result.rowsAffected) await tags.add(`updated_${result.rowsAffected}`);
	},
});
