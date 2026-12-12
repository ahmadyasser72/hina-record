<script lang="ts">
	import ChevronRightIcon from "@iconify-svelte/pixelarticons/chevron-right";
	import ClockIcon from "@iconify-svelte/pixelarticons/clock";
	import CollapseIcon from "@iconify-svelte/pixelarticons/collapse";
	import DeleteIcon from "@iconify-svelte/pixelarticons/delete";
	import IconCategoryIcon from "@iconify-svelte/pixelarticons/icon-category";
	import LoaderIcon from "@iconify-svelte/pixelarticons/loader";
	import SearchIcon from "@iconify-svelte/pixelarticons/search";
	import { Collapsible, Popover } from "@skeletonlabs/skeleton-svelte";
	import { capitalize, isEmptyObject, omit, startCase } from "es-toolkit";
	import { Debounced, watch } from "runed";
	import { untrack } from "svelte";
	import { MediaQuery } from "svelte/reactivity";
	import { WindowMasonry } from "virtua/svelte";

	import * as gifs from "#lib/assets/gifs/index.ts";
	import * as assets from "#lib/bang-dream.ts";
	import * as BangDream from "#lib/components/bang-dream/index.ts";
	import { dateFormat } from "#lib/date.ts";
	import {
		GbpBand,
		GbpCharacter,
		MusicClearKind,
		MusicDifficulty,
	} from "@hina-record/shared/db/types";
	import { stripFormat } from "@hina-record/shared/format";

	import type { PageProps } from "./$types";
	import { getProfiles, getLimits } from "./query.remote";
	import RangeSliderPopover from "./range-slider-popover.svelte";
	import RangeSlider from "./range-slider.svelte";

	let { data }: PageProps = $props();
	const { now } = $derived(data);

	const isLarge = new MediaQuery("width >= 64rem");
	const isExtraLarge = new MediaQuery("width >= 80rem");

	let search = $state("");

	let playerLevel = $state({ min: 1, max: 400 });
	let bandLevels = $state<Record<string, { min: number; max: number }>>({});
	let characterLevels = $state<Record<string, { min: number; max: number }>>(
		{},
	);

	let bandRatings = $state<Record<string, { min: number; max: number }>>({});
	let musicRatings = $state<Record<string, { min: number; max: number }>>({});

	type MusicClearFilters = Record<
		MusicClearKind,
		Record<MusicDifficulty, { min: number; max: number }>
	>;

	let musicClearFilters = $state<MusicClearFilters>(
		Object.fromEntries(
			MusicClearKind.map((kind) => [
				kind,
				Object.fromEntries(
					MusicDifficulty.map((difficulty) => [
						difficulty,
						{ min: 0, max: 1000 },
					]),
				),
			]),
		) as MusicClearFilters,
	);

	const filters = new Debounced(
		() => ({
			query: search || undefined,
			playerLevel:
				playerLevel.min > 1 || playerLevel.max < 400 ? playerLevel : undefined,
			bandLevels: isEmptyObject(bandLevels) ? undefined : bandLevels,
			characterLevels: isEmptyObject(characterLevels)
				? undefined
				: characterLevels,
			bandRatings: isEmptyObject(bandRatings) ? undefined : bandRatings,
			musicRatings: isEmptyObject(musicRatings) ? undefined : musicRatings,
			musicClearKinds: Object.entries(musicClearFilters).reduce(
				(acc, [kind, difficulties]) => {
					const hasNonDefault = Object.values(difficulties).some(
						(range) => range.min > 0 || range.max < 1000,
					);

					if (hasNonDefault) acc[kind] = difficulties;

					return acc;
				},
				{} as Record<string, Record<string, { min: number; max: number }>>,
			),
		}),
		676,
	);

	let profilesData = $state.raw(untrack(() => getProfiles(filters.current)));
	watch(
		() => filters.current,
		(filters) => {
			if (profilesData.loading) return;
			profilesData = getProfiles(filters);
		},
	);

	const profiles = $derived(profilesData.then(({ profiles }) => profiles));
	const profileCount = $derived(profilesData.then(({ count }) => count));
	const limits = $derived(
		getLimits().ready
			? getLimits().current!
			: {
					cleared: {
						easy: 1000,
						normal: 1000,
						hard: 1000,
						expert: 1000,
						special: 150,
					},
					fullCombo: {
						easy: 1000,
						normal: 1000,
						hard: 1000,
						expert: 1000,
						special: 150,
					},
					allPerfect: {
						easy: 1000,
						normal: 1000,
						hard: 1000,
						expert: 1000,
						special: 150,
					},
					bandRatings: Object.fromEntries(
						[1, 2, 3, 4, 5, 18, 21, 45].map((id) => [id, 1000]),
					),
					musicRatings: Object.fromEntries(
						[1, 2, 3, 4, 5, 18, 21, 45].map((id) => [id, 1000]),
					),
					bandRatingsTotal: 1000,
					musicRatingsTotal: 1000,
				},
	);

	const hasActiveFilters = $derived.by(() => {
		const baseActive =
			playerLevel.min > 1 ||
			playerLevel.max < 400 ||
			!isEmptyObject(bandLevels) ||
			!isEmptyObject(characterLevels) ||
			!isEmptyObject(bandRatings) ||
			!isEmptyObject(musicRatings);
		if (baseActive) return true;

		return Object.entries(musicClearFilters).some(([kind, difficulties]) =>
			Object.entries(difficulties).some(([diff, range]) => {
				const max = limits[kind as MusicClearKind][diff as MusicDifficulty];
				return range.min > 0 || range.max < max;
			}),
		);
	});

	const bands = [1, 2, 3, 4, 5, 18, 21, 45] as const;
	const characters = Array.from({ length: 40 }, (_, i) => i + 1);
