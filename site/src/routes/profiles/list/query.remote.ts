import { query } from "$app/server";
import { cloneDeep } from "es-toolkit";
import z from "zod";

import { redis, withCache } from "#lib/server/db.ts";
import {
	GBP,
	searchPlayerProfiles,
	type PlayerProfileJSON,
} from "@hina-record/shared/db";
import type { MusicDifficulty } from "@hina-record/shared/db/types";
import { xxhash } from "@hina-record/shared/hash";
import { isExist, nonEmpty } from "@hina-record/shared/helpers";

export interface LevelFilter {
	min: number;
	max: number;
}

export type Limits = {
	cleared: Record<MusicDifficulty, number>;
	fullCombo: Record<MusicDifficulty, number>;
	allPerfect: Record<MusicDifficulty, number>;
	bandRatings: Record<string, number>;
	musicRatings: Record<string, number>;
	bandRatingsTotal: number;
	musicRatingsTotal: number;
};

const RangeSchema = z.object({ min: z.number(), max: z.number() });
const RangeSchemaRecord = z.record(z.string(), RangeSchema);

export const getProfiles = query(
	z
		.object({
			query: z.string(),
			playerLevel: RangeSchema,
			bandLevels: RangeSchemaRecord,
			characterLevels: RangeSchemaRecord,
			bandRatings: RangeSchemaRecord,
			musicRatings: RangeSchemaRecord,
			musicClearKinds: z.record(z.string(), RangeSchemaRecord),

			changes: z.array(z.string()),
			lastUpdate: z.enum(["1d", "3d", "7d", "30d", "all"]),

			page: z.number().positive().default(1),
		})
		.partial(),
	async ({
		query,
		playerLevel,
		bandLevels,
		characterLevels,
		bandRatings,
		musicRatings,
		musicClearKinds,
		changes,
		lastUpdate = "1d",
		page = 1,
	}) => {
		const filters: Record<string, any> = { $must: {} };

		const term = query?.trim();
		if (term) {
			filters.$must = {
				$should: {
					username: { $smart: term, $boost: 1.5 },
					introduction: term,
				},
			};
		}

		const within = ({ min, max }: LevelFilter) => ({ $gte: min, $lte: max });

		if (playerLevel) {
			filters.$must["rank.player"] = within(playerLevel);
		}

		if (isExist(bandLevels)) {
			for (const [id, level] of Object.entries(bandLevels)) {
				filters.$must[`rank.bands.${id}`] = within(level);
			}
		}

		if (isExist(characterLevels)) {
			for (const [id, level] of Object.entries(characterLevels)) {
				filters.$must[`rank.characters.${id}`] = within(level);
			}
		}

		if (isExist(bandRatings)) {
			for (const [id, rating] of Object.entries(bandRatings)) {
				filters.$must[`rating.bands.${id}`] = within(rating);
			}
		}

		if (isExist(musicRatings)) {
			for (const [id, rating] of Object.entries(musicRatings)) {
				filters.$must[`rating.musics.${id}`] = within(rating);
			}
		}

		if (isExist(musicClearKinds)) {
			for (const [kind, difficulties] of Object.entries(musicClearKinds)) {
				for (const [difficulty, range] of Object.entries(difficulties)) {
					filters.$must[`musicClear.${kind}.${difficulty}`] = within(range);
				}
			}
		}

		if (changes?.length) filters.$must.changes = { $in: changes };

		const now = Temporal.Now.instant().round({
			smallestUnit: "hours",
			roundingMode: "floor",
		});

		const hasFilter = isExist(filters.$must);
		if (lastUpdate !== "all") {
			filters.$must.timestamp = {
				$gte: now
					.subtract({ hours: 24 * Number(lastUpdate.replace("d", "")) })
					.toString(),
			};
		}

		if (!isExist(filters.$must)) delete filters.$must;

		const pageSize = 64;
		const offset = (page - 1) * pageSize;
		return withCache(
			{
				key: isExist(filters)
					? `profiles:search:${now}:${xxhash.h32ToString(JSON.stringify(filters))}:${page}`
					: `profiles:list:${now}:${page}`,
				ttl: 60 * 60,
				useDevalue: false,
			},
			async () => {
				const index = await searchPlayerProfiles(redis);

				const filter = nonEmpty(filters);
				const aggregateFilter = cloneDeep(filter);
				if (aggregateFilter?.$must.changes) {
					delete aggregateFilter.$must.changes;
					if (!isExist(aggregateFilter.$must)) delete aggregateFilter.$must;
				}

				const [results, { count }, { byChanges }] = await Promise.all([
					index.query({
						offset,
						limit: pageSize,
						filter,
						orderBy: hasFilter ? undefined : { id: "DESC" },
					}),
					index.count({ filter: filter ?? {} }),
					index.aggregate({
						filter: aggregateFilter,
						aggregations: {
							byChanges: { $terms: { field: "changes", size: 6 } },
						},
					}),
				]);

				return {
					count,
					next: count > page * pageSize ? page + 1 : undefined,
					byChanges: [
						...byChanges.buckets.map(({ key, docCount }) => [key, docCount]),
						["others", byChanges.sumOtherDocCount],
					] as [string, number][],
					profiles: results.map(({ key, data }) => ({
						...(data as unknown as PlayerProfileJSON),
						uid: key.replace(GBP.playersJSON, "").slice(1),
					})),
				};
			},
		);
	},
);

