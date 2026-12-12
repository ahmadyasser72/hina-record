import { Redis, s } from "@upstash/redis";
import { once } from "es-toolkit";
import type { Simplify } from "es-toolkit/types";

import type { UserProfile } from "#root/gbp/gen/profile_pb.ts";
import type { TrackerProfileAvatar } from "#root/gbp/gen/tracker_profile_pb.ts";

import type { Tracker } from "./schema";
import {
	MusicClearKind,
	MusicDifficulty,
	type TrackerId,
} from "./schema/types";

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
		profile: (uid: string) => `profile:${uid}` as const,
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

interface BaseProfileValue {
	hidden: boolean;
	total?: number;
}

export interface PlayerProfileJSON {
	id: number;
	avatar?: TrackerProfileAvatar;
	data: UserProfile;
	changes: string[];

	username: string;
	introduction: string;
	timestamp: string;

	rank: Simplify<
		{
			player: number;
		} & Record<
			"bands" | "characters",
			Simplify<BaseProfileValue & Record<number, number>>
		>
	>;

	rating: Simplify<
		Record<
			"bands" | "musics",
			Simplify<BaseProfileValue & Record<number, number>>
		>
	>;

	musicClear: Simplify<
		BaseProfileValue &
			Partial<
				Record<
					MusicClearKind,
					Simplify<BaseProfileValue & Record<MusicDifficulty, number>>
				>
			>
	>;

	stageChallenge: Simplify<BaseProfileValue & Record<number, number>>;
}

export const searchPlayerProfiles = (redis: Redis) => {
	const base = {
		hidden: s.boolean(),
		total: s.number("U64"),
	};

	const [bands, characters] = [
		{
			...base,
			...Object.fromEntries(
				[1, 2, 3, 4, 5, 18, 21, 45].map((id) => [
					id.toString(),
					s.number("U64"),
				]),
			),
		} as typeof base & Record<string, ReturnType<typeof s.number<"U64">>>,
		{
			...base,
			...Object.fromEntries(
				Array.from({ length: 40 }, (_, idx) => [
					(idx + 1).toString(),
					s.number("U64"),
				]),
			),
		} as typeof base & Record<string, ReturnType<typeof s.number<"U64">>>,
	];

	const musicClear = {
		...base,
		...Object.fromEntries(
			MusicDifficulty.map((kind) => [kind, s.number("U64")]),
		),
	} as typeof base &
		Record<MusicDifficulty, ReturnType<typeof s.number<"U64">>>;

	return redis.search.createIndex({
		name: "player-profiles",
		dataType: "string",
		prefix: GBP.playersJSON,
		existsOk: true,
		schema: s.object({
			id: s.number("U64"),
			username: s.string(),
			introduction: s.string(),
			timestamp: s.date(),
			changes: s.keyword(),

			rank: s.object({
				player: s.number("U64"),
				bands: s.object(bands),
				characters: s.object(characters),
			}),

			rating: s.object({
				bands: s.object(bands),
				musics: s.object({ ...bands, "0": s.number("U64") }),
			}),

			musicClear: s.object({
				...base,
				...Object.fromEntries(
					MusicClearKind.map((kind) => [kind, s.object(musicClear)]),
				),
			} as typeof base &
				Record<MusicClearKind, ReturnType<typeof s.number<"U64">>>),

			stageChallenge: s.object({
				...base,
				"1": s.number(),
				"2": s.number(),
				"3": s.number(),
				"4": s.number(),
				"5": s.number(),
				"6": s.number(),
				"7": s.number(),
				"169": s.number(),
				"170": s.number(),
			}),
		}),
	});
};
