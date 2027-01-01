import { query } from "$app/server";
import z from "zod";

import { ProfileLeaderboard } from "#lib/schema.ts";
import { redis, withCache } from "#lib/server/db.ts";
import {
	GBP,
	searchPlayerProfiles,
	type PlayerProfileJSON,
} from "@hina-record/shared/db";

export const getLeaderboard = query(
	z.object({
		type: ProfileLeaderboard,
		page: z.number().positive().default(1),
	}),
	async ({ type, page }) => {
		const index = await searchPlayerProfiles(redis);

		const pageSize = 64;
		const offset = (page - 1) * pageSize;
		const now = Temporal.Now.instant().round({
			smallestUnit: "hours",
			roundingMode: "floor",
		});

		return withCache(
			{
				key: `profiles:top:${type}:${now}:${page}`,
				ttl: 60 * 60,
				useDevalue: false,
			},
			async () => {
				const [results, aggregate, { count }] = await Promise.all([
					index.query({
						offset,
						limit: pageSize,
						orderBy: { [type]: "DESC" },
					}),
					index.aggregate({
						aggregations: {
							stats: { $stats: { field: type as never } },
							percentiles: {
								$percentiles: {
									field: type as never,
									percents: [95, 75, 50, 25, 5],
								},
							},
						},
						filter:
							type === "rank.player"
								? {}
								: ({
										$must: {
											[type.split(".").slice(0, -1).join(".") + ".hidden"]:
												false,
										},
									} as never),
					}),
					index.count({ filter: {} }),
				]);

				return {
					aggregate,
					count,
					next: aggregate.stats.count > page * pageSize ? page + 1 : undefined,
					results: results.map(({ key, data }) => ({
						...(data as unknown as PlayerProfileJSON),
						uid: key.replace(GBP.playersJSON, "").slice(1),
						value:
							type.split(".").reduce((acc, next) => acc[next], data as any) ??
							0,
					})),
				};
			},
		);
	},
);
