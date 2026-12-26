import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
	const now = Temporal.Now.instant();
	return {
		now,

		title: "Stamp list",
		description: "Browse all stamps and voiced stamps.",
	};
};
