<script lang="ts">
	import { page } from "$app/state";
	import ClockIcon from "@iconify-svelte/pixelarticons/clock";
	import CrownIcon from "@iconify-svelte/pixelarticons/crown";
	import ExpandIcon from "@iconify-svelte/pixelarticons/expand";
	import HashIcon from "@iconify-svelte/pixelarticons/hash";
	import { Collapsible, Portal } from "@skeletonlabs/skeleton-svelte";
	import { kebabCase, startCase, sumBy } from "es-toolkit";
	import { onMount } from "svelte";

	import * as assets from "#lib/bang-dream.ts";
	import * as BangDream from "#lib/components/bang-dream/index.ts";
	import { dateFormat } from "#lib/date.ts";
	import {
		GbpBand,
		GbpBandByCharacter,
		GbpCharacter,
		MusicDifficulty,
	} from "@hina-record/shared/db/types";
	import { stripFormat } from "@hina-record/shared/format";
	import { isExist, nonEmpty } from "@hina-record/shared/helpers";

	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
	const { now, profile, situations } = $derived(data);

	const { avatar, ...values } = $derived({
		avatar: (() => {
			const { data } = profile;
			if (!data.userProfileSituation?.situationId) return;

			const { situationId, illust } = data.userProfileSituation;
			const [situation] = situations![`$.entries.${situationId}`];
			return {
				$typeName: "TrackerProfileAvatar" as const,
				situationId,
				illust,
				characterId: situation.characterId,
				bandId: GbpBandByCharacter[situation.characterId as GbpCharacter],
				rarity: situation.rarity,
				attribute: situation.attribute,
				prefix: situation.prefix,
				resourceSetName: situation.resourceSetName,
			};
		})(),

		bandRank: nonEmpty(profile.data.bandRankMap?.entries),
		characterRank: nonEmpty(profile.data.userCharacterRankMap?.entries),
		bandRating: nonEmpty(profile.data.userDeckTotalRatingMap?.entries),

		highScoreRating: (() => {
			if (!profile.data.userHighScoreRating) return;

			const {
				$typeName: _,
				$unknown: __,
				...musics
			} = profile.data.userHighScoreRating;

			let total = 0;
			const totalFor = {} as Record<string, number>;
			for (const key in musics) {
				const value = musics[key as keyof typeof musics];
				if (isExist(value)) {
					totalFor[key] = sumBy(value.entries, ({ rating }) => rating);
					total += totalFor[key];
				}
			}
			if (total === 0) return;

			return [
				[1, totalFor.userPoppinPartyHighScoreMusicList],
				[2, totalFor.userAfterglowHighScoreMusicList],
				[3, totalFor.userHelloHappyWorldHighScoreMusicList],
				[4, totalFor.userPastelPalettesHighScoreMusicList],
				[5, totalFor.userRoseliaHighScoreMusicList],
				[18, totalFor.userRaiseASuilenHighScoreMusicList],
				[21, totalFor.userMorfonicaHighScoreMusicList],
				[45, totalFor.userMyGOScoreMusicList],
				[0, totalFor.userOtherHighScoreMusicList],
			];
		})(),

		musicClear: (() => {
			if (!isExist(profile.data.userMusicClearInfoMap?.entries)) return;

			const musicClearItem = {
				hidden: true,
				easy: 0,
				normal: 0,
				hard: 0,
				expert: 0,
				special: 0,
			};

			const musicClear = {
				cleared: { ...musicClearItem },
				fullCombo: { ...musicClearItem },
				allPerfect: { ...musicClearItem },
			};

			for (const difficulty of MusicDifficulty) {
				const {
					clearedMusicCount: cleared,
					fullComboMusicCount: fullCombo,
					allPerfectMusicCount: allPerfect,
				} = profile.data.userMusicClearInfoMap.entries[difficulty];

				if (cleared) {
					musicClear.cleared.hidden = false;
					musicClear.cleared[difficulty] = cleared;
				}

				if (fullCombo) {
					musicClear.fullCombo.hidden = false;
					musicClear.fullCombo[difficulty] = fullCombo;
				}

				if (allPerfect) {
					musicClear.allPerfect.hidden = false;
					musicClear.allPerfect[difficulty] = allPerfect;
				}
			}

			if (Object.values(musicClear).every(({ hidden }) => hidden)) return;

			return musicClear;
		})(),

		stageChallenge:
			profile.data.stageChallengeAchievementConditionsMap?.entries,
	});

	const {
		bandRank,
		characterRank,
		bandRating,
		highScoreRating,
		musicClear,
		stageChallenge,
	} = $derived(values);

	onMount(() => {
		const hash = page.url.hash;
		if (!hash) return;

		const focus = document.querySelector(hash);
		focus?.scrollIntoView({ behavior: "smooth" });
	});
</script>

