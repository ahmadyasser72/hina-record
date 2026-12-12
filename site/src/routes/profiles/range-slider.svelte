<script lang="ts">
	import { Slider } from "@skeletonlabs/skeleton-svelte";
	import { clamp } from "es-toolkit";

	interface Props {
		value: [number, number];
		onValueChange?: (value: [number, number]) => void;
		min: number;
		max: number;
		label: string;
	}

	let { value, onValueChange, min, max, label }: Props = $props();
	const format = (value: number) => clamp(value, min, max).toLocaleString();
</script>

<Slider
	{value}
	{min}
	{max}
	onValueChange={({ value: [v0, v1] }) => onValueChange?.([v0, v1])}
>
	<Slider.Label class="flex justify-between text-xs">
		<span>{label}</span>
		<span>{format(value[0])} &mdash; {format(value[1])}</span>
	</Slider.Label>
	<Slider.Control>
		<Slider.Track>
			<Slider.Range />
		</Slider.Track>
		<Slider.Thumb index={0}>
			<Slider.HiddenInput />
		</Slider.Thumb>
		<Slider.Thumb index={1}>
			<Slider.HiddenInput />
		</Slider.Thumb>
	</Slider.Control>
</Slider>
