import { query } from "$app/server";
import { isEmptyObject } from "es-toolkit";
import z from "zod";

import { redis, withCache } from "#lib/server/db.ts";
import {
	searchPlayerProfiles,
	type PlayerProfileJSON,
} from "@hina-record/shared/db";
import type { MusicDifficulty } from "@hina-record/shared/db/types";
import { xxhash } from "@hina-record/shared/hash";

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

export const getProfiles = query(
	z.object({
		query: z.string().optional(),
		playerLevel: z.object({ min: z.number(), max: z.number() }).optional(),
		bandLevels: z
			.record(z.string(), z.object({ min: z.number(), max: z.number() }))
			.optional(),
		characterLevels: z
			.record(z.string(), z.object({ min: z.number(), max: z.number() }))
			.optional(),
		bandRatings: z
			.record(z.string(), z.object({ min: z.number(), max: z.number() }))
			.optional(),
		musicRatings: z
			.record(z.string(), z.object({ min: z.number(), max: z.number() }))
			.optional(),
		musicClearKinds: z
			.record(
				z.string(),
				z.record(z.string(), z.object({ min: z.number(), max: z.number() })),
			)
			.optional(),
	}),
	async ({
		query: searchTerm,
		playerLevel,
		bandLevels,
		characterLevels,
		bandRatings,
		musicRatings,
		musicClearKinds,
	}): Promise<{ profiles: PlayerProfileJSON[]; count: number }> => {
		const filters: Record<string, any> = { $must: {} };

		const term = searchTerm?.trim();
		if (term) {
			filters.$must = {
				$should: {
					username: { $smart: term, $boost: 1.5 },
					introduction: term,
				},
			};
		}

		if (playerLevel) {
			filters.$must["rank.player"] = {
				$gte: playerLevel.min,
				$lte: playerLevel.max,
			};
		}

		if (bandLevels && !isEmptyObject(bandLevels)) {
			for (const [id, level] of Object.entries(bandLevels)) {
				filters.$must[`rank.bands.${id}`] = {
					$gte: level.min,
					$lte: level.max,
				};
			}
		}

		if (characterLevels && !isEmptyObject(characterLevels)) {
			for (const [id, level] of Object.entries(characterLevels)) {
				filters.$must[`rank.characters.${id}`] = {
					$gte: level.min,
					$lte: level.max,
				};
			}
		}

		if (bandRatings && !isEmptyObject(bandRatings)) {
			for (const [id, rating] of Object.entries(bandRatings)) {
				filters.$must[`rating.bands.${id}`] = {
					$gte: rating.min,
					$lte: rating.max,
				};
			}
		}

		if (musicRatings && !isEmptyObject(musicRatings)) {
			for (const [id, rating] of Object.entries(musicRatings)) {
				filters.$must[`rating.musics.${id}`] = {
					$gte: rating.min,
					$lte: rating.max,
				};
			}
		}

		if (musicClearKinds && !isEmptyObject(musicClearKinds)) {
			for (const [kind, difficulties] of Object.entries(musicClearKinds)) {
				for (const [difficulty, range] of Object.entries(difficulties)) {
					filters.$must[`musicClear.${kind}.${difficulty}`] = {
						$gte: range.min,
						$lte: range.max,
					};
				}
			}
		}

		if (isEmptyObject(filters.$must)) delete filters.$must;

		return withCache(
			{
				key: isEmptyObject(filters)
					? "profiles:list"
					: `profiles:search:${xxhash.h32ToString(JSON.stringify(filters))}`,
				ttl: 60 * 60,
				useDevalue: false,
			},
			async () => {
				const index = await searchPlayerProfiles(redis);

				const [results, aggregate] = await Promise.all([
					index.query({
						limit: 25,
						filter: isEmptyObject(filters) ? undefined : filters,
					}),
					index.aggregate({
						filter: isEmptyObject(filters) ? undefined : filters,
						aggregations: {
							totalCount: { $count: { field: "rank.player" } },
						},
					}),
				]);

				return {
					profiles: results.map(
						({ data }) => data as unknown as PlayerProfileJSON,
					),
					count: aggregate.totalCount.value,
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
