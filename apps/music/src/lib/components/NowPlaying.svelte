<script lang="ts">
	import { formatTime, isStarred, player, toggleStar } from '#lib/player.svelte';
	import Cover from './Cover.svelte';
	import Icon from './Icon.svelte';
	import Lyrics from './Lyrics.svelte';
	import Queue from './Queue.svelte';

	/**
	 * Now playing: the big cover, the scrubber, and the queue beneath. A sheet
	 * over everything on a phone, a panel over the page on a wide screen. A
	 * native modal dialog, so focus moves in, stays in and goes back to the
	 * opener, and Esc closes; `player.open` is a history entry, so Back does too.
	 */
	const song = $derived(player.current);
	let dialog = $state<HTMLDialogElement>();
	function close() {
		player.open = false;
	}
	// While the thumb is held the slider shows where it is; the audio seeks once, on release
	// (`change` alone is not enough: a touch does not always fire it).
	let drag = $state<number>();
	const shown = $derived(drag ?? player.time);
	function release() {
		if (drag !== undefined) player.seek(drag);
		drag = undefined;
	}
	// Full screen on a phone it is pulled down to close, from its top or a body scrolled to the top.
	let body = $state<HTMLElement>();
	let pull = $state(0);
	let from: number | undefined;
	function grab(event: TouchEvent) {
		const full = dialog!.getBoundingClientRect().top < 1;
		const slider = (event.target as Element).closest('input');
		from = full && !slider && (body?.scrollTop ?? 0) <= 0 ? event.touches[0].clientY : undefined;
	}
	function pulling(event: TouchEvent) {
		if (from !== undefined) pull = Math.max(0, event.touches[0].clientY - from);
	}
	function letGo() {
		if (pull > 120) close();
		pull = 0;
		from = undefined;
	}
	const repeatLabel = $derived(`Repeat: ${{ off: 'off', all: 'all', one: 'this song' }[player.repeat]}`);
	// The slider at zero is as silent as muted: the button shows, says and undoes both.
	const silent = $derived(player.muted || !player.volume);

	$effect(() => {
		if (!dialog) return;
		if (player.open && song) {
			if (dialog.open) return;
			dialog.showModal();
			// The sheet itself takes focus, not its first button: no focus ring on the chevron after a tap.
			dialog.focus();
		} else if (dialog.open) dialog.close();
	});
</script>

