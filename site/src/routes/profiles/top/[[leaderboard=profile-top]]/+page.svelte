<script lang="ts">
	import { goto } from "$app/navigation";
	import { resolve } from "$app/paths";
	import ChevronDown2Icon from "@iconify-svelte/pixelarticons/chevron-down-2";
	import ChevronRightIcon from "@iconify-svelte/pixelarticons/chevron-right";
	import CrownIcon from "@iconify-svelte/pixelarticons/crown";
	import LoaderIcon from "@iconify-svelte/pixelarticons/loader";
	import { Menu, SegmentedControl } from "@skeletonlabs/skeleton-svelte";
	import { startCase } from "es-toolkit";
	import { WindowVirtualizer } from "virtua/svelte";

	import * as assets from "#lib/bang-dream.ts";
	import * as BangDream from "#lib/components/bang-dream/index.ts";
	import PageLoader from "#lib/components/page-loader.svelte";
	import { toIsoDate } from "#lib/date.ts";
	import { ProfileLeaderboard } from "#lib/schema.ts";
	import {
		MusicClearKind,
		MusicDifficulty,
	} from "@hina-record/shared/db/types";
	import {
		GbpBand,
		GbpCharacter,
		GbpStageChallenge,
	} from "@hina-record/shared/db/types";
	import { stripFormat } from "@hina-record/shared/format";

	import type { PageProps } from "./$types";
	import { getLeaderboard } from "./query.remote";

	let { data, params }: PageProps = $props();

	const leaderboardData = $derived(
		getLeaderboard({ type: params.leaderboard ?? "rank.player" }),
	);

	const bands = [1, 2, 3, 4, 5, 18, 21, 45] as const;
	const characters = Array.from({ length: 40 }, (_, i) => i + 1);
</script>

<div
	class="mx-auto grid min-h-128 w-full max-w-5xl grid-cols-1 gap-2 lg:grid-cols-[1fr_auto]"
