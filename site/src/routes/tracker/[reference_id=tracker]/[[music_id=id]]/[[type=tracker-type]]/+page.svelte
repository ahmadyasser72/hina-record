<script lang="ts">
	import { browser } from "$app/env";
	import { goto, invalidate } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page } from "$app/state";
	import ArrowBigUpIcon from "@iconify-svelte/pixelarticons/arrow-big-up";
	import AvatarIcon from "@iconify-svelte/pixelarticons/avatar";
	import BedIcon from "@iconify-svelte/pixelarticons/bed";
	import ChartLineIcon from "@iconify-svelte/pixelarticons/chart-line";
	import CheckIcon from "@iconify-svelte/pixelarticons/check";
	import ChevronDown2Icon from "@iconify-svelte/pixelarticons/chevron-down-2";
	import ChevronRightIcon from "@iconify-svelte/pixelarticons/chevron-right";
	import CircleQuestionIcon from "@iconify-svelte/pixelarticons/circle-question";
	import ClockIcon from "@iconify-svelte/pixelarticons/clock";
	import CrownIcon from "@iconify-svelte/pixelarticons/crown";
	import DateTimeIcon from "@iconify-svelte/pixelarticons/date-time";
	import HashIcon from "@iconify-svelte/pixelarticons/hash";
	import HourglassIcon from "@iconify-svelte/pixelarticons/hourglass";
	import LetterAIcon from "@iconify-svelte/pixelarticons/letter-a";
	import LoaderIcon from "@iconify-svelte/pixelarticons/loader";
	import MusicIcon from "@iconify-svelte/pixelarticons/music";
	import RefreshIcon from "@iconify-svelte/pixelarticons/refresh";
	import ReloadIcon from "@iconify-svelte/pixelarticons/reload";
	import Settings2Icon from "@iconify-svelte/pixelarticons/settings-2";
	import UsersIcon from "@iconify-svelte/pixelarticons/users";
	import WatchIcon from "@iconify-svelte/pixelarticons/watch";
	import ZapIcon from "@iconify-svelte/pixelarticons/zap";
	import NumberFlow, { continuous } from "@number-flow/svelte";
	import { Menu, Popover, Progress } from "@skeletonlabs/skeleton-svelte";
	import {
		debounce,
		flattenObject,
		kebabCase,
		sentenceCase,
		startCase,
	} from "es-toolkit";
	import { onMount, tick, untrack } from "svelte";

	import { setGlobalTracking, track } from "#lib/analytics.ts";
	import * as assets from "#lib/bang-dream.ts";
	import * as BangDream from "#lib/components/bang-dream/index.ts";
	import DatetimePicker from "#lib/components/datetime-picker.svelte";
	import DisplayDate from "#lib/components/display-date.svelte";
	import LoaderButton from "#lib/components/loader-button.svelte";
	import { type SheetAction } from "#lib/components/sheet.svelte";
	import { dateTimeFormat, durationFormat, relativeFormat } from "#lib/date.ts";
	import {
		CardParameter,
		GbpCharacter,
	} from "@hina-record/shared/db/schema/tables/profile.types";
	import { stripFormat } from "@hina-record/shared/format";

	import type { PageProps } from "./$types";
	import ChartSheet from "./chart-sheet.svelte";
	import ProfileSheet, { type ProfileSheetProps } from "./profile-sheet.svelte";
	import { getUniqueSnapshots, getPlayerSnapshots } from "./query.remote";

	let { data, params }: PageProps = $props();

	let now = $state(Temporal.Now.instant());
	const { display, reference } = $derived(data);
	const isEnded = $derived(Temporal.Instant.compare(now, reference.endAt) > 0);

	let refreshing = $state(false);
	let lastRefresh = $state(untrack(() => data.now));
	let nextRefresh = $state<Temporal.Instant>();

	$effect(() => {
		if (!nextRefresh) return;

		if (Temporal.Instant.compare(now, nextRefresh.add({ minutes: 1 })) > 0)
			window.location.reload();
	});

	const poll = (() => {
		let timer: ReturnType<typeof setTimeout>;
		const schedulePoll = () => {
			if (isEnded || nextRefresh) return;

			poll.enabled = true;
			timer = setTimeout(callback, 60_000);
			nextRefresh = lastRefresh.add({ seconds: 60 });
		};

		const callback = async () => {
			if (document.visibilityState === "visible") await refresh("poll");
			else
				document.addEventListener("visibilitychange", callback, { once: true });
		};
		const refresh = async (type: "poll" | "reload") => {
			try {
				refreshing = true;
				await invalidate(data.key);
				lastRefresh = data.now;
				track(`tracker.${type}`, flattenObject(settings));
			} finally {
				refreshing = false;
				nextRefresh = undefined;
			}

			schedulePoll();
		};

		const stop = () => {
			clearTimeout(timer);
			poll.enabled = false;
		};

		return {
			stop,
			enabled: false,
			refresh: async () => {
				stop();
				await refresh("reload");
			},
			start: () => {
				stop();
				schedulePoll();
			},
		};
	})();

	onMount(() => {
		poll.start();
		const nowTimer = setInterval(() => (now = Temporal.Now.instant()), 1000);

		return () => {
			poll.stop();
			clearInterval(nowTimer);
		};
	});

	const ranking = $derived(
		params.music_id ? (`${display}-${params.music_id!}` as const) : display,
	);

	setGlobalTracking(() => ({
		name: data.reference.name,
		reference: params.reference_id,
		ranking,
	}));

	const progress = $derived.by(() => {
		if (isEnded) return 100;
		else if (Temporal.Instant.compare(now, reference.startAt) < 0) return 0;

		return (
			100 *
			(reference.startAt.until(now).total("minutes") /
				reference.startAt.until(reference.endAt).total("minutes"))
		);
	});

	let chartSheet = $state<SheetAction>();
	let chartSheetData =
		$state.raw<Awaited<ReturnType<typeof getUniqueSnapshots>>>();

	let settings = $state<{
		show: Record<
			"avatar" | "introduction" | "band" | "pointGain" | "timestamp",
			boolean
		>;
		sort: "rank" | "lastPlayed";
	}>({
		show: {
			avatar: true,
			introduction: false,
			band: false,
			pointGain: true,
			timestamp: true,
		},
		sort: "rank",
	});

	const options = {
		show: [
			{ key: "avatar", Icon: AvatarIcon },
			{ key: "introduction", Icon: LetterAIcon },
			{ key: "band", Icon: UsersIcon },
			{ key: "pointGain", Icon: ArrowBigUpIcon },
			{ key: "timestamp", Icon: DateTimeIcon },
		] satisfies {
			key: keyof typeof settings.show;
			Icon: typeof BedIcon;
		}[],
		sort: [
			{ key: "rank", Icon: HashIcon },
			{ key: "lastPlayed", Icon: ClockIcon },
		] satisfies {
			key: typeof settings.sort;
			Icon: typeof BedIcon;
		}[],
	};

	let timestamp = $derived(
		display === "t10"
			? reference.snapshots?.at(0)?.timestamp
			: (reference.snapshots.at(0)?.borders?.timestamp ?? data.timestamp),
	);
