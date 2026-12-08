<script lang="ts">
	import MoonIcon from "@iconify-svelte/pixelarticons/moon";
	import SunIcon from "@iconify-svelte/pixelarticons/sun";
	import { Switch } from "@skeletonlabs/skeleton-svelte";

	let checked = $state(false);

	$effect(() => {
		const mode =
			localStorage.getItem("mode") ||
			(window.matchMedia("(prefers-color-scheme: dark)").matches
				? "dark"
				: "light");
		checked = mode === "dark";
	});
</script>

<svelte:head>
	<script>
		document.documentElement.setAttribute(
			"data-mode",
			localStorage.getItem("mode") ||
				(window.matchMedia("(prefers-color-scheme: dark)").matches
					? "dark"
					: "light"),
		);
	</script>
</svelte:head>

<Switch
	{checked}
	onCheckedChange={(event) => {
		const mode = event.checked ? "dark" : "light";
		document.documentElement.setAttribute("data-mode", mode);
		localStorage.setItem("mode", mode);
		checked = event.checked;
	}}
>
	<Switch.Control class="preset-tonal-brand">
		<Switch.Thumb>
			{#snippet children()}
				{#if checked}
					<MoonIcon class="size-3" />
				{:else}
					<SunIcon class="size-3" />
				{/if}
			{/snippet}
		</Switch.Thumb>
	</Switch.Control>
	<Switch.HiddenInput />
</Switch>
