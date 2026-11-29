<script lang="ts">
	import { extent } from "d3-array";
	import { hsl } from "d3-color";
	import { hierarchy as d3Hierarchy, type HierarchyNode } from "d3-hierarchy";
	import { scaleOrdinal, scaleLinear } from "d3-scale";
	import { schemeCategory10 } from "d3-scale-chromatic";
	import {
		Chart,
		Group,
		Layer,
		Rect,
		Text,
		Bounds,
		ChartClipPath,
		RectClipPath,
		Tooltip,
	} from "layerchart";
	import { Treemap } from "layerchart/hierarchy";
	import { cubicOut } from "svelte/easing";
	import { fade } from "svelte/transition";

	import type { ProfileSheetChartData } from "./profile-sheet-chart.svelte";

	let { hourlyData, activityScale }: ProfileSheetChartData = $props();

	const hierarchy = $derived.by(() => {
		const grouped = new Map<string, typeof hourlyData>();
		for (const hourData of hourlyData)
			grouped.getOrInsertComputed(hourData.date, () => []).push(hourData);

		const root = d3Hierarchy({
			name: "root",
			children: Array.from(grouped.entries()).map(([date, hours]) => {
				const day = { name: date, value: 0, points: 0, games: 0 };
				const children = [] as (typeof day)[];

				for (let idx = 0; idx < hours.length; idx += 1) {
					const it = hours[idx];
					day.points += it.points;
					day.games += it.games;
					children.push({
						name: it.hour,
						value: it[activityScale],
						points: it.points,
						games: it.games,
					});
				}

				return { ...day, children };
			}),
			// @ts-expect-error
		}).sum(({ value }) => value);

		return root;
	});

	const colorScale = scaleOrdinal(schemeCategory10);
	const opacityScale = $derived(
		scaleLinear()
			.domain(extent(hourlyData, (it) => it[activityScale]) as [number, number])
			.range([0.3, 1]),
	);

	const getNodeColor = (
		node: HierarchyNode<any>,
		scale: ReturnType<typeof scaleLinear>,
	) => {
		if (node.depth === 0 || !node.parent) return "#ccc";
		else if (node.depth === 1) return colorScale(node.data.name);

		const parentColor = colorScale(node.parent.data.name);
		const color = hsl(parentColor);
		color.opacity = scale(node.data[activityScale]) as number;
		return color.toString();
	};

	let selected = $state.raw<HierarchyNode<any>>();
	$effect(() => {
		if (hourlyData) selected = undefined;
	});

	const handleNodeClick = async (node: HierarchyNode<any>) => {
		if (!node.children && node.parent) {
			selected = selected === node.parent ? hierarchy : node.parent;
		} else {
			selected = selected === node && node.parent ? node.parent : node;
		}
	};
</script>

<Chart height={360}>
	{#snippet children({ context })}
		<Layer>
			<Bounds
				domain={selected as any}
				motion={{ type: "tween", duration: 800, easing: cubicOut }}
			>
				{#snippet children({ xScale, yScale })}
					<ChartClipPath>
						<Treemap
							{hierarchy}
							paddingOuter={4}
							paddingInner={4}
							paddingTop={20}
						>
							{#snippet children({ nodes })}
								{#each nodes as node}
									<Group
										x={xScale(node.x0)}
										y={yScale(node.y0)}
										onclick={() => handleNodeClick(node)}
										onpointermove={(e) => context.tooltip.show(e, node)}
										onpointerleave={context.tooltip.hide}
									>
										{@const width = xScale(node.x1) - xScale(node.x0)}
										{@const height = yScale(node.y1) - yScale(node.y0)}
										{@const color = getNodeColor(node, opacityScale)}
										<g transition:fade={{ duration: 600 }}>
											<Rect
												{width}
												{height}
												stroke={hsl(color).darker(1).toString()}
												fill={color}
												fillOpacity={node.children ? 0.5 : 1}
												rx={4}
											/>
											<RectClipPath {width} {height}>
												<Text
													segments={[
														{ value: node.data.name, class: "font-medium" },
														...(node.depth === 1
															? [
																	{
																		value: ` ${node.value?.toLocaleString() ?? "0"}`,
																		class:
																			"text-[8px] font-extralight opacity-75",
																	},
																]
															: []),
													]}
													fill="currentColor"
													fontSize={node.depth === 1 ? 12 : 10}
													verticalAnchor="start"
													lineHeight={node.depth === 1 ? "12px" : "10px"}
													x={4}
													y={3.6}
												/>
												{#if node.children === undefined}
													<Text
														value={node.value?.toLocaleString() ?? "0"}
														fill="currentColor"
														fontSize={8}
														verticalAnchor="start"
														lineHeight="8px"
														x={4}
														y={16}
														class="font-extralight"
													/>
												{/if}
											</RectClipPath>
										</g>
									</Group>
								{/each}
							{/snippet}
						</Treemap>
					</ChartClipPath>
				{/snippet}
			</Bounds>
		</Layer>

		<Tooltip.Root portal={false}>
			{#snippet children({ data })}
				<Tooltip.Header>{data.data.name}</Tooltip.Header>
				<Tooltip.List>
					<Tooltip.Item
						label="Pts gained"
						value={data.data.points}
						format="integer"
					/>
					<Tooltip.Item
						label="Games played"
						value={data.data.games}
						format="integer"
					/>
				</Tooltip.List>
			{/snippet}
		</Tooltip.Root>
	{/snippet}
</Chart>
