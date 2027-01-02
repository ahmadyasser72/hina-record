<script lang="ts">
	import { goto, snapshot } from "$app/navigation";
	import { resolve } from "$app/paths";
	import ChevronRightIcon from "@iconify-svelte/pixelarticons/chevron-right";
	import ClockIcon from "@iconify-svelte/pixelarticons/clock";
	import CollapseIcon from "@iconify-svelte/pixelarticons/collapse";
	import CrownIcon from "@iconify-svelte/pixelarticons/crown";
	import DeleteIcon from "@iconify-svelte/pixelarticons/delete";
	import HashIcon from "@iconify-svelte/pixelarticons/hash";
	import IconCategoryIcon from "@iconify-svelte/pixelarticons/icon-category";
	import LoaderIcon from "@iconify-svelte/pixelarticons/loader";
	import PencilIcon from "@iconify-svelte/pixelarticons/pencil";
	import SearchIcon from "@iconify-svelte/pixelarticons/search";
	import {
		Collapsible,
		Popover,
		SegmentedControl,
	} from "@skeletonlabs/skeleton-svelte";
	import { capitalize, omit, startCase } from "es-toolkit";
	import { Debounced, watch } from "runed";
	import { untrack } from "svelte";
	import { MediaQuery, SvelteSet } from "svelte/reactivity";
	import { WindowMasonry } from "virtua/svelte";

	import * as assets from "#lib/bang-dream.ts";
	import * as BangDream from "#lib/components/bang-dream/index.ts";
	import PageLoader from "#lib/components/page-loader.svelte";
	import { dateFormat, toIsoDate } from "#lib/date.ts";
	import {
		GbpBand,
		GbpCharacter,
		MusicClearKind,
		MusicDifficulty,
	} from "@hina-record/shared/db/types";
	import { stripFormat } from "@hina-record/shared/format";
	import { isExist, nonEmpty } from "@hina-record/shared/helpers";

	import type { PageProps } from "./$types";
	import { getProfiles, getLimits } from "./query.remote";
	import RangeSliderPopover from "./range-slider-popover.svelte";
	import RangeSlider from "./range-slider.svelte";

	let { data }: PageProps = $props();
	const { now } = $derived(data);

	const isLarge = new MediaQuery("width >= 64rem");
	const isExtraLarge = new MediaQuery("width >= 80rem");

	let search = $state("");
	let lastUpdate = $state<`${1 | 3 | 7 | 30}d` | "all">("1d");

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

	const changes = new SvelteSet<string>();

	const filters = new Debounced(
		() => ({
			query: search || undefined,
			playerLevel:
				playerLevel.min > 1 || playerLevel.max < 400 ? playerLevel : undefined,
			bandLevels: nonEmpty(bandLevels),
			characterLevels: nonEmpty(characterLevels),
			bandRatings: nonEmpty(bandRatings),
			musicRatings: nonEmpty(musicRatings),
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
			changes: [...changes],
			lastUpdate,
		}),
		676,
	);

	snapshot({
		id: "profiles:filters",
		capture: () => filters.current,
		restore: (last) => {
			search = last.query ?? "";

			if (last.playerLevel) playerLevel = last.playerLevel;
			if (last.bandLevels) bandLevels = last.bandLevels;
			if (last.characterLevels) characterLevels = last.characterLevels;
			if (last.bandRatings) bandRatings = last.bandRatings;
			if (last.musicRatings) musicRatings = last.musicRatings;

			if (isExist(last.musicClearKinds)) {
				for (const kind in last.musicClearKinds) {
					for (const difficulty in last.musicClearKinds[kind]) {
						musicClearFilters[kind as MusicClearKind][
							difficulty as MusicDifficulty
						] = last.musicClearKinds[kind][difficulty];
					}
				}
			}

			changes.clear();
			for (const change of last.changes) changes.add(change);
			lastUpdate = last.lastUpdate;

			filters.updateImmediately();
			profilesData = getProfiles(filters.current);
		},
	});

	let profilesData = $state.raw(untrack(() => getProfiles(filters.current)));
	watch(
		() => filters.current,
		(filters) => {
			if (profilesData.loading) return;
			profilesData = getProfiles(filters);
		},
	);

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
			isExist(bandLevels) ||
			isExist(characterLevels) ||
			isExist(bandRatings) ||
			isExist(musicRatings);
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
	{let selected = $state<"list" | "top">("list")}
	{let loading = $state(false)}
	<SegmentedControl
		value={selected}
		onValueChange={async ({ value }) => {
			selected = value as typeof selected;
			loading = true;
			try {
				await goto(resolve(`profiles/${selected}`));
			} finally {
				loading = false;
			}
		}}
		disabled={loading}
		class="mx-auto w-full max-w-96"
		style="view-transition-name: profiles-page-select"
	>
		<SegmentedControl.Control>
			<SegmentedControl.Indicator />
			<SegmentedControl.Item value="list">
				<SegmentedControl.ItemText>Profiles/List</SegmentedControl.ItemText>
				<SegmentedControl.ItemHiddenInput />
			</SegmentedControl.Item>
			<SegmentedControl.Item value="top">
				<SegmentedControl.ItemText>Profiles/Top</SegmentedControl.ItemText>
				<SegmentedControl.ItemHiddenInput />
			</SegmentedControl.Item>
		</SegmentedControl.Control>
	</SegmentedControl>

	<Popover>
		<Popover.Anchor
			class="sticky top-2 z-10 w-full max-w-96 place-self-center rounded-container border border-surface-300-700 bg-surface-50-950/20 p-2 backdrop-blur-xs"
			style="view-transition-name: profiles-page-sticky"
		>
			<div class="grid gap-2">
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

				<Collapsible>
					<Collapsible.Trigger class="btn preset-tonal btn-sm">
						{#if profilesData.ready}
							{const { count } = $derived(profilesData.current)}
							{count} result{count !== 1 ? "s" : ""}
						{:else}
							searching...
						{/if}

						<CollapseIcon />
					</Collapsible.Trigger>

					<Collapsible.Content class="grid gap-2">
						<div class="flex gap-1 px-8">
							<div class="btn preset-tonal-brand btn-xs">Last update</div>

							<div class="field-group flex flex-1">
								{#each ["1d", "3d", "7d", "30d", "all"] as const as it}
									<button
										class={[
											"btn flex-1 capitalize btn-xs",
											lastUpdate === it
												? "preset-filled-brand"
												: "preset-outlined-brand",
										]}
										onclick={() => (lastUpdate = it)}
									>
										{it}
									</button>
								{/each}
							</div>
						</div>

						<div class="flex max-w-full flex-wrap justify-center gap-1">
							{#if profilesData.ready}
								{const { byChanges } = $derived(profilesData.current)}
								{#each byChanges as [key, count] (key)}
									<button
										class={[
											"btn btn-xs",
											changes.has(key)
												? "preset-tonal-brand"
												: "preset-outlined-surface-500",
										]}
										disabled={key === "others"}
										onclick={() => {
											if (changes.has(key)) changes.delete(key);
											else changes.add(key);
										}}
									>
										{key}
										<span class="badge preset-filled-brand">{count}</span>
									</button>
								{/each}
							{:else}
								{#each changes as key}
									<button class="btn preset-tonal-brand btn-xs" disabled>
										{key}
										<span class="badge preset-filled-brand">~</span>
									</button>
								{/each}
							{/if}
						</div>
					</Collapsible.Content>
				</Collapsible>
			</div>
		</Popover.Anchor>

		<Popover.Positioner class="z-100">
			<Popover.Content
				class="relative grid max-h-128 w-96 gap-2 overflow-y-auto card border border-surface-300-700 bg-surface-50-950/40 p-4 backdrop-blur-xs"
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
					<div class="flex gap-1">
						<Collapsible.Trigger
							class="flex items-center gap-1 hover:text-surface-800-200"
						>
							<p class="font-medium">Band Rank</p>
							<CollapseIcon class="size-4" />
						</Collapsible.Trigger>

						<button
							class="btn-icon hover:text-error-700-300"
							onclick={() => (bandLevels = {})}
						>
							<DeleteIcon class="size-4" />
						</button>
					</div>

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
					<div class="flex gap-1">
						<Collapsible.Trigger
							class="flex items-center gap-1 hover:text-surface-800-200"
						>
							<p class="font-medium">Character Rank</p>
							<CollapseIcon class="size-4" />
						</Collapsible.Trigger>

						<button
							class="btn-icon hover:text-error-700-300"
							onclick={() => (characterLevels = {})}
						>
							<DeleteIcon class="size-4" />
						</button>
					</div>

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
					<div class="flex gap-1">
						<Collapsible.Trigger
							class="flex items-center gap-1 hover:text-surface-800-200"
						>
							<p class="font-medium">Band Rating</p>
							<CollapseIcon class="size-4" />
						</Collapsible.Trigger>

						<button
							class="btn-icon hover:text-error-700-300"
							onclick={() => (bandRatings = {})}
						>
							<DeleteIcon class="size-4" />
						</button>
					</div>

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
					<div class="flex gap-1">
						<Collapsible.Trigger
							class="flex items-center gap-1 hover:text-surface-800-200"
						>
							<p class="font-medium">Music Rating</p>
							<CollapseIcon class="size-4" />
						</Collapsible.Trigger>

						<button
							class="btn-icon hover:text-error-700-300"
							onclick={() => (musicRatings = {})}
						>
							<DeleteIcon class="size-4" />
						</button>
					</div>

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
					<div class="flex gap-1">
						<Collapsible.Trigger
							class="flex items-center gap-1 hover:text-surface-800-200"
						>
							<p class="font-medium">Music Clear</p>
							<CollapseIcon class="size-4" />
						</Collapsible.Trigger>

						<button
							class="btn-icon hover:text-error-700-300"
							onclick={() =>
								(musicClearFilters = Object.fromEntries(
									MusicClearKind.map((kind) => [
										kind,
										Object.fromEntries(
											MusicDifficulty.map((difficulty) => [
												difficulty,
												{ min: 0, max: 1000 },
											]),
										),
									]),
								) as MusicClearFilters)
							}
						>
							<DeleteIcon class="size-4" />
						</button>
					</div>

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

	{#if profilesData.ready}
		{let { profiles, next } = $derived(profilesData.current)}
		<WindowMasonry
			data={profiles}
			lanes={isExtraLarge.current ? 4 : isLarge.current ? 3 : 2}
			getKey={({ id }) => id}
			gap={isLarge.current ? 8 : 4}
		>
			{#snippet children({ uid, data, timestamp, avatar, changes })}
				{const date = $derived(
					new Date(timestamp).toTemporalInstant().toZonedDateTimeISO("UTC"),
				)}

				<a
					class="block h-max w-full divide-y divide-surface-500/50 card border border-surface-200-800 bg-surface-50-950/20"
					href={resolve("/profiles/[uid=uid]/[date=iso-date]", {
						uid,
						date: toIsoDate(date),
					})}
				>
					<div class="flex flex-col gap-1 px-2 py-1.5 sm:py-2">
						<div class="mx-auto flex flex-wrap-reverse justify-center gap-0.5">
							<span class="badge preset-filled-brand font-normal">
								<HashIcon />
								{uid}
							</span>
							<span class="badge preset-filled-brand font-normal">
								<CrownIcon />
								{data.rank}
							</span>

							<span
								class={[
									"badge font-normal",
									Temporal.Instant.compare(
										now.subtract({ hours: 24 * 7 }),
										date.toInstant(),
									) < 0
										? "preset-tonal-brand"
										: "preset-outlined-surface-500",
								]}
							>
								<ClockIcon />

								{dateFormat(date)}
							</span>
						</div>

						<header class="flex items-center gap-x-3 md:gap-x-4">
							{#if avatar}
								<BangDream.Card
									class="shrink-0 max-md:-mx-2 max-md:-my-2 max-md:scale-75"
									data={avatar}
									style="view-transition-name: avatar-{uid}"
								/>
							{/if}

							<div class="flex flex-1 flex-col items-start gap-0.5">
								<span
									class="line-clamp-1 text-xs font-medium sm:text-sm md:text-base"
									title={data.userName}
								>
									{stripFormat(data.userName) || data.userName}
								</span>

								{const introduction = $derived(stripFormat(data.introduction))}
								{#if introduction}
									<span
										class="text-start text-[10px] font-light wrap-anywhere sm:text-sm"
										title={data.introduction}
									>
										{introduction}
									</span>
								{/if}
							</div>
						</header>
					</div>

					<div class="flex items-center gap-4 px-2 py-1.5 sm:py-2">
						<div class="flex flex-1 flex-wrap gap-x-0.5 gap-y-1">
							{#each changes as change}
								<span class="badge preset-tonal-brand font-normal">
									<PencilIcon />
									{change}
								</span>
							{/each}
						</div>

						<ChevronRightIcon class="size-4" />
					</div>
				</a>
			{/snippet}
		</WindowMasonry>

		{#if next}
			{let observer = $state<IntersectionObserver>()}
			{let loading = $state(false)}
			<div
				class="grid place-items-center px-3 py-2"
				{@attach (element) => {
					observer ??= new IntersectionObserver(
						(entries) => {
							if (loading) return;

							for (const { isIntersecting } of entries) {
								if (!isIntersecting) continue;

								loading = true;
								getProfiles({
									...filters.current,
									page: next,
								})
									.then((nextPage) => {
										profiles = [...profiles, ...nextPage.profiles];
										next = nextPage.next;
									})
									.finally(() => (loading = false));
							}
						},
						{ threshold: 0.5 },
					);

					observer.observe(element);
				}}
			>
				<LoaderIcon class="size-12 animate-spin" />
			</div>
		{/if}
	{:else}
		<PageLoader class="flex-1" />
	{/if}
</div>
