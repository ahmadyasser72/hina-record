import { error } from "@sveltejs/kit";
import z from "zod";

import { cacheStorage, db } from "#lib/server/db.ts";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params, url, depends }) => {
	const { reference_id, musicId = 0 } = params;
	const timestampQuery = z.coerce.number().parse(url.searchParams.get("t"));
	const key = `tracker:${reference_id}:${musicId}:${timestampQuery || "latest"}`;
	depends(key);

	const now = Temporal.Now.instant();
	const timestamp = (
		timestampQuery
			? Temporal.Instant.fromEpochMilliseconds(timestampQuery)
			: now
	).round({ roundingMode: "ceil", smallestUnit: "minutes" });

	const reference = await cacheStorage.get(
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
		() =>
			db.query.trackerReferences.findFirst({
				where: { id: reference_id },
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
			}),
	);
	if (!reference) error(404);

	const assetBundleName =
		reference.data.metadata.case === "monthly"
			? reference.data.metadata.value.assetBundleName
			: reference.data.metadata.value?.event?.assetBundleName;

	return {
		key,
		reference,
		timestamp: timestampQuery ? timestamp : undefined,
		now,

		title: `${reference.name} tracker`,
		description: `View detailed rankings and player statistics for tracker ${reference.name}.`,
		image: `/proxy/bestdori/tracker.logo/${assetBundleName}.png`,
	};
};