</script>

<div
	class="mx-auto grid w-full max-w-5xl grid-cols-1 gap-2 lg:grid-cols-[1fr_auto]"
>
	<aside
		class="col-span-1 mx-auto h-max divide-y divide-surface-500/50 card border border-surface-200-800 bg-surface-50-950/50 lg:sticky lg:top-2 lg:order-2 lg:w-96"
		style:view-transition-name="ranking-metadata"
	>
		{const slug = $derived(reference.id.replace(":", "-"))}
		{const assetBundleName = $derived(
			reference.data.metadata.case === "monthly"
				? reference.data.metadata.value.assetBundleName
				: reference.data.metadata.value?.event?.assetBundleName,
		)}
		{#if assetBundleName}
			<header class="pt-2 pb-4">
				<img
					src={resolve("/proxy/bestdori/tracker.logo/[asset].png", {
						asset: assetBundleName,
					})}
					class="mx-auto aspect-9/4 w-full max-w-96"
					alt={reference.name}
					style:view-transition-name="tracker-banner-{slug}"
				/>
			</header>
		{:else}
			<header class="p-4 text-center">
				<h5 class="h5" style:view-transition-name="tracker-name-{slug}">
					{reference.name}
				</h5>
			</header>
		{/if}

		{const event = $derived(
			reference.data.metadata.value &&
				"event" in reference.data.metadata.value &&
				reference.data.metadata.value.data,
		)}
		<div class="flex flex-wrap justify-center gap-2 p-4">
			<span
				class="chip preset-filled-brand font-normal uppercase"
				style:view-transition-name="tracker-id-{slug}"
			>
				{slug}
			</span>
			<span
				class="chip preset-tonal-brand font-normal"
				style:view-transition-name="tracker-duration-{slug}"
			>
				{durationFormat(reference.endAt.since(reference.startAt))}
			</span>

			{#if event}
				<span
					class="chip preset-tonal-brand font-normal capitalize"
					style:view-transition-name="tracker-attribute-{slug}"
				>
					{const attribute = $derived(event.attributes.at(0)?.attribute)}
					{#if attribute}
						{const AttributeSvg = $derived(assets.attributes[attribute])}
						<AttributeSvg class="size-elem-xl" />
					{/if}
					{startCase(reference.type)}
				</span>

				{#if
					"eventCharacterParameterBonus" in event &&
					event.eventCharacterParameterBonus
				}
					{const parameter = $derived(
						CardParameter.find(
							(parameter) => !!event.eventCharacterParameterBonus?.[parameter],
						),
					)}

					{#if parameter}
						{const bonus = $derived(
							event.eventCharacterParameterBonus[parameter],
						)}
						<span
							class="chip preset-tonal-brand font-normal capitalize"
							style:view-transition-name="tracker-parameter-{slug}"
						>
							<ZapIcon class="size-elem-xl" />
							{parameter} +{bonus}%
						</span>
					{/if}
				{/if}

				{#each event.characters as character, idx}
					<span class="chip preset-outlined-brand font-normal capitalize">
						{const characterName = $derived(
							GbpCharacter[character.characterId].split(" ")[0],
						)}
						<enhanced:img
							src={assets.characters[character.characterId].icon}
							class="size-elem-xl"
							alt={characterName}
							style:view-transition-name="tracker-character-{idx}-{slug}"
						/>
						{characterName}
					</span>
				{/each}
			{/if}
		</div>

		<div class="grid gap-1 p-4">
			<div class="grid w-full grid-cols-2 text-xs *:even:text-end">
				<DisplayDate instant={reference.startAt} format="datetime" />
				<DisplayDate instant={reference.endAt} format="datetime" />

				<DisplayDate
					class="opacity-60"
					instant={reference.startAt}
					format="relative"
				/>
				<DisplayDate
					class="opacity-60"
					instant={reference.endAt}
					format="relative"
				/>
			</div>

			<div class="relative w-full">
				<Progress value={progress}>
					<Progress.Track class="bg-primary-50-950">
						<Progress.Range class="bg-primary-500" />
					</Progress.Track>
					{#if progress > 0 && 100 >= progress}
						<span
							class="absolute top-1/2 left-1/2 chip h-elem-sm -translate-x-1/2 -translate-y-1/2 preset-filled-brand text-xs"
						>
							{progress.toFixed(1)}%
						</span>
					{/if}
				</Progress>
			</div>

			{#if !isEnded}
				{#key now}
					<div
						class="mt-1 flex items-center justify-between text-xs opacity-80"
					>
						{#if refreshing}
							<span class="badge justify-start preset-tonal-brand font-normal">
								<LoaderIcon class="animate-spin" />
								refreshing...
							</span>
						{:else}
							<div class="flex flex-col items-stretch gap-1">
								<span
									class="badge justify-start preset-tonal-brand font-normal"
								>
									<RefreshIcon />
									last sync
									{relativeFormat(lastRefresh, { smallestUnit: "seconds" })}
								</span>

								<span
									class={[
										"badge justify-start font-normal",
										nextRefresh
											? "preset-tonal-brand"
											: "preset-outlined-brand",
									]}
								>
									<WatchIcon />
									auto sync
									{nextRefresh
										? relativeFormat(nextRefresh, { smallestUnit: "seconds" })
										: "in ... ..."}
								</span>
							</div>
						{/if}

						<LoaderButton
							class="btn h-10 preset-tonal-brand"
							onclick={poll.refresh}
							disabled={now.since(lastRefresh).total("seconds") < 5}
						>
							<ReloadIcon />
							Sync now
						</LoaderButton>
					</div>
				{/key}
			{/if}
		</div>
	</aside>

	<article
		class="flex h-max flex-col gap-1 card border border-surface-300-700 bg-surface-50-950/50"
		style:view-transition-name="ranking-list"
	>
		<header
			class="sticky top-2 z-10 mx-2 mt-2 flex flex-col justify-between gap-y-2 rounded-container border border-surface-300-700 bg-surface-50-950/20 px-3 py-2 backdrop-blur-xs"
		>
			<div class={["grid gap-1", timestamp && "sm:grid-cols-2"]}>
				<Menu
					onSelect={async ({ value }) => {
						const url = new URL(page.url.href);
						const [display, musicId = 0] = value.split("-");
						url.pathname = resolve(
							"/tracker/[reference_id=tracker]/[[music_id=id]]/[[type=tracker-type]]",
							{
								reference_id: params.reference_id,
								music_id: Number(musicId),
								type: display as typeof params.type,
							},
						);
						await goto(url, { replace: true, reset: false });

						track("tracker.select-ranking", { ranking: value });
					}}
				>
					<Menu.Trigger class="btn preset-filled-brand">
						{#if ranking === display}
							<CrownIcon />
							Point Ranking
						{:else}
							<MusicIcon />
							#{ranking.split("-")[1]} Music Ranking
						{/if}

						{display === "t10" ? "T10" : "Borders"}

						<ChevronDown2Icon />
					</Menu.Trigger>
					<Menu.Positioner>
						<Menu.Content class="z-10 bg-surface-50-950/95 backdrop-blur-xs">
							<Menu.Item value="t10" disabled={ranking === "t10"}>
								<div class="inline-flex items-center">
									<CrownIcon class="mr-2 size-4" />
									<Menu.ItemText>Point Ranking T10</Menu.ItemText>
								</div>
							</Menu.Item>
							<Menu.Item value="border" disabled={ranking === "border"}>
								<div class="inline-flex items-center">
									<CrownIcon class="mr-2 size-4" />
									<Menu.ItemText>Point Ranking Borders</Menu.ItemText>
								</div>
							</Menu.Item>

							{#if "musics" in reference.data.metadata.value!}
								{const { musics } = $derived(reference.data.metadata.value)}
								<Menu.ItemGroup>
									<Menu.ItemGroupLabel>Music Ranking</Menu.ItemGroupLabel>
									{#each musics as music (music.id)}
										<Menu.Item
											value="t10-{music.id}"
											disabled={ranking === `t10-${music.id}`}
										>
											<div class="inline-flex items-center">
												<MusicIcon class="mr-2 size-4" />
												<Menu.ItemText>
													#{music.id}
													{music.title}
													T10
												</Menu.ItemText>
											</div>
										</Menu.Item>

										<Menu.Item
											value="border-{music.id}"
											disabled={ranking === `border-${music.id}`}
										>
											<div class="inline-flex items-center">
												<MusicIcon class="mr-2 size-4" />
												<Menu.ItemText>
													#{music.id}
													{music.title}
													Borders
												</Menu.ItemText>
											</div>
										</Menu.Item>
									{/each}
								</Menu.ItemGroup>
							{/if}
						</Menu.Content>
					</Menu.Positioner>
				</Menu>

				{#if timestamp}
					<DatetimePicker
						value={timestamp}
						min={data.reference.startAt}
						max={data.reference.endAt}
						triggerClass="btn preset-outlined-brand"
						onChange={debounce(async (selected) => {
							const url = new URL(page.url.href);
							if (selected)
								url.searchParams.set(
									"t",
									selected.epochMilliseconds.toString(),
								);
							else url.searchParams.delete("t");

							await goto(url, { replace: true, reset: false });
							if (selected) timestamp = selected;

							track("tracker.select-timestamp", {
								selected: selected?.toString() ?? "none",
							});
						}, 300)}
					>
						{#snippet trigger()}
							<ClockIcon />
							<DisplayDate instant={timestamp!} format="datetime" />
						{/snippet}
					</DatetimePicker>
				{/if}
			</div>

			<div class="grid grid-cols-3 gap-1">
				<Menu
					positioning={{ placement: "bottom-start" }}
					closeOnSelect={false}
					onOpenChange={({ open }) => {
						if (open) track("tracker.settings", {});
					}}
				>
					<Menu.Trigger class="btn preset-tonal-brand">
						<Settings2Icon />
						<span class="max-sm:hidden">Settings</span>
					</Menu.Trigger>
					<Menu.Positioner>
						<Menu.Content class="bg-surface-50-950/95 backdrop-blur-xs">
							<Menu.ItemGroup>
								<Menu.ItemGroupLabel>Show</Menu.ItemGroupLabel>

								{#each options.show as show (show.key)}
									<Menu.OptionItem
										type="checkbox"
										checked={settings.show[show.key]}
										onCheckedChange={(checked) =>
											(settings.show[show.key] = checked)
										}
										value="display-{kebabCase(show.key)}"
										disabled={show.key !== "avatar" && display === "border"}
									>
										<div class="inline-flex items-center">
											<show.Icon class="mr-2 size-4" />
											<Menu.ItemText>
												{sentenceCase(show.key)}
											</Menu.ItemText>
										</div>
										<Menu.ItemIndicator
											class="hidden data-[state=checked]:block"
										>
											<CheckIcon class="size-4" />
										</Menu.ItemIndicator>
									</Menu.OptionItem>
								{/each}
							</Menu.ItemGroup>
							<Menu.Separator />
							<Menu.ItemGroup>
								<Menu.ItemGroupLabel>Sort</Menu.ItemGroupLabel>
								{#each options.sort as sort (sort.key)}
									<Menu.OptionItem
										type="radio"
										checked={settings.sort === sort.key}
										onCheckedChange={() => (settings.sort = sort.key)}
										value="sort-{kebabCase(sort.key)}"
										disabled={display === "border"}
									>
										<div class="inline-flex items-center">
											<sort.Icon class="mr-2 size-4" />
											<Menu.ItemText>
												{sentenceCase(sort.key)}
											</Menu.ItemText>
										</div>
										<Menu.ItemIndicator
											class="hidden data-[state=checked]:block"
										>
											<CheckIcon class="size-4" />
										</Menu.ItemIndicator>
									</Menu.OptionItem>
								{/each}
							</Menu.ItemGroup>
						</Menu.Content>
					</Menu.Positioner>
				</Menu>

				<LoaderButton
					class="btn preset-tonal-brand"
					onclick={async function () {
						const snapshotId = reference.snapshots[0]?.id ?? "0";
						chartSheetData = await getUniqueSnapshots({
							referenceId: params.reference_id,
							since: snapshotId,
						});
						await tick();
						chartSheet?.show?.(this);

						track("tracker.chart", {});
					}}
					disabled={
						reference.snapshots.length === 0 ||
						!!params.music_id ||
						display === "border"
					}
				>
					<ChartLineIcon />
					<span class="max-sm:hidden">Chart</span>
				</LoaderButton>

				<Popover
					positioning={{ placement: "bottom-end" }}
					onOpenChange={({ open }) => {
						if (open) track("tracker.help", {});
					}}
				>
					<Popover.Trigger
						class="btn preset-tonal-brand"
						disabled={display === "border"}
					>
						<CircleQuestionIcon />
						<span class="max-sm:hidden">Help</span>
					</Popover.Trigger>
					<Popover.Positioner>
						<Popover.Content
							class="grid w-80 gap-y-4 card border border-surface-300-700 bg-surface-50-950/95 p-4 text-xs backdrop-blur-xs"
						>
							<div class="space-y-1">
								<p class="font-medium">Activity & Status</p>
								<div class="flex items-center gap-2">
									<span class="badge preset-tonal-brand font-normal">
										<ClockIcon /> Active
									</span>
									<span class="opacity-80">Last played within 30m</span>
								</div>
								<div class="flex items-center gap-2">
									<span class="badge preset-outlined-surface-500 font-normal">
										<BedIcon /> Idle
									</span>
									<span class="opacity-80">Inactive for over 30m</span>
								</div>
								<div class="flex items-center gap-2">
									<span class="badge preset-tonal-brand font-normal">
										<HourglassIcon /> Session
									</span>
									<span class="opacity-80">Latest session duration</span>
								</div>
								<div class="flex items-center gap-2">
									<span class="badge preset-filled-tertiary-500 font-normal">
										+Points
									</span>
									<span class="opacity-80">
										Gain compared to previous snapshot
									</span>
								</div>
							</div>

							<hr class="hr border-surface-300-700" />

							<div class="space-y-1">
								<p class="font-medium">Usage</p>
								<ul class="list-inside list-disc space-y-0.5">
									<li>Click any player row to view their point history.</li>
									<li>
										Use the timestamp button to inspect past leaderboard
										snapshots.
									</li>
									<li>
										Customize visible row details and sorting in "Settings".
									</li>
								</ul>
							</div>
						</Popover.Content>
					</Popover.Positioner>
				</Popover>
			</div>
		</header>
		<div class="my-auto grid divide-y divide-surface-500/50">
			{#snippet empty()}
				<div
					class="flex flex-col items-center justify-center gap-1 px-4 py-12 text-center"
				>
					<p class="text-sm font-medium opacity-75">No players found</p>
					<p class="text-xs opacity-50">
						There are no entries to display for "{data.reference.name}"
						{data.timestamp
							? `as of ${dateTimeFormat(data.timestamp)}`
							: "yet"}.
					</p>
				</div>
			{/snippet}

			{#if display === "t10"}
				{const sorted = $derived(
					reference.snapshots
						.at(0)
						?.top.toSorted((a, b) =>
							settings.sort === "rank"
								? a.rank - b.rank
								: Temporal.Instant.compare(b.lastPlayed, a.lastPlayed),
						),
				)}

				{#each sorted as user (user.uid)}
					{let sheet = $state<SheetAction>()}
					{let sheetData = $state.raw<ProfileSheetProps["data"]>()}

					{#if sheetData}
						<ProfileSheet bind:sheet data={sheetData} tracker={reference} />
					{/if}

					{const profile = $derived(user.profiles.at(0))}
					<LoaderButton
						loader="manual"
						class="grid gap-y-2 px-3 py-2 hover:bg-surface-100-900/40 md:px-4"
						onclick={async function () {
							const { music_id: musicId = 0 } = params;
							const { snapshots } = await getPlayerSnapshots({
								referenceId: params.reference_id,
								musicId,
								uid: user.uid,
								id: user.id,
							});
							sheetData = {
								snapshots,
								musicId,
								profile: {
									name: profile?.data.name ?? user.name,
									data: profile?.data,
								},
							};
							await tick();
							sheet?.show?.(this);

							track("tracker.detail", { uid: user.uid });
						}}
					>
						{#snippet children({ spinner })}
							<div class="flex items-center gap-x-3 md:gap-x-4">
								<span
									class={[
										"chip size-8",
										user.rank <= 3
											? "preset-filled-brand"
											: "preset-tonal-brand",
									]}
								>
									{user.rank.toString().padStart(2, "0")}
								</span>

								{#if settings.show.avatar && profile?.data.avatar?.situationId}
									<BangDream.Card
										class="shrink-0 max-md:-mx-2 max-md:-my-2 max-md:scale-75"
										data={profile?.data.avatar!}
										style="view-transition-name: profile-avatar-{user.uid}"
									/>
								{/if}

								{const recentlyPlayed = $derived(
									Temporal.Now.instant()
										.since(user.lastPlayed)
										.total("minutes") < 30,
								)}
								<div class="flex flex-1 flex-col items-start gap-0.5 lg:gap-1">
									<span
										class="line-clamp-1 text-xs font-medium break-all sm:text-sm md:text-base"
									>
										{stripFormat(user.name)}
									</span>

									{#if settings.show.introduction && profile?.data.introduction}
										<span class="text-start text-[10px] font-light sm:text-sm">
											{stripFormat(profile.data.introduction)}
										</span>
									{/if}

									{#if settings.show.timestamp}
										<div class="flex flex-wrap gap-0.5">
											<DisplayDate instant={user.lastPlayed} format="relative">
												{#snippet children(out)}
													<span
														class={[
															"badge font-normal max-sm:max-w-30 md:chip",
															recentlyPlayed
																? "preset-tonal-brand"
																: "preset-outlined-surface-500",
														]}
													>
														{#if recentlyPlayed || params.music_id}
															<ClockIcon />
														{:else}
															<BedIcon />
														{/if}

														<span class="truncate">{out}</span>
													</span>
												{/snippet}
											</DisplayDate>

											{#if recentlyPlayed}
												{const session = $derived(user.sessions.at(0))}
												{#if session}
													<DisplayDate
														instant={session.startAt}
														format="relative"
													>
														{#snippet children(out)}
															<span
																class="badge preset-tonal-brand font-normal md:chip"
															>
																<HourglassIcon />

																<span class="truncate">{out}</span>
															</span>
														{/snippet}
													</DisplayDate>
												{/if}
											{/if}
										</div>
									{/if}
								</div>

								<div class="flex items-center gap-1">
									<div class="ml-auto flex flex-col items-end">
										{#if browser}
											<NumberFlow
												plugins={[continuous]}
												trend="+1"
												value={user.point}
											/>

											{#if
												settings.show.pointGain &&
												recentlyPlayed &&
												user.pointGain > 0
											}
												<span
													class="badge preset-filled-tertiary-500 font-normal"
												>
													<NumberFlow prefix="+" value={user.pointGain} />
												</span>
											{/if}
										{:else}
											{user.point.toLocaleString()}
											{#if
												settings.show.pointGain &&
												recentlyPlayed &&
												user.pointGain > 0
											}
												<span
													class="badge preset-filled-tertiary-500 font-normal"
												>
													+{user.pointGain.toLocaleString()}
												</span>
											{/if}
										{/if}
									</div>

									{#if spinner}
										{@render spinner({ size: "size-elem-lg" })}
									{:else}
										<ChevronRightIcon class="size-elem-lg" />
									{/if}
								</div>
							</div>

							{#if settings.show.band && profile?.data.band}
								<BangDream.Band band={profile.data.band} />
							{/if}
						{/snippet}
					</LoaderButton>
				{:else}
					{@render empty()}
				{/each}
			{:else}
				{#each
					Object.entries(
						reference.snapshots.at(0)?.borders?.data.values ?? {},
					) as [key, user] (key)
				}
					{const rank = $derived(Number(key))}
					{let sheet = $state<SheetAction>()}
					{let sheetData = $state.raw<ProfileSheetProps["data"]>()}

					{#if sheetData}
						<ProfileSheet bind:sheet data={sheetData} tracker={reference} />
					{/if}

					<div class="grid gap-y-2 px-3 py-2 md:px-4">
						<div class="flex items-center gap-x-3 md:gap-x-4">
							<span
								class={[
									"chip",
									rank <= 3 ? "preset-filled-brand" : "preset-tonal-brand",
									rank < 1000 ? "size-8" : "h-8 w-12",
								]}
							>
								{rank.toString().padStart(2, "0")}
							</span>

							{#if settings.show.avatar && user.avatar?.situationId}
								<BangDream.Card
									class="shrink-0 max-md:-mx-2 max-md:-my-2 max-md:scale-75"
									data={user.avatar!}
									style="view-transition-name: profile-avatar-{rank}"
								/>
							{/if}

							<div class="flex flex-1 flex-col items-start gap-0.5 lg:gap-1">
								<span
									class="line-clamp-1 text-xs font-medium break-all sm:text-sm md:text-base"
								>
									{stripFormat(user.name)}
								</span>
							</div>

							<div class="flex items-center gap-1">
								<div class="ml-auto flex flex-col items-end">
									{#if browser}
										<NumberFlow
											plugins={[continuous]}
											trend="+1"
											value={user.point}
										/>
									{:else}
										{user.point.toLocaleString()}
									{/if}
								</div>
							</div>
						</div>
					</div>
				{:else}
					{@render empty()}
				{/each}
			{/if}
		</div>
	</article>
</div>

{#if chartSheetData}
	<ChartSheet bind:sheet={chartSheet} data={chartSheetData} {reference} />
{/if}
