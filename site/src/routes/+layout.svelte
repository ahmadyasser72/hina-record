<script lang="ts">
	import { dev } from "$app/env";
	import { INSIGHTFLARE_SCRIPT_URL } from "$app/env/public";
	import { onNavigate } from "$app/navigation";
	import { navigating, page } from "$app/state";
	import AvatarCircleIcon from "@iconify-svelte/pixelarticons/avatar-circle";
	import Calendar2Icon from "@iconify-svelte/pixelarticons/calendar-2";
	import HomeIcon from "@iconify-svelte/pixelarticons/home";
	import "spoilerjs/spoiler-span";
	import SvelteSeo from "svelte-seo";
	import { cubicOut } from "svelte/easing";
	import { Tween } from "svelte/motion";

	import LightSwitch from "#lib/components/light-switch.svelte";

	import type { LayoutProps } from "./$types";

	import "#root/app.css";

	let { children }: LayoutProps = $props();

	const LINKS = [
		{ path: "/tracker", Icon: Calendar2Icon, label: "Tracker" },
		{ path: "/profiles", Icon: AvatarCircleIcon, label: "Profiles" },
	];

	onNavigate((navigation) => {
		if (!document.startViewTransition) return;

		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});

	let isLoading = $state(false);
	const progress = new Tween(0, { easing: cubicOut });
	$effect(() => {
		if (navigating.to) {
			const timer = setTimeout(() => {
				isLoading = true;
				progress.set(0, { duration: 0 });
				progress.set(0.7, { duration: 800 }).then(() => {
					if (isLoading) progress.set(0.92, { duration: 4000 });
				});
			}, 150);

			return () => clearTimeout(timer);
		} else if (isLoading) {
			progress.set(1, { duration: 120 }).then(() => {
				isLoading = false;
				setTimeout(() => progress.set(0, { duration: 0 }), 200);
			});
		}
	});

	const title = $derived(
		page.error
			? `Error ${page.error.status} - ${page.url.host}`
			: `${page.data.title} - ${page.url.host}`,
	);
	const description = $derived(page.data.description);
	const image = $derived.by(() => {
		const { image } = page.data;
		if (!image) return;
		if (image.startsWith("/")) return new URL(image, page.url.origin).href;
		return image;
	});
</script>

<SvelteSeo
	{title}
	{description}
	openGraph={{
		type: "website",
		title,
		description,
		images: [{ url: image }],
		url: page.url.href,
		site_name: page.url.host,
		locale: "en_US",
	}}
	twitter={{
		card: image ? "summary_large_image" : "summary",
		title,
		description,
		image,
		site: page.url.host,
	}}
/>
<svelte:head>
	{#if !dev && INSIGHTFLARE_SCRIPT_URL}
		<script defer src={INSIGHTFLARE_SCRIPT_URL}></script>
	{/if}
</svelte:head>

<div class="flex min-h-screen flex-col-reverse items-center p-4 lg:flex-col">
	<header
		class="sticky bottom-4 z-100 grid w-9/10 grid-cols-[auto_1fr_auto] rounded-lg border border-surface-200-800 bg-surface-100-900/50 px-4 py-2 backdrop-blur-xs sm:px-6 md:w-3/5 lg:top-4 lg:w-2/5"
	>
		<div
			class={[
				"pointer-events-none absolute -inset-px rounded-lg border-2 border-primary-600-400 transition-opacity duration-200",
				!isLoading && progress.current === 0 && "opacity-0",
			]}
			style:clip-path="inset(0 {100 - progress.current * 100}% 0 0)"
		></div>

		<a href="/" class="btn hover:preset-tonal">
			<HomeIcon />
		</a>

		<div class="flex justify-center gap-1">
			{#each LINKS as { path, Icon, label }}
				<a href={path} class="btn hover:preset-tonal max-sm:btn-sm">
					<Icon />
					{label}
				</a>
			{/each}
		</div>

		<LightSwitch />
	</header>

	<main class="container flex flex-1">
		{@render children?.()}
	</main>
</div>
