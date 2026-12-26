<script lang="ts">
	import { page } from "$app/state";
	import PlayIcon from "@iconify-svelte/pixelarticons/play";
	import { SegmentedControl } from "@skeletonlabs/skeleton-svelte";
	import { onMount } from "svelte";

	import { track } from "#lib/analytics.ts";
	import PageLoader from "#lib/components/page-loader.svelte";

	import type { PageProps } from "./$types";
	import { getStamps } from "./query.remote";

	let { data: _ }: PageProps = $props();

	let selected = $state<string>();
	let sort = $state<"default" | "latest">("latest");
	let showVoiced = $state(true);

	onMount(async () => {
		const hash = page.url.hash;
		if (!hash) return;

		await getStamps();
		const id = hash.slice(1);
		const focus = document.querySelector<HTMLElement>(`[data-stamp=${id}]`);
		focus?.scrollIntoView({ behavior: "smooth", block: "center" });
		if (focus) selected = focus.dataset.stamp;
	});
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

	{#await getStamps()}
		<PageLoader class="flex-1" />
	{:then data}
		{#if data}
			{const stamps = $derived.by(() => {
				const all = Object.values(data[0]);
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

			<div class="grid grid-cols-3 gap-2 lg:grid-cols-6 xl:grid-cols-8">
				{#each stamps as stamp (stamp.id)}
					{let audio = $state<HTMLAudioElement>()}
					{let playing = $state(false)}
					{const voiced = $derived(stamp.voice && stamp.withVoice)}
					<a
						class={[
							"relative scroll-mt-2 card border-2 bg-surface-50-950/40 p-2 backdrop-blur-xs",
							selected === stamp.image
								? "border-primary-500"
								: "border-dashed border-surface-300-700",
						]}
						data-stamp={stamp.image}
						href="#{stamp.image}"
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
								`/proxy/bestdori/stamp.audio/${stamp.voice}.mp3`,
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
					>
						<img
							src="/proxy/bestdori/stamp.image/{stamp.image}.png"
							alt={stamp.image}
							loading="lazy"
							class="aspect-40/33 w-full"
						/>

						{#if voiced}
							<button
								class="absolute right-1 bottom-1 btn-icon preset-tonal-brand backdrop-blur-xs btn-sm"
								disabled={playing}
							>
								<PlayIcon />
							</button>
						{/if}
					</a>
				{/each}
			</div>
		{/if}
	{/await}
</div>
