<script lang="ts">
	import { extent } from "d3-array";
	import { scaleBand, scaleLinear } from "d3-scale";
	import { Chart, Cell, Tooltip } from "layerchart";
	import { Axis, Layer } from "layerchart/svg";

	import type { ProfileSheetChartData } from "./profile-sheet-chart.svelte";

	let { hourlyData, activityScale }: ProfileSheetChartData = $props();
</script>

<div class="px-2 sm:px-4">
	<Chart
		data={hourlyData}
		x="hour"
		xScale={scaleBand()}
		y="date"
		yScale={scaleBand()}
		yRange={[0, hourlyData.length]}
		c={activityScale}
		cScale={scaleLinear()}
		cDomain={extent(hourlyData, (it) => it[activityScale])}
		cRange={["transparent", "#824fe1" /* var(--color-primary-500) */]}
		padding={{ left: 40 }}
		height={hourlyData.length + 24}
		tooltipContext={{ mode: "band" }}
	>
		{#snippet children({ context })}
			<Layer>
				<Axis
					placement="bottom"
					rule
					tickLabelProps={{ rotate: -45, textAnchor: "end" }}
					tickOcclusion={{ priority: "start", padding: 1 }}
				/>
				<Axis placement="left" rule />
				<Cell
					x="hour"
					y="date"
					fill={activityScale}
					insets={{ all: 1 }}
					rx={4}
				/>
			</Layer>

			{#if context.tooltip.data?.[activityScale]}
				<Tooltip.Root portal={false}>
					{#snippet children({ data })}
						<Tooltip.Header value={`${data.date} ${data.hour}`} />
						<Tooltip.List>
							<Tooltip.Item
								label="Pts gained"
								value={data.points}
								format="integer"
							/>
							<Tooltip.Item
								label="Games played"
								value={data.games}
								format="integer"
							/>
						</Tooltip.List>
					{/snippet}
				</Tooltip.Root>
			{/if}
		{/snippet}
	</Chart>
</div>
