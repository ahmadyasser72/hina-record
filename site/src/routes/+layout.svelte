<script lang="ts">
	import { dev } from "$app/env";
	import { INSIGHTFLARE_SCRIPT_URL } from "$app/env/public";
	import { onNavigate } from "$app/navigation";
	import { navigating, page } from "$app/state";
	import AvatarCircleIcon from "@iconify-svelte/pixelarticons/avatar-circle";
	import Calendar2Icon from "@iconify-svelte/pixelarticons/calendar-2";
	import HomeIcon from "@iconify-svelte/pixelarticons/home";
	import MenuIcon from "@iconify-svelte/pixelarticons/menu";
	import { Navigation } from "@skeletonlabs/skeleton-svelte";
	import "spoilerjs/spoiler-span";
	import SvelteSeo from "svelte-seo";
	import { cubicOut } from "svelte/easing";
	import { Tween } from "svelte/motion";

	import FaviconMeta from "#lib/assets/favicon/favicon-meta.svelte";
	import FaviconSvg from "#lib/assets/favicon/favicon.svg?component";
	import LightSwitch from "#lib/components/light-switch.svelte";
	import Sheet, { type SheetAction } from "#lib/components/sheet.svelte";

	import type { LayoutProps } from "./$types";

	import "#root/app.css";

	let { children }: LayoutProps = $props();

	const links = [
		{ label: "Tracker", href: "/tracker", icon: Calendar2Icon },
		{ label: "Profiles", href: "/profiles", icon: AvatarCircleIcon },
	];

	let bottomSheet = $state<SheetAction>();
	onNavigate((navigation) => {
		if (!document.startViewTransition) {
			bottomSheet?.hide();
			return;
		}

		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
				bottomSheet?.hide();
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

	<FaviconMeta />
</svelte:head>

<div class="grid min-h-[calc(100vh-80px)] md:grid-cols-[auto_1fr]">
	<Navigation
		layout="sidebar"
		class="sticky top-0 hidden h-screen grid-rows-[auto_1fr_auto] gap-4 border-r border-surface-300-700 bg-surface-50-950/60  backdrop-blur-xs md:grid"
		style="view-transition-name: app-sidebar"
	>
		<Navigation.Header class="flex gap-4">
			<a href="/" class="btn flex-1 preset-tonal btn-lg">
				<FaviconSvg />
				Hiina
			</a>

			<LightSwitch />
		</Navigation.Header>
		<Navigation.Content>
			<Navigation.Menu>
				{#each links as link (link.href)}
					<Navigation.TriggerAnchor
						href={link.href}
						title={link.label}
						aria-label={link.label}
					>
						<link.icon class="size-4" />
						<Navigation.TriggerText>{link.label}</Navigation.TriggerText>
					</Navigation.TriggerAnchor>
				{/each}
			</Navigation.Menu>
		</Navigation.Content>
	</Navigation>

	<main class="p-4">
		{@render children?.()}
	</main>
</div>

<div class="sticky inset-x-0 bottom-0 px-6 pb-4 md:hidden">
	<button
		class="btn h-12 w-full preset-filled-surface-200-800 text-lg"
		type="button"
		onclick={function () {
			bottomSheet?.show(this);
		}}
	>
		<MenuIcon class="size-elem-lg" />
		Menu
	</button>

	<Sheet bind:sheet={bottomSheet}>
		{#snippet header()}
			<div class="flex items-center justify-between">
				<h2 class="text-lg font-bold">Menu</h2>
				<LightSwitch />
			</div>
		{/snippet}

		{#snippet content()}
			<nav class="grid grid-cols-3 gap-4">
				<a
					class="flex h-20 flex-col items-center justify-center gap-1 card preset-tonal p-2"
					href="/"
				>
					<HomeIcon class="size-5" />
					<span class="text-xs">Home</span>
				</a>

				{#each links as link (link.href)}
					<a
						class="flex h-20 flex-col items-center justify-center gap-1 card preset-tonal p-2"
						href={link.href}
					>
						<link.icon class="size-5" />
						<span class="text-xs">{link.label}</span>
					</a>
				{/each}
			</nav>
		{/snippet}

		{#snippet footer()}
			<button
				class="btn w-full preset-tonal"
				type="button"
				onclick={() => bottomSheet?.hide()}>Close</button
			>
		{/snippet}
	</Sheet>
</div>
