import {
	foreignKey,
	index,
	integer,
	primaryKey,
	snakeCase,
	text,
	unique,
} from "drizzle-orm/sqlite-core";

import { TrackerMetadataSchema } from "#root/gbp/gen/tracker_metadata_pb.ts";
import { TrackerProfileSchema } from "#root/gbp/gen/tracker_profile_pb.ts";
import {
	TrackerBordersSchema,
	TrackerSnapshotSchema,
} from "#root/gbp/gen/tracker_snapshot_pb.ts";

import { DevalueJson, WrapProto, WrapTemporal } from "./custom";
import type { TrackerId, TrackerType } from "./tracker.types";

const trackerId = () => text().$type<TrackerId>().notNull();

export const trackerReferences = snakeCase.table(
	"tracker_references",
	{
		id: trackerId().primaryKey(),
		name: text().notNull(),
		type: text().notNull().$type<TrackerType>(),
		startAt: WrapTemporal().notNull(),
		endAt: WrapTemporal().notNull(),

		data: WrapProto(TrackerMetadataSchema)().notNull(),
	},
	(t) => [index("tracker_reference_by_period").on(t.startAt, t.endAt)],
);

export const trackerSnapshots = snakeCase.table(
	"tracker_snapshots",
	{
		id: text().primaryKey(),
		referenceId: trackerId(),

		data: WrapProto(TrackerSnapshotSchema)(),
		timestamp: WrapTemporal().notNull(),
	},
	(t) => [
		foreignKey({
			columns: [t.referenceId],
			foreignColumns: [trackerReferences.id],
		}).onDelete("cascade"),
		unique().on(t.referenceId, t.timestamp),
		index("tracker_snapshot_sort").on(t.referenceId, t.timestamp),
	],
);

export const trackerSnapshotsTop = snakeCase.table(
	"tracker_snapshots_top",
	{
		id: text().primaryKey(),
		referenceId: trackerId(),
		musicId: integer().notNull(),
		snapshotId: text().notNull(),

		uid: text().notNull(),
		name: text().notNull(),
		rank: integer().notNull(),
		point: integer().notNull(),
		pointGain: integer().notNull(),
		timestamp: WrapTemporal().notNull(),

		lastPlayed: WrapTemporal().notNull(),
	},
	(t) => [
		foreignKey({
			columns: [t.referenceId],
			foreignColumns: [trackerReferences.id],
		}).onDelete("cascade"),
		foreignKey({
			columns: [t.snapshotId],
			foreignColumns: [trackerSnapshots.id],
		}),
		unique().on(t.referenceId, t.musicId, t.uid, t.rank, t.name, t.point),
		index("tracker_snapshot_top_by_snapshot").on(t.snapshotId, t.rank),
		index("tracker_snapshot_top_by_music").on(t.uid, t.musicId, t.id),
	],
);

export const trackerSnapshotsTopProfiles = snakeCase.table(
	"tracker_snapshots_top_profiles",
	{
		id: integer().primaryKey({ autoIncrement: true }),
		referenceId: trackerId(),
		musicId: integer().notNull(),

		uid: text().notNull(),
		data: WrapProto(TrackerProfileSchema, true)().notNull(),
		hash: integer().notNull(),
		updated: WrapTemporal().notNull(),
	},
	(t) => [
		foreignKey({
			columns: [t.referenceId],
			foreignColumns: [trackerReferences.id],
		}).onDelete("cascade"),
		unique().on(t.referenceId, t.musicId, t.uid, t.hash),
		index("tracker_snapshots_top_profiles_lookup").on(
			t.referenceId,
			t.musicId,
			t.uid,
			t.id,
		),
	],
);

export const trackerSnapshotsTopSessions = snakeCase.table(
	"tracker_snapshots_top_sessions",
	{
		id: integer().primaryKey({ autoIncrement: true }),
		referenceId: trackerId(),

		uid: text().notNull(),
		startAt: WrapTemporal().notNull(),
		endAt: WrapTemporal().notNull(),
		games: DevalueJson().$type<[Temporal.Instant, number][]>().notNull(),
	},
	(t) => [
		foreignKey({
			columns: [t.referenceId],
			foreignColumns: [trackerReferences.id],
		}).onDelete("cascade"),
		unique().on(t.referenceId, t.uid, t.startAt),
		index("tracker_snapshots_top_sessions_lookup").on(
			t.referenceId,
			t.uid,
			t.id,
		),
	],
);

export const trackerSnapshotsToTop = snakeCase.table(
	"tracker_snapshots_to_top",
	{
		snapshotId: text().notNull(),
		topId: text().notNull(),
	},
	(t) => [
		primaryKey({ columns: [t.snapshotId, t.topId] }),
		foreignKey({
			columns: [t.snapshotId],
			foreignColumns: [trackerSnapshots.id],
		}),
		foreignKey({
			columns: [t.topId],
			foreignColumns: [trackerSnapshotsTop.id],
		}),
	],
);

export const trackerSnapshotsBorders = snakeCase.table(
	"tracker_snapshots_borders",
	{
		id: integer().primaryKey({ autoIncrement: true }),
		referenceId: trackerId(),
		snapshotId: text().notNull(),
		musicId: integer().notNull(),

		data: WrapProto(TrackerBordersSchema, true)().notNull(),
		timestamp: WrapTemporal().notNull(),
	},
	(t) => [
		foreignKey({
			columns: [t.referenceId],
			foreignColumns: [trackerReferences.id],
		}).onDelete("cascade"),
		foreignKey({
			columns: [t.snapshotId],
			foreignColumns: [trackerSnapshots.id],
		}),
		unique().on(t.referenceId, t.musicId, t.timestamp),
		index("tracker_snapshot_border_by_music").on(
			t.snapshotId,
			t.musicId,
			t.timestamp,
		),
	],
);

export namespace Tracker {
	export type Reference = typeof trackerReferences.$inferSelect;
	export type NewReference = typeof trackerReferences.$inferInsert;
	export type Snapshot = typeof trackerSnapshots.$inferSelect;
	export type NewSnapshot = typeof trackerSnapshots.$inferInsert;
	export type SnapshotTop = typeof trackerSnapshotsTop.$inferSelect;
	export type NewSnapshotTop = typeof trackerSnapshotsTop.$inferInsert;
	export type SnapshotTopProfile =
		typeof trackerSnapshotsTopProfiles.$inferSelect;
	export type NewSnapshotTopProfile =
		typeof trackerSnapshotsTopProfiles.$inferInsert;
	export type SnapshotTopSession =
		typeof trackerSnapshotsTopSessions.$inferSelect;
	export type NewSnapshotTopSession =
		typeof trackerSnapshotsTopSessions.$inferInsert;
	export type SnapshotBorder = typeof trackerSnapshotsBorders.$inferSelect;
	export type NewSnapshotBorder = typeof trackerSnapshotsBorders.$inferInsert;
}
