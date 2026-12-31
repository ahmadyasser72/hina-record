import z from "zod";

import { MusicClearKind, MusicDifficulty } from "@hina-record/shared/db/types";

export const ProfileLeaderboardValue = z.union([
	z.literal("total"),
	z.number(),
]);

export const ProfileLeaderboard = z.union([
	z.literal("rank.player"),
	z.templateLiteral([
		z.enum([
			"rank.bands",
			"rank.characters",
			"rating.bands",
			"rating.musics",
			"stageChallenge",
		]),
		".",
		ProfileLeaderboardValue,
	]),
	z.templateLiteral([
		"musicClear.",
		z.union([
			z.literal("total"),
			z.templateLiteral([
				z.enum(MusicClearKind),
				".",
				z.union([ProfileLeaderboardValue, z.enum(MusicDifficulty)]),
			]),
		]),
	]),
]);
export type ProfileLeaderboard = z.infer<typeof ProfileLeaderboard>;
