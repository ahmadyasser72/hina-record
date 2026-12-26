import { query } from "$app/server";

import { redis, withCache } from "#lib/server/db.ts";
import { GBP } from "@hina-record/shared/db";
import type { MasterStampMap } from "@hina-record/shared/gbp/gen/suite_master_pb";

export const getStamps = query(async () => {
	return withCache(
		{ key: "stamps:list", ttl: 60 * 60 * 24, useDevalue: false },
		() =>
			redis.json.get<[MasterStampMap["entries"]]>(
				`${GBP.master}:masterStampMap`,
				"$.entries",
			),
	);
});
