<script lang="ts">
	import { resolve } from "$app/paths";
	import Volume2Icon from "@iconify-svelte/pixelarticons/volume-2";
	import { SegmentedControl } from "@skeletonlabs/skeleton-svelte";
	import { chunk } from "es-toolkit";
	import { MediaQuery } from "svelte/reactivity";
	import { WindowVirtualizer } from "virtua/svelte";

	import { track } from "#lib/analytics.ts";
	import PageLoader from "#lib/components/page-loader.svelte";

	import type { PageProps } from "./$types";
	import { getStamps } from "./query.remote";

	let { data: _ }: PageProps = $props();

	const isLarge = new MediaQuery("width >= 64rem");
	const isExtraLarge = new MediaQuery("width >= 80rem");

	let selected = $state<string>();
	let sort = $state<"default" | "latest">("latest");
	let showVoiced = $state(true);
</script>

<div class="flex min-h-full flex-col gap-4">
	<div class="flex items-center justify-center gap-4 max-sm:flex-col sm:gap-8">
		<SegmentedControl
			value={sort}
			onValueChange={({ value }) => (sort = value as typeof sort)}
			class="flex-row items-center gap-2 sm:gap-4"
		>
			<SegmentedControl.Label class="text-base">Sort</SegmentedControl.Label>
			<SegmentedControl.Control>
				<SegmentedControl.Indicator />
				<SegmentedControl.Item value="default">
					<SegmentedControl.ItemText>Default</SegmentedControl.ItemText>
					<SegmentedControl.ItemHiddenInput />
				</SegmentedControl.Item>
				<SegmentedControl.Item value="latest">
					<SegmentedControl.ItemText>Latest</SegmentedControl.ItemText>
					<SegmentedControl.ItemHiddenInput />
				</SegmentedControl.Item>
			</SegmentedControl.Control>
		</SegmentedControl>

		<label class="flex items-center space-x-2">
			<input class="checkbox" type="checkbox" bind:checked={showVoiced} />
			<p>Voiced stamps</p>
		</label>
	</div>

	<svelte:boundary>
		{#snippet pending()}
			<PageLoader class="flex-1" />
		{/snippet}

		{const data = $derived(await getStamps())}
		{const stamps = $derived.by(() => {
			const all = Object.values(data![0]);
			const stamps = showVoiced
				? all
				: all.filter(({ withVoice }) => !withVoice);

			return (
				sort === "latest"
					? stamps.toSorted((a, b) => {
							if (a.publishedAt == b.publishedAt) return 0;
							if (!a.publishedAt) return 1;
							if (!b.publishedAt) return -1;

							return Number(b.publishedAt) - Number(a.publishedAt);
						})
					: stamps
			).toSorted((a, b) => {
				if (a.withVoice == b.withVoice) return 0;
				if (!a.withVoice) return 1;
				if (!b.withVoice) return -1;

				return Number(b.withVoice) - Number(a.withVoice);
			});
		})}

		<WindowVirtualizer
			data={chunk(stamps, isExtraLarge.current ? 8 : isLarge.current ? 6 : 3)}
			getKey={(stamps) => stamps.map(({ id }) => id).join(".")}
		>
			{#snippet children(stamps)}
				<div class="my-1 grid grid-cols-3 gap-2 lg:grid-cols-6 xl:grid-cols-8">
					{#each stamps as stamp (stamp.id)}
						{let audio = $state<HTMLAudioElement>()}
						{let playing = $state(false)}
						{const voiced = $derived(stamp.voice && stamp.withVoice)}
						<button
							class={[
								"relative card border-2 bg-surface-50-950/40 p-2 backdrop-blur-xs",
								selected === stamp.image
									? "border-primary-500"
									: "border-dashed border-surface-300-700",
							]}
							onclick={(event) => {
								selected = stamp.image;
								event.currentTarget.scrollIntoView({
									behavior: "smooth",
									block: "center",
								});

								if (!voiced) {
									track("stamp.click", { stamp: stamp.image });
									return;
								} else if (playing) {
									return;
								}

								audio ??= new Audio(
									resolve("/proxy/bestdori/stamp.audio/[name].mp3", {
										name: stamp.voice,
									}),
								);
								audio.addEventListener("ended", () => (playing = false), {
									once: true,
								});

								playing = true;
								audio.play();
								track("stamp.play", {
									stamp: stamp.image,
									voice: stamp.voice,
								});
							}}
							style:view-transition-name={stamp.image}
							disabled={playing}
						>
							<img
								src={resolve("/proxy/bestdori/stamp.image/[name].png", {
									name: stamp.image,
								})}
								alt={stamp.image}
								loading="lazy"
								class="aspect-40/33 w-full"
							/>

							{#if voiced}
								<div
									class="absolute right-1 bottom-1 btn-icon preset-tonal-brand backdrop-blur-xs btn-sm"
								>
									<Volume2Icon />
								</div>
							{/if}
						</button>
					{/each}
				</div>
			{/snippet}
		</WindowVirtualizer>

		<div class="grid grid-cols-3 gap-2 lg:grid-cols-6 xl:grid-cols-8"></div>
	</svelte:boundary>
</div>