{#if avatar}
	<Portal>
		<img
			src="/proxy/bestdori/card.splash/{avatar.resourceSetName}/{avatar.illust}.png"
			class="fixed inset-0 -z-10 size-full object-cover opacity-80 blur-sm brightness-60 dark:brightness-40"
			alt={avatar.prefix}
			style:view-transition-name="avatar-{profile.uid}"
		/>
	</Portal>
{/if}

<div
	class="mx-auto grid w-full max-w-5xl grid-cols-1 gap-2 lg:grid-cols-[1fr_auto]"
>
	<aside class="sticky top-2 z-10 mx-auto h-max w-9/10 lg:order-2 lg:w-96">
		<Collapsible
			class="flex flex-col gap-2 card border border-surface-200-800 bg-surface-50-950/50 px-2 py-1.5 backdrop-blur-xs sm:py-2"
			defaultOpen={true}
		>
			<div class="mx-auto flex flex-wrap-reverse justify-center gap-0.5">
				<span class="badge preset-filled-brand font-normal">
					<HashIcon />
					{profile.uid}
				</span>
				<span class="badge preset-filled-brand font-normal">
					<CrownIcon />
					{profile.data.rank}
				</span>

				<span
					class={[
						"badge font-normal",
						Temporal.Instant.compare(
							now.subtract({ hours: 24 * 7 }),
							profile.timestamp,
						) < 0
							? "preset-tonal-brand"
							: "preset-outlined-surface-500",
					]}
				>
					<ClockIcon />

					{dateFormat(profile.timestamp)}
				</span>
			</div>

			<header class="flex w-full items-center gap-x-3 md:gap-x-4">
				{#if avatar}
					<BangDream.Card
						class="shrink-0 max-md:-mx-2 max-md:-my-2 max-md:scale-75"
						data={avatar}
					/>
				{/if}

				<div class="flex flex-1 flex-col items-start gap-0.5">
					<span
						class="line-clamp-1 text-xs font-medium sm:text-sm md:text-base"
						title={profile.data.userName}
					>
						{stripFormat(profile.data.userName)}
					</span>

					{const introduction = $derived(
						stripFormat(profile.data.introduction),
					)}
					{#if introduction}
						<span
							class="text-start text-[10px] font-light wrap-anywhere sm:text-sm"
							title={profile.data.introduction}
						>
							{introduction}
						</span>
					{/if}
				</div>

				<Collapsible.Trigger class="btn-icon preset-tonal btn-lg">
					<ExpandIcon />
				</Collapsible.Trigger>
			</header>

			<Collapsible.Content class="grid w-full grid-cols-2 gap-1">
				{#each Object.entries(values) as [key, value] (key)}
					<a
						href="#{kebabCase(key)}"
						class="relative btn preset-outlined btn-xs hover:preset-tonal"
					>
						{startCase(key)}
						{#if !value}
							<span
								class="absolute top-1/2 right-0 z-10 badge translate-x-1/2 -translate-y-1/2 preset-filled font-normal lg:translate-x-1/3"
							>
								hidden
							</span>
						{/if}
					</a>
				{/each}
			</Collapsible.Content>
		</Collapsible>
	</aside>

	<article
		class="grid divide-y divide-surface-500/50 card border border-surface-300-700 bg-surface-50-950/50 p-2"
	>
		<div class="p-4">
			<h4
				id="band-rank"
				class={[
					"scroll-mt-54 text-center h4 lg:scroll-mt-4",
					bandRank && "pb-2",
				]}
			>
				Band Rank
				{#if !bandRank}
					<span class="badge preset-tonal align-middle font-normal">
						hidden
					</span>
				{/if}
			</h4>

			{#if bandRank}
				<div class="grid grid-cols-2 gap-2 py-2 sm:grid-cols-3">
					{#each Object.keys(bandRank) as band (band)}
						{const id = $derived(Number(band))}
						{const logo = $derived(assets.bands[id].logo)}
						{const name = $derived(GbpBand[id])}
						{const rank = $derived(bandRank[id])}
						<div
							class="flex items-center gap-x-2 card border border-surface-300-700 bg-surface-50-950/25 px-4 py-2 max-sm:flex-col"
							title="{name} - Rank {rank}"
						>
							<enhanced:img src={logo} alt={name} />
							<span class="text-xl font-bold">
								{rank}
							</span>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="p-4">
			<h4
				id="character-rank"
				class={[
					"scroll-mt-54 text-center h4 lg:scroll-mt-4",
					characterRank && "pb-2",
				]}
			>
				Character Rank
				{#if !characterRank}
					<span class="badge preset-tonal align-middle font-normal">
						hidden
					</span>
				{/if}
			</h4>

			{#if characterRank}
				<div class="grid grid-cols-5 gap-2 py-2">
					{#each Object.keys(characterRank) as character (character)}
						{const id = $derived(Number(character))}
						{const icon = $derived(assets.characters[id].icon)}
						{const name = $derived(GbpCharacter[id])}
						{const rank = $derived(characterRank[id].rank)}
						<div
							class="flex items-center justify-between gap-x-2 gap-y-1 card border border-surface-300-700 bg-surface-50-950/25 px-3 py-2 max-xl:flex-col"
							title="{name} - Rank {rank}"
						>
							<enhanced:img src={icon} alt={name} class="size-8 sm:size-12" />
							<span class="text-xl font-bold">
								{rank}
							</span>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="p-4">
			<h4
				id="band-rating"
				class={[
					"scroll-mt-54 text-center h4 lg:scroll-mt-4",
					bandRating && "pb-2",
				]}
			>
				Band Rating
				{#if !bandRating}
					<span class="badge preset-tonal align-middle font-normal">
						hidden
					</span>
				{/if}
			</h4>

			{#if bandRating}
				<div class="grid grid-cols-2 gap-2 py-2 sm:grid-cols-3">
					{#each Object.keys(bandRating) as band (band)}
						{const id = $derived(Number(band))}
						{const logo = $derived(assets.bands[id].logo)}
						{const name = $derived(GbpBand[id])}
						{const { level, rank, score } = $derived(bandRating[id])}
						<div
							class="flex flex-col items-center card border border-surface-300-700 bg-surface-50-950/25 px-4 py-2"
							title="{name} - {rank.toUpperCase()}{level} / {score.toLocaleString()}"
						>
							<enhanced:img src={logo} alt={name} />
							<div class="-mb-1 inline-flex items-end gap-0.5">
								<span class="text-lg font-bold">{rank.toUpperCase()}</span>
								<span class="font-medium">{level}</span>
							</div>
							<span class="text-sm font-medium">
								{score.toLocaleString()}
							</span>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="p-4">
			<h4
				id="high-score-rating"
				class={[
					"scroll-mt-54 text-center h4 lg:scroll-mt-4",
					highScoreRating && "pb-2",
				]}
			>
				High Score Rating
				{#if !highScoreRating}
					<span class="badge preset-tonal align-middle font-normal">
						hidden
					</span>
				{/if}
			</h4>

			{#if highScoreRating}
				<div class="grid grid-cols-2 gap-2 py-2 sm:grid-cols-3">
					{#each highScoreRating as [id, rating] (id)}
						{const logo = $derived(assets.bands[id]?.logo)}
						{const name = $derived(GbpBand[id] ?? "Other")}
						<div
							class="flex flex-col items-center justify-center card border border-surface-300-700 bg-surface-50-950/25 px-4 py-2"
							title="{name} - {rating.toLocaleString()}"
						>
							{#if logo}
								<enhanced:img src={logo} alt={name} />
							{:else}
								<p class="text-4xl font-semibold opacity-80 sm:text-5xl">
									{name}
								</p>
							{/if}

							<span class="font-medium">
								{rating.toLocaleString()}
							</span>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="p-4">
			<h4 id="music-clear" class="scroll-mt-54 text-center h4 lg:scroll-mt-4">
				Music Clear
				{#if !musicClear}
					<span class="badge preset-tonal align-middle font-normal">
						hidden
					</span>
				{/if}
			</h4>

			{#if musicClear}
				<div class="grid gap-2 divide-y divide-surface-500/25 p-2 sm:px-4">
					{#each Object.entries(musicClear) as [kind, { hidden, ...values }] (kind)}
						<div class="flex flex-col items-center py-2">
							<h5 class="pb-2 text-center h5">
								{startCase(kind)}
								{#if hidden}
									<span class="badge preset-tonal align-middle font-normal">
										hidden
									</span>
								{/if}
							</h5>

							{#if !hidden}
								<div class="flex w-full flex-wrap justify-center gap-1">
									{#each Object.entries(values) as [difficulty, value] (difficulty)}
										<div
											class="flex min-w-24 flex-col items-center justify-center card border border-surface-300-700 bg-surface-50-950/25 px-3 py-2 sm:flex-1"
											title="{difficulty} - {value}"
										>
											<span class="capitalize">{difficulty}</span>
											<span class="text-xl font-bold">{value} </span>
										</div>
									{/each}
								</div>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="p-4">
			<h4
				id="stage-challenge"
				class={[
					"scroll-mt-54 text-center h4 lg:scroll-mt-4",
					stageChallenge && "pb-2",
				]}
			>
				Stage Challenges
				{#if !stageChallenge}
					<span class="badge preset-tonal align-middle font-normal">
						hidden
					</span>
				{/if}
			</h4>

			{#if stageChallenge}
				<div class="grid grid-cols-2 gap-2 py-2 sm:grid-cols-3">
					{#each Object.keys(assets.stageChallenges) as id (id)}
						{const logo = $derived(assets.stageChallenges[Number(id)])}
						{const stars = $derived(stageChallenge[Number(id)] ?? 0)}
						<div
							class="flex items-center gap-x-2 card border border-surface-300-700 bg-surface-50-950/25 px-4 py-2 max-sm:flex-col"
							title="#{id} - {stars}"
						>
							<enhanced:img src={logo} alt={id} />
							<span class="text-xl font-bold">
								{stars}
							</span>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</article>
</div>
