<script lang="ts">
	import ChevronRightIcon from "@iconify-svelte/pixelarticons/chevron-right";
	import ClockIcon from "@iconify-svelte/pixelarticons/clock";
	import { MediaQuery } from "svelte/reactivity";
	import { WindowMasonry } from "virtua/svelte";

	import * as BangDream from "#lib/components/bang-dream/index.ts";
	import { dateFormat } from "#lib/date.ts";
	import { stripFormat } from "#lib/format.ts";

	import type { PageProps } from "./$types";
	import { getProfiles } from "./query.remote";

	let { data }: PageProps = $props();
	const { now } = $derived(data);

	const isLarge = new MediaQuery("width >= 64rem");
	const isExtraLarge = new MediaQuery("width >= 80rem");

	const profiles = getProfiles();
	const sorted = $derived(
		profiles.ready && profiles.current
			? Object.values(profiles.current).toSorted((a, b) =>
					stripFormat(a.data.userName).localeCompare(
						stripFormat(b.data.userName),
					),
				)
			: [],
	);

	let search = $state("");
	const filtered = $derived.by(() => {
		if (!search) return [];

		const term = search.toLowerCase();
		return sorted.filter(
			({ data }) =>
				data.userName.toLowerCase().includes(term) ||
				data.introduction.toLowerCase().includes(term),
		);
	});
</script>

<div class="grid gap-4">
	<div
		class="sticky top-2 z-10 place-self-center rounded-container border border-surface-300-700 bg-surface-50-950/20 p-2 backdrop-blur-xs"
	>
		<label class="label w-48 text-center">
			<span class="label-text">Search</span>
			<input class="input field-sm" bind:value={search} />
		</label>
	</div>

	<WindowMasonry
		data={filtered.length > 0 ? filtered : sorted}
		lanes={isExtraLarge.current ? 4 : isLarge.current ? 3 : 2}
		getKey={({ id }) => id}
		gap={isLarge.current ? 8 : 4}
	>
		{#snippet children({ data, timestamp, avatar })}
			<button
				class="h-max w-full divide-y divide-surface-500/50 card border border-surface-200-800 bg-surface-50-950/20"
			>
				<header
					class="flex items-center gap-x-3 px-2 py-1.5 sm:py-2 md:gap-x-4"
				>
					{#if avatar}
						<BangDream.Card
							class="shrink-0 max-md:-mx-2 max-md:-my-2 max-md:scale-75"
							data={avatar}
						/>
					{/if}

					<div class="flex flex-1 flex-col items-start gap-0.5 lg:gap-1">
						<span
							class="line-clamp-1 text-xs font-medium sm:text-sm md:text-base"
							>{stripFormat(data.userName) || data.userName}</span
						>

						{const introduction = $derived(stripFormat(data.introduction))}
						{#if introduction}
							<span class="text-start text-[10px] font-light sm:text-sm"
								>{introduction}</span
							>
						{/if}
					</div>
				</header>

				<div class="flex items-center gap-4 px-2 py-1.5 sm:py-2">
					<div class="flex flex-1 flex-wrap gap-x-0.5 gap-y-1">
						<span
							class={[
								"badge font-normal",
								Temporal.Instant.compare(
									now.subtract({ hours: 24 * 7 }),
									Temporal.Instant.fromEpochMilliseconds(timestamp),
								) < 0
									? "preset-tonal-brand"
									: "preset-outlined-surface-500",
							]}
						>
							<ClockIcon />

							{dateFormat(Temporal.Instant.fromEpochMilliseconds(timestamp))}
						</span>
					</div>

					<ChevronRightIcon class="size-4" />
				</div>
			</button>
		{/snippet}
	</WindowMasonry>
</div>
