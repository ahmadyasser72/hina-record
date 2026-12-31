import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
	const now = Temporal.Now.instant();
	return {
		now,

		title: "Profile list",
		description: "Browse all tracked profiles.",
	};
};
