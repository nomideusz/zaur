<script lang="ts">
	import { tick } from 'svelte';
	import { formatTime, isStarred, player, toggleStar } from '#lib/player.svelte';
	import type { Song } from '#lib/types';
	import Cover from './Cover.svelte';
	import Icon from './Icon.svelte';
	import SongMenu from './SongMenu.svelte';

	/**
	 * Songs as rows on the suite's line (`.z-line`): seams inset to the words, the
 * playing row one step lighter with no seam against it. Wide, a row is one
 * line (title, then artist and album in their own column); narrow, the title
 * sits over them. Tapping one plays the list from there; the heart
	 * favourites, the dots open the row's menu (queue, playlist, album, artist).
	 * `numbered` is the album view: track numbers, a caption between discs, no
	 * album under the title. `by` is the artist the page is already about: rows
	 * name an artist only when it is someone else. `limit` shows the first few
	 * (a row still plays on through the whole list). `onremove` is for a
	 * playlist you own (see SongMenu).
	 */
	let {
		songs,
		numbered = false,
		by,
		limit,
		onremove
	}: { songs: Song[]; numbered?: boolean; by?: string; limit?: number; onremove?: (index: number) => unknown } = $props();

	let menu: SongMenu;
	let list = $state<HTMLElement>();

	// A removed row takes the focus with it. For someone on the keyboard it goes to the row that
	// came up into its place (the last, when that one went).
	async function remove(index: number, keyboard: boolean) {
		await onremove!(index);
		await tick();
		if (keyboard) [...(list?.querySelectorAll<HTMLElement>('.main') ?? [])].at(Math.min(index, songs.length - 1))?.focus();
	}
	const discs = $derived(numbered && new Set(songs.map((song) => song.discNumber ?? 1)).size > 1);
</script>

<ol class="tracks" bind:this={list}>
	{#each limit ? songs.slice(0, limit) : songs as song, i (`${song.id}-${i}`)}
		{@const current = player.current?.id === song.id}
		{@const starred = isStarred(song)}
		{@const meta = [song.artist !== by && song.artist, !numbered && song.album].filter(Boolean).join(' · ')}
		{#if discs && song.discNumber !== songs[i - 1]?.discNumber}
			<li class="disc z-caption">Disc {song.discNumber ?? 1}</li>
		{/if}
		<!-- A right-click, or a long press on Android, opens the row's menu where it was made (232px: the menu's width).
		     ponytail: iOS has no contextmenu for a long press; the dots are the way there. -->
		<li
			class="z-line track"
			class:covered={!numbered}
			data-state={current ? 'open' : undefined}
			aria-current={current ? 'true' : undefined}
			oncontextmenu={(event) => (event.preventDefault(), menu.open(song, i, new DOMRect(event.clientX, event.clientY, 232, 0)))}
		>
			<button class="z-line-main main" type="button" onclick={() => player.play(songs, i)}>
				{#if numbered}
					<span class="num z-mono">
						{#if current && player.playing}<Icon name="note" class="size-3.5" />{:else}{song.track ?? i + 1}{/if}
					</span>
				{:else}
					<Cover id={song.coverArt} size={96} class="shrink-0" />
				{/if}
				<span class="text">
					<span class="title">{song.title}</span>
					{#if meta}<span class="meta">{meta}</span>{/if}
				</span>
			</button>
			<button
				class="z-icon-btn act"
				class:starred
				type="button"
				aria-label={starred ? 'Remove from favourites' : 'Add to favourites'}
				aria-pressed={starred}
				onclick={() => toggleStar(song)}
			>
				<Icon name={starred ? 'heart-filled' : 'heart'} />
			</button>
			<button
				class="z-icon-btn act"
				type="button"
				aria-label="More for {song.title}"
				aria-haspopup="dialog"
				onclick={(event) => menu.open(song, i, event.currentTarget)}
			>
				<Icon name="more" />
			</button>
			<span class="dur z-line-figure">{formatTime(song.duration)}</span>
		</li>
	{/each}
</ol>
<SongMenu bind:this={menu} album={!numbered} onremove={onremove && remove} />

<style>
	/* Out past the page's column by the row's own inset, so the words line up with the page and the playing row's ground runs wider. */
	.tracks {
		margin: 0 -14px;
		padding: 0;
		list-style: none;
		container-type: inline-size;
	}
	.track {
		gap: 2px;
		padding-right: 10px;
	}
	/* A tap shows where it landed. */
	@media (pointer: coarse) {
		.track:has(.main:active) {
			background: color-mix(in oklab, var(--z-ink) 4%, transparent);
		}
	}
	.disc {
		padding: 15px 14px 7px;
	}
	.disc:first-child {
		padding-top: 0;
	}
	.main {
		cursor: pointer;
	}
	/* A row with a cover holds two lines until it is wide enough for one. */
	.covered {
		min-height: 48px;
	}
	.track :global(.cover) {
		width: 36px;
		border-radius: 3px;
	}
	/* Quiet until the row is under the pointer or the key: thirty hearts are not thirty things to read. */
	.act {
		flex-shrink: 0;
		color: var(--z-faint);
	}
	@media (hover: hover) {
		.track:hover .act,
		.act:focus-visible {
			color: var(--z-muted);
		}
		.track .act:hover {
			color: var(--z-ink);
		}
	}
	@media (pointer: coarse) {
		.act {
			width: 44px;
			height: 44px;
			color: var(--z-muted);
		}
		.track {
			gap: 0;
			padding-right: 4px;
		}
	}
	.num {
		display: grid;
		place-items: center;
		width: 20px;
		flex-shrink: 0;
		color: var(--z-muted);
	}
	.text {
		display: flex;
		flex: 1;
		flex-direction: column;
		min-width: 0;
	}
	.title,
	.meta {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.title {
		color: var(--z-ink);
		font-weight: 500;
	}
	.meta {
		color: var(--z-muted);
	}
	/* The playing row: bold on its lighter ground. */
	.track[data-state='open'] .title {
		font-weight: 700;
	}
	.track[data-state='open'] .num {
		color: var(--z-ink);
	}
	.act.starred,
	.track:hover .act.starred {
		color: var(--z-ch-flagged-solid);
	}
	.dur {
		width: 44px;
		text-align: right;
	}
	@media (max-width: 640px) {
		.dur {
			display: none;
		}
	}
	@media (max-width: 767px) {
		.covered {
			min-height: 56px;
		}
		.track :global(.cover) {
			width: 40px;
		}
		.meta {
			font-size: 13px;
		}
	}
	/* Room for one line: the title, then who and where from in a column of their own. */
	@container (min-width: 620px) {
		.text {
			flex-direction: row;
			align-items: baseline;
			gap: 16px;
		}
		.title {
			flex: 1.25 1 0;
		}
		.meta {
			flex: 1 1 0;
		}
		.covered {
			min-height: 35px;
		}
		.track :global(.cover) {
			width: 24px;
		}
	}
</style>
