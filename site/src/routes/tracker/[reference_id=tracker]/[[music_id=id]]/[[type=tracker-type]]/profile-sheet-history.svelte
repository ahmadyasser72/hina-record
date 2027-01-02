<script lang="ts">
	import ArrowBigDownIcon from "@iconify-svelte/pixelarticons/arrow-big-down";
	import ArrowBigUpIcon from "@iconify-svelte/pixelarticons/arrow-big-up";
	import GamepadIcon from "@iconify-svelte/pixelarticons/gamepad";

	import DisplayDate from "#lib/components/display-date.svelte";

	import type { ProfileSheetProps, Snapshot } from "./profile-sheet.svelte";

	let { data }: Pick<ProfileSheetProps, "data"> = $props();

	type Activity =
		| {
				id: string;
				kind: "points";
				snapshot: Snapshot;
		  }
		| {
				id: string;
				kind: "rank";
				snapshot: Snapshot;
				from: number;
				to: number;
		  };

	const activities = $derived(
		data.snapshots
			.reduce<Activity[]>((acc, next, idx, snapshots) => {
				if (next.pointGain > 0) {
					acc.push({
						id: `points:${next.id}`,
						kind: "points",
						snapshot: next,
					});
				}

				if (idx > 0) {
					const previous = snapshots.at(idx - 1);
					if (previous && next.rank !== previous.rank) {
						acc.push({
							id: `rank:${next.id}`,
							kind: "rank",
							snapshot: next,
							from: previous.rank,
							to: next.rank,
						});
					}
				}

				return acc;
			}, [])
			.toReversed(),
	);
</script>

<div class="grid space-y-1">
	{#each activities as activity, idx (activity.id)}
		<div class="grid grid-cols-[1fr_auto_1fr] gap-3 pb-3">
			<div class="flex flex-col items-end justify-center text-xs">
				<DisplayDate instant={activity.snapshot.timestamp} format="datetime" />
			</div>

			<div class="flex flex-col items-center">
				<div
					class={[
						"size-8",
						activity.kind === "rank"
							? activity.to < activity.from
								? "text-success-600-400"
								: "text-error-600-400"
							: "text-primary-600-400",
					]}
				>
					{#if activity.kind === "rank"}
						{#if activity.to < activity.from}
							<ArrowBigUpIcon />
						{:else}
							<ArrowBigDownIcon />
						{/if}
					{:else}
						<GamepadIcon />
					{/if}
				</div>

				{#if idx !== activities.length - 1}
					<div class="w-px flex-1 bg-surface-300-700"></div>
				{/if}
			</div>

			<div class="flex flex-col justify-center gap-0.5">
				{#if activity.kind === "rank"}
					<span class="text-sm opacity-60">
						{activity.snapshot.point.toLocaleString()}
					</span>
					<span class="font-medium">
						#{activity.from} -> #{activity.to} ({(
							activity.from - activity.to
						).toLocaleString("en-GB", { signDisplay: "exceptZero" })})
					</span>
				{:else}
					<span class="inline-flex flex-wrap items-center gap-x-1">
						<span class="text-sm opacity-60">
							{activity.snapshot.point.toLocaleString()}
						</span>
						<span class="badge preset-filled-tertiary-500 font-normal">
							+{activity.snapshot.pointGain.toLocaleString()} Pts
						</span>
					</span>
				{/if}
			</div>
		</div>
	{/each}
</div>
