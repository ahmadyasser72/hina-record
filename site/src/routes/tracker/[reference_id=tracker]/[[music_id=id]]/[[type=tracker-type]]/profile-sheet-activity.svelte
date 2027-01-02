<script lang="ts">
	import ArrowBigDownIcon from "@iconify-svelte/pixelarticons/arrow-big-down";
	import ArrowBigUpIcon from "@iconify-svelte/pixelarticons/arrow-big-up";
	import BedIcon from "@iconify-svelte/pixelarticons/bed";
	import GamepadIcon from "@iconify-svelte/pixelarticons/gamepad";
	import HourglassIcon from "@iconify-svelte/pixelarticons/hourglass";
	import { SegmentedControl } from "@skeletonlabs/skeleton-svelte";
	import { sumBy } from "es-toolkit";

	import DisplayDate from "#lib/components/display-date.svelte";

	import type { ProfileSheetProps, Snapshot } from "./profile-sheet.svelte";

	let { data }: Pick<ProfileSheetProps, "data"> = $props();

	let maxSessionBreak = $state(30);
	let displayRankChanges = $state(false);
	let displayMetrics = $state(true);

	type Activity =
		| {
				id: string;
				kind: "points";
				start: Snapshot;
				end: Snapshot;
				points: number;
				games: number;
		  }
		| {
				id: string;
				kind: "rank";
				snapshot: Snapshot;
				from: number;
				to: number;
		  };

	const activities = $derived(
		data.snapshots
			.reduce<Activity[]>((acc, next, idx, snapshots) => {
				if (next.pointGain > 0) {
					const last = acc.at(-1);
					if (
						last?.kind === "points" &&
						next.timestamp.since(last.end.timestamp).total("minutes") <=
							(maxSessionBreak ?? 30)
					) {
						last.end = next;
						last.points += next.pointGain;
						last.games += 1;
					} else {
						acc.push({
							id: `points:${next.id}`,
							kind: "points",
							start: next,
							end: next,
							points: next.pointGain,
							games: 1,
						});
					}
				}

				if (displayRankChanges && idx > 0) {
					const previous = snapshots.at(idx - 1);
					if (previous && next.rank !== previous.rank) {
						acc.push({
							id: `rank:${next.id}`,
							kind: "rank",
							snapshot: next,
							from: previous.rank,
							to: next.rank,
						});
					}
				}

				return acc;
			}, [])
			.toReversed(),
	);

	const calculateMetrics = (
		from: Snapshot,
		to: Snapshot,
		points: number,
		games: number,
	) => {
		const duration = to.timestamp
			.since(from.timestamp)
			.add({ minutes: 3 })
			.total("hour");

		return {
			average: points / games,
			pointsPerHour: points / duration,
			gamesPerHour: games / duration,
		};
	};
</script>

