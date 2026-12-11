import { Redis, s } from "@upstash/redis";
import { once } from "es-toolkit";

import type { UserProfile } from "#root/gbp/gen/profile_pb.ts";
import type { TrackerProfileAvatar } from "#root/gbp/gen/tracker_profile_pb.ts";

import type { Tracker } from "./schema";
import type { TrackerId } from "./schema/types";

export const redis = once(() => {
	const { UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN } = process.env;
	if (!UPSTASH_REDIS_REST_URL || !UPSTASH_REDIS_REST_TOKEN)
		throw new Error("Redis credentials are missing.");

	return createRedis(UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN);
});

export const createRedis = (url: string, token: string) =>
	new Redis({ token, url });

export const GBP = {
	credentials: {
		static: "gbp:credentials",
		rolling: "gbp:credentials:rolling",
		request: (uid: string) => `gbp:credentials:${uid}:request`,
	},
	maintenance: "gbp:maintenance",
	master: "gbp:master",
	players: "gbp:players",
	playersJSON: "gbp:players:json",
	responses: "gbp:responses",
	version: "gbp:version",
	hashFor: {
		master: "suite:master",
		profile: (uid: string) => `profile:${uid}`,
		ranking: (id: TrackerId) => {
			const base = `${id}:ranking` as const;

			return {
				full: base,
				top: ({ musicId }: Pick<Tracker.NewSnapshotTop, "musicId">) =>
					`${base}:top:${musicId}` as const,
				userDeck: ({
					musicId,
					uid,
				}: Pick<Tracker.NewSnapshotTop, "musicId" | "uid">) =>
					`${base}:deck:${uid}:${musicId}` as const,
			};
		},
	},
} as const;

export interface PlayerProfileJSON {
	id: number;
	avatar?: TrackerProfileAvatar;
	data: UserProfile;

	username: string;
	introduction: string;
	timestamp: string;
}

export const searchPlayerProfiles = (redis: Redis) =>
	redis.search.createIndex({
		name: "player-profiles",
		dataType: "string",
		prefix: GBP.playersJSON,
		existsOk: true,
		schema: s.object({
			username: s.string(),
			introduction: s.string(),
			timestamp: s.date(),
		}),
	});
