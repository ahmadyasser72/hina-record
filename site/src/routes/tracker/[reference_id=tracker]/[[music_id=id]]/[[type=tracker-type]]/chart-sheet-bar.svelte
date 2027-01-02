<script lang="ts">
	import { SegmentedControl } from "@skeletonlabs/skeleton-svelte";
	import { schemeTableau10 } from "d3-scale-chromatic";
	import { groupBy } from "es-toolkit";
	import { BarChart, defaultChartPadding, Tooltip } from "layerchart";

	import { dateTimeFormat } from "#lib/date.ts";
	import { stripFormat } from "@hina-record/shared/format";

	import type { ChartSheetProps } from "./chart-sheet.svelte";

	const { data, reference }: Pick<ChartSheetProps, "data" | "reference"> =
		$props();

	const grouped = $derived(groupBy(data.items.toReversed(), ({ uid }) => uid));
	const uids = $derived(Object.keys(grouped));
	const usernames = $derived(
		Object.fromEntries(uids.map((uid) => [uid, grouped[uid][0].name])),
	);

	let hoursInterval = $state(24);
	const windowed = $derived.by(() => {
		const buckets = new Map<number, Record<string, number>>();

		const timeZone = Temporal.Now.timeZoneId();
		const defaultPoints = Object.fromEntries(uids.map((uid) => [uid, 0]));
		for (
			let current = reference.startAt
				.toZonedDateTimeISO(timeZone)
				.round({ roundingMode: "floor", smallestUnit: "day" });
			Temporal.Instant.compare(current, reference.endAt) < 0;
			current = current.add({ hours: hoursInterval })
		) {
			buckets.set(current.epochMilliseconds, { ...defaultPoints });
		}

		for (const uid of uids) {
			const items = grouped[uid];
			for (const { timestamp, pointGain } of items) {
				if (pointGain === 0) continue;

				const zoned = timestamp.toZonedDateTimeISO(timeZone).round({
					roundingMode: "floor",
					smallestUnit: "hours",
				});
				const key = zoned.with({
					hour: Math.floor(zoned.hour / hoursInterval) * hoursInterval,
				}).epochMilliseconds;

				const bucket = buckets.get(key)!;
				bucket[uid] += pointGain;
			}
		}

		return Array.from(buckets.entries()).map(([timestamp, o]) => ({
			timestamp: Temporal.Instant.fromEpochMilliseconds(timestamp),
			date: new Date(timestamp),
			...o,
		}));
	});

	const series = $derived(
		uids.map((uid, idx) => ({
			key: uid,
			color: schemeTableau10[idx % schemeTableau10.length],
		})),
	);
</script>

{#snippet tooltipItem(uid: string, value: number)}
	<Tooltip.Item
		label={stripFormat(usernames[uid])}
		{value}
		format="integer"
		color={schemeTableau10[uids.indexOf(uid) % schemeTableau10.length]}
	/>
{/snippet}

<SegmentedControl
	value={hoursInterval.toString()}
	onValueChange={({ value }) => (hoursInterval = Number(value))}
	class="pb-4"
>
	<SegmentedControl.Label>Interval</SegmentedControl.Label>
	<SegmentedControl.Control>
		<SegmentedControl.Indicator />
		<SegmentedControl.Item value="6">
			<SegmentedControl.ItemText>6H</SegmentedControl.ItemText>
			<SegmentedControl.ItemHiddenInput />
		</SegmentedControl.Item>
		<SegmentedControl.Item value="8">
			<SegmentedControl.ItemText>8H</SegmentedControl.ItemText>
			<SegmentedControl.ItemHiddenInput />
		</SegmentedControl.Item>
		<SegmentedControl.Item value="12">
			<SegmentedControl.ItemText>12H</SegmentedControl.ItemText>
			<SegmentedControl.ItemHiddenInput />
		</SegmentedControl.Item>
		<SegmentedControl.Item value="24">
			<SegmentedControl.ItemText>24H</SegmentedControl.ItemText>
			<SegmentedControl.ItemHiddenInput />
		</SegmentedControl.Item>
	</SegmentedControl.Control>
</SegmentedControl>

<BarChart
	data={windowed}
	x="date"
	padding={defaultChartPadding({ right: 10, left: 48, bottom: 20 })}
	{series}
	height={400}
	props={{
		xAxis: {
			format: "day",
			tickOcclusion: { priority: "start", padding: 1 },
		},
		yAxis: { format: "metric" },
	}}
>
	{#snippet tooltip()}
		<Tooltip.Root portal={false} class="opacity-80">
			{#snippet children({ data })}
				<Tooltip.Header>
					{dateTimeFormat(data.timestamp)} &mdash;
					{dateTimeFormat(
						data.timestamp.add({ hours: hoursInterval - 1, minutes: 59 }),
					)}
				</Tooltip.Header>
				<Tooltip.List>
					{#key data.date}
						{const items = $derived(
							uids
								.map((uid) => ({ uid, value: data[uid] }))
								.sort((a, b) => b.value - a.value)
								.slice(0, 10),
						)}

						{#each items as item (item.uid)}
							{@render tooltipItem(item.uid, item.value)}
						{/each}
					{/key}
				</Tooltip.List>
			{/snippet}
		</Tooltip.Root>
	{/snippet}
</BarChart>
