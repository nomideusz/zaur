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
	 * of its own for what Mail keeps here. On a phone it is the drawer behind the
	 * bar's first button, as Mail's sidebar is; a tablet's header carries these.
	 */
	let { class: className = '' }: { class?: string } = $props();

	const shell = getShell()!;
</script>

<aside class="z-rail flex h-full w-[var(--z-sidebar-width)] shrink-0 flex-col select-none {className}" aria-label="Zaur">
	<!-- A phone's bar, right over it, says the name. -->
	<div class="z-rail-head shrink-0 pr-3 pl-4 max-md:hidden">
		<SideBrand />
	</div>
	<div class="min-h-0 flex-1 overflow-y-auto pr-2.5 pb-3 pl-3 max-md:pt-3">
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
