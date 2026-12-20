<script lang="ts">
	import { Popover } from "@skeletonlabs/skeleton-svelte";
	import { onDestroy, onMount, type Snippet } from "svelte";
	import { Calendar, motion, time } from "vanilla-calendar-pro";
	import { getDate } from "vanilla-calendar-pro/utils";

	import { toDate } from "#lib/date.ts";

	interface Props {
		value?: Temporal.Instant;
		min?: Temporal.Instant;
		max?: Temporal.Instant;
		onChange?: (value?: Temporal.Instant) => Promise<void> | void;
		triggerClass?: string;
		trigger?: Snippet;
	}

	let { value, min, max, onChange, triggerClass, trigger }: Props = $props();

	const parseTime = (instant: Temporal.Instant) => {
		const date = instant.toZonedDateTimeISO(Temporal.Now.timeZoneId());
		const { hour, minute } = date;
		const period = hour > 12 ? "PM" : "AM";
		const pad = (n: number) => n.toString().padStart(2, "0");
		return `${pad(hour % 12)}:${pad(minute)} ${period}`;
	};

	let calendar = $state<Calendar>();
	$effect(() => {
		if (!calendar || !value) return;

		calendar.set({
			selectedDates: [toDate(value)],
			selectedTime: parseTime(value),
		});
	});

	let element = $state<HTMLElement>();
	onMount(async () => {
		if (!element) return;

		const handleChange = ({ context }: Calendar) => {
			const [selected] = context.selectedDates;
			if (!selected) {
				onChange?.();
				return;
			}

			const date = getDate(selected);
			const [hourMinute, period] = context.selectedTime.split(" ");
			const [hour, minute] = hourMinute.split(":").map(Number);
			date.setHours(period === "PM" ? 12 + hour : hour);
			date.setMinutes(minute);

			onChange?.(date.toTemporalInstant());
		};

		calendar = new Calendar(element, {
			extensions: [motion, time],
			animation: true,
			enableSwipe: true,
			selectionTimeMode: 12,
			timeStepHour: 1,
			timeStepMinute: 15,

			dateMin: toDate(min),
			dateMax: toDate(max),
			selectedDates: value ? [toDate(value)] : [],
			selectedTime: value ? parseTime(value) : undefined,

			onClickDate: handleChange,
			onChangeTime: handleChange,
		});
		calendar.init();
	});

	onDestroy(() => {
		if (calendar) calendar.destroy();
	});
</script>

<Popover>
	<Popover.Trigger class={triggerClass}>
		{@render trigger?.()}
	</Popover.Trigger>
	<Popover.Positioner>
		<Popover.Content class="z-10 opacity-90 backdrop-blur-xs">
			<div class="vc contents">
				<div bind:this={element}></div>
			</div>
		</Popover.Content>
	</Popover.Positioner>
</Popover>

