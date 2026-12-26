import { proxyBestdori } from "#lib/server/bestdori.ts";

import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ params }) =>
	proxyBestdori(`/assets/en/stamp/01_rip/${params.name}.png`);
