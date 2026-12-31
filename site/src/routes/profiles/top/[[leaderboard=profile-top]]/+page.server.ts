import { startCase } from "es-toolkit";

import {
	GbpBand,
	GbpCharacter,
	GbpStageChallenge,
} from "@hina-record/shared/db/types";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
	const { leaderboard = "rank.player" } = params;
	const by = (() => {
		if (leaderboard === "rank.player") return "Player Rank";
		if (leaderboard === "rank.bands.total") return "Overall Band Rank";
		if (leaderboard === "rank.characters.total")
			return "Overall Character Rank";
		if (leaderboard === "rating.bands.total") return "Overall Band Rating";
		if (leaderboard === "rating.musics.total") return "Overall Music Rating";
		if (leaderboard === "musicClear.total") return "Overall Music Clear";
		if (leaderboard === "musicClear.cleared.total")
			return "Overall Music Clear (Cleared)";
		if (leaderboard === "musicClear.fullCombo.total")
			return "Overall Music Clear (Full Combo)";
		if (leaderboard === "musicClear.allPerfect.total")
			return "Overall Music Clear (All Perfect)";
		if (leaderboard === "stageChallenge.total")
			return "Overall Stage Challenge";

		if (leaderboard.startsWith("rank.bands")) {
			const band = Number(leaderboard.replace("rank.bands.", ""));
			return `${GbpBand[band]} Band Rank`;
		}
		if (leaderboard.startsWith("rank.characters")) {
			const character = Number(leaderboard.replace("rank.characters.", ""));
			return `${GbpCharacter[character]} Character Rank`;
		}
		if (leaderboard.startsWith("rating.bands")) {
			const band = Number(leaderboard.replace("rating.bands.", ""));
			return `${GbpBand[band]} Band Rating`;
		}
		if (leaderboard.startsWith("rating.musics")) {
			const band = Number(leaderboard.replace("rating.musics.", ""));
			return `${band === 0 ? "Other" : GbpBand[band]} Music Rating`;
		}
		if (leaderboard.startsWith("musicClear")) {
			const [, kind, difficulty] = leaderboard.split(".");
			return [difficulty, kind].map(startCase).join(" ");
		}
		if (leaderboard.startsWith("stageChallenge")) {
			const band =
				GbpStageChallenge[
					Number(leaderboard.replace("stageChallenge.", "")) as 1
				];
			if (band in GbpBand) return `${GbpBand[band]} Stage Challenge`;
			else return `Stage Challenge #${band}`;
		}

		return "???";
	})();

	return {
		by,
		title: `Profile leaderboards (${leaderboard})`,
		description: `Top players ranked by ${by}.`,
	};
};
