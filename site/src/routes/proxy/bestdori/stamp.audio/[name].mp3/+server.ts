import { proxyBestdori } from "#lib/server/bestdori.ts";

import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ params }) =>
	proxyBestdori(`/assets/en/sound/voice_stamp_rip/${params.name}.mp3`);
