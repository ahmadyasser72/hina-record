import { zstdCompressSync, zstdDecompressSync } from "node:zlib";

import {
	type DescMessage,
	fromBinary,
	type MessageShape,
	toBinary,
} from "@bufbuild/protobuf";
import * as devalue from "devalue";
import { customType } from "drizzle-orm/sqlite-core";

export const DevalueJson = customType<{ data: unknown; driverData: string }>({
	dataType: () => "text",
	fromDriver: devalue.parse,
	toDriver: devalue.stringify,
});

export const WrapProto = <Desc extends DescMessage>(
	schema: Desc,
	strict = false,
) =>
	customType<{
		data: MessageShape<Desc>;
		driverData: Buffer;
	}>({
		dataType: () => "blob",
		fromDriver: (raw) => {
			let compressed: Buffer;
			if (typeof raw === "string") {
				const hex = raw as string;
				compressed = Buffer.from(
					Array.from({ length: hex.length / 2 }, (_, idx) =>
						parseInt(hex.slice(idx * 2, idx * 2 + 2), 16),
					),
				);
			} else {
				compressed = raw;
			}

			const buffer = zstdDecompressSync(compressed);
			return fromBinary(schema, buffer, {
				readUnknownFields:
					!strict && navigator.userAgent !== "Cloudflare-Workers",
			});
		},
		toDriver: (value) => {
			const buffer = toBinary(schema, value, {
				writeUnknownFields:
					!strict && navigator.userAgent !== "Cloudflare-Workers",
			});
			return zstdCompressSync(buffer);
		},
	});

export const WrapTemporal = customType<{
	data: Temporal.Instant;
	driverData: number;
}>({
	dataType: () => "integer",
	fromDriver: (value) => Temporal.Instant.fromEpochMilliseconds(value),
	toDriver: (value) => value.epochMilliseconds,
});
