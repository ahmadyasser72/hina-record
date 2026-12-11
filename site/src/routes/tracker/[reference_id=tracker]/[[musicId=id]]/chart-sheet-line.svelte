<script lang="ts">
	import { schemeTableau10 } from "d3-scale-chromatic";
	import { groupBy, uniqBy } from "es-toolkit";
	import { LineChart, Tooltip, defaultChartPadding } from "layerchart";

	import { dateTimeFormat, toDate } from "#lib/date.ts";
	import { stripFormat } from "@hina-record/shared/format";

	import type { ChartSheetProps } from "./chart-sheet.svelte";

	const { data, reference }: Pick<ChartSheetProps, "data" | "reference"> =
		$props();

	const grouped = $derived(groupBy(data.items.toReversed(), ({ uid }) => uid));
	const uids = $derived(Object.keys(grouped));

	const series = $derived(
		uids.map((uid, idx) => ({
			key: uid,
			data: grouped[uid].map(({ timestamp, ...item }) => ({
				...item,
				timestamp,
				date: toDate(timestamp),
			})),
			color: schemeTableau10[idx % schemeTableau10.length],
		})),
	);
</script>

{#snippet tooltipItem({ uid, name, rank, point }: (typeof data.items)[number])}
	<Tooltip.Item
		label="#{rank} {stripFormat(name)}"
		value={point}
		format="integer"
		color={schemeTableau10[uids.indexOf(uid) % schemeTableau10.length]}
	/>
{/snippet}

<LineChart
	x="date"
	xDomain={[toDate(reference.startAt), toDate(reference.endAt)]}
	y="point"
	{series}
	padding={defaultChartPadding({ right: 10, left: 48, bottom: 20 })}
	height={400}
	brush
	props={{
		tooltip: { context: { mode: "quadtree" } },
		xAxis: { format: "day" },
		yAxis: { format: "metric" },
	}}
>
	{#snippet tooltip()}
		<Tooltip.Root portal={false} class="opacity-60">
			{#snippet children({ data })}
				<Tooltip.Header>
					{dateTimeFormat(data.timestamp)}
				</Tooltip.Header>
				<Tooltip.List>
					{@render tooltipItem(data)}
					<Tooltip.Separator />

					{#key data.date}
						{const items = $derived(
							uniqBy(
								uids
									.map((uid) =>
										grouped[uid].findLast(
											({ timestamp }) =>
												Temporal.Instant.compare(timestamp, data.timestamp) <=
												0,
										),
									)
									.filter((it) => it !== undefined)
									.sort((a, b) => b.point - a.point),
								({ rank }) => rank,
							),
						)}

						{#each items as item (item.uid)}
							{#if item.uid !== data.uid}
								{@render tooltipItem(item)}
							{/if}
						{/each}
					{/key}
				</Tooltip.List>
			{/snippet}
		</Tooltip.Root>
	{/snippet}
</LineChart>
