import { dev } from "$app/env";
import {
	DATABASE_URL,
	DATABASE_AUTH_TOKEN,
	UPSTASH_REDIS_REST_URL,
	UPSTASH_REDIS_REST_TOKEN,
} from "$app/env/private";
import { createClient } from "@libsql/client";
import { waitUntil } from "cloudflare:workers";
import * as devalue from "devalue";
import { drizzle } from "drizzle-orm/libsql";
import { createStorage } from "unstorage";
import cloudflareCacheDriver from "unstorage/drivers/cloudflare-cache-binding";

import { createDB, createRedis } from "@hina-record/shared/db";
import { relations } from "@hina-record/shared/db/schema";

export const db = (() => {
	if (dev) {
		const client = createClient({
			url: "file:dev.db",
			syncUrl: DATABASE_URL,
			syncInterval: 600,
			authToken: DATABASE_AUTH_TOKEN,
			readYourWrites: true,
		});

		client.sync();
		return drizzle({ relations, client, jit: true });
	}

	return createDB(DATABASE_URL, DATABASE_AUTH_TOKEN);
})();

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
}

export const cacheStorage = {
	get: async <O>(
		{ key, ttl }: CacheConfig<O>,
		getValue: () => Promise<O>,
	): Promise<O> => {
		const cached = await cache.get(key, { type: "text" });

		if (!cached) {
			const data = await getValue();
			cacheStorage.set({ key, ttl }, data);
			return data;
		}

		return devalue.parse(cached) as O;
	},
	set: <O>({ key, ttl }: CacheConfig<O>, value: O) => {
		waitUntil(
			cache.setItem(key, devalue.stringify(value), {
				ttl: typeof ttl === "function" ? ttl(value as O) : ttl,
			}),
		);
	},
};
