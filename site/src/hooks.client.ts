import type { ClientInit } from "@sveltejs/kit/hooks";

export const init: ClientInit = async () => {
	if (!globalThis.Temporal) await import("temporal-polyfill/global");
};
