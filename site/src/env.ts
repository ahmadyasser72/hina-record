import { defineEnvVars } from "@sveltejs/kit/env";
import z from "zod";

export const variables = defineEnvVars({
	DATABASE_URL: {},
	DATABASE_AUTH_TOKEN: {},
	UPSTASH_REDIS_REST_URL: {},
	UPSTASH_REDIS_REST_TOKEN: {},

	INSIGHTFLARE_SCRIPT_URL: {
		public: true,
		static: true,
		description: "https://github.com/RavelloH/InsightFlare",
		schema: z.url().optional(),
	},
});
