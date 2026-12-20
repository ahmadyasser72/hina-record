import { defineRelations } from "drizzle-orm";

import * as profile from "./tables/profile";
import * as tracker from "./tables/tracker";

export const relations = defineRelations({ ...profile, ...tracker }, (r) => ({
	profileSnapshots: {
		previous: r.one.profileSnapshots({
			from: r.profileSnapshots.previousId,
			to: r.profileSnapshots.id,
			optional: true,
		}),
		next: r.one.profileSnapshots({
			from: r.profileSnapshots.id,
			to: r.profileSnapshots.previousId,
			optional: true,
		}),
	},

	trackerReferences: {
		snapshots: r.many.trackerSnapshots({
			from: r.trackerReferences.id,
			to: r.trackerSnapshots.referenceId,
		}),
	},
	trackerSnapshots: {
		top: r.many.trackerSnapshotsTop({
			from: r.trackerSnapshots.id.through(r.trackerSnapshotsToTop.snapshotId),
			to: r.trackerSnapshotsTop.id.through(r.trackerSnapshotsToTop.topId),
		}),
		top_exact: r.many.trackerSnapshotsTop({
			from: r.trackerSnapshots.id,
			to: r.trackerSnapshotsTop.snapshotId,
		}),
		borders: r.one.trackerSnapshotsBorders({
			from: r.trackerSnapshots.id,
			to: r.trackerSnapshotsBorders.snapshotId,
		}),
	},
	trackerSnapshotsTop: {
		snapshot: r.one.trackerSnapshots({
			from: r.trackerSnapshotsTop.snapshotId,
			to: r.trackerSnapshots.id,
			optional: false,
		}),
		profiles: r.many.trackerSnapshotsTopProfiles({
			from: [
				r.trackerSnapshotsTop.referenceId,
				r.trackerSnapshotsTop.musicId,
				r.trackerSnapshotsTop.uid,
			],
			to: [
				r.trackerSnapshotsTopProfiles.referenceId,
				r.trackerSnapshotsTopProfiles.musicId,
				r.trackerSnapshotsTopProfiles.uid,
			],
		}),
		sessions: r.many.trackerSnapshotsTopSessions({
			from: [r.trackerSnapshotsTop.referenceId, r.trackerSnapshotsTop.uid],
			to: [
				r.trackerSnapshotsTopSessions.referenceId,
				r.trackerSnapshotsTopSessions.uid,
			],
		}),
	},
}));
