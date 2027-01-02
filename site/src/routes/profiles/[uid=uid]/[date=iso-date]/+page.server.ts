import { resolve } from "$app/paths";
import { error } from "@sveltejs/kit";

import { dateFormat } from "#lib/date.ts";
import { db, redis, withCache } from "#lib/server/db.ts";
import { GBP } from "@hina-record/shared/db";
import { stripFormat } from "@hina-record/shared/format";
import type {
	MasterAreaItem,
	MasterCharacterSituation,
	MasterSituationSkill,
	MasterSkill,
} from "@hina-record/shared/gbp/gen/suite_master_pb";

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

	const { profile, areaItemsMap, situationsMap, skillsMap } = await withCache(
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

			const situationIds = new Set<number>();
			const areaItemIds = new Set<number>();

			const profiles = [
				profile,
				profile.previous,
				profile.previous?.previous,
				profile.next,
			];

			for (const value of profiles) {
				if (value?.data.userProfileSituation?.situationId) {
					situationIds.add(value?.data.userProfileSituation?.situationId);
				}

				if (value?.data.mainDeckUserSituations?.entries) {
					for (const { situationId } of value.data.mainDeckUserSituations
						.entries) {
						situationIds.add(situationId);
					}
				}

				if (value?.data.enabledUserAreaItems?.entries) {
					for (const { areaItemId } of value.data.enabledUserAreaItems
						.entries) {
						areaItemIds.add(areaItemId);
					}
				}
			}

			const [areaItemsMap, situationsMap, situationSkillsMap, skillsList] =
				await redis
					.pipeline()
					.json.get(
						`${GBP.master}:masterAreaItemMap`,
						...Array.from(areaItemIds).map((id) => `$.entries.${id}`),
					)
					.json.get(
						`${GBP.master}:masterCharacterSituationMap`,
						...Array.from(situationIds).map((id) => `$.entries.${id}`),
					)
					.json.get(
						`${GBP.master}:masterSituationSkillMap`,
						...Array.from(situationIds).map((id) => `$.entries.${id}`),
					)
					.json.get(`${GBP.master}:masterSkillList`, "$.entries")
					.exec<
						[
							Record<`$.entries.${number}`, [MasterAreaItem]>,
							Record<`$.entries.${number}`, [MasterCharacterSituation]>,
							Record<`$.entries.${number}`, [MasterSituationSkill]>,
							[MasterSkill[]],
						]
					>();

			const skills = new Map(
				skillsList[0].map((skill) => [
					`${skill.id}:${skill.level}` as const,
					skill,
				]),
			);

			const skillsMap = {} as Record<
				`${number}:${number}`,
				MasterSkill & { name: string }
			>;
			for (const value of profiles) {
				if (value?.data.mainDeckUserSituations?.entries) {
					for (const { situationId, skillLevel } of value.data
						.mainDeckUserSituations.entries) {
						const [situation] = situationsMap[`$.entries.${situationId}`];
						const [skill] =
							situationSkillsMap[`$.entries.${situation.situationSkillId}`];
						skillsMap[`${situationId}:${skillLevel}`] = {
							...skills.get(`${skill.skillId}:${skillLevel}`)!,
							name: skill.name,
						};
					}
				}
			}

			return { profile, areaItemsMap, situationsMap, skillsMap };
		},
	);

	const now = Temporal.Now.instant();
	const username = stripFormat(profile.data.userName);
	const avatar = getAvatar(profile.data.userProfileSituation, situationsMap!);
	return {
		now,
		uid: params.uid,
		profile,
		areaItemsMap,
		situationsMap,
		skillsMap,

		title: `${username} | ${stripFormat(profile.data.introduction)}`,
		description: `${username} (${params.uid}) profile at ${dateFormat(profile.timestamp)}`,
		background: avatar
			? {
					src: resolve("/proxy/bestdori/card.splash/[resource]/[illust].png", {
						resource: avatar.resourceSetName,
						illust: avatar.illust,
					}),
					alt: avatar.prefix,
					class: "opacity-80 blur-sm brightness-60 dark:brightness-40",
					"view-transition-name": `avatar-${params.uid}`,
				}
			: undefined,
	};
};
