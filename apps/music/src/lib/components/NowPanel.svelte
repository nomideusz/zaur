<script lang="ts">
	import { isStarred, player, toggleStar } from '#lib/player.svelte';
	import Cover from './Cover.svelte';
	import Icon from './Icon.svelte';
	import Lyrics from './Lyrics.svelte';
	import Queue from './Queue.svelte';

	/**
	 * Now playing beside the page, on a wide screen: the cover, the song, and the
	 * queue. Not modal. What is open, so it stands on the surface step with a
	 * seam down its side; the cover is the only colour in it.
	 */
	const song = $derived(player.current);
</script>

{#if song}
	<aside class="panel" tabindex="-1" aria-label="Now playing">
		<header>
			<span class="z-caption">Now playing</span>
			<button class="z-icon-btn !size-8" type="button" aria-label="Hide" title="Hide" onclick={() => player.show()}>
				<Icon name="close" class="size-3.5" />
			</button>
		</header>
		<Cover id={song.coverArt} size={600} class="art" />
		<div class="about">
			<div class="min-w-0 flex-1">
				<h2>{song.title}</h2>
				<p>{#if song.artistId}<a href="/artist/{song.artistId}">{song.artist}</a>{:else}<span>{song.artist ?? ''}</span>{/if}</p>
				{#if song.album}
					<p>{#if song.albumId}<a href="/album/{song.albumId}">{song.album}</a>{:else}<span>{song.album}</span>{/if}</p>
				{/if}
			</div>
			<button
				class="z-icon-btn !size-9 shrink-0"
				class:on={player.lyrics}
				type="button"
				aria-label="Lyrics"
				aria-pressed={player.lyrics}
				title="Lyrics"
				onclick={() => player.toggleLyrics()}
			>
				<Icon name="lyrics" class="size-5" />
			</button>
			<button
				class="z-icon-btn !size-9 shrink-0"
				class:starred={isStarred(song)}
				type="button"
				aria-label={isStarred(song) ? 'Remove from favourites' : 'Add to favourites'}
				aria-pressed={isStarred(song)}
				onclick={() => toggleStar(song)}
			>
				<Icon name={isStarred(song) ? 'heart-filled' : 'heart'} class="size-5" />
			</button>
		</div>
		{#if player.lyrics}<Lyrics />{:else}<Queue />{/if}
	</aside>
{/if}

<style>
	.panel {
		display: flex;
		flex-direction: column;
		gap: 14px;
		min-height: 0;
		padding: 0 14px 16px;
		overflow-y: auto;
		border-left: 1px solid var(--z-hairline);
		background: var(--z-surface);
		outline: none;
	}
	/* It scrolls as a whole: nothing in it is squeezed to fit. */
	.panel > :global(*) {
		flex-shrink: 0;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 45px;
		margin: 0 -6px -6px 0;
	}
	header .z-caption {
		margin: 0;
	}
	.panel :global(.art) {
		width: 100%;
	}
	.about {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
	}
	h2 {
		margin: 0;
		color: var(--z-ink);
		font-size: 16px;
		font-weight: 700;
		line-height: 1.3;
	}
	p {
		margin: 2px 0 0;
		overflow: hidden;
		color: var(--z-muted);
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	a {
		color: inherit;
		text-decoration: none;
	}
	a:hover {
		color: var(--z-ink);
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 0.18em;
	}
	.starred {
		color: var(--z-ch-flagged-solid);
	}
	/* A toggle that is on is pressed: one step darker, as a pressed segment is. */
	.on,
	.on:hover {
		background: var(--z-selected);
		color: var(--z-ink);
	}
</style>
