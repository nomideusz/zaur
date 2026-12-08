<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getShell, useShellBar, useShellSide, type CreateAction } from '#lib/shell.svelte.ts';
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
	useShellBar(shell, bar);
	// svelte-ignore state_referenced_locally
	useShellSide(shell, side, create ? () => create?.() : undefined);
</script>

{#snippet bar()}
	<!--
		The name of the section, as Mail's phone bar names the folder. Where the
		controls need the width (Calendar's dates on a phone, anything beside a
		tablet's tabs) it gives way first, and stays for screen readers.
	-->
	<h1 class="min-w-0 shrink-[99] truncate text-[15px] font-semibold text-[var(--z-ink)] max-md:pl-1.5 {crowded ? 'max-sm:sr-only @max-md:sr-only' : ''}">{title}</h1>

	<div class="ml-auto flex min-w-0 items-center gap-2.5">
		{@render controls?.()}
		<NewAction site="bar" />
	</div>
{/snippet}

{@render children()}
