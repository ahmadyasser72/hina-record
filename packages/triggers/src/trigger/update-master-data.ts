import { create, toJson } from "@bufbuild/protobuf";
import { AbortTaskRunError, metadata, schedules, tags } from "@trigger.dev/sdk";
import { once } from "es-toolkit";
import { pick } from "es-toolkit/fp";
import { camelCase } from "es-toolkit/string";
import { isAfter, isBefore, isSameMonth } from "temporal-fmt";

import { bangDream, type GbpCredentials } from "#root/fetch.ts";
import { db, GBP, redis } from "@hina-record/shared/db";
import { type Tracker, trackerReferences } from "@hina-record/shared/db/schema";
import {
	TrackerProtoSchema,
	type TrackerType,
} from "@hina-record/shared/db/types";
import {
	type SuiteMasterGetResponse,
	SuiteMasterGetResponseSchema,
} from "@hina-record/shared/gbp/gen/suite_master_pb";
import { TrackerMetadataSchema } from "@hina-record/shared/gbp/gen/tracker_metadata_pb";

export const updateMasterData = schedules.task({
	id: "update-master-data",
	cron: "0 */12 * * *",
	retry: { maxAttempts: 2, outOfMemory: { machine: "small-2x" } },
	run: async ({ timestamp }) => {
		const [credentials, version, hashes] = await redis()
			.pipeline()
			.hgetall(GBP.credentials.static)
			.get(GBP.version)
			.hget(GBP.responses, GBP.hashFor.master)
			.exec<
				[
					GbpCredentials | null,
					string | null,
					{ [GBP.hashFor.master]: number | null } | null,
				]
			>();
		if (!version) return;
		else if (!credentials)
			throw new AbortTaskRunError("BanG Dream credentials are missing.");

		metadata.set("hash", hashes);

		const master = await bangDream.master(version, credentials);
		await tags.add(`master_${master.response.hash}`);
		if (master.response.hash === hashes?.[GBP.hashFor.master]) {
			await tags.add("master_unchanged");
			return;
		}

		const now = timestamp.toTemporalInstant().toZonedDateTimeISO("UTC");
		const references = [] as Tracker.NewReference[];

		const { masterEventMap, masterMusicList, masterMonthlyRankingList } =
			master.data;
		const musicMap = once(
			() => new Map(masterMusicList?.entries.map((music) => [music.id, music])),
		);
		const dataKey = {
			challenge: "masterChallengeEventMap",
			versus: "masterVersusEventMap",
			liveTry: "masterLiveTryEventMap",
			missionLive: "masterMissionLiveEventMap",
			festival: "masterFestivalEventMap",
			medley: "masterMedleyEventMap",
		} satisfies Record<
			Exclude<TrackerType, "monthly">,
			keyof SuiteMasterGetResponse
		>;

		const toTemporalInstant = (t: string) =>
			Temporal.Instant.fromEpochMilliseconds(Number(t)).toZonedDateTimeISO(
				"UTC",
			);

		if (masterEventMap) {
			for (const id in masterEventMap.entries) {
				const event = masterEventMap.entries[id];

				const [startAt, endAt] = [event.startAt, event.endAt].map(
					toTemporalInstant,
				);
				if (isAfter(now, startAt)) continue;

				const type = camelCase(event.type) as Exclude<TrackerType, "monthly">;
				const data = create(TrackerMetadataSchema, {
					rankingPath: (() => {
						let typ = event.type;
						if (event.type === "live_try") typ = "livetry";
						else if (event.type === "mission_live") typ = "mission";
						return `/event/${id}/${typ}/ranking`;
					})(),
				});

				const entries = master.data[dataKey[type]]?.entries;
				if (!entries) continue;

				const raw = entries[id];
				const musics = (() => {
					if ("musics" in raw && raw.musics.length > 0 && musicMap().size > 0) {
						return raw.musics.map(({ id }) => musicMap().get(id)!);
					}
				})();

				// @ts-expect-error trust me
				data.metadata = {
					case: type,
					// @ts-expect-error its correct trust
					value: create(TrackerProtoSchema[type], { event, data: raw, musics }),
				};

				references.push({
					id: `event:${event.id}`,
					name: event.name,
					type,
					startAt: startAt.toInstant(),
					endAt: endAt.toInstant(),
					data,
				});
			}
		}

		if (masterMonthlyRankingList) {
			for (const monthly of masterMonthlyRankingList.entries) {
				const [startAt, endAt] = [monthly.startAt, monthly.endAt].map(
					toTemporalInstant,
				);
				if (isSameMonth(now, startAt) && isBefore(now, startAt)) {
					references.push({
						id: `monthly:${monthly.id}`,
						name: monthly.name,
						type: "monthly",
						startAt: startAt.toInstant(),
						endAt: endAt.toInstant(),
						data: create(TrackerMetadataSchema, {
							metadata: { case: "monthly", value: monthly },
							rankingPath: `/monthlyranking/${monthly.id}/ranking`,
						}),
					});
				}
			}
		}

		const updateRedis = () =>
			redis()
				.pipeline()
				.hset(GBP.responses, { [GBP.hashFor.master]: master.response.hash })
				.json.mset(
					...Object.entries(
						toJson(SuiteMasterGetResponseSchema, master.data),
					).map(([key, value]) => ({
						key: `${GBP.master}:${key}`,
						path: "$",
						value,
					})),
				)
				.exec();

		metadata.set("reference", references.map(pick(["id", "name"])));

		await (references.length > 0
			? Promise.all([
					db()
						.insert(trackerReferences)
						.values(references)
						.onConflictDoNothing(),
					updateRedis(),
				])
			: updateRedis());
	},
});
