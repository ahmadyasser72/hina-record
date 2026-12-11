import { prerender } from "$app/server";

import { redis } from "#lib/server/db.ts";
import { GBP, type PlayerProfileJSON } from "@hina-record/shared/db";

export const getProfiles = prerender(() =>
	redis.hgetall<Record<string, PlayerProfileJSON>>(GBP.playersJSON),
);
