<script lang="ts">
	import { resolve } from "$app/paths";
	import CircleInfoIcon from "@iconify-svelte/pixelarticons/circle-info";
	import { Popover, Portal, usePopover } from "@skeletonlabs/skeleton-svelte";
	import { omit, round, sum, sumBy } from "es-toolkit";
	import { untrack } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";

	import { CardParameter } from "@hina-record/shared/db/types";
	import type { TrackerProfileBandMember } from "@hina-record/shared/gbp/gen/tracker_profile_pb";

	import type { MemberPowerDetails } from "./band.svelte";
	import Card from "./card.svelte";

	interface Props {
		member: TrackerProfileBandMember;
		details: MemberPowerDetails;
		portalled?: boolean;
	}

	const { member, details, portalled }: Props = $props();
	const sumParameter = (parameters: Record<CardParameter, number>) =>
		sum(Object.values(parameters));

	const totalPower = $derived(
		sumBy(CardParameter, (parameter) => {
			const multiplier =
				details.areaItemMultiplier[parameter] +
				details.eventMultiplier[parameter];
			return Math.floor(
				details.memberBasePower[parameter] * (1 + multiplier / 100),
			);
		}),
	);

	const id = $props.id();
	const popover = usePopover({ id, portalled: untrack(() => portalled) });
</script>

<Popover.Provider value={popover}>
	<Popover.Trigger>
		{#snippet element(props)}
			<Card
				data={member}
				{...
					omit(props, [
						"onclick",
						"onpointerdown",
						"onfocusout",
					]) as HTMLAttributes<HTMLElement>
				}
				onclick={(event) => event.stopPropagation()}
				onmouseover={() => popover().setOpen(true)}
				onmouseleave={() => popover().setOpen(false)}
			/>
		{/snippet}
	</Popover.Trigger>

	{#if portalled}
		<Portal>
			{@render content()}
		</Portal>
	{:else}
		{@render content()}
	{/if}
</Popover.Provider>

{#snippet content()}
	<Popover.Positioner class="z-100">
		<Popover.Content
			class="relative grid w-full max-w-80 card border border-surface-300-700 bg-surface-50-950/20 backdrop-blur-xs sm:max-w-96"
		>
			{#if member.value}
				{const { illust } = $derived(member.value)}
				<div class="absolute inset-0">
					<img
						src={resolve(
							"/proxy/bestdori/card.splash/[resource]/[illust].png",
							{ resource: member.resourceSetName, illust },
						)}
						loading="lazy"
						alt={member.resourceSetName}
						class="size-full rounded-container object-cover"
					/>
				</div>
			{/if}

			<div
				class="relative space-y-4 rounded-container bg-surface-50-950/60 p-4"
			>
				<header class="flex flex-col items-center text-center">
					<Popover.Title class="font-medium">
						{member.prefix}
					</Popover.Title>
					{#if member.skill}
						<p class="text-sm">{member.skillName} (Lv. {member.skill.level})</p>
						<p class="max-w-4/5 text-xs">
							{member.skill!.description.split("|")[0].trim()}
							({member.skill.duration.toPrecision(2)}s)
						</p>
					{/if}
				</header>

				<div class="flex flex-wrap gap-1">
					{#if details.eventPointBonus > 0}
						<span class="badge preset-filled-brand font-normal">
							+{details.eventPointBonus}% EP Bonus
						</span>
					{/if}

					<span class="badge preset-filled-brand font-normal">
						{(
							sumParameter(details.base) + sumParameter(details.card)
						).toLocaleString()}
						Base
					</span>
					<span class="badge preset-filled-brand font-normal">
						{totalPower.toLocaleString()}
						Total
					</span>

					<span class="flex items-center gap-1">
						<span class="mr-1 badge preset-filled-brand font-normal">
							Potential Bonus
						</span>
						{#each CardParameter as parameter}
							<span class="badge preset-tonal-brand font-normal">
								+{(
									100 *
									round(
										details.potential[parameter] /
											(details.base[parameter] + details.card[parameter]),
										3,
									)
								).toPrecision(2)}% {parameter[0].toUpperCase()}
							</span>
						{/each}
					</span>

					<span class="flex items-center gap-1">
						<span class="mr-1 badge preset-filled-brand font-normal">
							Mission Bonus
						</span>
						{#each CardParameter as parameter}
							<span class="badge preset-tonal-brand font-normal">
								+{(
									100 *
									round(
										details.mission[parameter] /
											(details.base[parameter] + details.card[parameter]),
										3,
									)
								).toPrecision(2)}% {parameter[0].toUpperCase()}
							</span>
						{/each}
					</span>

					<span class="flex items-center gap-1">
						<span class="mr-1 badge preset-filled-brand font-normal">
							Items Bonus
						</span>
						{#each CardParameter as parameter}
							<span class="badge preset-tonal-brand font-normal">
								+{Math.floor(
									details.memberBasePower[parameter] *
										(1 + details.areaItemMultiplier[parameter] / 100),
								).toLocaleString()}
								{parameter[0].toUpperCase()}
							</span>
						{/each}
					</span>

					{#if
						CardParameter.some(
							(parameter) => details.eventMultiplier[parameter] > 0,
						)
					}
						<span class="flex items-center gap-1">
							<span class="mr-1 badge preset-filled-brand font-normal">
								Event Bonus
							</span>
							{#each CardParameter as parameter}
								<span class="badge preset-tonal-brand font-normal">
									+{Math.floor(
										details.memberBasePower[parameter] *
											(1 + details.eventMultiplier[parameter] / 100),
									).toLocaleString()}
									{parameter[0].toUpperCase()}
								</span>
							{/each}
						</span>
					{/if}

					{#if details.areaItemMultiplier.assumeMax}
						<span class="badge preset-filled-warning-500 font-normal">
							<CircleInfoIcon />
							Area items assumed to be
							{details.areaItemMultiplier.assumeMax}
						</span>
					{/if}
				</div>
			</div>
		</Popover.Content>
	</Popover.Positioner>
{/snippet}
