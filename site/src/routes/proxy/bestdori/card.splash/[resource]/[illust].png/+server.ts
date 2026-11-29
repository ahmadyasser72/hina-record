import { proxyBestdori } from "#lib/server/bestdori.ts";

import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ params }) => {
	const { resource, illust } = params;
	return proxyBestdori(
		`/assets/en/characters/resourceset/${resource}_rip/trim_${illust}.png`,
	);
};
