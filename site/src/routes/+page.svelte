<script lang="ts">
	import * as gifs from "#lib/assets/gifs/index.ts";
</script>

<div class="grid size-full place-items-center">
	<div
		class="flex flex-col items-center gap-1 rounded-container border border-surface-300-700 p-4 pb-2"
	>
		<img
			src={gifs.daily.loader}
			alt="loader gif"
			class="size-64 rounded-container object-cover"
		/>
		<p class="text-sm opacity-60">This page is under construction...</p>
	</div>
</div>
