import { error } from "@sveltejs/kit";
import { uniq } from "es-toolkit";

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
			const profile = await db.query.profileSnapshots.findFirst({
				columns: { uid: true, data: true, timestamp: true },
				where: {
					uid: params.uid,
					timestamp: { gte: from, lte: to },
				},
				with: {
					previous: { columns: { id: true, data: true, timestamp: true } },
					next: { columns: { id: true, timestamp: true } },
				},
			});
			if (!profile) error(404);

			const situations = await redis.json.get<
				Record<`$.entries.${number}`, [MasterCharacterSituation]>
			>(
				`${GBP.master}:masterCharacterSituationMap`,
				...uniq(
					[
						profile.data.userProfileSituation?.situationId,
						...(profile.data.mainDeckUserSituations?.entries.map(
							({ situationId }) => situationId,
						) ?? []),
					].filter((id) => !!id),
				).map((id) => `$.entries.${id}`),
			);

			return { profile, situations };
		},
	);

	const now = Temporal.Now.instant();
	const username = stripFormat(profile.data.userName);
	const avatar = getAvatar(profile.data.userProfileSituation, situations!);
	return {
		now,
		profile,
		situations,

		title: `${username} | ${stripFormat(profile.data.introduction)}`,
		description: `${username} (${profile.uid}) profile at ${dateFormat(profile.timestamp)}`,
		background: avatar
			? {
					src: `/proxy/bestdori/card.splash/${avatar.resourceSetName}/${avatar.illust}.png`,
					alt: avatar.prefix,
					class: "opacity-80 blur-sm brightness-60 dark:brightness-40",
					"view-transition-name": `avatar-${profile.uid}`,
				}
			: undefined,
	};
};
