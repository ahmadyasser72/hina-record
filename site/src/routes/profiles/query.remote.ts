import { query } from "$app/server";

import { cacheStorage, redis } from "#lib/server/db.ts";
import { GBP, type PlayerProfileJSON } from "@hina-record/shared/db";

export const getProfiles = query(() =>
	cacheStorage.get(
		{ key: "profiles:list", ttl: 60 * 60, useDevalue: false },
		async () =>
			redis.hgetall<Record<string, PlayerProfileJSON>>(GBP.playersJSON),
	),
);
