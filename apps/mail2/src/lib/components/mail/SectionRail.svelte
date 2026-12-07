<script lang="ts">
	import { getShell } from '#lib/shell.svelte.ts';
	import SideBrand from './SideBrand.svelte';
	import SideSections from './SideSections.svelte';

	/**
	 * The left column of a sibling section (Contacts, Calendar, Files,
	 * Settings), built like Mail's sidebar and at the same width: the name of
	 * the place, the section's own places (its
	 * calendars, its folders, its pages), then the sections and the account.
	 * So nothing moves when you change section, and no section needs a column
	 * of its own for what Mail keeps here. A tablet and a phone have no left
	 * column; their header and tab row carry these.
	 */
	let { class: className = '' }: { class?: string } = $props();

	const shell = getShell()!;
</script>

<aside class="z-rail flex h-full w-[var(--z-sidebar-width)] shrink-0 flex-col select-none {className}" aria-label="Zaur">
	<div class="z-rail-head shrink-0 pr-3 pl-4">
		<SideBrand />
	</div>
	<div class="min-h-0 flex-1 overflow-y-auto pr-2.5 pb-3 pl-3">
		{@render shell.side?.()}
	</div>
	<SideSections />
</aside>

<style>
	.z-rail {
		background: var(--z-canvas);
		border-right: 1px solid var(--z-hairline);
	}
</style>
