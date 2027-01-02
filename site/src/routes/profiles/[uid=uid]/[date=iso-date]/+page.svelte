<script lang="ts">
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import ArrowRightIcon from "@iconify-svelte/pixelarticons/arrow-right";
	import ChevronDownIcon from "@iconify-svelte/pixelarticons/chevron-down";
	import ClockIcon from "@iconify-svelte/pixelarticons/clock";
	import CrownIcon from "@iconify-svelte/pixelarticons/crown";
	import ExpandIcon from "@iconify-svelte/pixelarticons/expand";
	import EyeIcon from "@iconify-svelte/pixelarticons/eye";
	import HashIcon from "@iconify-svelte/pixelarticons/hash";
	import PencilIcon from "@iconify-svelte/pixelarticons/pencil";
	import { useCollapsible } from "@skeletonlabs/skeleton-svelte";
	import { isEqual, startCase, sumBy, zip } from "es-toolkit";
	import { onMount, tick } from "svelte";

	import * as assets from "#lib/bang-dream.ts";
	import * as BangDream from "#lib/components/bang-dream/index.ts";
	import { dateFormat, toIsoDate } from "#lib/date.ts";
	import {
		GbpBand,
		GbpBandByCharacter,
		GbpCharacter,
		MusicClearKind,
		MusicDifficulty,
	} from "@hina-record/shared/db/types";
	import { stripFormat } from "@hina-record/shared/format";
	import type { UserProfile } from "@hina-record/shared/gbp/gen/profile_pb";
	import type {
		TrackerProfileBandMember,
		MasterSituationParameterFloat,
	} from "@hina-record/shared/gbp/gen/tracker_profile_pb";
	import { isExist, nonEmpty } from "@hina-record/shared/helpers";

	import type { PageProps } from "./$types";
	import { getAvatar } from "./avatar";

	let { data }: PageProps = $props();
	const { profile, areaItemsMap, situationsMap, skillsMap } = $derived(data);
	const { previous, next } = $derived(profile);

	const get = (data?: UserProfile) => ({
		avatar: getAvatar(data?.userProfileSituation, situationsMap),

		bandRank: nonEmpty(data?.bandRankMap?.entries),
		characterRank: nonEmpty(data?.userCharacterRankMap?.entries),
		bandRating: nonEmpty(data?.userDeckTotalRatingMap?.entries),

		highScoreRating: (() => {
			if (!data?.userHighScoreRating) return;

			const {
				$typeName: _,
				$unknown: __,
				...musics
			} = data.userHighScoreRating;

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
			if (!isExist(data?.userMusicClearInfoMap?.entries)) return;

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
				} = data.userMusicClearInfoMap.entries[difficulty];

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

		stageChallenge: data?.stageChallengeAchievementConditionsMap?.entries,
	});

	const values = $derived(get(profile.data));
	const beforePreviousValues = $derived(get(previous?.previous?.data));
	const previousValues = $derived(get(previous?.data));
	const nextValues = $derived(get(next?.data));

	type Profile = Pick<typeof profile, "data">;
	const getChanges = (
		from: Profile | null,
		fromValues: typeof values,
		to: Profile = profile,
		toValues: typeof values = values,
	) => {
		if (!from) return [];

		const changes = [] as string[];

		if (to.data.userName !== from.data.userName) changes.push("Username");
		if (to.data.rank !== from.data.rank) changes.push("Rank");
		if (to.data.introduction !== from.data.introduction)
			changes.push("Introduction");
		if (
			!isEqual(to.data.mainUserDeck, from.data.mainUserDeck) ||
			!isEqual(to.data.mainDeckUserSituations, from.data.mainDeckUserSituations)
		)
			changes.push("Deck");

		for (const [[key, newValue], oldValue] of zip(
			Object.entries(toValues),
			Object.values(fromValues),
		)) {
			if (!isEqual(newValue, oldValue)) changes.push(startCase(key));
		}

		return changes;
	};

	const changes = $derived(getChanges(previous, previousValues));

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

	const collapsibleId = $props.id();
	const collapsible = useCollapsible({ id: collapsibleId, defaultOpen: false });
</script>

{#snippet profileCard(
	profile: Pick<typeof data.profile, "id" | "data" | "timestamp">,
	avatar: (typeof values)["avatar"],
	changes: string[],
	main = false,
)}
	<div
		class={[
			"flex flex-col gap-2 card border border-surface-200-800 px-2 py-1.5 backdrop-blur-xs sm:py-2",
			main ? "bg-surface-50-950/50" : "bg-surface-50-950/34",
		]}
		style:view-transition-name="profile-card-{profile.id}"
	>
		<div class="mx-auto flex flex-wrap-reverse justify-center gap-0.5">
			{#if main}
				<span class="badge preset-filled-brand font-normal">
					<HashIcon />
					{data.uid}
				</span>
			{/if}

			<span class="badge preset-filled-brand font-normal">
				<CrownIcon />
				{profile.data.rank}
			</span>

			<span
				class={[
					"badge font-normal",
					main ? "preset-tonal-brand" : "preset-outlined-surface-500",
				]}
			>
				<ClockIcon />

				{dateFormat(profile.timestamp.toZonedDateTimeISO("UTC"))}
			</span>
		</div>

		<header class="flex w-full items-center gap-x-3 md:gap-x-4">
			{#if avatar}
				<BangDream.Card
					class="shrink-0 max-md:-mx-2 max-md:-my-2 max-md:scale-75"
					data={avatar}
				/>
			{/if}

			<div class="flex flex-1 flex-col items-start">
				<span
					class="line-clamp-1 text-xs font-medium sm:text-sm md:text-base"
					title={profile.data.userName}
				>
					{stripFormat(profile.data.userName)}
				</span>

				{const introduction = $derived(stripFormat(profile.data.introduction))}
				{#if introduction}
					<span
						class="text-start text-[10px] font-light wrap-anywhere sm:text-sm"
						title={profile.data.introduction}
					>
						{introduction}
					</span>
				{/if}

				{#if changes.length > 0}
					<div class="flex flex-wrap gap-x-0.5 gap-y-1">
						{#each changes as change}
							<span class="badge preset-tonal-brand font-normal">
								<PencilIcon />
								{change}
							</span>
						{/each}
					</div>
				{/if}
			</div>

			{#if main}
				<button
					onclick={() => {
						if (!document.startViewTransition) {
							collapsible().setOpen(!collapsible().open);
							return;
						}

						document.startViewTransition(async () => {
							collapsible().setOpen(!collapsible().open);
							await tick();
						});
					}}
					class="btn-icon preset-tonal btn-lg"
					disabled={!data.profile.previous && !data.profile.next}
				>
					<ExpandIcon />
				</button>
			{:else}
				{const date = $derived(toIsoDate(profile.timestamp))}
				<a
					class="btn-icon preset-filled-brand btn-lg"
					href={resolve("/profiles/[uid=uid]/[date=iso-date]", {
						uid: data.uid,
						date,
					})}
					data-sveltekit-reset="false"
				>
					<EyeIcon />
				</a>
			{/if}
		</header>

		{#if profile.data.mainDeckUserSituations?.entries.length}
			{const areaItems = $derived(
				profile.data.enabledUserAreaItems?.entries
					.map(({ areaItemId }) => areaItemsMap[`$.entries.${areaItemId}`][0])
					.sort(
						(a, b) =>
							a.targetBandIds.length - b.targetBandIds.length ||
							a.targetBandIds[0] - b.targetBandIds[0],
					) ?? [],
			)}

			<BangDream.Band
				portalled
				band={{
					$typeName: "TrackerProfileBand",
					name: profile.data.mainUserDeck?.deckName ?? "Band",
					areaItems: areaItems,
					members: profile.data.mainDeckUserSituations!.entries.map(
						(value): TrackerProfileBandMember => {
							const [situation] =
								situationsMap[`$.entries.${value.situationId}`];
							const { name: skillName, ...skill } =
								skillsMap[`${value.situationId}:${value.skillLevel}`];

							const bandId =
								GbpBandByCharacter[situation.characterId as GbpCharacter];
							const areaItemsMultiplier = {
								$typeName: "MasterSituationParameterFloat",
								performance: 100,
								technique: 100,
								visual: 100,
							} satisfies MasterSituationParameterFloat;
							for (const areaItem of areaItems) {
								if (
									areaItem.targetBandIds.includes(bandId) &&
									areaItem.targetAttributes.includes(situation.attribute)
								) {
									if (areaItem.performance)
										areaItemsMultiplier.performance += areaItem.performance;
									if (areaItem.technique)
										areaItemsMultiplier.technique += areaItem.technique;
									if (areaItem.visual)
										areaItemsMultiplier.visual += areaItem.visual;
								}
							}

							return {
								$typeName: "TrackerProfileBandMember",
								value,
								power: situation.parameterMap[value.level],
								skill,
								skillName,
								characterId: situation.characterId,
								bandId,
								rarity: situation.rarity,
								attribute: situation.attribute,
								prefix: situation.prefix,
								resourceSetName: situation.resourceSetName,

								eventPointBonus: 0,
								powerBonus: {
									$typeName: "TrackerProfileBandMemberBonus",
									card: {
										$typeName: "MasterSituationParameterFloat",
										performance: value.userAppendParameter?.performance ?? 0,
										technique: value.userAppendParameter?.technique ?? 0,
										visual: value.userAppendParameter?.visual ?? 0,
									},
									potential: {
										$typeName: "MasterSituationParameterFloat",
										performance:
											value.userAppendParameter
												?.characterPotentialPerformance ?? 0,
										technique:
											value.userAppendParameter?.characterPotentialTechnique ??
											0,
										visual:
											value.userAppendParameter?.characterPotentialVisual ?? 0,
									},
									mission: {
										$typeName: "MasterSituationParameterFloat",
										performance:
											value.userAppendParameter?.characterBonusPerformance ?? 0,
										technique:
											value.userAppendParameter?.characterBonusTechnique ?? 0,
										visual:
											value.userAppendParameter?.characterBonusVisual ?? 0,
									},

									areaItemsMultiplier,
									event: {
										$typeName: "MasterSituationParameterFloat",
										technique: 0,
										performance: 0,
										visual: 0,
									},
								},
							};
						},
					),
				}}
			/>
		{/if}
	</div>
{/snippet}

<div
	class="mx-auto grid w-full max-w-5xl grid-cols-1 gap-2 lg:grid-cols-[1fr_auto]"
>
	<aside
		class="top-2 z-10 mx-auto flex h-max w-full flex-col gap-0.5 lg:sticky lg:order-2 lg:w-96"
	>
		{#if previous}
			{const changes = $derived(
				getChanges(
					previous.previous,
					beforePreviousValues,
					previous,
					previousValues,
				),
			)}

			{#if collapsible().open}
				{@render profileCard(previous, previousValues.avatar, changes)}

				<ChevronDownIcon class="mx-auto size-6 text-surface-200" />
			{/if}
		{/if}

		{@render profileCard(profile, values.avatar, changes, true)}

		{#if next}
			{const changes = $derived(getChanges(next, nextValues))}
			{#if collapsible().open}
				<ChevronDownIcon class="mx-auto size-6 text-surface-200" />

				{@render profileCard(next, nextValues.avatar, changes)}
			{/if}
		{/if}
	</aside>

	<article
		class="grid divide-y divide-surface-500/50 card border border-surface-300-700 bg-surface-50-950/50 p-2"
	>
		<div class="p-4">
			<h4
				id="band-rank"
				class={[
					"scroll-mt-60 text-center h4 lg:scroll-mt-4",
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
						{const previousRank = $derived(previousValues.bandRank?.[id])}
						{const changed = $derived(
							previousRank !== undefined && rank !== previousRank,
						)}
						<div
							class="relative flex items-center gap-x-2 card border border-surface-300-700 bg-surface-50-950/25 px-4 py-2 max-sm:flex-col"
							title="{name} - Rank {rank}"
						>
							<enhanced:img src={logo} alt={name} />
							<span class="text-xl font-bold">
								{rank}
							</span>

							{#if changed}
								{const delta = $derived(rank - previousRank!)}
								<span
									class="absolute right-0.5 bottom-1 z-5 badge preset-filled-tertiary-400-600"
								>
									+{delta}
								</span>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="p-4">
			<h4
				id="character-rank"
				class={[
					"scroll-mt-60 text-center h4 lg:scroll-mt-4",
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
				<div class="grid grid-cols-5 gap-x-1 gap-y-1.5 py-2">
					{#each Object.keys(characterRank) as character (character)}
						{const id = $derived(Number(character))}
						{const icon = $derived(assets.characters[id].icon)}
						{const name = $derived(GbpCharacter[id])}
						{const rank = $derived(characterRank[id].rank)}
						{const previousRank = $derived(
							previousValues.characterRank?.[id].rank,
						)}
						{const changed = $derived(
							previousRank !== undefined && rank !== previousRank,
						)}
						<div
							class="relative flex items-center justify-between gap-x-1 gap-y-0.5 card border border-surface-300-700 bg-surface-50-950/25 px-3 py-2 max-xl:flex-col"
							title="{name} - Rank {rank}"
						>
							<enhanced:img src={icon} alt={name} class="size-8 sm:size-12" />
							<span class="text-xl font-bold">
								{rank}
							</span>

							{#if changed}
								{const delta = $derived(rank - previousRank!)}
								<span
									class="absolute right-0.5 bottom-1 z-5 badge preset-filled-tertiary-400-600"
								>
									+{delta}
								</span>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="p-4">
			<h4
				id="band-rating"
				class={[
					"scroll-mt-60 text-center h4 lg:scroll-mt-4",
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
						{const oldValue = $derived(previousValues?.bandRating?.[id])}
						{const changed = $derived(
							oldValue?.score !== undefined && score !== oldValue.score,
						)}
						<div
							class="relative flex flex-col items-center card border border-surface-300-700 bg-surface-50-950/25 px-4 py-2"
							title="{name} - {rank.toUpperCase()}{level} / {score.toLocaleString()}"
						>
							<enhanced:img src={logo} alt={name} />
							<div class="-mb-1 flex items-center gap-1">
								{#if
									changed &&
									(oldValue?.rank !== rank || oldValue?.level !== level)
								}
									<div class="inline-flex items-center gap-1">
										<div class="inline-flex items-end gap-0.5">
											<span class="text-lg font-bold">
												{oldValue!.rank.toUpperCase()}
											</span>
										</div>
										<ArrowRightIcon class="size-4" />
										<div class="inline-flex items-end gap-0.5">
											<span class="text-lg font-bold">
												{rank.toUpperCase()}
											</span>
											<span class="font-medium">{level}</span>
										</div>
									</div>
								{:else}
									<div class="inline-flex items-end gap-0.5">
										<span class="text-lg font-bold">{rank.toUpperCase()}</span>
										<span class="font-medium">{level}</span>
									</div>
								{/if}
							</div>
							<span class="text-sm font-medium">
								{score.toLocaleString()}
							</span>

							{#if changed}
								{const delta = $derived(score - oldValue!.score)}
								<span
									class="absolute right-0.5 bottom-0.5 z-5 badge preset-filled-tertiary-400-600"
								>
									+{delta.toLocaleString()}
								</span>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="p-4">
			<h4
				id="high-score-rating"
				class={[
					"scroll-mt-60 text-center h4 lg:scroll-mt-4",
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
					{#each highScoreRating as [id, rating], idx (id)}
						{const logo = $derived(assets.bands[id]?.logo)}
						{const name = $derived(GbpBand[id] ?? "Other")}
						{const previousRating = $derived(
							previousValues.highScoreRating?.[idx]?.[1],
						)}
						{const changed = $derived(
							previousRating !== undefined && rating !== previousRating,
						)}
						<div
							class="relative flex flex-col items-center justify-center card border border-surface-300-700 bg-surface-50-950/25 px-4 py-2"
							title="{name} - {rating.toLocaleString()}"
						>
							{#if logo}
								<enhanced:img src={logo} alt={name} />
							{:else}
								<p class="text-4xl font-semibold opacity-60 sm:text-5xl">
									{name}
								</p>
							{/if}

							<span class="font-medium">
								{rating.toLocaleString()}
							</span>

							{#if changed}
								{const delta = $derived(rating - previousRating!)}
								<span
									class="absolute right-0.5 bottom-1 z-5 badge preset-filled-tertiary-500"
								>
									+{delta}
								</span>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="p-4">
			<h4 id="music-clear" class="scroll-mt-60 text-center h4 lg:scroll-mt-4">
				Music Clear
				{#if !musicClear}
					<span class="badge preset-tonal align-middle font-normal">
						hidden
					</span>
				{/if}
			</h4>

			{#if musicClear}
				<div class="grid gap-2 divide-y divide-surface-500/25 p-2 sm:px-4">
					{#each
						Object.entries(musicClear) as [kind, { hidden, ...values }] (kind)
					}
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
									{#each
										Object.entries(values) as [difficulty, value] (difficulty)
									}
										{const previousValue = $derived(
											previousValues.musicClear?.[kind as MusicClearKind]?.[
												difficulty as MusicDifficulty
											],
										)}
										{const changed = $derived(
											previousValue !== undefined && value !== previousValue,
										)}
										<div
											class="relative flex min-w-24 flex-col items-center justify-center card border border-surface-300-700 bg-surface-50-950/25 px-3 py-2 sm:flex-1"
											title="{difficulty} - {value}"
										>
											<span class="capitalize">{difficulty}</span>
											<span class="text-xl font-bold">{value}</span>

											{#if changed}
												{const delta = $derived(value - previousValue!)}
												<span
													class="absolute right-0.5 bottom-1 z-5 badge preset-filled-tertiary-500"
												>
													+{delta}
												</span>
											{/if}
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
					"scroll-mt-60 text-center h4 lg:scroll-mt-4",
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
						{const previousStars = $derived(
							previousValues.stageChallenge
								? (previousValues.stageChallenge[Number(id)] ?? 0)
								: undefined,
						)}
						{const changed = $derived(
							previousStars !== undefined && stars !== previousStars,
						)}
						<div
							class="relative flex items-center gap-x-2 card border border-surface-300-700 bg-surface-50-950/25 px-4 py-2 max-sm:flex-col"
							title="#{id} - {stars}"
						>
							<enhanced:img src={logo} alt={id} />
							<span class="text-xl font-bold">
								{stars}
							</span>

							{#if changed}
								{const delta = $derived(stars - previousStars!)}
								<span
									class="absolute right-0.5 bottom-1 z-5 badge preset-filled-tertiary-500"
								>
									+{delta}
								</span>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</article>
</div>
