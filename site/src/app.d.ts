import "@poppanator/sveltekit-svg/dist/svg.d.ts";

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		interface PageData {
			title: string;
			description?: string;
			image?: string;
			background?: {
				src: string;
				alt: string;
				class?: string;
				"view-transition-name"?: string;
			};
		}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