>
	<aside
		class="top-2 z-10 mx-auto flex h-max w-full flex-col gap-2 lg:sticky lg:order-2 lg:w-96"
	>
		{let selected = $state<"list" | "top">("top")}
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

		<div
			class="divide-y divide-surface-500/50 card border border-surface-200-800 bg-surface-50-950/50"
			style:view-transition-name="profiles-page-sticky"
		>
			<header class="p-4 text-center">
				<h5 class="h5">{data.by}</h5>
			</header>

			<div class="flex flex-wrap justify-center gap-2 p-4">
				{#if leaderboardData.ready}
					{const { aggregate, count } = $derived(leaderboardData.current)}
					<span class="chip preset-filled-brand font-normal">
						Tracked {aggregate.stats.count}/{count}
					</span>

					<span class="chip preset-tonal-brand font-normal">
						Max &mdash; {aggregate.stats.max.toLocaleString()}
					</span>

					<span class="chip preset-tonal-brand font-normal">
						Min &mdash; {aggregate.stats.min.toLocaleString()}
					</span>

					<span class="chip preset-tonal-brand font-normal">
						Avg &mdash; {Math.round(aggregate.stats.avg).toLocaleString()}
					</span>

					{#each [5, 25, 50, 75, 95] as percent}
						<span class="chip preset-tonal-brand font-normal">
							Top {percent}% &mdash;
							{Math.round(
								aggregate.percentiles.values[`${100 - percent}.0`],
							).toLocaleString()}
						</span>
					{/each}
				{:else}
					{#each { length: 9 }}
						<div class="h-6 placeholder w-16 animate-pulse odd:w-24"></div>
					{/each}
				{/if}
			</div>
		</div>
	</aside>
	<article
		class="flex flex-col gap-1 card border border-surface-300-700 bg-surface-50-950/50"
	>
		<header
			class="sticky top-2 z-10 mx-2 mt-2 flex flex-col justify-between gap-y-2 rounded-container border border-surface-300-700 bg-surface-50-950/20 px-3 py-2 backdrop-blur-xs"
		>
			{let loading = $state(false)}
			{const onSelect = async ({ value }: { value: string }) => {
				loading = true;
				try {
					await goto(
						resolve("/profiles/top/[[leaderboard=profile-top]]", {
							leaderboard: value as ProfileLeaderboard,
						}),
						{ replace: true },
					);
				} finally {
					loading = false;
				}
			}}

			<Menu {onSelect}>
				<Menu.Trigger class="btn preset-filled-brand" disabled={loading}>
					#{params.leaderboard ?? "rank.player"}
					<ChevronDown2Icon />
				</Menu.Trigger>
				<Menu.Positioner>
					<Menu.Content class="z-10 bg-surface-50-950/95 backdrop-blur-xs">
						<Menu.Item
							value="rank.player"
							disabled={params.leaderboard === "rank.player"}
						>
							<div class="inline-flex items-center">
								<CrownIcon class="mr-2 size-4" />
								<Menu.ItemText>Player Rank</Menu.ItemText>
							</div>
						</Menu.Item>

						<Menu {onSelect}>
							<Menu.TriggerItem value="rank.bands">
								<Menu.ItemText>Band Rank</Menu.ItemText>
								<Menu.ItemIndicator>
									<ChevronRightIcon class="size-4" />
								</Menu.ItemIndicator>
							</Menu.TriggerItem>
							<Menu.Positioner>
								<Menu.Content
									class="max-h-96 overflow-y-auto bg-surface-50-950/95 backdrop-blur-xs"
								>
									<Menu.Item
										value="rank.bands.total"
										disabled={params.leaderboard === "rank.bands.total"}
									>
										<Menu.ItemText>Overall</Menu.ItemText>
									</Menu.Item>
									{#each bands as band}
										{const name = $derived(GbpBand[band])}
										{const Icon = $derived(assets.bands[band].icon)}
										<Menu.Item
											value="rank.bands.{band}"
											disabled={params.leaderboard === `rank.bands.${band}`}
										>
											<div class="inline-flex items-center gap-2">
												<Icon class="size-4" />
												<Menu.ItemText>{name}</Menu.ItemText>
											</div>
										</Menu.Item>
									{/each}
								</Menu.Content>
							</Menu.Positioner>
						</Menu>

						<Menu {onSelect}>
							<Menu.TriggerItem value="rank.characters">
								<Menu.ItemText>Character Rank</Menu.ItemText>
								<Menu.ItemIndicator>
									<ChevronRightIcon class="size-4" />
								</Menu.ItemIndicator>
							</Menu.TriggerItem>
							<Menu.Positioner>
								<Menu.Content
									class="max-h-96 overflow-y-auto bg-surface-50-950/95 backdrop-blur-xs"
								>
									<Menu.Item
										value="rank.characters.total"
										disabled={params.leaderboard === "rank.characters.total"}
									>
										<Menu.ItemText>Overall</Menu.ItemText>
									</Menu.Item>
									{#each characters as character}
										{const name = $derived(GbpCharacter[character])}
										{const icon = $derived(assets.characters[character].icon)}
										<Menu.Item
											value="rank.characters.{character}"
											disabled={
												params.leaderboard === `rank.characters.${character}`
											}
										>
											<div class="inline-flex items-center gap-2">
												<enhanced:img src={icon} alt={name} class="size-4" />
												<Menu.ItemText>{name}</Menu.ItemText>
											</div>
										</Menu.Item>
									{/each}
								</Menu.Content>
							</Menu.Positioner>
						</Menu>

						<Menu {onSelect}>
							<Menu.TriggerItem value="rating.bands">
								<Menu.ItemText>Band Rating</Menu.ItemText>
								<Menu.ItemIndicator>
									<ChevronRightIcon class="size-4" />
								</Menu.ItemIndicator>
							</Menu.TriggerItem>
							<Menu.Positioner>
								<Menu.Content
									class="max-h-96 overflow-y-auto bg-surface-50-950/95 backdrop-blur-xs"
								>
									<Menu.Item
										value="rating.bands.total"
										disabled={params.leaderboard === "rating.bands.total"}
									>
										<Menu.ItemText>Overall</Menu.ItemText>
									</Menu.Item>
									{#each bands as band}
										{const name = $derived(GbpBand[band])}
										{const Icon = $derived(assets.bands[band].icon)}
										<Menu.Item
											value="rating.bands.{band}"
											disabled={params.leaderboard === `rating.bands.${band}`}
										>
											<div class="inline-flex items-center gap-2">
												<Icon class="size-4" />
												<Menu.ItemText>{name}</Menu.ItemText>
											</div>
										</Menu.Item>
									{/each}
								</Menu.Content>
							</Menu.Positioner>
						</Menu>

						<Menu {onSelect}>
							<Menu.TriggerItem value="rating.musics">
								<Menu.ItemText>Music Rating</Menu.ItemText>
								<Menu.ItemIndicator>
									<ChevronRightIcon class="size-4" />
								</Menu.ItemIndicator>
							</Menu.TriggerItem>
							<Menu.Positioner>
								<Menu.Content
									class="max-h-96 overflow-y-auto bg-surface-50-950/95 backdrop-blur-xs"
								>
									<Menu.Item
										value="rating.musics.total"
										disabled={params.leaderboard === "rating.musics.total"}
									>
										<Menu.ItemText>Overall</Menu.ItemText>
									</Menu.Item>
									{#each [...bands, 0] as band}
										{const name = $derived(GbpBand[band] ?? "Other")}
										<Menu.Item
											value="rating.musics.{band}"
											disabled={params.leaderboard === `rating.musics.${band}`}
										>
											<div class="inline-flex items-center gap-2">
												{#if band !== 0}
													{const Icon = $derived(assets.bands[band]?.icon)}
													<Icon class="size-4" />
												{/if}
												<Menu.ItemText>{name}</Menu.ItemText>
											</div>
										</Menu.Item>
									{/each}
								</Menu.Content>
							</Menu.Positioner>
						</Menu>

						<Menu {onSelect}>
							<Menu.TriggerItem value="musicClear">
								<Menu.ItemText>Music Clear</Menu.ItemText>
								<Menu.ItemIndicator>
									<ChevronRightIcon class="size-4" />
								</Menu.ItemIndicator>
							</Menu.TriggerItem>
							<Menu.Positioner>
								<Menu.Content class="bg-surface-50-950/95 backdrop-blur-xs">
									<Menu.Item
										value="musicClear.total"
										disabled={params.leaderboard === "musicClear.total"}
									>
										<Menu.ItemText>Overall</Menu.ItemText>
									</Menu.Item>
									{#each MusicClearKind as kind}
										<Menu {onSelect}>
											<Menu.TriggerItem value="musicClear.{kind}">
												<Menu.ItemText>
													{startCase(kind)}
												</Menu.ItemText>
												<Menu.ItemIndicator>
													<ChevronRightIcon class="size-4" />
												</Menu.ItemIndicator>
											</Menu.TriggerItem>
											<Menu.Positioner>
												<Menu.Content
													class="bg-surface-50-950/95 backdrop-blur-xs"
												>
													<Menu.Item
														value="musicClear.{kind}.total"
														disabled={
															params.leaderboard === `musicClear.${kind}.total`
														}
													>
														<Menu.ItemText>Overall</Menu.ItemText>
													</Menu.Item>
													{#each MusicDifficulty as difficulty}
														<Menu.Item
															value="musicClear.{kind}.{difficulty}"
															disabled={
																params.leaderboard ===
																`musicClear.${kind}.${difficulty}`
															}
														>
															<Menu.ItemText class="capitalize">
																{difficulty}
															</Menu.ItemText>
														</Menu.Item>
													{/each}
												</Menu.Content>
											</Menu.Positioner>
										</Menu>
									{/each}
								</Menu.Content>
							</Menu.Positioner>
						</Menu>

						<Menu {onSelect}>
							<Menu.TriggerItem value="stageChallenge">
								<Menu.ItemText>Stage Challenge</Menu.ItemText>
								<Menu.ItemIndicator>
									<ChevronRightIcon class="size-4" />
								</Menu.ItemIndicator>
							</Menu.TriggerItem>
							<Menu.Positioner>
								<Menu.Content
									class="max-h-96 overflow-y-auto bg-surface-50-950/95 backdrop-blur-xs"
								>
									<Menu.Item
										value="stageChallenge.total"
										disabled={params.leaderboard === "stageChallenge.total"}
									>
										<Menu.ItemText>Overall</Menu.ItemText>
									</Menu.Item>
									{#each Object.keys(assets.stageChallenges) as id}
										{const logo = $derived(assets.stageChallenges[Number(id)])}
										{const name = $derived(
											GbpBand[GbpStageChallenge[Number(id) as 1]] ?? `#${id}`,
										)}
										<Menu.Item
											value="stageChallenge.{id}"
											disabled={params.leaderboard === `stageChallenge.${id}`}
										>
											<div class="inline-flex items-center gap-2">
												<enhanced:img src={logo} alt={name} class="h-4 w-8" />
												<Menu.ItemText>
													{name}
												</Menu.ItemText>
											</div>
										</Menu.Item>
									{/each}
								</Menu.Content>
							</Menu.Positioner>
						</Menu>
					</Menu.Content>
				</Menu.Positioner>
			</Menu>
		</header>

		{#if leaderboardData.ready}
			{let { results, next } = $derived(leaderboardData.current)}
			{#if results.length === 0}
				<div class="bg-base-200/50 card p-8 text-center">
					<p class="opacity-75">No entries found for this leaderboard.</p>
				</div>
			{:else}
				{const ranked = $derived(
					results.reduce(
						(acc, next, idx) => {
							const previous = acc.at(idx - 1);
							acc.push({
								...next,
								position:
									previous && previous?.value === next.value
										? previous.position
										: idx + 1,
							});

							return acc;
						},
						[] as ((typeof results)[number] & { position: number })[],
					),
				)}

				<WindowVirtualizer data={ranked} getKey={({ uid }) => uid}>
					{#snippet children(entry, idx)}
						<a
							href={resolve("/profiles/[uid=uid]/[date=iso-date]", {
								uid: entry.uid,
								date: toIsoDate(
									new Date(entry.timestamp)
										.toTemporalInstant()
										.toZonedDateTimeISO("UTC"),
								),
							})}
							class="grid gap-y-2 px-3 py-2 hover:bg-surface-100-900/40 md:px-4"
						>
							<div class="flex items-center gap-x-3 md:gap-x-4">
								<span
									class={[
										"chip",
										entry.position <= 3
											? "preset-filled-brand"
											: "preset-tonal-brand",
										entry.position < 100 ? "size-8" : "h-8 w-12",
									]}
								>
									{entry.position.toString().padStart(2, "0")}
								</span>

								{#if entry.avatar}
									<BangDream.Card
										data={entry.avatar}
										class="shrink-0 max-md:-mx-2 max-md:-my-2 max-md:scale-75"
										style="view-transition-name: avatar-{entry.uid}"
									/>
								{/if}

								<div class="flex flex-1 flex-col items-start gap-0.5 lg:gap-1">
									<span
										class="line-clamp-1 text-xs font-medium break-all sm:text-sm md:text-base"
									>
										{stripFormat(entry.username)}
									</span>

									<span class="text-start text-[10px] font-light sm:text-sm">
										{stripFormat(entry.introduction)}
									</span>
								</div>

								<div class="flex items-center gap-1">
									<div class="ml-auto flex flex-col items-end">
										<div class="text-lg font-bold tabular-nums">
											{entry.value.toLocaleString()}
										</div>
									</div>
									<ChevronRightIcon class="size-elem-lg" />
								</div>
							</div>
						</a>

						{#if idx === results.length - 1 && next}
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
												getLeaderboard({
													type: params.leaderboard ?? "rank.player",
													page: next,
												})
													.then((nextPage) => {
														results = [...results, ...nextPage.results];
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
					{/snippet}
				</WindowVirtualizer>
			{/if}
		{:else}
			<PageLoader class="flex-1 py-12" />
		{/if}
	</article>
</div>
