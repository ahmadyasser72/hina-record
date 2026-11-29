import { proxyBestdori } from "#lib/server/bestdori.ts";

import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ params }) => {
	const { resource, illust } = params;
	const chunkId = Math.floor(params.id / 50)
		.toString()
		.padStart(5, "0");

	return proxyBestdori(
		`/assets/en/thumb/chara/card${chunkId}_rip/${resource}_${illust}.png`,
	);
};
