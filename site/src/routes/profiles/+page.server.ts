import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
	return {
		// references: cacheStorage.get({ key: "tracker:list" }, () =>
		// 	db.query.trackerReferences.findMany({ orderBy: { startAt: "desc" } }),
		// ),

		title: "Profile list",
		description: "Browse all tracked profiles.",
	};
};
