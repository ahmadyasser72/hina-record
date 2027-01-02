<script lang="ts">
	import { resolve } from "$app/paths";
	import DateTimeIcon from "@iconify-svelte/pixelarticons/date-time";
	import ZapIcon from "@iconify-svelte/pixelarticons/zap";
	import { startCase } from "es-toolkit";
	import { MediaQuery } from "svelte/reactivity";
	import { WindowMasonry } from "virtua/svelte";

	import * as assets from "#lib/bang-dream.ts";
	import DisplayDate from "#lib/components/display-date.svelte";
	import { durationFormat } from "#lib/date.ts";
	import {
		CardParameter,
		GbpCharacter,
	} from "@hina-record/shared/db/schema/tables/profile.types";

	import type { PageProps } from "./$types";

	let { data }: PageProps = $props();

	const isLarge = new MediaQuery("width >= 64rem");
	const isExtraLarge = new MediaQuery("width >= 80rem");

	const now = Temporal.Now.instant();
	const isActive = ({ startAt, endAt }: (typeof data.references)[number]) => {
		const { compare } = Temporal.Instant;
		return compare(now, startAt) > 0 && compare(endAt, now) > 0;
	};
</script>

<WindowMasonry
	data={data.references
		.map((reference) => ({ ...reference, active: isActive(reference) }))
		.toSorted((a, b) => Number(b.active) - Number(a.active))}
	lanes={isExtraLarge.current ? 3 : isLarge.current ? 2 : 1}
	getKey={({ id }) => id}
	gap={8}
>
	{#snippet children(reference)}
		{const slug = $derived(reference.id.replace(":", "-"))}
		<a
			href={resolve(
				"/tracker/[reference_id=tracker]/[[music_id=id]]/[[type=tracker-type]]",
				{ reference_id: reference.id },
			)}
			class={[
				"relative block h-max divide-y divide-surface-500/50 card border border-surface-200-800 bg-surface-50-950/20",
				!reference.active && "grayscale-80",
			]}
		>
			{const assetBundleName = $derived(
				reference.data.metadata.case === "monthly"
					? reference.data.metadata.value.assetBundleName
					: reference.data.metadata.value?.event?.assetBundleName,
			)}
			{#if assetBundleName}
				<img
					src={resolve("/proxy/bestdori/tracker.background/[asset].png", {
						asset: assetBundleName,
					})}
					class="absolute size-full rounded-container object-cover opacity-40 brightness-115 dark:brightness-80"
					alt={reference.name}
					style:view-transition-name="tracker-background-{slug}"
				/>

				<header class="pt-2 pb-4">
					<img
						src={resolve("/proxy/bestdori/tracker.logo/[asset].png", {
							asset: assetBundleName,
						})}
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

				<div class="flex flex-wrap justify-center gap-1">
					<span
						class="badge h-5 preset-filled-brand font-normal uppercase"
						style:view-transition-name="tracker-id-{slug}"
					>
						{slug}
					</span>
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
							{startCase(reference.type)}
						</span>

						{#if
							"eventCharacterParameterBonus" in event &&
							event.eventCharacterParameterBonus
						}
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
					<div class="flex min-w-48 flex-wrap justify-evenly gap-x-1 gap-y-0.5">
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
	{/snippet}
</WindowMasonry>
