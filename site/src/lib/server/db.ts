import { dev } from "$app/env";
import {
	DATABASE_URL,
	DATABASE_AUTH_TOKEN,
	UPSTASH_REDIS_REST_URL,
	UPSTASH_REDIS_REST_TOKEN,
} from "$app/env/private";
import { waitUntil } from "cloudflare:workers";
import * as devalue from "devalue";
import { createStorage } from "unstorage";
import cloudflareCacheDriver from "unstorage/drivers/cloudflare-cache-binding";

import { createDB, createRedis } from "@hina-record/shared/db";

export const db = createDB(DATABASE_URL, DATABASE_AUTH_TOKEN);

export const redis = createRedis(
	UPSTASH_REDIS_REST_URL,
	UPSTASH_REDIS_REST_TOKEN,
);

const cache = createStorage({
	driver: dev
		? undefined
		: cloudflareCacheDriver({ name: "database-cache", ttl: 60 * 60 }),
});

interface CacheConfig<O> {
	key: string;
	ttl?: number | ((output: O) => number);
	useDevalue?: boolean;
}

export const cacheStorage = {
	get: async <O>(
		{ key, ttl, useDevalue = true }: CacheConfig<O>,
		getValue: () => Promise<O>,
	): Promise<O> => {
		const cached = await cache.get(key, { type: "text" });

		if (!cached) {
			const data = await getValue();
			cacheStorage.set({ key, ttl }, data);
			return data;
		}

		return (useDevalue ? devalue : JSON).parse(cached) as O;
	},
	set: <O>({ key, ttl, useDevalue = true }: CacheConfig<O>, value: O) => {
		waitUntil(
			cache.setItem(key, (useDevalue ? devalue : JSON).stringify(value), {
				ttl: typeof ttl === "function" ? ttl(value as O) : ttl,
			}),
		);
	},
};
