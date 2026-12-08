<script lang="ts">
	import { getShell } from '#lib/shell.svelte.ts';
	import NavIcon from './NavIcon.svelte';

	/**
	 * The section's New action: the one filled control of the screen, the same
	 * shape and in the same place whichever section is open. The section says
	 * what it is (`useShellSide`); this draws it.
	 * It is its glyph alone, 32px, with its name and key in the tooltip.
	 *
	 * `head` is its place on a desk: at the head of the pane it adds to, at
	 * the right of the list's search or the calendar's head. `bar` is the
	 * header's, on a tablet and wherever the sidebar is shut.
	 */
	let { site, class: className = '' }: { site: 'head' | 'bar'; class?: string } = $props();

	const shell = getShell();
	const action = $derived(shell?.create?.());
	const hint = $derived(action ? `${action.label}${action.key ? ` (${action.key})` : ''}` : '');
</script>

<!--
	Every read of `action` in here is `?.`: leaving a section with a New action for one without
	(Files to Settings) can run these attributes once more after the action is gone and before
	this block is, and a bare `action.label` there took the whole app to the error page.
-->
{#if action}
	<button
		type="button"
		class="btn-tactile btn-primary z-new z-new-icon {className}" data-site={site}
		title={hint}
		aria-label={action?.label}
		aria-pressed={action?.pressed}
		disabled={action?.disabled}
		onclick={() => action?.run()}
	>
		<NavIcon name={action?.icon ?? 'plus'} class="size-[18px]" />
	</button>
{/if}
