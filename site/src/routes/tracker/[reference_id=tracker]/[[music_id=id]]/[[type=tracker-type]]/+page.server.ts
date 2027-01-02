import { resolve } from "$app/paths";
import { error } from "@sveltejs/kit";
import z from "zod";

import { withCache, db } from "#lib/server/db.ts";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params, url, depends }) => {
	const {
		reference_id: referenceId,
		music_id: musicId = 0,
		type = "t10",
	} = params;

	const timestampQuery = z.coerce.number().parse(url.searchParams.get("t"));
	const key = `tracker:${type}:${referenceId}:${musicId}:${timestampQuery || "latest"}`;
	depends(key);

	const now = Temporal.Now.instant();
	const timestamp = (
		timestampQuery
			? Temporal.Instant.fromEpochMilliseconds(timestampQuery)
			: now
	).round({ roundingMode: "ceil", smallestUnit: "minutes" });

	const t10 = () =>
		db.query.trackerReferences.findFirst({
			where: { id: referenceId },
			with: {
				snapshots: {
					columns: { id: true, timestamp: true },
					where: { top: { musicId }, timestamp: { lte: timestamp } },
					orderBy: { timestamp: "desc" },
					limit: 1,
					with: {
						top: {
							columns: {
								id: true,
								uid: true,
								name: true,
								rank: true,
								point: true,
								pointGain: true,
								lastPlayed: true,
							},
							where: { musicId },
							orderBy: { rank: "asc" },
							with: {
								sessions: {
									columns: { games: true, startAt: true, endAt: true },
									where: { startAt: { lte: timestamp } },
									orderBy: { startAt: "desc" },
									limit: 1,
								},
								profiles: {
									columns: { data: true },
									where: { updated: { lte: timestamp } },
									orderBy: { id: "desc" },
									limit: 1,
								},
							},
						},
					},
				},
			},
		});
	const borders = () =>
		db.query.trackerReferences.findFirst({
			where: { id: referenceId },
			with: {
				snapshots: {
					columns: { id: true, timestamp: true },
					where: {
						borders: { musicId },
						timestamp: { lte: timestamp },
					},
					orderBy: { timestamp: "desc" },
					limit: 1,
					with: {
						borders: {
							columns: { data: true, timestamp: true },
							where: { musicId },
						},
					},
				},
			},
		});

	const reference = await withCache(
		{
			key: `${key}:${timestamp.epochMilliseconds}`,
			ttl: (reference) => {
				const { compare } = Temporal.Instant;
				if (
					(reference && compare(now, reference.endAt) > 0) ||
					(timestampQuery && compare(now, timestamp) > 0)
				) {
					return 60 * 60;
				}

				return 60;
			},
		},
		async () => (type === "t10" ? await t10() : await borders()),
	);
	if (!reference) error(404);

	const assetBundleName =
		reference.data.metadata.case === "monthly"
			? reference.data.metadata.value.assetBundleName
			: reference.data.metadata.value?.event?.assetBundleName;

	return {
		key,
		...(type === "t10"
			? {
					display: type,
					reference: reference as NonNullable<Awaited<ReturnType<typeof t10>>>,
				}
			: {
					display: type,
					reference: reference as NonNullable<
						Awaited<ReturnType<typeof borders>>
					>,
				}),
		timestamp: timestampQuery ? timestamp : undefined,
		now,

		title: `${reference.name} tracker`,
		description: `View detailed rankings and player statistics for tracker ${reference.name}.`,
		image: resolve("/proxy/bestdori/tracker.logo/[asset].png", {
			asset: assetBundleName!,
		}),
		background: {
			src: resolve("/proxy/bestdori/tracker.background/[asset].png", {
				asset: assetBundleName!,
			}),
			alt: reference.name,
			class: "brightness-115 dark:brightness-40",
			"view-transition-name": `tracker-background-${reference.id.replace(":", "-")}`,
		},
	};
};