<!-- A click that lands on the dialog itself is on the backdrop: everything inside is covered by its children. -->
<dialog bind:this={dialog} class="sheet" tabindex="-1" aria-label="Now playing" onclose={close}
	class:pulled={pull > 0}
	style:translate={pull ? `0 ${pull}px` : undefined}
	ontouchstart={grab}
	ontouchmove={pulling}
	ontouchend={letGo}
	ontouchcancel={letGo} onclick={(event) => event.target === dialog && close()}>
	{#if player.open && song}
		<header>
			<button class="z-icon-btn !size-9 pointer-coarse:!size-11" type="button" aria-label="Close" onclick={close}>
				<Icon name="chevron-down" class="size-5" />
			</button>
			<span class="z-caption">Now playing</span>
			<span class="w-9 pointer-coarse:w-11"></span>
		</header>

		<div class="body" bind:this={body}>
			<div class="stage">
				<Cover id={song.coverArt} size={600} class="art" />
				<div class="controls">
					<div class="about">
						<div class="min-w-0 flex-1">
							<h2>{song.title}</h2>
							<!-- A line each, so a long artist cannot push the album out of reach.
							     The sheet closes before the page is gone to (visit.svelte.ts), so Back does not reopen it. -->
							<p>
								{#if song.artistId}<a href="/artist/{song.artistId}">{song.artist}</a>{:else}<span>{song.artist ?? ''}</span>{/if}
							</p>
							{#if song.album}
								<p>
									{#if song.albumId}<a href="/album/{song.albumId}">{song.album}</a>{:else}<span>{song.album}</span>{/if}
								</p>
							{/if}
						</div>
						<button
							class="z-icon-btn !size-9 shrink-0 pointer-coarse:!size-11"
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
							class="z-icon-btn !size-9 shrink-0 pointer-coarse:!size-11"
							class:starred={isStarred(song)}
							type="button"
							aria-label={isStarred(song) ? 'Remove from favourites' : 'Add to favourites'}
							aria-pressed={isStarred(song)}
							onclick={() => toggleStar(song)}
						>
							<Icon name={isStarred(song) ? 'heart-filled' : 'heart'} class="size-5" />
						</button>
					</div>

					<input
						class="scrub"
						type="range"
						min="0"
						max={player.duration || 0}
						step="1"
						value={shown}
						aria-label="Position"
						aria-valuetext="{formatTime(shown)} of {formatTime(player.duration)}"
						oninput={(event) => (drag = Number(event.currentTarget.value))}
						onchange={release}
						onpointerup={release}
						onpointercancel={release}
					/>
					<div class="times z-mono">
						<span>{formatTime(shown)}</span>
						<span>{formatTime(player.duration)}</span>
					</div>

					<div class="transport">
						<button
							class="z-icon-btn !size-10 pointer-coarse:!size-11"
							class:on={player.shuffling}
							type="button"
							aria-label="Shuffle"
							aria-pressed={player.shuffling}
							title="Shuffle what's next"
							onclick={() => player.toggleShuffle()}
						>
							<Icon name="shuffle" class="size-[18px]" />
						</button>
						<button class="z-icon-btn !size-12" type="button" aria-label="Previous" onclick={() => player.previous()}>
							<Icon name="prev" class="size-5" />
						</button>
						<button
							class="play"
							class:waiting={player.waiting}
							type="button"
							aria-label={player.playing ? 'Pause' : 'Play'}
							aria-busy={player.waiting}
							onclick={() => player.toggle()}
						>
							<Icon name={player.playing ? 'pause' : 'play'} class="size-6" />
						</button>
						<button class="z-icon-btn !size-12" type="button" aria-label="Next" disabled={!player.hasNext} onclick={() => player.next()}>
							<Icon name="next" class="size-5" />
						</button>
						<button
							class="z-icon-btn !size-10 pointer-coarse:!size-11"
							class:on={player.repeat !== 'off'}
							type="button"
							aria-label={repeatLabel}
							title={repeatLabel}
							onclick={() => player.cycleRepeat()}
						>
							<Icon name={player.repeat === 'one' ? 'repeat-one' : 'repeat'} class="size-[18px]" />
						</button>
					</div>

					{#if player.volumeWorks}
						<div class="volume">
							<button
								class="z-icon-btn !size-9 shrink-0 pointer-coarse:!size-11"
								type="button"
								aria-label="Mute"
								aria-pressed={silent}
								title={silent ? 'Unmute' : 'Mute'}
								onclick={() => player.toggleMute()}
							>
								<Icon name={silent ? 'mute' : 'volume'} />
							</button>
							<input
								type="range"
								min="0"
								max="1"
								step="0.05"
								value={player.muted ? 0 : player.volume}
								aria-label="Volume"
								aria-valuetext="{Math.round((player.muted ? 0 : player.volume) * 100)}%"
								oninput={(event) => player.setVolume(Number(event.currentTarget.value))}
							/>
						</div>
					{/if}
				</div>
			</div>

			{#if player.lyrics}<Lyrics />{:else}<Queue />{/if}
		</div>
	{/if}
</dialog>

<style>
	.sheet {
		inset: 0;
		width: auto;
		max-width: none;
		height: auto;
		max-height: none;
		margin: 0;
		padding: 0 0 env(safe-area-inset-bottom);
		border: 0;
		flex-direction: column;
		/* What is open: the surface step, plain. The cover is the only colour here. */
		background: var(--z-surface);
		color: inherit;
		outline: none;
	}
	/* Back where it was when let go short of closing; under the finger while pulled. */
	@media (prefers-reduced-motion: no-preference) {
		.sheet {
			transition: translate 0.2s ease-out;
		}
	}
	.sheet.pulled {
		transition: none;
	}
	/* Not on .sheet: that would show the closed dialog. */
	.sheet[open] {
		display: flex;
	}
	.sheet::backdrop {
		background: var(--z-scrim);
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: calc(8px + env(safe-area-inset-top)) 12px 8px;
	}
	.body {
		display: grid;
		flex: 1;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 24px;
		min-height: 0;
		padding: 8px 24px 24px;
		overflow-y: auto;
		overscroll-behavior: contain;
	}
	.stage {
		display: flex;
		flex-direction: column;
		width: 100%;
		max-width: 420px;
		margin: 0 auto;
	}
	/* The cover is what gives: the title, scrubber and transport stay on the first screen. */
	.stage :global(.art) {
		flex-shrink: 0;
		align-self: center;
		width: min(100%, 40dvh);
	}
	.about {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		margin-top: 20px;
	}
	h2 {
		display: -webkit-box;
		margin: 0;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		color: var(--z-ink);
		font-size: 20px;
		font-weight: 700;
		line-height: 1.25;
	}
	.about p {
		margin: 4px 0 0;
		color: var(--z-muted);
	}
	.about p + p {
		margin-top: 0;
	}
	/* The link itself is the box that cuts its text short: its focus ring and what a click hits
	   are what is seen (and a box that clipped a focused link would scroll to it and stay there). */
	.about p > * {
		display: inline-block;
		max-width: 100%;
		overflow: hidden;
		vertical-align: bottom;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.about a {
		color: inherit;
		text-decoration: none;
	}
	@media (hover: hover) {
		.about a:hover {
			color: var(--z-ink);
			text-decoration: underline;
			text-decoration-thickness: 1px;
			text-underline-offset: 0.18em;
		}
	}
	.starred {
		color: var(--z-ch-flagged-solid);
	}
	.scrub {
		width: 100%;
		margin-top: 18px;
		accent-color: var(--z-accent);
	}
	.times {
		display: flex;
		justify-content: space-between;
		color: var(--z-soft);
		font-size: 12px;
	}
	.transport {
		display: flex;
		align-items: center;
		justify-content: space-between;
		max-width: 340px;
		margin: 10px auto 0;
	}
	.volume {
		display: flex;
		align-items: center;
		gap: 8px;
		max-width: 340px;
		margin: 8px auto 0;
		color: var(--z-soft);
	}
	.volume input {
		flex: 1;
		min-width: 0;
		accent-color: var(--z-accent);
	}
	/* A toggle that is on is pressed: one step darker, as a pressed segment is. */
	.on,
	.on:hover {
		background: var(--z-selected);
		color: var(--z-ink);
	}
	/* The one filled control: a control's corner at a thumb's size. */
	.play {
		display: grid;
		place-items: center;
		width: 72px;
		height: 56px;
		border: 1px solid var(--z-accent-edge);
		border-radius: 5px;
		background: var(--z-accent);
		color: var(--z-accent-fg);
		cursor: pointer;
		transition: background-color 120ms ease;
	}
	@media (hover: hover) {
		.play:hover {
			background: var(--z-accent-edge);
		}
	}
	/* Loading or buffering: the glyph breathes (after a beat, so a quick start shows nothing). */
	.play.waiting :global(svg) {
		animation: wait 1.2s ease-in-out 0.3s infinite;
	}
	@keyframes wait {
		50% {
			opacity: 0.3;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.play.waiting :global(svg) {
			animation: none;
			opacity: 0.5;
		}
	}

	/* A wide, tall window: a panel over the page and clear of the player bar (64px), the queue beside the cover. */
	@media (min-width: 900px) and (min-height: 501px) {
		.sheet {
			inset: 24px 0 calc(88px + env(safe-area-inset-bottom));
			width: min(880px, 92vw);
			margin: 0 auto;
			padding: 0;
			border: 1px solid var(--z-float-edge);
			border-radius: 7px;
			overflow: hidden;
		}
		/* The queue scrolls by itself; the player beside it stays put. */
		.body {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			grid-template-rows: minmax(0, 1fr);
			padding-bottom: 0;
			overflow: visible;
		}
		.stage,
		.body > :global(.queue),
		.body > :global(.lyrics) {
			min-height: 0;
			padding-bottom: 24px;
			overflow-y: auto;
		}
		.stage {
			width: auto;
			max-width: none;
		}
		/* A seam between the player and what is next, as between any two panes. */
		.body > :global(.queue),
		.body > :global(.lyrics) {
			/* Out by the rows' own inset on the right, so they end where the panel's padding does and nothing overflows sideways. */
			margin-right: -14px;
			padding: 0 14px 24px 24px;
			border-left: 1px solid var(--z-hairline);
		}
		/* Here the window's height is the limit: what is left of it once the controls have theirs. */
		.stage :global(.art) {
			width: min(100%, 100dvh - 430px);
		}
	}
	/* A phone on its side: the cover beside the controls, or they would be a screen down. */
	@media (orientation: landscape) and (max-height: 500px) {
		.stage {
			flex-direction: row;
			align-items: center;
			gap: 24px;
			max-width: 720px;
		}
		.stage :global(.art) {
			flex-shrink: 0;
			width: min(40%, 100dvh - 110px);
		}
		.controls {
			flex: 1;
			min-width: 0;
		}
		.about {
			margin-top: 0;
		}
	}

</style>