export const getLimits = query(async () => {
	return withCache(
		{
			key: "profiles:limits",
			ttl: 24 * 60 * 60,
			useDevalue: false,
		},
		async () => {
			const index = await searchPlayerProfiles(redis);

			const maxAggregations = await index.aggregate({
				aggregations: {
					maxClearedEasy: {
						$max: { field: "musicClear.cleared.easy" as never },
					},
					maxClearedNormal: {
						$max: { field: "musicClear.cleared.normal" as never },
					},
					maxClearedHard: {
						$max: { field: "musicClear.cleared.hard" as never },
					},
					maxClearedExpert: {
						$max: { field: "musicClear.cleared.expert" as never },
					},
					maxClearedSpecial: {
						$max: { field: "musicClear.cleared.special" as never },
					},
					maxFullComboEasy: {
						$max: { field: "musicClear.fullCombo.easy" as never },
					},
					maxFullComboNormal: {
						$max: { field: "musicClear.fullCombo.normal" as never },
					},
					maxFullComboHard: {
						$max: { field: "musicClear.fullCombo.hard" as never },
					},
					maxFullComboExpert: {
						$max: { field: "musicClear.fullCombo.expert" as never },
					},
					maxFullComboSpecial: {
						$max: { field: "musicClear.fullCombo.special" as never },
					},
					maxAllPerfectEasy: {
						$max: { field: "musicClear.allPerfect.easy" as never },
					},
					maxAllPerfectNormal: {
						$max: { field: "musicClear.allPerfect.normal" as never },
					},
					maxAllPerfectHard: {
						$max: { field: "musicClear.allPerfect.hard" as never },
					},
					maxAllPerfectExpert: {
						$max: { field: "musicClear.allPerfect.expert" as never },
					},
					maxAllPerfectSpecial: {
						$max: { field: "musicClear.allPerfect.special" as never },
					},
					maxBandRating1: { $max: { field: "rating.bands.1" as never } },
					maxBandRating2: { $max: { field: "rating.bands.2" as never } },
					maxBandRating3: { $max: { field: "rating.bands.3" as never } },
					maxBandRating4: { $max: { field: "rating.bands.4" as never } },
					maxBandRating5: { $max: { field: "rating.bands.5" as never } },
					maxBandRating18: { $max: { field: "rating.bands.18" as never } },
					maxBandRating21: { $max: { field: "rating.bands.21" as never } },
					maxBandRating45: { $max: { field: "rating.bands.45" as never } },
					maxMusicRating1: { $max: { field: "rating.musics.1" as never } },
					maxMusicRating2: { $max: { field: "rating.musics.2" as never } },
					maxMusicRating3: { $max: { field: "rating.musics.3" as never } },
					maxMusicRating4: { $max: { field: "rating.musics.4" as never } },
					maxMusicRating5: { $max: { field: "rating.musics.5" as never } },
					maxMusicRating18: { $max: { field: "rating.musics.18" as never } },
					maxMusicRating21: { $max: { field: "rating.musics.21" as never } },
					maxMusicRating45: { $max: { field: "rating.musics.45" as never } },
					maxTotalBandRating: {
						$max: { field: "rating.bands.total" as never },
					},
					maxTotalMusicRating: {
						$max: { field: "rating.musics.total" as never },
					},
				},
			});

			const bandRatingDefaults = Object.fromEntries(
				([1, 2, 3, 4, 5, 18, 21, 45] as const).map((id) => [
					id,
					maxAggregations[`maxBandRating${id}`].value,
				]),
			);

			const musicRatingDefaults = Object.fromEntries(
				([1, 2, 3, 4, 5, 18, 21, 45] as const).map((id) => [
					id,
					maxAggregations[`maxMusicRating${id}`].value,
				]),
			);

			return {
				cleared: {
					easy: maxAggregations.maxClearedEasy.value,
					normal: maxAggregations.maxClearedNormal.value,
					hard: maxAggregations.maxClearedHard.value,
					expert: maxAggregations.maxClearedExpert.value,
					special: maxAggregations.maxClearedSpecial.value,
				},
				fullCombo: {
					easy: maxAggregations.maxFullComboEasy.value,
					normal: maxAggregations.maxFullComboNormal.value,
					hard: maxAggregations.maxFullComboHard.value,
					expert: maxAggregations.maxFullComboExpert.value,
					special: maxAggregations.maxFullComboSpecial.value,
				},
				allPerfect: {
					easy: maxAggregations.maxAllPerfectEasy.value,
					normal: maxAggregations.maxAllPerfectNormal.value,
					hard: maxAggregations.maxAllPerfectHard.value,
					expert: maxAggregations.maxAllPerfectExpert.value,
					special: maxAggregations.maxAllPerfectSpecial.value,
				},
				bandRatings: bandRatingDefaults,
				musicRatings: musicRatingDefaults,
				bandRatingsTotal: maxAggregations.maxTotalBandRating.value,
				musicRatingsTotal: maxAggregations.maxTotalMusicRating.value,
			};
		},
	);
});
