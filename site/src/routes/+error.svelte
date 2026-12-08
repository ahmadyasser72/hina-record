<script lang="ts">
	import HomeIcon from "@iconify-svelte/pixelarticons/home";

	import hina from "#lib/assets/邦多利-bandori.webp";

	let { error } = $props();
</script>

<div class="grid size-full place-items-center">
	<div
		class="flex flex-col items-center gap-1 rounded-container border border-error-300-700 p-4 pb-2"
	>
		<img src={hina} alt="hina" class="size-64 rounded-container" />
		<p class="text-center text-sm font-medium text-error-700-300">
			Error {error.status}: {error.message}
		</p>
		<a href="/" class="btn preset-filled-brand">
			<HomeIcon />
			Back to home
		</a>
	</div>
</div>
