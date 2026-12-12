<script lang="ts">
	import { Popover } from "@skeletonlabs/skeleton-svelte";
	import type { Snippet } from "svelte";

	import RangeSlider from "./range-slider.svelte";

	interface Props {
		value: [number, number];
		onValueChange?: (value: [number, number]) => void;
		min: number;
		max: number;
		label: string;
		triggerClass?: string | string[];
		triggerTitle?: string;
		children?: Snippet;
	}

	let {
		value,
		onValueChange,
		min,
		max,
		label,
		triggerClass = "",
		triggerTitle = "",
		children,
	}: Props = $props();
</script>

<Popover>
	<Popover.Trigger class={triggerClass} title={triggerTitle}>
		{@render children?.()}
	</Popover.Trigger>

	<Popover.Positioner class="z-10">
		<Popover.Content
			class="card border border-surface-300-700 bg-surface-50-950/60 px-3 pt-2 pb-4 backdrop-blur-xs"
		>
			<div class="w-48">
				<RangeSlider {value} {min} {max} {label} {onValueChange} />
			</div>
		</Popover.Content>
	</Popover.Positioner>
</Popover>
