<script module lang="ts">
	import type { SheetAction } from "#lib/components/sheet.svelte";
	import type { Tracker } from "@hina-record/shared/db/schema";
	import type { TrackerProfile } from "@hina-record/shared/gbp/gen/tracker_profile_pb";

	import type { getPlayerSnapshots } from "./query.remote";

	export interface ProfileSheetProps {
		tracker: Pick<Tracker.Reference, "startAt" | "endAt">;
		data: Awaited<ReturnType<typeof getPlayerSnapshots>> & {
			profile: { name: string; data?: TrackerProfile };
			musicId: number;
		};
		sheet?: SheetAction;
	}

	export type Snapshot = ProfileSheetProps["data"]["snapshots"][number];
</script>

<script lang="ts">
	import { SegmentedControl } from "@skeletonlabs/skeleton-svelte";
	import { startCase } from "es-toolkit";

	import { track } from "#lib/analytics.ts";
	import * as BangDream from "#lib/components/bang-dream/index.ts";
	import Sheet from "#lib/components/sheet.svelte";
	import { stripFormat } from "@hina-record/shared/format";

	import ProfileSheetActivity from "./profile-sheet-activity.svelte";
	import ProfileSheetChart from "./profile-sheet-chart.svelte";
	import ProfileSheetHistory from "./profile-sheet-history.svelte";

	let { sheet = $bindable(), data, tracker }: ProfileSheetProps = $props();
	const { profile } = $derived(data);

	const tabs = ["activity", "chart"] as const;
	let display = $state<(typeof tabs)[number]>("activity");
</script>

<Sheet bind:sheet>
	{#snippet header()}
		<div class="flex flex-col gap-2 pb-2">
			<h5 class="text-center h5">
				{stripFormat(profile.name)}
			</h5>

			{#if profile.data?.band}
				<BangDream.Band band={profile.data.band} />
			{/if}
		</div>
	{/snippet}

	{#snippet content()}
		<div class="grid space-y-2 divide-y divide-surface-300-700">
			{#if data.musicId === 0}
				{#if display === "activity"}
					<ProfileSheetActivity {data} />
				{:else if display === "chart"}
					<ProfileSheetChart {data} {tracker} />
				{/if}
			{:else}
				<ProfileSheetHistory {data} />
			{/if}
		</div>
	{/snippet}

	{#snippet footer()}
		<div class="flex justify-end gap-4">
			{#if data.musicId === 0}
				<SegmentedControl
					value={display}
					onValueChange={({ value }) => {
						display = value as typeof display;
						track("tracker.detail.switch", { uid: profile.data?.uid, display });
					}}
					class="flex-1"
				>
					<SegmentedControl.Control class="border border-surface-200-800">
						<SegmentedControl.Indicator />

						{#each tabs as tab (tab)}
							<SegmentedControl.Item value={tab}>
								<SegmentedControl.ItemText>
									{startCase(tab)}
								</SegmentedControl.ItemText>
								<SegmentedControl.ItemHiddenInput />
							</SegmentedControl.Item>
						{/each}
					</SegmentedControl.Control>
				</SegmentedControl>
			{/if}

			<button
				class="btn preset-tonal"
				type="button"
				onclick={() => sheet?.hide()}
			>
				Close
			</button>
		</div>
	{/snippet}
</Sheet>
