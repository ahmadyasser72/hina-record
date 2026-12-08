<script module lang="ts">
	const calculateMemberPowerDetails = ({
		power,
		powerBonus,
		eventPointBonus,
	}: TrackerProfileBandMember) => {
		type CardPower = Record<CardParameter, number>;

		const base = {} as CardPower;
		const card = {} as CardPower;
		const potential = {} as CardPower;
		const mission = {} as CardPower;
		const memberBasePower = {} as CardPower;
		const areaItemMultiplier = {} as CardPower & { assumeMax?: string };
		const eventMultiplier = {} as CardPower;

		for (const parameter of CardParameter) {
			memberBasePower[parameter] =
				(base[parameter] = power![parameter]) +
				(card[parameter] = powerBonus?.card?.[parameter] ?? 0) +
				(potential[parameter] = powerBonus?.potential?.[parameter] ?? 0) +
				(mission[parameter] = powerBonus?.mission?.[parameter] ?? 0);

			areaItemMultiplier[parameter] =
				(powerBonus?.areaItemsMultiplier?.[parameter] ?? 100) - 100;
			eventMultiplier[parameter] = powerBonus?.event?.[parameter] ?? 0;
		}

		return {
			base,
			card,
			potential,
			mission,
			memberBasePower,
			areaItemMultiplier,
			eventMultiplier,
			eventPointBonus,
		};
	};

	export type MemberPowerDetails = ReturnType<
		typeof calculateMemberPowerDetails
	>;
</script>

<script lang="ts">
	import { Popover, usePopover } from "@skeletonlabs/skeleton-svelte";
	import { capitalize, countBy, maxBy, omit, sum, sumBy } from "es-toolkit";
	import type { HTMLAttributes } from "svelte/elements";

	import { CardParameter, GbpBand } from "@hina-record/shared/db/types";
	import type {
		TrackerProfileBand,
		TrackerProfileBandMember,
	} from "@hina-record/shared/gbp/gen/tracker_profile_pb";

	import BandCardPopover from "./band-card-popover.svelte";
	import Card from "./card.svelte";

	interface Props extends HTMLAttributes<HTMLElement> {
		band: TrackerProfileBand;
	}

	const { band, class: className, ...rest }: Props = $props();
	const members = $derived([1, 2, 0, 3, 4].map((idx) => band.members[idx]));
	const memberPowerDetails = $derived.by(() => {
		const details = members.map(calculateMemberPowerDetails);

		if (
			details.every(
				({ areaItemMultiplier }) =>
					sum(Object.values(omit(areaItemMultiplier, ["assumeMax"]))) === 0,
			)
		) {
			const membersByBand = countBy(members, ({ bandId }) => bandId);
			const isMixed = Object.keys(membersByBand).length >= 3;
			const bestAreaItemsMultiplier = isMixed ? 56.75 : 83.5;
			const bestBand = isMixed
				? "Mixed"
				: (GbpBand[
						Number(
							maxBy(Object.entries(membersByBand), ([, count]) => count)![0],
						)
					] ?? "One");
			const highestParameter = maxBy(CardParameter, (parameter) =>
				sumBy(details, ({ memberBasePower }) => memberBasePower[parameter]),
			);

			for (let idx = 0; idx < details.length; idx += 1) {
				details[idx].areaItemMultiplier.assumeMax =
					`${bestBand} / ${capitalize(highestParameter)}`;
				const { bandId } = members[idx];
				if (isMixed || membersByBand[bandId] >= 3) {
					for (const parameter of CardParameter) {
						details[idx].areaItemMultiplier[parameter] =
							bestAreaItemsMultiplier;
						if (parameter === highestParameter)
							details[idx].areaItemMultiplier[parameter] += 22;
					}
				}
			}
		}

		return details;
	});

	const total = $derived(
		memberPowerDetails.reduce(
			(
				total,
				{
					memberBasePower,
					areaItemMultiplier,
					eventMultiplier,
					eventPointBonus,
				},
			) => {
				for (const parameter of CardParameter) {
					let multiplier = areaItemMultiplier[parameter];
					const basePower = memberBasePower[parameter];
					total.power.base += Math.floor(basePower * (1 + multiplier / 100));

					multiplier += eventMultiplier[parameter];
					total.power.event += Math.floor(basePower * (1 + multiplier / 100));
				}

				total.bonus += eventPointBonus;
				return total;
			},
			{ power: { base: 0, event: 0 }, bonus: 0 },
		),
	);

	const baseId = $props.id();
</script>

<div class={["mx-auto flex flex-col gap-0.5", className]} {...rest}>
	<div class="flex flex-wrap gap-0.5">
		{#each members as member, idx (member.value?.situationId)}
			{const popover = $derived(
				usePopover({
					id: `${baseId}-${member.value?.situationId}`,
					portalled: false,
				}),
			)}

			<Popover.Provider value={popover}>
				<Popover.Trigger>
					{#snippet element(props)}
						<Card
							data={member}
							{...props as HTMLAttributes<HTMLElement>}
							onclick={(event) => {
								event.stopPropagation();
								props.onclick?.(event as never);
							}}
							onmouseover={() => popover().setOpen(true)}
							onmouseout={() => popover().setOpen(false)}
						/>
					{/snippet}
				</Popover.Trigger>
				<BandCardPopover {member} details={memberPowerDetails[idx]} />
			</Popover.Provider>
		{/each}
	</div>
	<div class="flex justify-between">
		{#if total.power.event}
			<span>
				{total.power.base.toLocaleString()} / {total.power.event.toLocaleString()}</span
			>
		{:else}
			<span>{total.power.base.toLocaleString()}</span>
		{/if}

		<span>+{total.bonus}% EP</span>
	</div>
</div>