{#snippet metricsBadge(value: number, label: string)}
	<span class="badge preset-tonal-brand font-normal">
		~{value.toLocaleString("en-GB", {
			notation: "compact",
			compactDisplay: "short",
			maximumFractionDigits: 2,
		})}
		{label}
	</span>
{/snippet}

<div class="mx-auto grid w-max gap-4 pb-4">
	<SegmentedControl
		value={maxSessionBreak.toString()}
		onValueChange={({ value }) => (maxSessionBreak = Number(value))}
	>
		<SegmentedControl.Label>Max session break</SegmentedControl.Label>
		<SegmentedControl.Control>
			<SegmentedControl.Indicator />

			{#each [15, 30, 60, 120].map(String) as minutes}
				<SegmentedControl.Item value={minutes}>
					<SegmentedControl.ItemText>{minutes}m</SegmentedControl.ItemText>
					<SegmentedControl.ItemHiddenInput />
				</SegmentedControl.Item>
			{/each}
		</SegmentedControl.Control>
	</SegmentedControl>
	<div class="flex flex-wrap justify-evenly gap-x-4 gap-y-2">
		<label class="flex items-center gap-x-2">
			<input
				class="checkbox"
				type="checkbox"
				bind:checked={displayRankChanges}
			/>
			<p>Rank changes</p>
		</label>
		<label class="flex items-center gap-x-2">
			<input class="checkbox" type="checkbox" bind:checked={displayMetrics} />
			<p>Metrics</p>
		</label>
	</div>
</div>

{#if displayMetrics}
	<div class="pb-2 text-center">
		{const [first, last] = $derived([
			data.snapshots[0],
			data.snapshots.at(-1)!,
		])}
		{const points = $derived(last.point - first.point)}
		{const games = $derived(
			sumBy(data.snapshots, ({ pointGain }) => (pointGain > 0 ? 1 : 0)),
		)}
		{const metrics = $derived(calculateMetrics(first, last, points, games))}

		<span class="text-sm font-medium">Overall metrics</span>
		<div class="flex flex-wrap justify-center gap-1">
			{@render metricsBadge(metrics.average, "Pts/game")}
			{@render metricsBadge(metrics.pointsPerHour, "Pts/hour")}
			{@render metricsBadge(metrics.gamesPerHour, "games/hour")}
		</div>
	</div>
{/if}

<div class="grid space-y-1">
	{#each activities as activity, idx (activity.id)}
		<div class="grid grid-cols-[1fr_auto_1fr] gap-3 pb-3">
			<div class="flex flex-col items-end justify-center text-xs">
				{#if activity.kind === "points"}
					{#if activity.start !== activity.end}
						<span class="mb-0.5 badge preset-filled-brand font-normal">
							<HourglassIcon />
							{activity.end.timestamp
								.since(activity.start.timestamp, {
									smallestUnit: "minutes",
									largestUnit: "hours",
								})
								.toLocaleString("en-CA")}
						</span>

						<DisplayDate instant={activity.end.timestamp} format="datetime" />
					{/if}

					<DisplayDate instant={activity.start.timestamp} format="datetime" />
				{:else}
					<DisplayDate
						instant={activity.snapshot.timestamp}
						format="datetime"
					/>
				{/if}

				{const next = $derived(activities.at(idx + 1))}
				{#if next}
					{const from = $derived(
						next.kind === "rank" ? next.snapshot.timestamp : next.end.timestamp,
					)}
					{const to = $derived(
						activity.kind === "rank"
							? activity.snapshot.timestamp
							: activity.start.timestamp,
					)}

					{#if from !== to}
						{const duration = $derived(
							to.since(from, {
								smallestUnit: "minutes",
								largestUnit: "hours",
							}),
						)}
						<span class="mt-0.5 badge preset-tonal-brand font-normal">
							{#if duration.total("minutes") > maxSessionBreak}
								<BedIcon />
							{/if}

							{duration.toLocaleString("en-CA")} later
						</span>
					{/if}
				{/if}
			</div>

			<div class="flex flex-col items-center">
				<div
					class={[
						"size-8",
						activity.kind === "rank"
							? activity.to < activity.from
								? "text-success-600-400"
								: "text-error-600-400"
							: "text-primary-600-400",
					]}
				>
					{#if activity.kind === "rank"}
						{#if activity.to < activity.from}
							<ArrowBigUpIcon />
						{:else}
							<ArrowBigDownIcon />
						{/if}
					{:else}
						<GamepadIcon />
					{/if}
				</div>

				{#if idx !== activities.length - 1}
					<div class="w-px flex-1 bg-surface-300-700"></div>
				{/if}
			</div>

			<div class="flex flex-col justify-center gap-0.5">
				{#if activity.kind === "rank"}
					<span class="text-sm opacity-60">
						{activity.snapshot.point.toLocaleString()}
					</span>
					<span class="font-medium">
						#{activity.from} -> #{activity.to} ({(
							activity.from - activity.to
						).toLocaleString("en-GB", {
							signDisplay: "exceptZero",
						})})
					</span>
				{:else}
					<span class="inline-flex flex-wrap items-center gap-x-1">
						<span class="text-sm opacity-60">
							{activity.end.point.toLocaleString()}
						</span>
						<span class="badge preset-filled-tertiary-500 font-normal">
							+{activity.points.toLocaleString()} Pts
						</span>
					</span>
					<span class="text-sm text-surface-500">
						{activity.games}
						{activity.games === 1 ? "game" : "games"} played
					</span>

					{#if displayMetrics && activity.games > 1}
						{const metrics = $derived(
							calculateMetrics(
								activity.start,
								activity.end,
								activity.points,
								activity.games,
							),
						)}

						<div class="flex flex-wrap gap-0.5">
							{@render metricsBadge(metrics.average, "Pts/game")}
							{@render metricsBadge(metrics.pointsPerHour, "Pts/hour")}
							{@render metricsBadge(metrics.gamesPerHour, "games/hour")}
						</div>
					{/if}
				{/if}
			</div>
		</div>
	{/each}
</div>
