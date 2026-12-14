<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getShell, useShellBar, useShellSide, type CreateAction } from '#lib/shell.svelte.ts';
	import { page } from '$app/state';
	import MenuGlyph from './MenuGlyph.svelte';
	import NewAction from './NewAction.svelte';

	/**
	 * A sibling section (Contacts, Calendar, Files, Settings), framed as Mail
	 * is. On a desk its places (`side`) and its New action (`create`) go into
	 * the left column, and the page fills the rest with no bar over it. A
	 * tablet, a phone and a desk with the sidebar shut have the shell's header
	 * instead: the section's name, its `controls`, and the New action as the
	 * one filled glyph at the end.
	 */
	let {
		title,
		controls,
		side,
		create,
		crowded = false,
		children
	}: {
		title: string;
		/** The header's own controls, where there is a header. */
		controls?: Snippet;
		/** The section's places, for the left column. */
		side?: Snippet;
		create?: () => CreateAction | undefined;
		/** Controls that leave a phone's header no room for the name (Calendar's dates). */
		crowded?: boolean;
		children: Snippet;
	} = $props();

	const shell = getShell()!;
	/** A contact, a form: what covers a phone's screen has its own way back, and the menu waits until it is shut. */
	const covered = $derived(!!page.state.layer && page.state.layer !== 'drawer');
	useShellBar(shell, bar);
	// svelte-ignore state_referenced_locally
	useShellSide(shell, side, create ? () => create?.() : undefined);
</script>

{#snippet bar()}
	<!--
		The name of the section, as Mail's phone bar names the folder, and on a phone
		the way into the drawer: the section's places, the other sections, the account. Where the
		controls need the width (Calendar's dates on a phone, anything beside a
		tablet's tabs) it gives way first, and stays for screen readers.
	-->
	{#if !covered}
		<button
			type="button"
			class="-ml-1 flex h-11 items-center gap-1.5 rounded-[5px] px-1 text-left active:bg-[var(--z-hover)] md:hidden {crowded ? 'shrink-0' : 'min-w-0 shrink-[99]'}"
			aria-expanded={shell.drawer.open}
			aria-label="{title}. {shell.drawer.open ? 'Close menu' : 'Open menu'}"
			onclick={() => void (shell.drawer.open ? shell.drawer.hide() : shell.drawer.show())}
		>
			<MenuGlyph open={shell.drawer.open} />
			{#if !crowded}<span class="truncate text-[15px] font-semibold text-[var(--z-ink)]">{title}</span>{/if}
		</button>
	{/if}
	<h1 class="min-w-0 shrink-[99] truncate text-[15px] font-semibold text-[var(--z-ink)] max-md:pl-1.5 {covered ? '' : 'max-md:sr-only'} {crowded && !covered ? 'max-sm:sr-only @max-md:sr-only' : ''}">{title}</h1>

	<div class="ml-auto flex min-w-0 items-center gap-2.5">
		{@render controls?.()}
		<NewAction site="bar" />
	</div>
{/snippet}

{@render children()}
