import { eq } from "drizzle-orm";
import { groupBy } from "es-toolkit";

import { db } from "@hina-record/shared/db";
import {
	trackerSnapshotsTopSessions,
	type Tracker,
} from "@hina-record/shared/db/schema";

const where = { id: `event:325` } as const;
const g = () =>
	db().query.trackerReferences.findFirst({
		columns: {},
		where,
		with: {
			snapshots: {
				columns: {},
				where: { top: { musicId: 0 } },
				orderBy: { timestamp: "asc" },
				with: {
					top: {
						columns: {
							referenceId: true,
							id: true,
							uid: true,
							pointGain: true,
							timestamp: true,
						},
						where: { musicId: 0 },
					},
				},
			},
		},
	});

const reference = await g();
// console.log(JSON.stringify(reference));

const grouped = groupBy(
	reference?.snapshots.flatMap(({ top }) => top) ?? [],
	({ uid }) => uid,
);

const sessions = [] as Tracker.NewSnapshotTopSession[];
for (const uid in grouped) {
	const snapshots = grouped[uid];
	let session: Tracker.NewSnapshotTopSession | undefined;
	for (const snapshot of snapshots) {
		if (snapshot.pointGain === 0) continue;

		const game = [
			snapshot.timestamp,
			snapshot.pointGain,
		] as Tracker.NewSnapshotTopSession["games"][number];
		if (
			!session ||
			snapshot.timestamp.since(session.endAt).total("minutes") > 30
		) {
			session = {
				referenceId: snapshot.referenceId,
				uid,
				startAt: snapshot.timestamp,
				endAt: snapshot.timestamp,
				games: [game],
			};
			sessions.push(session);
		} else {
			session.games.push(game);
			session.endAt = snapshot.timestamp;
		}
	}
}

await db().batch([
	db()
		.delete(trackerSnapshotsTopSessions)
		.where(eq(trackerSnapshotsTopSessions.referenceId, where.id)),
	db()
		.insert(trackerSnapshotsTopSessions)
		.values(
			sessions.sort((a, b) => Temporal.Instant.compare(a.startAt, b.startAt)),
		),
]);
