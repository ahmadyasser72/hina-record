import {
	DATABASE_URL,
	DATABASE_AUTH_TOKEN,
	UPSTASH_REDIS_REST_URL,
	UPSTASH_REDIS_REST_TOKEN,
} from "$app/env/private";
import { waitUntil } from "cloudflare:workers";
import * as devalue from "devalue";

import { createDB, createRedis } from "@hina-record/shared/db";

export const db = createDB(DATABASE_URL, DATABASE_AUTH_TOKEN);

export const redis = createRedis(
	UPSTASH_REDIS_REST_URL,
	UPSTASH_REDIS_REST_TOKEN,
);

interface CacheConfig<O> {
	key: string;
	ttl?: number | ((output: O) => number);
	useDevalue?: boolean;
}

export const withCache = async <O>(
	{ key, ttl, useDevalue = true }: CacheConfig<O>,
	getValue: () => Promise<O>,
): Promise<O> => {
	const cache = await caches.open("with:cache");
	const url = new URL(key.replaceAll(":", "/"), "with-cache://");
	const cached = await cache.match(url);

	if (!cached) {
		const data = await getValue();

		const maxAge = typeof ttl === "function" ? ttl(data) : (ttl ?? 60);
		waitUntil(
			cache.put(
				url,
				new Response((useDevalue ? devalue : JSON).stringify(data), {
					headers: { "cache-control": `max-age=${maxAge}` },
				}),
			),
		);

		return data;
	}

	if (useDevalue) {
		const text = await cached.text();
		return devalue.parse(text) as O;
	} else {
		return cached.json();
	}
};
