<script module lang="ts">
	import type { SheetAction } from "#lib/components/sheet.svelte";
	import type { Tracker } from "@hina-record/shared/db/schema";

	import type { getUniqueSnapshots } from "./query.remote";

	export interface ChartSheetProps {
		reference: Pick<Tracker.Reference, "startAt" | "endAt" | "name">;
		data: Awaited<ReturnType<typeof getUniqueSnapshots>>;
		sheet?: SheetAction;
	}
</script>

<script lang="ts">
	import { SegmentedControl } from "@skeletonlabs/skeleton-svelte";
	import { startCase } from "es-toolkit";

	import { track } from "#lib/analytics.ts";
	import PageLoader from "#lib/components/page-loader.svelte";
	import Sheet from "#lib/components/sheet.svelte";

	let { sheet = $bindable(), data, reference }: ChartSheetProps = $props();

	const charts = {
		pointTrend: () => import("./chart-sheet-line.svelte"),
		pointGain: () => import("./chart-sheet-bar.svelte"),
	};

	let chartType = $state<keyof typeof charts>("pointTrend");
</script>

<Sheet bind:sheet>
	{#snippet header()}
		<div class="pb-2">
			<h5 class="text-center h5">
				{reference.name}
			</h5>
		</div>
	{/snippet}

	{#snippet content()}
		<div class="grid space-y-2 divide-y divide-surface-300-700">
			{#key chartType}
				{#await charts[chartType]()}
					<PageLoader class="py-8" />
				{:then { default: Chart }}
					<Chart {data} {reference} />
				{/await}
			{/key}
		</div>
	{/snippet}

	{#snippet footer()}
		<div class="flex justify-end gap-4">
			<SegmentedControl
				value={chartType}
				onValueChange={({ value }) => {
					chartType = value as typeof chartType;
					track("tracker.chart.switch", { type: value! });
				}}
				class="flex-1"
			>
				<SegmentedControl.Control class="border border-surface-200-800">
					<SegmentedControl.Indicator />

					{#each Object.keys(charts) as type (type)}
						<SegmentedControl.Item value={type}>
							<SegmentedControl.ItemText>
								{startCase(type)}
							</SegmentedControl.ItemText>
							<SegmentedControl.ItemHiddenInput />
						</SegmentedControl.Item>
					{/each}
				</SegmentedControl.Control>
			</SegmentedControl>

			<button
				class="btn preset-tonal"
				type="button"
				onclick={() => sheet?.hide()}
			>
				Close
			</button>
		</div>
	{/snippet}
</Sheet>
