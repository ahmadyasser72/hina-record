import { withCache, db } from "#lib/server/db.ts";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
	return {
		references: await withCache({ key: "tracker:list" }, () =>
			db.query.trackerReferences.findMany({ orderBy: { startAt: "desc" } }),
		),

		title: "Tracker list",
		description: "Browse all available event/monthly trackers.",
	};
};
