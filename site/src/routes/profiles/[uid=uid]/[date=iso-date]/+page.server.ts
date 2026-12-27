import { error } from "@sveltejs/kit";

import { dateFormat } from "#lib/date.ts";
import { db, redis, withCache } from "#lib/server/db.ts";
import { GBP } from "@hina-record/shared/db";
import { stripFormat } from "@hina-record/shared/format";
import type { MasterCharacterSituation } from "@hina-record/shared/gbp/gen/suite_master_pb";

import type { PageServerLoad } from "./$types";
import { getAvatar } from "./avatar";

export const load: PageServerLoad = async ({ params }) => {
	const date = new Date(params.date)
		.toTemporalInstant()
		.toZonedDateTimeISO("UTC");
	const [from, to] = [
		date.round({ roundingMode: "floor", smallestUnit: "day" }),
		date.round({ roundingMode: "floor", smallestUnit: "day" }).add({ days: 1 }),
	].map((date) => date.toInstant());

	const { profile, situations } = await withCache(
		{ key: `profile:${params.uid}:${date.toString()}`, ttl: 60 * 60 * 24 * 7 },
		async () => {
			const columns = { id: true, data: true, timestamp: true } as const;
			const profile = await db.query.profileSnapshots.findFirst({
				columns,
				where: {
					uid: params.uid,
					timestamp: { gte: from, lte: to },
				},
				with: {
					previous: { columns, with: { previous: { columns } } },
					next: { columns },
				},
			});
			if (!profile) error(404);

			const ids = new Set<number>();
			for (const value of [
				profile,
				profile.previous,
				profile.previous?.previous,
				profile.next,
			]) {
				if (value?.data.userProfileSituation?.situationId)
					ids.add(value?.data.userProfileSituation?.situationId);

				if (value?.data.mainDeckUserSituations?.entries) {
					for (const { situationId } of value.data.mainDeckUserSituations
						.entries) {
						ids.add(situationId);
					}
				}
			}

			const situations = await redis.json.get<
				Record<`$.entries.${number}`, [MasterCharacterSituation]>
			>(
				`${GBP.master}:masterCharacterSituationMap`,
				...Array.from(ids).map((id) => `$.entries.${id}`),
			);

			return { profile, situations };
		},
	);

	const now = Temporal.Now.instant();
	const username = stripFormat(profile.data.userName);
	const avatar = getAvatar(profile.data.userProfileSituation, situations!);
	return {
		now,
		uid: params.uid,
		profile,
		situations,

		title: `${username} | ${stripFormat(profile.data.introduction)}`,
		description: `${username} (${params.uid}) profile at ${dateFormat(profile.timestamp)}`,
		background: avatar
			? {
					src: `/proxy/bestdori/card.splash/${avatar.resourceSetName}/${avatar.illust}.png`,
					alt: avatar.prefix,
					class: "opacity-80 blur-sm brightness-60 dark:brightness-40",
					"view-transition-name": `avatar-${params.uid}`,
				}
			: undefined,
	};
};
