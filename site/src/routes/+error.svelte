<script lang="ts">
	import { resolve } from "$app/paths";
	import HomeIcon from "@iconify-svelte/pixelarticons/home";

	import * as gifs from "#lib/assets/gifs/index.ts";

	let { error } = $props();
</script>

<div class="grid size-full place-items-center">
	<div
		class="flex flex-col items-center gap-1 rounded-container border border-error-300-700 bg-error-50-950/60 p-4 pb-2"
	>
		<img
			src={gifs.daily.errors}
			alt="error gif"
			class="size-64 rounded-container object-cover"
		/>
		<p class="text-center text-sm font-medium text-error-700-300">
			Error {error.status}: {error.message}
		</p>
		<a href={resolve("/")} class="btn preset-filled-brand">
			<HomeIcon />
			Back to home
		</a>
	</div>
</div>
