<script lang="ts">
	import DateTimeIcon from "@iconify-svelte/pixelarticons/date-time";
	import ZapIcon from "@iconify-svelte/pixelarticons/zap";

	import * as assets from "#lib/bang-dream.ts";
	import DisplayDate from "#lib/components/display-date.svelte";
	import { durationFormat } from "#lib/date.ts";
	import {
		CardParameter,
		GbpCharacter,
	} from "@hina-record/shared/db/schema/tables/profile.types";

	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();
</script>

<div class="grid w-full gap-4 lg:grid-cols-2 xl:grid-cols-3">
	{#await data.references}
		{#each { length: 12 }}
			<div
				class="h-max divide-y divide-surface-100-900 card border border-surface-200-800 bg-surface-50-950/20"
			>
				<header class="pt-2 pb-4">
					<div class="aspect-9/4 placeholder w-full"></div>
				</header>

				<footer class="flex items-center justify-between gap-4 p-4">
					<div class="flex flex-col justify-center gap-2">
						<div class="flex items-center gap-1">
							<div class="h-5 placeholder w-24 rounded-full"></div>
							<div class="h-5 placeholder w-16 rounded-full"></div>
						</div>

						<div class="flex gap-1">
							{#each { length: 4 } as _}
								<div class="placeholder-circle size-6 placeholder"></div>
							{/each}
						</div>
					</div>

					<div class="flex flex-col items-end gap-2">
						<div class="h-3 placeholder w-32"></div>
						<div class="h-3 placeholder w-32"></div>
					</div>
				</footer>
			</div>
		{/each}
	{:then references}
		{#each references as reference (reference.id)}
			{const slug = $derived(reference.id.replace(":", "-"))}
			<a
				href="/tracker/{reference.id}"
				class="relative h-max divide-y divide-surface-500/50 card border border-surface-200-800 bg-surface-50-950/20"
			>
				{const assetBundleName = $derived(
					reference.data.metadata.case === "monthly"
						? reference.data.metadata.value.assetBundleName
						: reference.data.metadata.value?.event?.assetBundleName,
				)}
				{#if assetBundleName}
					<img
						src="/proxy/bestdori/tracker.background/{assetBundleName}.png"
						class="absolute size-full rounded-container object-cover opacity-40 brightness-115 dark:brightness-80"
						alt={reference.name}
						style:view-transition-name="tracker-background-{slug}"
					/>

					<header class="pt-2 pb-4">
						<img
							src="/proxy/bestdori/tracker.logo/{assetBundleName}.png"
							class="aspect-9/4 w-full"
							alt={reference.name}
							style:view-transition-name="tracker-banner-{slug}"
						/>
					</header>
				{:else}
					<header class="p-4 text-center">
						<h5 class="h5" style:view-transition-name="tracker-name-{slug}">
							{reference.name}
						</h5>
					</header>
				{/if}

				<footer class="flex flex-col items-center gap-2 p-4">
					{const event = $derived(
						reference.data.metadata.value &&
							"event" in reference.data.metadata.value &&
							reference.data.metadata.value.data,
					)}

					<div class="flex gap-1">
						<span
							class="badge h-5 preset-filled-brand font-normal uppercase"
							style:view-transition-name="tracker-id-{slug}">{slug}</span
						>
						<span
							class="badge h-5 preset-tonal-brand font-normal"
							style:view-transition-name="tracker-duration-{slug}"
						>
							{durationFormat(reference.endAt.since(reference.startAt))}
						</span>

						{#if event}
							<span
								class="badge h-5 preset-tonal-brand font-normal capitalize"
								style:view-transition-name="tracker-attribute-{slug}"
							>
								{const attribute = $derived(event.attributes.at(0)?.attribute)}
								{#if attribute}
									{const AttributeSvg = $derived(assets.attributes[attribute])}
									<AttributeSvg class="size-3" />
								{/if}
								{reference.type}
							</span>

							{#if "eventCharacterParameterBonus" in event && event.eventCharacterParameterBonus}
								{const parameter = $derived(
									CardParameter.find(
										(parameter) =>
											!!event.eventCharacterParameterBonus?.[parameter],
									),
								)}

								{#if parameter}
									{const bonus = $derived(
										event.eventCharacterParameterBonus[parameter],
									)}
									<span
										class="badge h-5 preset-tonal-brand font-normal capitalize"
										style:view-transition-name="tracker-parameter-{slug}"
									>
										<ZapIcon class="size-3" />
										{parameter} +{bonus}%
									</span>
								{/if}
							{/if}
						{/if}
					</div>

					{#if event}
						<div
							class="flex min-w-48 flex-wrap justify-evenly gap-x-1 gap-y-0.5"
						>
							{#each event.characters as character, idx}
								<enhanced:img
									src={assets.characters[character.characterId].icon}
									class="size-6"
									alt={GbpCharacter[character.characterId]}
									style:view-transition-name="tracker-character-{idx}-{slug}"
								/>
							{/each}
						</div>
					{/if}

					<div class="flex items-center justify-center gap-1">
						<span class="badge preset-tonal-brand font-normal">
							<DateTimeIcon class="size-3" />
							<DisplayDate instant={reference.startAt} format="datetime" />
						</span>

						&mdash;

						<span class="badge preset-tonal-brand font-normal">
							<DateTimeIcon class="size-3" />
							<DisplayDate instant={reference.endAt} format="datetime" />
						</span>
					</div>
				</footer>
			</a>
		{/each}
	{/await}
</div>
