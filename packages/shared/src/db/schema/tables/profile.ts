import {
	foreignKey,
	index,
	integer,
	snakeCase,
	text,
	unique,
} from "drizzle-orm/sqlite-core";

import { UserProfileSchema } from "#root/gbp/gen/profile_pb.ts";

import { WrapProto, WrapTemporal } from "./custom";

export const profileSnapshots = snakeCase.table(
	"profile_snapshots",
	{
		id: integer().primaryKey({ autoIncrement: true }),
		uid: text().notNull(),
		timestamp: WrapTemporal().notNull(),
		previousId: integer().unique(),

		data: WrapProto(UserProfileSchema)().notNull(),
	},
	(t) => [
		unique().on(t.timestamp, t.uid),
		foreignKey({ columns: [t.previousId], foreignColumns: [t.id] }),
		index("profile_snapshots_uid_timestamp").on(t.uid, t.timestamp, t.id),
		index("profile_snapshots_previous").on(t.previousId),
	],
);

export type ProfileSnapshot = typeof profileSnapshots.$inferSelect;
export type NewProfileSnapshot = typeof profileSnapshots.$inferInsert;
