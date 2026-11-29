import { proxyBestdori } from "#lib/server/bestdori.ts";

import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ params }) =>
	proxyBestdori(`/assets/en/event/${params.asset}/images_rip/logo.png`);
