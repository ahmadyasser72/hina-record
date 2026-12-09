import { bindings, defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "hina-record",
		compatibilityDate: "2026-11-12",
		compatibilityFlags: ["nodejs_als", "temporal"],
		placement: { mode: "smart" },
		observability: {
			enabled: true,
			traces: { enabled: true },
			issues: { enabled: true },
		},
		env: {
			DATABASE_URL: bindings.secret(),
			DATABASE_AUTH_TOKEN: bindings.secret(),
			UPSTASH_REDIS_REST_URL: bindings.secret(),
			UPSTASH_REDIS_REST_TOKEN: bindings.secret(),
			ASSETS: bindings.assets(),
		},
	},
});
