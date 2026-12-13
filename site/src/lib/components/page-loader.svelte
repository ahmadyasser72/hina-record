<script lang="ts">
	import LoaderIcon from "@iconify-svelte/pixelarticons/loader";
	import type { HTMLAttributes } from "svelte/elements";

	import * as gifs from "#lib/assets/gifs/index.ts";

	const { class: className, ...props }: HTMLAttributes<HTMLElement> = $props();
</script>

<div class={["grid place-items-center opacity-80", className]} {...props}>
	<div class="relative mx-auto">
		<img
			src={gifs.daily.loader}
			alt="loader gif"
			class="size-64 rounded-full object-cover p-1"
		/>

		<div
			class="absolute inset-0 grid place-items-center rounded-full bg-surface-50-950/40 backdrop-blur-xs"
		>
			<LoaderIcon class="size-24 animate-spin" />
		</div>
	</div>
</div>
