<script lang="ts">
	import SideBrand from './SideBrand.svelte';
	import SideSections from './SideSections.svelte';

	/**
	 * The left column of a section that has no folders of its own (Contacts,
	 * Calendar, Files, Settings): the same head and the same foot as Mail's
	 * sidebar, at the same width, so the name of the place, the sections and
	 * the account stay where they were when you change section. A tablet and a
	 * phone have no left column; their header and tab row carry these.
	 */
	let { class: className = '' }: { class?: string } = $props();
</script>

<aside class="z-rail flex h-full w-[var(--z-sidebar-width)] shrink-0 flex-col select-none {className}" aria-label="Zaur">
	<div class="shrink-0 pr-3 pl-4"><SideBrand /></div>
	<div class="min-h-0 flex-1"></div>
	<SideSections />
</aside>

<style>
	.z-rail {
		background: var(--z-canvas);
		border-right: 1px solid var(--z-hairline);
	}
</style>
