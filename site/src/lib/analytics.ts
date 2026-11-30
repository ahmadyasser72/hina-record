import { dev } from "$app/env";
import { INSIGHTFLARE_SCRIPT_URL } from "$app/env/public";
import { onMount } from "svelte";

type Track = (
	eventName: string,
	eventData: Record<string, string | number | undefined>,
) => void;

export const track: Track = INSIGHTFLARE_SCRIPT_URL
	? (eventName, data) => {
			if (dev) console.log(eventName, data);
			else {
				const { once, ...eventData } = data;
				for (const key in eventData) if (!eventData[key]) delete eventData[key];

				if (once) window.insightflare?.trackOnce(eventName, eventData);
				else window.insightflare?.track(eventName, eventData);
			}
		}
	: console.log;

export const setGlobalTracking = (
	data: () => Record<string, string | number | undefined>,
) => {
	if (dev || !INSIGHTFLARE_SCRIPT_URL) return;

	onMount(() => {
		window.insightflare?.setGlobalProperties(data());
		return () => {
			window.insightflare?.clearGlobalProperties();
		};
	});
};

declare global {
	interface Window {
		insightflare?: {
			track: (eventName: string, eventData?: unknown) => void;
			trackOnce: (eventName: string, eventData?: unknown) => void;
			setGlobalProperties: (props: unknown) => void;
			clearGlobalProperties: () => void;
		};
	}
}
