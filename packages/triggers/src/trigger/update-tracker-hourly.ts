import { create, type MessageInitShape } from "@bufbuild/protobuf";
import { schedules, tags, logger } from "@trigger.dev/sdk";
import { inArray } from "drizzle-orm";

import { db, GBP, redis } from "@hina-record/shared/db";
import {
	trackerSnapshots,
	trackerSnapshotsBorders,
	type Tracker,
} from "@hina-record/shared/db/schema";
import { GbpBandByCharacter, GbpCharacter } from "@hina-record/shared/db/types";
import type { MasterCharacterSituation } from "@hina-record/shared/gbp/gen/suite_master_pb";
import type { TrackerProfileAvatarSchema } from "@hina-record/shared/gbp/gen/tracker_profile_pb";
import type { RankingUserList } from "@hina-record/shared/gbp/gen/tracker_ranking_pb";
import { TrackerBordersSchema } from "@hina-record/shared/gbp/gen/tracker_snapshot_pb";

export const updateTrackerHourly = schedules.task({
	cron: "0 * * * *",
	id: "update-tracker-hourly",
	ttl: "1h",
	retry: { maxAttempts: 1 },

	run: async ({ timestamp }) => {
		const now = timestamp
			.toTemporalInstant()
			.round({ smallestUnit: "hour", roundingMode: "floor" });
		const references = await db().query.trackerReferences.findMany({
			columns: {},
			where: {
				startAt: { lte: now },
				endAt: { gte: now.subtract({ minutes: 30 }) },
			},
			with: {
				snapshots: {
					where: { timestamp: { gte: now.subtract({ hours: 1 }), lte: now } },
					orderBy: { id: "desc" },
				},
			},
		});
		if (references.length === 0) return;

		await Promise.all([
			logger.trace("track-t100-profiles", async () => {
				const uids = new Set<string>();
				const pushEntries = (list?: RankingUserList) => {
					if (!list) return;

					for (let idx = 0; idx < list.entries.length; idx += 1) {
						const user = list.entries[idx];
						if (user.rank <= 100) uids.add(user.uid);
					}
				};

				for (const { snapshots } of references) {
					const data = snapshots.at(0)?.data?.snapshot;
					if (!data) continue;

					pushEntries(data.value?.top);
					pushEntries(data.value?.border);
					if (
						data.value?.$typeName === "ChallengeRanking" ||
						data.value?.$typeName === "VersusRanking"
					) {
						for (const music of data.value.musics) {
							pushEntries(music.top);
							pushEntries(music.border);
						}
					} else if (data.value?.$typeName === "MedleyRanking") {
						pushEntries(data.value.topMusic);
						pushEntries(data.value.borderMusic);
					}
				}

				if (uids.size > 0) {
					const added = await redis().zadd(
						GBP.players,
						{ ch: true, gt: true },
						...(Array.from(uids).map((member) => ({ member, score: 0 })) as [
							{ member: string; score: number },
						]),
					);
					if (added) await tags.add(`profile_${added}`);
				}
			}),
			logger.trace("update-hourly-borders", async () => {
				const snapshots = references
					.map(({ snapshots }) => snapshots.at(0))
					.filter((snapshot) => snapshot !== undefined);
				if (snapshots.length === 0) return;

				const situationIds = new Set<number>();
				const collectAvatar = (list?: RankingUserList) => {
					if (!list) return;

					for (let idx = 0; idx < list.entries.length; idx += 1) {
						const { userProfileSituation } = list.entries[idx];
						if (userProfileSituation?.situationId)
							situationIds.add(userProfileSituation.situationId);
					}
				};

				for (const { data } of snapshots) {
					collectAvatar(data?.snapshot.value?.border);
					if (
						data?.snapshot.value?.$typeName === "ChallengeRanking" ||
						data?.snapshot.value?.$typeName === "VersusRanking"
					) {
						for (const music of data.snapshot.value.musics) {
							collectAvatar(music.border);
						}
					} else if (data?.snapshot.value?.$typeName === "MedleyRanking") {
						collectAvatar(data.snapshot.value.borderMusic);
					}
				}

				const situationsMap =
					situationIds.size > 0
						? ((await redis().json.get<
								Record<`$.entries.${number}`, [MasterCharacterSituation]>
							>(
								`${GBP.master}:masterCharacterSituationMap`,
								...Array.from(situationIds).map((id) => `$.entries.${id}`),
							)) ?? {})
						: {};

				const borders = [] as Tracker.NewSnapshotBorder[];
				const pushBorder = (
					snapshot: Omit<Tracker.Snapshot, "data">,
					musicId: number,
					list?: RankingUserList,
				) => {
					if (!list) return;

					borders.push({
						snapshotId: snapshot.id,
						referenceId: snapshot.referenceId,
						musicId,
						timestamp: snapshot.timestamp,
						data: create(TrackerBordersSchema, {
							values: Object.fromEntries(
								list.entries.map(
									({ name, point, rank, userProfileSituation }) => {
										let avatar = {} as MessageInitShape<
											typeof TrackerProfileAvatarSchema
										>;
										if (userProfileSituation?.situationId) {
											const { situationId, illust } = userProfileSituation;
											const [situation] =
												situationsMap[`$.entries.${situationId}`];
											avatar = {
												situationId,
												illust,
												characterId: situation.characterId,
												bandId:
													GbpBandByCharacter[
														situation.characterId as GbpCharacter
													],
												rarity: situation.rarity,
												attribute: situation.attribute,
												prefix: situation.prefix,
												resourceSetName: situation.resourceSetName,
											};
										}

										return [rank, { name, point, avatar }];
									},
								),
							),
						}),
					});
				};

				for (const { data, ...snapshot } of snapshots) {
					pushBorder(snapshot, 0, data?.snapshot.value?.border);
					if (
						data?.snapshot.value?.$typeName === "ChallengeRanking" ||
						data?.snapshot.value?.$typeName === "VersusRanking"
					) {
						for (const music of data.snapshot.value.musics)
							pushBorder(snapshot, music.id, music.border);
					} else if (data?.snapshot.value?.$typeName === "MedleyRanking") {
						pushBorder(snapshot, 1, data.snapshot.value.borderMusic);
					}
				}

				if (borders.length > 0) {
					const result = await db()
						.insert(trackerSnapshotsBorders)
						.values(borders)
						.onConflictDoNothing({
							target: [
								trackerSnapshotsBorders.referenceId,
								trackerSnapshotsBorders.musicId,
								trackerSnapshotsBorders.timestamp,
							],
						});
					if (result.rowsAffected > 0)
						await tags.add(`border_${result.rowsAffected}`);
				}
			}),
		]);

		const ids = references.flatMap(({ snapshots }) =>
			snapshots.map((snapshot) => snapshot.id),
		);
		if (ids.length > 0) {
			const result = await db()
				.update(trackerSnapshots)
				.set({ data: null })
				.where(inArray(trackerSnapshots.id, ids));
			if (result.rowsAffected > 0)
				await tags.add(`purged_${result.rowsAffected}`);
		}
	},
});
