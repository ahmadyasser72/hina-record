<script module lang="ts">
	export interface SheetAction {
		show: (morphTrigger: unknown) => Promise<void>;
		hide: () => void;
	}
</script>

<script lang="ts">
	import { Portal } from "@skeletonlabs/skeleton-svelte";
	import { type Snippet } from "svelte";

	interface Props {
		header?: Snippet;
		footer?: Snippet;
		content?: Snippet;
		sheet?: SheetAction;
		show?: boolean;
	}

	let {
		show = $bindable(),
		sheet = $bindable(),
		content,
		header,
		footer,
	}: Props = $props();

	let modal = $state<
		HTMLElement & { show: (trigger?: unknown) => void; hide: () => void }
	>();
	$effect(() => {
		if (modal) {
			sheet = {
				show: async (trigger) => {
					// @ts-expect-error: side-effect import to register custom elements
					await import("@magic-spells/sheet");
					modal?.show?.(trigger);
				},
				hide: () => modal?.hide?.(),
			};
		}
	});
</script>

<Portal>
	<dialog-panel
		onhidden={() => (show = false)}
		onbeforeShow={() => (show = true)}
	>
		<dialog style:overflow="visible">
			<sheet-panel
				morph-trigger
				position="bottom"
				mode="card"
				effect="slide"
				desktop-position="center"
				snap-points="65vh 80vh"
				initial-snap="0"
				bind:this={modal}
				class="overflow-visible lg:max-h-[90vh]"
			>
				{#if header}
					<sheet-header>
						{@render header()}
					</sheet-header>
				{/if}

				{#if show}
					<sheet-content>
						{@render content?.()}
					</sheet-content>
				{/if}

				{#if footer}
					<sheet-footer>
						{@render footer()}
					</sheet-footer>
				{/if}
			</sheet-panel>
		</dialog>
	</dialog-panel>
</Portal>

<style>
	@import "@magic-spells/dialog-panel/css";
	@import "@magic-spells/sheet/css";

	dialog {
		--sheet-center-width: var(--container-2xl);
		--sheet-panel-background: color-mix(
			in oklab,
			light-dark(var(--color-surface-50), var(--color-surface-950)) 80%,
			transparent
		);
		--sheet-panel-box-shadow: 0 0px 30px
			color-mix(
				in oklab,
				light-dark(var(--color-surface-50), var(--color-surface-950)) 40%,
				transparent
			)
			inset;
		--sheet-morph-duration: 200;

		backdrop-filter: blur(4px);
	}

	sheet-content {
		scrollbar-gutter: stable;
	}
</style>
