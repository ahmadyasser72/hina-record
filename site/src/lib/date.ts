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

export const relativeFormat = (value: Formattable) => {
	const rounded = Temporal.Instant.fromEpochMilliseconds(
		value.epochMilliseconds,
	).round({ smallestUnit: "minutes" });

	const now = Temporal.Now.instant().round({ smallestUnit: "minutes" });
	const delta = Temporal.Instant.compare(now, rounded);
	if (delta === 0) return "just now";

	const [from, to] = delta < 0 ? [rounded, now] : [now, rounded];
	const duration = from
		.since(to, { smallestUnit: "minute", largestUnit: "hour" })
		.toLocaleString("en-GB", { style: "short" });
	return delta < 0 ? `in ${duration}` : `${duration} ago`;
};

export const toDate = <T extends Formattable | undefined>(value: T) =>
	(value ? new Date(value.epochMilliseconds) : undefined) as T extends undefined
		? Date | undefined
		: Date;
