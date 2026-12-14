<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	let { title, href, children }: { title: string; href?: string; children: Snippet } = $props();
	let row: HTMLDivElement;
	let previous = $state(false);
	let next = $state(false);

	function watch(node: HTMLDivElement) {
		row = node;
		const measure = () => {
			previous = node.scrollLeft > 1;
			next = node.scrollWidth - node.clientWidth - node.scrollLeft > 1;
		};
		// The player panel changes the available width. A refresh can also
		// change the number of tiles without changing that width.
		const resize = new ResizeObserver(measure);
		const items = new MutationObserver(measure);
		resize.observe(node);
		items.observe(node, { childList: true });
		node.addEventListener('scroll', measure);
		return () => {
			resize.disconnect();
			items.disconnect();
			node.removeEventListener('scroll', measure);
		};
	}

	function turn(direction: number) {
		// Advance by whole tiles. The last, partly visible cover comes first next time.
		const [first, second] = row.children;
		if (!second) return;
		const start = first.getBoundingClientRect();
		const pitch = second.getBoundingClientRect().left - start.left;
		const available = row.clientWidth - 2 * parseFloat(getComputedStyle(row).paddingLeft);
		const count = Math.max(1, Math.floor((available + pitch - start.width) / pitch));
		row.scrollBy({ left: direction * count * pitch });
	}
</script>

<section class="section">
	<div class="section-head">
		<h2>{title}</h2>
		{#if previous || next}
			<span class="turn">
				<button class="z-icon-btn" type="button" aria-label="{title}: previous" disabled={!previous} onclick={() => turn(-1)}>
					<Icon name="chevron-left" />
				</button>
				<button class="z-icon-btn" type="button" aria-label="{title}: next" disabled={!next} onclick={() => turn(1)}>
					<Icon name="chevron-right" />
				</button>
			</span>
		{/if}
		{#if href}<a {href} aria-label="See all {title.toLowerCase()}">See all</a>{/if}
	</div>
	<div class="album-row" {@attach watch}>
		{@render children()}
	</div>
</section>

<style>
	.turn {
		display: none;
	}
	@media (pointer: fine) {
		.turn {
			display: flex;
			align-self: center;
			gap: 2px;
			margin: -3px 6px -3px auto;
		}
	}
	@media (pointer: coarse) {
		.section-head a {
			padding: 12px 0 12px 10px;
			margin-block: -12px;
		}
	}
</style>
