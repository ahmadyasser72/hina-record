import { error } from "@sveltejs/kit";
import { uniq } from "es-toolkit";

import { dateFormat } from "#lib/date.ts";
import { db, redis, withCache } from "#lib/server/db.ts";
import { GBP } from "@hina-record/shared/db";
import { stripFormat } from "@hina-record/shared/format";
import type { MasterCharacterSituation } from "@hina-record/shared/gbp/gen/suite_master_pb";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
	const { profile, situations } = await withCache(
		{ key: `profile:${params.uid}:${params.id}`, ttl: 60 * 60 * 24 * 7 },
		async () => {
			const profile = await db.query.profileSnapshots.findFirst({
				columns: { uid: true, data: true, timestamp: true },
				where: { id: params.id, uid: params.uid },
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
	return {
		now,
		profile,
		situations,

		title: `${username} | ${stripFormat(profile.data.introduction)}`,
		description: `${username} (${profile.uid}) profile at ${dateFormat(profile.timestamp)}`,
	};
};
