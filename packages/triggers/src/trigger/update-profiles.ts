import {
	AbortTaskRunError,
	schedules,
	schemaTask,
	tags,
} from "@trigger.dev/sdk";
import { sql } from "drizzle-orm";
import { createSelectSchema } from "drizzle-orm/zod";
import { chunk, shuffle } from "es-toolkit";
import z from "zod";

import { bangDream, type GbpCredentials } from "#root/fetch.ts";
import { db, GBP, redis } from "@hina-record/shared/db";
import {
	type NewProfileSnapshot,
	profileSnapshots,
} from "@hina-record/shared/db/schema";

export const updateProfiles = schedules.task({
	id: "schedule-update-profiles",
	cron: "0 0 * * *",
	retry: { maxAttempts: 1 },
	run: async ({ timestamp }) => {
		const [players, version] = await redis()
			.pipeline()
			.zrange(GBP.players, 0, -1, { withScores: true })
			.get(GBP.version)
			.exec<[number[], string]>();
		if (!version) return;

		const uids = chunk(players, 2).map(([uid, latest]) => ({
			latest: latest || undefined,
			value: uid.toString(),
		}));

		const now = timestamp.toTemporalInstant();
		const today = now
			.toZonedDateTimeISO("UTC")
			.round({ smallestUnit: "day", roundingMode: "floor" })
			.toInstant();
		const previousSnapshots = await (async () => {
			const ids = uids
				.map(({ latest }) => latest)
				.filter((id) => typeof id === "number");
			if (ids.length === 0) return;

			const get = (id: number) =>
				db().query.profileSnapshots.findFirst({
					columns: { data: false },
					where: { id: { lte: id }, timestamp: { lt: today } },
					orderBy: { id: "desc" },
				});

			return db()
				.batch(ids.map(get) as [ReturnType<typeof get>])
				.then((snapshots) =>
					Object.fromEntries(
						snapshots
							.filter((snapshot) => snapshot !== undefined)
							.map((snapshot) => [snapshot.uid, snapshot]),
					),
				);
		})();

		await updateProfile.batchTrigger(
			chunk(shuffle(uids), 100).map((uids, idx) => ({
				options: {
					delay: new Date(now.add({ minutes: idx * 3 }).epochMilliseconds),
				},
				payload: {
					today: new Date(now.epochMilliseconds),
					uids: uids.map(({ value }) => ({
						value,
						previous: previousSnapshots?.[value],
					})),
					version,
				},
			})),
		);
	},
});

export const updateProfile = schemaTask({
	id: "update-profile",
	schema: z.object({
		today: z.date(),
		uids: z.array(
			z.object({
				value: z.string(),
				previous: createSelectSchema(profileSnapshots)
					.omit({ data: true })
					.optional(),
			}),
		),
		version: z.string(),
	}),
	concurrency: { total: 1 },
	retry: { maxAttempts: 1 },

	onStartAttempt: async ({ ctx }) => {
		const credentials = await redis().hgetall(GBP.credentials.rolling);
		if (!credentials)
			throw new AbortTaskRunError("BanG Dream credentials are missing.");
		ctx.task.credentials = credentials;
	},
	onComplete: async ({ ctx }) => {
		await redis().hset(GBP.credentials.rolling, {
			token: (ctx.task.credentials as GbpCredentials).token,
		});
	},

	run: async (payload, { ctx }) => {
		const today = payload.today.toTemporalInstant();
		const { uids, version } = payload;
		const credentials = ctx.task.credentials as GbpCredentials;
		const hashes =
			(await redis().hmget<Partial<Record<string, number>>>(
				GBP.responses,
				...uids.map(({ value }) => `profile:${value}`),
			)) ?? {};

		const snapshots = [] as NewProfileSnapshot[];
		for (let idx = 0; idx < uids.length; idx += 1) {
			const { value: uid, previous } = uids[idx];
			const profile = await bangDream.profile(version, credentials, uid);
			credentials.token = profile.response.token;

			const { data, response } = profile;
			const key = GBP.hashFor.profile(uid);
			if (hashes[key] === response.hash) continue;
			else hashes[key] = response.hash;

			snapshots.push({ uid, timestamp: today, previousId: previous?.id, data });
		}
		if (snapshots.length === 0) return;

		const [changed] = await db().batch([
			db()
				.insert(profileSnapshots)
				.values(snapshots)
				.onConflictDoUpdate({
					target: [profileSnapshots.timestamp, profileSnapshots.uid],
					set: { data: sql.raw(`excluded.${profileSnapshots.data.name}`) },
				})
				.returning({ id: profileSnapshots.id, uid: profileSnapshots.uid }),
		]);
		if (changed.length === 0) return;

		await tags.add(`upsert_${changed.length}`);
		await redis()
			.pipeline()
			.zadd(
				GBP.players,
				...(changed.map(({ uid, id }) => ({ member: uid, score: id })) as [
					{ member: string; score: number },
				]),
			)
			.hset(GBP.responses, hashes)
			.exec();
	},
});