</script>

<div class="flex min-h-full flex-col gap-4">
	<Popover>
		<Popover.Anchor
			class="sticky top-2 z-10 place-self-center rounded-container border border-surface-300-700 bg-surface-50-950/20 p-2 backdrop-blur-xs"
		>
			<div class="flex flex-col gap-2">
				<div class="field-group grid-cols-[auto_1fr_auto]">
					<label class="label label-text preset-tonal-brand" for="search">
						<SearchIcon class="size-4" />
					</label>
					<input
						class="input"
						type="search"
						name="search"
						id="search"
						placeholder="Search..."
						bind:value={search}
					/>

					<Popover.Trigger
						class={[
							"btn",
							hasActiveFilters
								? "preset-filled-brand"
								: "preset-outlined-surface-500",
						]}
					>
						<IconCategoryIcon class="size-4" />
					</Popover.Trigger>
				</div>

				<p class="text-center text-xs text-surface-600-400">
					{#await profileCount}
						searching...
					{:then count}
						{count} result{count !== 1 ? "s" : ""}
					{/await}
				</p>
			</div>
		</Popover.Anchor>

		<Popover.Positioner class="z-100">
			<Popover.Content
				class="relative grid max-h-128 w-96 gap-2 overflow-y-auto card border border-surface-300-700 bg-surface-50-950/80 p-4 backdrop-blur-xs"
			>
				<div class="mx-auto mb-2 w-4/5">
					<RangeSlider
						value={[playerLevel.min, playerLevel.max]}
						onValueChange={([min, max]) => {
							playerLevel = { min, max };
						}}
						min={1}
						max={400}
						label="Player Level"
					/>
				</div>

				<Collapsible>
					<Collapsible.Trigger
						class="flex items-center gap-1 hover:text-surface-800-200"
					>
						<p class="font-medium">Band Rank</p>
						<CollapseIcon class="size-4" />
						<button
							class="btn-icon hover:text-error-700-300"
							onclick={(e) => {
								e.stopPropagation();
								bandLevels = {};
							}}
						>
							<DeleteIcon class="size-4" />
						</button>
					</Collapsible.Trigger>
					<Collapsible.Content class="flex flex-wrap justify-center gap-1">
						{#each bands as id}
							{const name = $derived(GbpBand[id])}
							{const Icon = $derived(assets.bands[id].icon)}
							{const level = $derived(bandLevels[id] ?? { min: 1, max: 50 })}

							<RangeSliderPopover
								value={[level.min, level.max]}
								onValueChange={([min, max]) => {
									if (min === 1 && max === 50) {
										bandLevels = omit(bandLevels, [id.toString()]);
									} else {
										bandLevels[id] = { min, max };
									}
								}}
								min={1}
								max={50}
								label={name}
								triggerClass={[
									"btn-icon btn-icon-xl",
									bandLevels[id]
										? "preset-filled-brand"
										: "preset-outlined-surface-500",
								]}
								triggerTitle={name}
							>
								{#snippet children()}
									<Icon class="size-elem-xl" />
								{/snippet}
							</RangeSliderPopover>
						{/each}
					</Collapsible.Content>
				</Collapsible>

				<Collapsible>
					<Collapsible.Trigger
						class="flex items-center gap-1 hover:text-surface-800-200"
					>
						<p class="font-medium">Character Rank</p>
						<CollapseIcon class="size-4" />
						<button
							class="btn-icon hover:text-error-700-300"
							onclick={(e) => {
								e.stopPropagation();
								characterLevels = {};
							}}
						>
							<DeleteIcon class="size-4" />
						</button>
					</Collapsible.Trigger>
					<Collapsible.Content class="flex flex-wrap justify-center gap-1">
						{#each characters as id}
							{const name = $derived(GbpCharacter[id])}
							{const Icon = $derived(assets.characters[id].icon)}
							{const level = $derived(
								characterLevels[id] ?? { min: 1, max: 50 },
							)}

							<RangeSliderPopover
								value={[level.min, level.max]}
								onValueChange={([min, max]) => {
									if (min === 1 && max === 50) {
										characterLevels = omit(characterLevels, [id.toString()]);
									} else {
										characterLevels[id] = { min, max };
									}
								}}
								min={1}
								max={50}
								label={name}
								triggerClass={[
									"btn-icon btn-icon-xl",
									characterLevels[id]
										? "preset-filled-brand"
										: "preset-outlined-surface-500",
								]}
								triggerTitle={name}
							>
								{#snippet children()}
									<enhanced:img src={Icon} alt={name} class="size-elem-xl" />
								{/snippet}
							</RangeSliderPopover>
						{/each}
					</Collapsible.Content>
				</Collapsible>

				<Collapsible>
					{let mode = $state<"total" | "individual">("total")}
					<Collapsible.Trigger
						class="flex items-center gap-1 hover:text-surface-800-200"
					>
						<p class="font-medium">Band Rating</p>
						<CollapseIcon class="size-4" />
						<button
							class="btn-icon hover:text-error-700-300"
							onclick={(e) => {
								e.stopPropagation();
								bandRatings = {};
							}}
						>
							<DeleteIcon class="size-4" />
						</button>
					</Collapsible.Trigger>
					<Collapsible.Content class="flex w-full flex-col gap-2">
						<div class="field-group flex justify-center">
							<button
								class={[
									"btn capitalize btn-sm",
									mode === "total"
										? "preset-tonal-brand"
										: "preset-outlined-surface-500",
								]}
								onclick={() => {
									mode = "total";
									bandRatings = {};
								}}
							>
								Total
							</button>
							<button
								class={[
									"btn capitalize btn-sm",
									mode === "individual"
										? "preset-tonal-brand"
										: "preset-outlined-surface-500",
								]}
								onclick={() => {
									mode = "individual";
									bandRatings = {};
								}}
							>
								Individual
							</button>
						</div>

						{#if mode === "total"}
							{const totalBandRating = $derived(
								bandRatings["total"] ?? {
									min: 0,
									max: limits.bandRatingsTotal,
								},
							)}
							<div class="mx-auto mb-2 w-4/5">
								<RangeSlider
									value={[totalBandRating.min, totalBandRating.max]}
									onValueChange={([min, max]) => {
										if (min === 0 && max === limits.bandRatingsTotal) {
											bandRatings = omit(bandRatings, ["total"]);
										} else {
											bandRatings["total"] = { min, max };
										}
									}}
									min={0}
									max={limits.bandRatingsTotal}
									label="Total Band Rating"
								/>
							</div>
						{:else}
							<div class="flex flex-wrap justify-center gap-1">
								{#each bands as id}
									{const name = $derived(GbpBand[id])}
									{const Icon = $derived(assets.bands[id].icon)}
									{const rating = $derived(
										bandRatings[id] ?? {
											min: 0,
											max: limits.bandRatings[id],
										},
									)}

									<RangeSliderPopover
										value={[rating.min, rating.max]}
										onValueChange={([min, max]) => {
											const maxRating = limits.bandRatings[id];
											if (min === 0 && max === maxRating) {
												bandRatings = omit(bandRatings, [id.toString()]);
											} else {
												bandRatings[id] = { min, max };
											}
										}}
										min={0}
										max={limits.bandRatings[id]}
										label={name}
										triggerClass={[
											"btn-icon btn-icon-xl",
											bandRatings[id]
												? "preset-filled-brand"
												: "preset-outlined-surface-500",
										]}
										triggerTitle={name}
									>
										{#snippet children()}
											<Icon class="size-elem-xl" />
										{/snippet}
									</RangeSliderPopover>
								{/each}
							</div>
						{/if}
					</Collapsible.Content>
				</Collapsible>

				<Collapsible>
					{let mode = $state<"total" | "individual">("total")}
					<Collapsible.Trigger
						class="flex items-center gap-1 hover:text-surface-800-200"
					>
						<p class="font-medium">Music Rating</p>
						<CollapseIcon class="size-4" />
						<button
							class="btn-icon hover:text-error-700-300"
							onclick={(e) => {
								e.stopPropagation();
								musicRatings = {};
							}}
						>
							<DeleteIcon class="size-4" />
						</button>
					</Collapsible.Trigger>
					<Collapsible.Content class="flex w-full flex-col gap-2">
						<div class="field-group flex justify-center">
							<button
								class={[
									"btn capitalize btn-sm",
									mode === "total"
										? "preset-tonal-brand"
										: "preset-outlined-surface-500",
								]}
								onclick={() => {
									mode = "total";
									musicRatings = {};
								}}
							>
								Total
							</button>
							<button
								class={[
									"btn capitalize btn-sm",
									mode === "individual"
										? "preset-tonal-brand"
										: "preset-outlined-surface-500",
								]}
								onclick={() => {
									mode = "individual";
									musicRatings = {};
								}}
							>
								Individual
							</button>
						</div>

						{#if mode === "total"}
							{const totalMusicRating = $derived(
								musicRatings["total"] ?? {
									min: 0,
									max: limits.musicRatingsTotal,
								},
							)}
							<div class="mx-auto mb-2 w-4/5">
								<RangeSlider
									value={[totalMusicRating.min, totalMusicRating.max]}
									onValueChange={([min, max]) => {
										if (min === 0 && max === limits.musicRatingsTotal) {
											musicRatings = omit(musicRatings, ["total"]);
										} else {
											musicRatings["total"] = { min, max };
										}
									}}
									min={0}
									max={limits.musicRatingsTotal}
									label="Total Music Rating"
								/>
							</div>
						{:else}
							<div class="flex flex-wrap justify-center gap-1">
								{#each bands as id}
									{const name = $derived(GbpBand[id])}
									{const Icon = $derived(assets.bands[id].icon)}
									{const rating = $derived(
										musicRatings[id] ?? {
											min: 0,
											max: limits.musicRatings[id],
										},
									)}

									<RangeSliderPopover
										value={[rating.min, rating.max]}
										onValueChange={([min, max]) => {
											const maxRating = limits.musicRatings[id];
											if (min === 0 && max === maxRating) {
												musicRatings = omit(musicRatings, [id.toString()]);
											} else {
												musicRatings[id] = { min, max };
											}
										}}
										min={0}
										max={limits.musicRatings[id]}
										label={name}
										triggerClass={[
											"btn-icon btn-icon-xl",
											musicRatings[id]
												? "preset-filled-brand"
												: "preset-outlined-surface-500",
										]}
										triggerTitle={name}
									>
										{#snippet children()}
											<Icon class="size-elem-xl" />
										{/snippet}
									</RangeSliderPopover>
								{/each}
							</div>
						{/if}
					</Collapsible.Content>
				</Collapsible>

				<Collapsible>
					<Collapsible.Trigger
						class="flex items-center gap-1 hover:text-surface-800-200"
					>
						<p class="font-medium">Music Clear</p>
						<CollapseIcon class="size-4" />
						<button
							class="btn-icon hover:text-error-700-300"
							onclick={(e) => {
								e.stopPropagation();
								musicClearFilters = Object.fromEntries(
									MusicClearKind.map((kind) => [
										kind,
										Object.fromEntries(
											MusicDifficulty.map((difficulty) => [
												difficulty,
												{ min: 0, max: 1000 },
											]),
										),
									]),
								) as MusicClearFilters;
							}}
						>
							<DeleteIcon class="size-4" />
						</button>
					</Collapsible.Trigger>
					<Collapsible.Content class="flex w-full flex-col gap-2">
						{#each MusicClearKind as kind}
							<div class="flex flex-col gap-1">
								<p class="text-center text-sm font-semibold">
									{startCase(kind)}
								</p>
								<div class="flex flex-wrap justify-center gap-1">
									{#each MusicDifficulty as difficulty}
										{const range = $derived(
											musicClearFilters[kind][difficulty],
										)}
										{const max = $derived(limits[kind][difficulty])}

										<RangeSliderPopover
											value={[range.min, range.max]}
											onValueChange={([min, max]) => {
												musicClearFilters[kind][difficulty] = { min, max };
											}}
											min={0}
											{max}
											label="{startCase(kind)} / {capitalize(difficulty)}"
											triggerClass={[
												"btn capitalize btn-sm",
												range.min > 0 || range.max < max
													? "preset-filled-brand"
													: "preset-outlined-surface-500",
											]}
										>
											{#snippet children()}
												{difficulty}
											{/snippet}
										</RangeSliderPopover>
									{/each}
								</div>
							</div>
						{/each}
					</Collapsible.Content>
				</Collapsible>
			</Popover.Content>
		</Popover.Positioner>
	</Popover>

	{#await profiles}
		<div class="grid flex-1 place-items-center opacity-80">
			<div class="relative mx-auto">
				<img
					src={gifs.daily.loader}
					alt="loader gif"
					class="size-48 rounded-full object-cover p-1"
				/>

				<div
					class="absolute inset-0 grid place-items-center rounded-full bg-surface-50-950/40 backdrop-blur-xs"
				>
					<LoaderIcon class="size-20 animate-spin" />
				</div>
			</div>
		</div>
	{:then profiles}
		<WindowMasonry
			data={profiles}
			lanes={isExtraLarge.current ? 4 : isLarge.current ? 3 : 2}
			getKey={({ id }) => id}
			gap={isLarge.current ? 8 : 4}
		>
			{#snippet children({ data, timestamp, avatar })}
				<button
					class="h-max w-full divide-y divide-surface-500/50 card border border-surface-200-800 bg-surface-50-950/20"
				>
					<header
						class="flex items-center gap-x-3 px-2 py-1.5 sm:py-2 md:gap-x-4"
					>
						{#if avatar}
							<BangDream.Card
								class="shrink-0 max-md:-mx-2 max-md:-my-2 max-md:scale-75"
								data={avatar}
							/>
						{/if}

						<div class="flex flex-1 flex-col items-start gap-0.5 lg:gap-1">
							<span
								class="line-clamp-1 text-xs font-medium sm:text-sm md:text-base"
								>{stripFormat(data.userName) || data.userName}</span
							>

							{const introduction = $derived(stripFormat(data.introduction))}
							{#if introduction}
								<span class="text-start text-[10px] font-light sm:text-sm"
									>{introduction}</span
								>
							{/if}
						</div>
					</header>

					{const instant = $derived(new Date(timestamp).toTemporalInstant())}
					<div class="flex items-center gap-4 px-2 py-1.5 sm:py-2">
						<div class="flex flex-1 flex-wrap gap-x-0.5 gap-y-1">
							<span
								class={[
									"badge font-normal",
									Temporal.Instant.compare(
										now.subtract({ hours: 24 * 7 }),
										instant,
									) < 0
										? "preset-tonal-brand"
										: "preset-outlined-surface-500",
								]}
							>
								<ClockIcon />

								{dateFormat(instant)}
							</span>
						</div>

						<ChevronRightIcon class="size-4" />
					</div>
				</button>
			{/snippet}
		</WindowMasonry>
	{/await}
</div>
