<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { reload } from '#lib/visit.svelte';
	import AlbumTile from '#lib/components/AlbumTile.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { data } = $props();
	let sorts: HTMLElement;

	// Arriving from Home's "See all" the lit chip can be off the right edge of a
	// phone: bring it to the middle of the row. (scrollLeft, not scrollIntoView,
	// which would also pull the page back up after "Show more".)
	$effect(() => {
		void data.sort;
		const chip = sorts.querySelector<HTMLElement>('[aria-current]');
		if (chip) sorts.scrollLeft = chip.offsetLeft - (sorts.clientWidth - chip.offsetWidth) / 2;
	});
</script>

<svelte:head><title>Albums · Zaur Music</title></svelte:head>

<div class="page">
	<header class="page-head">
		<h1>Albums</h1>
		<!-- Random has no "more": each load is a fresh draw. -->
		{#if data.sort === 'random'}
			<button class="btn-tactile tall" type="button" onclick={() => reload(invalidateAll)}><Icon name="shuffle" /> Shuffle again</button>
		{/if}
	</header>
	<nav class="sorts" aria-label="Order" bind:this={sorts}>
		<div class="z-group">
			{#each Object.entries(data.sorts) as [key, label] (key)}
				<a class="z-segment" href="?sort={key}" aria-current={data.sort === key ? 'page' : undefined} data-sveltekit-reset="false">{label}</a>
			{/each}
		</div>
	</nav>

	<div class="album-grid">
		{#each data.albums as album (album.id)}<AlbumTile {album} />{/each}
	</div>

	{#if data.sort !== 'random' && data.albums.length >= data.count}
		<div class="more">
			<a class="btn-tactile tall" href="?sort={data.sort}&count={data.count + 60}" data-sveltekit-reset="false">Show more</a>
		</div>
	{/if}
</div>

<style>
	/* The lit segment is brought to the middle of a phone's row: measured from here. */
	.sorts {
		position: relative;
	}
	.more {
		display: flex;
		justify-content: center;
		margin-top: 28px;
	}
</style>
