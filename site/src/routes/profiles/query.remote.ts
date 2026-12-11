import { query } from "$app/server";
import z from "zod";

import { redis, withCache } from "#lib/server/db.ts";
import {
	searchPlayerProfiles,
	type PlayerProfileJSON,
} from "@hina-record/shared/db";

export const getProfiles = query(z.string().optional(), async (query) => {
	const term = query?.trim();
	const results = await withCache(
		{
			key: term ? `profiles:search:${term}` : `profiles:list`,
			ttl: 60 * 60,
			useDevalue: false,
		},
		() =>
			searchPlayerProfiles(redis).then((index) =>
				index.query({
					limit: 100,
					filter: term
						? {
								$or: {
									username: { $smart: term, $boost: 1.5 },
									introduction: term,
								},
							}
						: undefined,
				}),
			),
	);

	return results.map(({ data }) => data as PlayerProfileJSON);
});
