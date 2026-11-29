import { query } from "$app/server";
import z from "zod";

import { cacheStorage, db } from "#lib/server/db.ts";
import { TrackerId, TrackerUserId } from "@hina-record/shared/db/types";

export const getPlayerSnapshots = query(
	z.object({
		referenceId: TrackerId,
		musicId: z.number(),
		uid: TrackerUserId,
		id: z.string(),
	}),
	async ({ referenceId, musicId, uid, id }) => {
		const snapshots = await cacheStorage.get(
			{ key: `player-snapshots:${referenceId}:${musicId}:${uid}:${id}` },
			() =>
				db.query.trackerSnapshotsTop.findMany({
					columns: {
						id: true,
						point: true,
						pointGain: true,
						rank: true,
						timestamp: true,
					},
					where: { referenceId, musicId, uid, id: { lte: id } },
				}),
		);

		return { snapshots };
	},
);

export const getUniqueSnapshots = query(
	z.object({ referenceId: TrackerId, since: z.string() }),
	async ({ referenceId, since }) => {
		const [snapshots, latest] = await cacheStorage.get(
			{ key: `chart-since:${since}` },
			() => {
				const top = {
					columns: {
						uid: true,
						name: true,
						point: true,
						pointGain: true,
						rank: true,
						timestamp: true,
					},
					where: { musicId: 0 },
					orderBy: { rank: "asc" },
				} as const;

				return db.batch([
					db.query.trackerSnapshots.findMany({
						columns: {},
						where: { referenceId, id: { lt: since } },
						orderBy: { timestamp: "desc" },
						with: { top_exact: top },
					}),
					db.query.trackerSnapshots.findFirst({
						columns: { timestamp: true },
						where: { id: since },
						orderBy: { timestamp: "desc" },
						with: { top },
					}),
				]);
			},
		);

		for (const snapshot of latest!.top) snapshot.timestamp = latest!.timestamp;

		return {
			id: since,
			items: [
				...latest!.top,
				...snapshots.flatMap(({ top_exact }) => top_exact),
			],
		};
	},
);
