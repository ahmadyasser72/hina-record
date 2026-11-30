<script lang="ts">
	import { browser } from "$app/env";
	import type { Snippet } from "svelte";

	import { dateFormat, dateTimeFormat, relativeFormat } from "#lib/date.ts";

	interface Props {
		instant: Temporal.Instant;
		format: "date" | "datetime" | "relative";
		class?: string;
		children?: Snippet<[string]>;
	}

	let { instant, format, class: className, children }: Props = $props();

	const fmts = {
		date: dateFormat,
		datetime: dateTimeFormat,
		relative: relativeFormat,
	} satisfies Record<Props["format"], (instant: Temporal.Instant) => string>;
	const out = $derived(fmts[format](instant));
</script>

{#snippet formatted()}
	{#if children}
		{@render children(out)}
	{:else}
		<span class={className}>{out}</span>
	{/if}
{/snippet}

{#if browser || format === "relative"}
	{@render formatted()}
{:else}
	<span class={className}>
		<spoiler-span>{@render formatted()}</spoiler-span>
	</span>
{/if}