<style>
	@import "vanilla-calendar-pro/styles/core.css";
	@import "vanilla-calendar-pro/styles/motion.css";
	@import "vanilla-calendar-pro/styles/time.css";

	.vc {
		:global([data-vc="calendar"]) {
			border: 1px solid
				light-dark(var(--color-surface-300), var(--color-surface-700));
			border-radius: var(--radius-container);
		}

		--vc-bg: light-dark(var(--color-surface-50), var(--color-surface-950));
		--vc-color: light-dark(var(--color-surface-900), var(--color-surface-50));
		--vc-focus-outline-color: light-dark(
			var(--color-primary-300),
			var(--color-primary-700)
		);

		--vc-header-color: light-dark(
			var(--color-surface-900),
			var(--color-surface-50)
		);
		--vc-title-color: light-dark(
			var(--color-surface-900),
			var(--color-surface-50)
		);
		--vc-title-color-hover: light-dark(
			var(--color-surface-600),
			var(--color-surface-400)
		);
		--vc-title-color-disabled: light-dark(
			var(--color-surface-400),
			var(--color-surface-600)
		);

		--vc-months-years-bg: light-dark(
			var(--color-surface-50),
			var(--color-surface-950)
		);
		--vc-months-years-color: light-dark(
			var(--color-surface-600),
			var(--color-surface-400)
		);
		--vc-months-years-bg-hover: light-dark(
			var(--color-surface-100),
			var(--color-surface-900)
		);
		--vc-months-years-color-disabled: light-dark(
			var(--color-surface-400),
			var(--color-surface-600)
		);
		--vc-months-years-bg-selected: var(--color-primary-500);
		--vc-months-years-color-selected: var(--color-primary-contrast-500);

		--vc-collapse-color: light-dark(
			var(--color-surface-300),
			var(--color-surface-700)
		);

		--vc-week-numbers-title-color: light-dark(
			var(--color-surface-600),
			var(--color-surface-400)
		);
		--vc-week-number-color: light-dark(
			var(--color-surface-600),
			var(--color-surface-400)
		);
		--vc-week-number-color-hover: light-dark(
			var(--color-surface-700),
			var(--color-surface-300)
		);
		--vc-week-day-color: light-dark(
			var(--color-surface-600),
			var(--color-surface-400)
		);
		--vc-week-day-color-hover: light-dark(
			var(--color-surface-700),
			var(--color-surface-300)
		);
		--vc-week-day-off-color: var(--color-error-500);
		--vc-week-day-off-color-hover: light-dark(
			var(--color-error-600),
			var(--color-error-600)
		);

		--vc-date-bg: light-dark(var(--color-surface-50), var(--color-surface-950));
		--vc-date-color: light-dark(
			var(--color-surface-900),
			var(--color-surface-100)
		);
		--vc-date-bg-hover: light-dark(
			var(--color-surface-100),
			var(--color-surface-900)
		);
		--vc-date-color-hover: light-dark(
			var(--color-surface-800),
			var(--color-surface-200)
		);
		--vc-date-hover-edge-bg: light-dark(
			var(--color-surface-200),
			var(--color-surface-800)
		);
		--vc-date-disabled-color: light-dark(
			var(--color-surface-400),
			var(--color-surface-600)
		);
		--vc-date-outside-color: var(--color-surface-500);
		--vc-date-today-bg: light-dark(
			var(--color-surface-100),
			var(--color-surface-900)
		);
		--vc-date-today-color: var(--color-primary-500);
		--vc-date-today-outside-color: light-dark(
			var(--color-surface-600),
			var(--color-surface-400)
		);
		--vc-date-selected-bg: var(--color-primary-500);
		--vc-date-selected-color: var(--color-primary-contrast-500);
		--vc-date-selected-outside-bg: light-dark(
			var(--color-surface-300),
			var(--color-surface-700)
		);
		--vc-date-selected-outside-color: light-dark(
			var(--color-surface-600),
			var(--color-surface-400)
		);

		--vc-date-weekend-color: var(--color-error-500);
		--vc-date-weekend-bg-hover: light-dark(
			var(--color-surface-100),
			var(--color-surface-900)
		);
		--vc-date-weekend-hover-bg: light-dark(
			var(--color-surface-100),
			var(--color-surface-900)
		);
		--vc-date-weekend-hover-edge-bg: light-dark(
			var(--color-surface-200),
			var(--color-surface-800)
		);
		--vc-date-weekend-disabled-color: light-dark(
			var(--color-surface-400),
			var(--color-surface-600)
		);
		--vc-date-weekend-today-color: var(--color-error-500);
		--vc-date-weekend-today-disabled-color: light-dark(
			var(--color-surface-400),
			var(--color-surface-600)
		);
		--vc-date-weekend-outside-bg: light-dark(
			var(--color-surface-50),
			var(--color-surface-950)
		);
		--vc-date-weekend-outside-color: var(--color-surface-500);
		--vc-date-weekend-outside-bg-hover: light-dark(
			var(--color-surface-100),
			var(--color-surface-900)
		);
		--vc-date-weekend-outside-hover-bg: light-dark(
			var(--color-surface-100),
			var(--color-surface-900)
		);
		--vc-date-weekend-today-outside-color: var(--color-surface-500);
		--vc-date-weekend-disabled-outside-color: light-dark(
			var(--color-surface-400),
			var(--color-surface-600)
		);
		--vc-date-weekend-selected-bg: var(--color-error-500);
		--vc-date-weekend-selected-color: var(--color-error-contrast-500);

		--vc-date-range-middle-bg: color-mix(
			in oklab,
			var(--color-primary-500) 70%,
			transparent
		);
		--vc-date-range-middle-color: var(--color-primary-contrast-500);
		--vc-date-range-middle-outside-bg: light-dark(
			var(--color-surface-200),
			var(--color-surface-800)
		);
		--vc-date-range-middle-outside-color: light-dark(
			var(--color-surface-600),
			var(--color-surface-400)
		);
		--vc-date-range-middle-weekend-bg: color-mix(
			in oklab,
			var(--color-error-500) 70%,
			transparent
		);
		--vc-date-range-middle-weekend-color: var(--color-error-contrast-500);

		--vc-date-popup-bg: light-dark(
			var(--color-surface-50),
			var(--color-surface-900)
		);
		--vc-date-popup-color: light-dark(
			var(--color-surface-900),
			var(--color-surface-50)
		);
		--vc-date-range-tooltip-bg: light-dark(
			var(--color-surface-50),
			var(--color-surface-900)
		);
		--vc-date-range-tooltip-color: light-dark(
			var(--color-surface-600),
			var(--color-surface-400)
		);

		--vc-time-border-color: light-dark(
			var(--color-surface-300),
			var(--color-surface-700)
		);
		--vc-time-separator-color: light-dark(
			var(--color-surface-900),
			var(--color-surface-50)
		);
		--vc-time-input-bg: light-dark(
			var(--color-surface-50),
			var(--color-surface-950)
		);
		--vc-time-input-color: light-dark(
			var(--color-surface-900),
			var(--color-surface-50)
		);
		--vc-time-input-bg-hover: light-dark(
			var(--color-primary-100),
			var(--color-primary-900)
		);
		--vc-time-keeping-color: light-dark(
			var(--color-surface-600),
			var(--color-surface-400)
		);
		--vc-time-range-bg: light-dark(
			var(--color-surface-50),
			var(--color-surface-950)
		);
		--vc-time-range-track-color: light-dark(
			var(--color-surface-300),
			var(--color-surface-700)
		);
		--vc-time-range-thumb-bg: light-dark(
			var(--color-surface-50),
			var(--color-surface-900)
		);
		--vc-time-range-thumb-border: light-dark(
			var(--color-surface-300),
			var(--color-surface-700)
		);
		--vc-time-range-thumb-border-hover: light-dark(
			var(--color-surface-400),
			var(--color-surface-600)
		);

		:global([data-vc-arrow], .vc-arrow) {
			pointer-events: auto;
			position: relative;
			display: block;
			height: 1.5rem;
			width: 1.5rem;
			cursor: pointer;
			border: 0;
			background-color: transparent;
			color: light-dark(var(--color-surface-950), var(--color-surface-50));

			&:hover {
				background-color: light-dark(
					var(--color-surface-50),
					var(--color-surface-950)
				);
			}

			&:hover::before {
				opacity: 0.6;
			}

			&::before {
				content: "";
				position: absolute;
				inset-inline-start: 50%;
				inset-block-start: 50%;
				height: 0.5rem;
				width: 0.5rem;
				border-color: currentColor;
				border-style: solid;
				border-width: 0 2px 2px 0;
				background-repeat: no-repeat;
				background-position: center;
				background-image: unset;
			}

			&[data-vc-arrow="prev"]::before {
				transform: translate(-35%, -50%) rotate(135deg);
			}

			&[data-vc-arrow="next"]::before {
				transform: translate(-65%, -50%) rotate(-45deg);
			}
		}
	}
</style>
