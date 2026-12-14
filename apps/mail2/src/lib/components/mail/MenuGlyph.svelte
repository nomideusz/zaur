<!-- The sidebar, as a glyph: its column fills while it is open. -->
<script lang="ts">
	let { open, class: className = 'size-5' }: { open: boolean; class?: string } = $props();
</script>

<svg class="shrink-0 text-[var(--z-strong)] {className}" viewBox="0 0 16 16" fill="none" aria-hidden="true">
	{#if open}<rect x="2" y="2.5" width="4" height="11" rx="2" fill="currentColor" opacity="0.35" />{/if}
	<rect x="2" y="2.5" width="12" height="11" rx="2" stroke="currentColor" stroke-width="1.3" />
	<line x1="6" y1="2.5" x2="6" y2="13.5" stroke="currentColor" stroke-width="1.3" />
</svg>
