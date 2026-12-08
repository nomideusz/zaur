<script lang="ts">
	import Cover from '#lib/components/Cover.svelte';
	import SearchField from '#lib/components/SearchField.svelte';

	let { data } = $props();
	let filter = $state('');
	// "laki" finds Łąki Łan: accents come off (ł has no accent to take off, so by hand).
	const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/gi, 'l').toLowerCase();
	const needle = $derived(fold(filter.trim()));
	const groups = $derived(
		data.index
			.map((group) => ({ ...group, artist: group.artist.filter((a) => fold(a.name).includes(needle)) }))
			.filter((group) => group.artist.length)
	);
</script>

<svelte:head><title>Artists · Zaur Music</title></svelte:head>

<div class="page">
	<header class="page-head">
		<h1>Artists</h1>
		<SearchField class="w-[min(280px,100%)]" placeholder="Filter artists" aria-label="Filter artists" bind:value={filter} />
	</header>

	{#each groups as group (group.name)}
		<section class="group">
			<h2>{group.name}</h2>
			<div class="artists">
				{#each group.artist as artist (artist.id)}
					<a class="artist" href="/artist/{artist.id}">
						<Cover id={artist.coverArt} size={96} class="w-10 shrink-0 !rounded-full" />
						<span class="min-w-0">
							<span class="block truncate text-[13px] font-semibold text-[var(--z-ink)]">{artist.name}</span>
							<span class="block text-[12px] text-[var(--z-muted)]">{artist.albumCount ?? 0} {artist.albumCount === 1 ? 'album' : 'albums'}</span>
						</span>
					</a>
				{/each}
			</div>
		</section>
	{:else}
		<p class="empty-note">No artists match.</p>
	{/each}
</div>

<style>
	/* A letter over its artists: a list's heading, with a seam under it. */
	.group {
		margin-bottom: 16px;
	}
	.group h2 {
		margin: 0 0 6px;
		padding-bottom: 6px;
		border-bottom: 1px solid var(--z-hairline);
		color: var(--z-strong);
		font-size: 14px;
		font-weight: 500;
		line-height: 20px;
	}
	.artists {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 2px 12px;
	}
	.artist {
		display: flex;
		align-items: center;
		gap: 12px;
		margin: 0 -8px;
		padding: 5px 8px;
		border-radius: 5px;
		text-decoration: none;
		transition: background-color 120ms ease;
	}
	@media (hover: hover) {
		.artist:hover {
			background: color-mix(in oklab, var(--z-ink) 4%, transparent);
		}
	}
</style>
