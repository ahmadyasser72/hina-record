import { isDate } from "es-toolkit";

type Formattable = Temporal.Instant | Temporal.ZonedDateTime;

export const dateTimeFormat = (value: Formattable) =>
	value.toLocaleString("en-CA", {
		hour: "2-digit",
		minute: "2-digit",
		hour12: true,
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
	});

export const dateFormat = (value: Formattable) =>
	value.toLocaleString("en-CA", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
	});

interface RelativeFormatOptions {
	smallestUnit?: Temporal.PluralizeUnit<Temporal.TimeUnit>;
}

export const relativeFormat = (
	value: Formattable,
	{ smallestUnit = "minutes" }: RelativeFormatOptions = {},
) => {
	const rounded = Temporal.Instant.fromEpochMilliseconds(
		value.epochMilliseconds,
	).round({ smallestUnit });

	const now = Temporal.Now.instant().round({ smallestUnit });
	const delta = Temporal.Instant.compare(now, rounded);
	if (delta === 0) return "just now";

	const [from, to] = delta < 0 ? [rounded, now] : [now, rounded];
	const formatted = durationFormat(from.since(to), { smallestUnit });
	return delta < 0 ? `in ${formatted}` : `${formatted} ago`;
};

export const durationFormat = (
	value: Temporal.Duration,
	{ smallestUnit = "minutes" }: RelativeFormatOptions = {},
) =>
	value
		.round({
			smallestUnit,
			largestUnit: "day",
			roundingMode: "floor",
		})
		.toLocaleString("en-GB", { style: "short" });

export const toDate = <T extends Formattable | undefined>(value: T) =>
	(value ? new Date(value.epochMilliseconds) : undefined) as T extends undefined
		? Date | undefined
		: Date;

export const toIsoDate = (value: Formattable | Date) => {
	if (isDate(value)) return value.toISOString().split("T")[0];

	return (
		"toZonedDateTimeISO" in value ? value.toZonedDateTimeISO("UTC") : value
	)
		.toString()
		.split("T")[0];
};
