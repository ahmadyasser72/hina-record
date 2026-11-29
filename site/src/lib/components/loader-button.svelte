<script lang="ts">
	import LoaderIcon from "@iconify-svelte/pixelarticons/loader";
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	interface Props extends Omit<HTMLAttributes<HTMLButtonElement>, "children"> {
		children: Snippet<[boolean]>;
		loader?: "auto" | "manual";
		disabled?: boolean;
	}

	let { children, loader = "auto", onclick, ...rest }: Props = $props();
	let loading = $state(false);
</script>

<button
	type="button"
	onclick={onclick
		? async function (event) {
				const timeout = setTimeout(() => (loading = true), 150);
				try {
					await onclick.bind(event.currentTarget)(event);
				} finally {
					clearTimeout(timeout);
					loading = false;
				}
			}
		: undefined}
	disabled={loading}
	{...rest}
>
	{#if loader === "auto" && loading}
		<LoaderIcon class="animate-spin" />
	{:else}
		{@render children(loading)}
	{/if}
</button>
