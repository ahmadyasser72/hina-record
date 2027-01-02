<script lang="ts">
	import { resolve } from "$app/paths";
	import type { HTMLAttributes } from "svelte/elements";

	import * as assets from "#lib/bang-dream.ts";
	import type {
		TrackerProfileAvatar,
		TrackerProfileBandMember,
	} from "@hina-record/shared/gbp/gen/tracker_profile_pb";

	interface Props extends HTMLAttributes<HTMLElement> {
		data: TrackerProfileAvatar | TrackerProfileBandMember;
	}

	let { data, class: className, ...rest }: Props = $props();
	const situationId = $derived(
		data.$typeName === "TrackerProfileAvatar"
			? data.situationId
			: data.value!.situationId,
	);
	const illust = $derived(
		data.$typeName === "TrackerProfileAvatar"
			? data.illust
			: data.value!.illust,
	);
	const trained = $derived(
		data.$typeName === "TrackerProfileBandMember"
			? data.value?.trainingStatus === "done"
			: data.illust === "after_training",
	);
</script>

<div class={["relative size-16 select-none", className]} {...rest}>
	<img
		class="size-full"
		src={resolve("/proxy/bestdori/card.icon/[id=id]/[resource]/[illust].png", {
			id: situationId,
			resource: data.resourceSetName,
			illust,
		})}
		alt={data.resourceSetName}
		loading="lazy"
	/>

	{#if data.rarity > 1}
		<enhanced:img
			class="absolute inset-0 size-full"
			alt=""
			src={assets.frames[data.rarity]}
			loading="lazy"
		/>
	{/if}

	{const BandSvg = $derived(assets.bands[data.bandId].icon)}
	<BandSvg class="absolute top-[1%] left-[1%] size-1/4" />
	{const AttributeSvg = $derived(assets.attributes[data.attribute])}
	<AttributeSvg class="absolute top-[1%] right-[1%] size-1/4" />

	<div class="absolute bottom-0 left-0 flex flex-col -space-y-1">
		{#each Array.from({ length: data.rarity })}
			<enhanced:img
				src={trained ? assets.stars.trained : assets.stars.default}
				loading="lazy"
				alt="*"
				class="size-3"
			/>
		{/each}
	</div>

	{#if
		data.$typeName === "TrackerProfileBandMember" && data.value?.limitBreakRank
	}
		<div class="absolute top-[26%] right-[1%] grid size-1/4">
			<assets.limitBreak class="absolute size-full" />
			<span class="z-1 place-self-center text-[11px] font-medium text-white">
				{data.value.limitBreakRank}
			</span>
		</div>
	{/if}
</div>

<style>
	.absolute {
		pointer-events: none;
	}
</style>
