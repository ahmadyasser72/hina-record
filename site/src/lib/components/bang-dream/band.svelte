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
	import { capitalize, countBy, maxBy, omit, sum, sumBy } from "es-toolkit";
	import type { HTMLAttributes } from "svelte/elements";

	import { CardParameter, GbpBand } from "@hina-record/shared/db/types";
	import type {
		TrackerProfileBand,
		TrackerProfileBandMember,
	} from "@hina-record/shared/gbp/gen/tracker_profile_pb";

	import BandCardPopover from "./band-card-popover.svelte";

	interface Props extends HTMLAttributes<HTMLElement> {
		band: TrackerProfileBand;
		portalled?: boolean;
	}

	const {
		band,
		portalled = false,
		class: className,
		...rest
	}: Props = $props();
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
</script>

<div class={["mx-auto flex flex-col gap-0.5", className]} {...rest}>
	<div class="flex justify-between">
		<span>{band.name}</span>

		<span>
			{#if total.power.event && total.power.event !== total.power.base}
				{total.power.base.toLocaleString()} /
				{total.power.event.toLocaleString()}
			{:else}
				{total.power.base.toLocaleString()}
			{/if}

			{#if total.bonus > 0}
				(+{total.bonus}% EP)
			{/if}
		</span>
	</div>
	<div class="flex flex-wrap gap-0.5">
		{#each members as member, idx (member.value?.situationId)}
			<BandCardPopover {member} portalled details={memberPowerDetails[idx]} />
		{/each}
	</div>
</div>
