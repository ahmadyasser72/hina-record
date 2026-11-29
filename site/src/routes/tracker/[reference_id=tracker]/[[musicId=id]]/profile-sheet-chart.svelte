<script module lang="ts">
	import { delay, sentenceCase } from "es-toolkit";

	import { dateFormat } from "#lib/date.ts";

	import type { ProfileSheetProps } from "./profile-sheet.svelte";

	const calculateHourlyData = ({
		data,
		tracker,
	}: Pick<ProfileSheetProps, "data" | "tracker">) => {
		const timeZone = Temporal.Now.timeZoneId();
		const startAt = tracker.startAt
			.toZonedDateTimeISO(timeZone)
			.round({ smallestUnit: "day", roundingMode: "floor" });
		const map = Object.fromEntries(
			Array.from(
				{ length: Math.ceil(tracker.endAt.since(startAt).total("hours")) },
				(_, idx) => [idx, { points: 0, games: 0, gains: [] as number[] }],
			),
		);

		for (const { timestamp, pointGain } of data.snapshots) {
			if (pointGain === 0) continue;

			const hour = Math.floor(
				timestamp.toZonedDateTimeISO(timeZone).since(startAt).total("hours"),
			);

			map[hour].gains.push(pointGain);
			map[hour].points += pointGain;
			map[hour].games += 1;
		}

		return Object.entries(map).map(([hour, value]) => {
			const date = startAt.add({ hours: Number(hour) });

			return {
				...value,
				date: dateFormat(date),
				hour: date.toLocaleString("en-GB", {
					minute: "2-digit",
					hour: "2-digit",
					hour12: true,
				}),
			};
		});
	};

	export interface ProfileSheetChartData {
		hourlyData: ReturnType<typeof calculateHourlyData>;
		activityScale: "points" | "games";
	}
</script>

<script lang="ts">
	import LoaderIcon from "@iconify-svelte/pixelarticons/loader";

	import { track } from "#lib/analytics.ts";

	let { data, tracker }: Pick<ProfileSheetProps, "data" | "tracker"> = $props();

	const hourlyData = $derived(calculateHourlyData({ data, tracker }));

	const charts = {
		heatmap: () => import("./profile-sheet-chart-heatmap.svelte"),
		treemap: () => import("./profile-sheet-chart-treemap.svelte"),
	};

	let chartType = $state<keyof typeof charts>("heatmap");
	let activityScale = $state<ProfileSheetChartData["activityScale"]>("points");

	$effect(() => {
		track("tracker.detail.chart", {
			uid: data.profile.data?.uid,
			type: chartType,
			scale: activityScale,
		});
	});
</script>

<div class="flex flex-col gap-4 pb-4">
	<div class="flex flex-wrap items-center gap-4">
		<label class="label">
			<span class="label-text">Activity scale</span>
			<select class="select field-sm" bind:value={activityScale}>
				<option value="points">Points</option>
				<option value="games">Games</option>
			</select>
		</label>
		<label class="label">
			<span class="label-text">Chart type</span>
			<select class="select field-sm" bind:value={chartType}>
				<option value="heatmap">Heatmap</option>
				<option value="treemap">Treemap</option>
			</select>
		</label>
	</div>
</div>

{#key chartType}
	{#await delay(500).then(() => charts[chartType]())}
		<div class="flex flex-col items-center justify-center gap-1 py-8">
			<LoaderIcon class="size-12 animate-spin" />
			Loading {sentenceCase(chartType)}...
		</div>
	{:then { default: Chart }}
		<Chart {hourlyData} {activityScale} />
	{/await}
{/key}
