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
	const out = Temporal.Now.instant()
		.since(value, { smallestUnit: "minute", largestUnit: "hour" })
		.toLocaleString("en-GB", { style: "short" });
	return `${out} ago`;
};

export const toDate = <T extends Formattable | undefined>(value: T) =>
	(value ? new Date(value.epochMilliseconds) : undefined) as T extends undefined
		? Date | undefined
		: Date;
