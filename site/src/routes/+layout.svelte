<script lang="ts">
	import { dev } from "$app/env";
	import { INSIGHTFLARE_SCRIPT_URL } from "$app/env/public";
	import { onNavigate } from "$app/navigation";
	import { resolve } from "$app/paths";
	import { page, updated } from "$app/state";
	import AvatarCircleIcon from "@iconify-svelte/pixelarticons/avatar-circle";
	import Calendar2Icon from "@iconify-svelte/pixelarticons/calendar-2";
	import MenuIcon from "@iconify-svelte/pixelarticons/menu";
	import PackageIcon from "@iconify-svelte/pixelarticons/package";
	import ReloadIcon from "@iconify-svelte/pixelarticons/reload";
	import SmileIcon from "@iconify-svelte/pixelarticons/smile";
	import { ProgressBar } from "@prgm/sveltekit-progress-bar";
	import {
		createToaster,
		Navigation,
		Toast,
	} from "@skeletonlabs/skeleton-svelte";
	import "spoilerjs/spoiler-span";
	import { untrack } from "svelte";
	import SvelteSeo from "svelte-seo";
	import { MediaQuery } from "svelte/reactivity";

	import FaviconMeta from "#lib/assets/favicon/favicon-meta.svelte";
	import FaviconSvg from "#lib/assets/favicon/favicon.svg?component";
	import LightSwitch from "#lib/components/light-switch.svelte";
	import Sheet, { type SheetAction } from "#lib/components/sheet.svelte";

	import type { LayoutProps } from "./$types";

	import "#root/app.css";

	let { children }: LayoutProps = $props();

	const links = [
		{ label: "Tracker", href: resolve("/tracker"), icon: Calendar2Icon },
		{ label: "Profiles", href: resolve("/profiles"), icon: AvatarCircleIcon },
		{ label: "Stamps", href: resolve("/stamps"), icon: SmileIcon },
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

	const isUsingBottomNavigation = new MediaQuery("width < 48rem");
	const updateToaster = createToaster({
		placement: untrack(() => isUsingBottomNavigation.current)
			? "top"
			: "bottom-end",
	});

	$effect(() => {
		if (!updated.current) return;
		setTimeout(() => {
			if (updateToaster.getCount() > 0) return;
			updateToaster.warning({
				title: "Site is outdated",
				description: "Reload to update.",
				duration: Number.POSITIVE_INFINITY,
				closable: false,
				action: {
					label: "Reload",
					onClick: () => window.location.reload(),
				},
			});
		}, 334);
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
	themeColor="#824fe1"
/>

<svelte:head>
	{#if !dev && INSIGHTFLARE_SCRIPT_URL}
		<script defer src={INSIGHTFLARE_SCRIPT_URL}></script>
	{/if}

	<FaviconMeta />
</svelte:head>

{#if page.data.background}
	<img
		src={page.data.background.src}
		alt={page.data.background.alt}
		class={[
			"fixed inset-0 -z-10 size-full object-cover",
			page.data.background.class,
		]}
		style:view-transition-name={page.data.background["view-transition-name"]}
	/>
{/if}

<ProgressBar class="text-primary-500" zIndex={100} />

<div class="grid min-h-[calc(100vh-80px)] md:grid-cols-[auto_1fr]">
	<Navigation
		layout="sidebar"
		class="sticky top-0 z-10 hidden h-screen w-60 grid-rows-[auto_1fr_auto] gap-4 border-r border-surface-300-700 bg-surface-50-950/60 backdrop-blur-xs md:grid xl:w-75"
		style="view-transition-name: app-sidebar"
	>
		<Navigation.Header class="flex gap-4">
			<a href={resolve("/")} class="btn flex-1 preset-tonal-brand btn-lg">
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

	<main class="relative p-4" style:view-transition-name="app-content">
		{@render children?.()}
	</main>
</div>

<div
	class="sticky inset-x-0 bottom-0 px-6 pb-4 md:hidden"
	style:view-transition-name="app-bottom-nav"
>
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
				<a href={resolve("/")} class="btn preset-tonal-brand btn-lg">
					<FaviconSvg />
					Hiina
				</a>

				<LightSwitch />
			</div>
		{/snippet}

		{#snippet content()}
			<nav class="grid grid-cols-3 gap-4">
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
				onclick={() => bottomSheet?.hide()}
			>
				Close
			</button>
		{/snippet}
	</Sheet>
</div>

<Toast.Group toaster={updateToaster}>
	{#snippet children(toast)}
		<Toast {toast}>
			<PackageIcon class="mr-1 size-8" />
			<Toast.Message>
				<Toast.Title>{toast.title}</Toast.Title>
				<Toast.Description>{toast.description}</Toast.Description>
			</Toast.Message>
			{#if toast.action}
				<Toast.ActionTrigger class="bg-surface-950/10 text-surface-950">
					<ReloadIcon />
					{toast.action.label}
				</Toast.ActionTrigger>
			{/if}
		</Toast>
	{/snippet}
</Toast.Group>
