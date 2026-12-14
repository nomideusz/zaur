<script lang="ts">
	import { formatTime, player } from '#lib/player.svelte';

	let { stacked = false }: { stacked?: boolean } = $props();

	// Keep the native range for keyboard, touch and assistive technology. While
	// dragging, preview the position and seek once, when the thumb is released.
	let drag = $state<number>();
	let preview = $state<number>();
	const shown = $derived(drag ?? player.time);
	const fraction = $derived(player.duration ? Math.min(1, shown / player.duration) : 0);

	function release() {
		if (drag !== undefined) player.seek(drag);
		drag = undefined;
	}

	function point(event: PointerEvent & { currentTarget: HTMLInputElement }) {
		if (event.pointerType !== 'mouse') return;
		const rect = event.currentTarget.getBoundingClientRect();
		// Native ranges travel between the centres of the thumb at either end.
		const thumb = parseFloat(getComputedStyle(event.currentTarget).getPropertyValue('--thumb'));
		preview = Math.max(0, Math.min(1, (event.clientX - rect.left - thumb / 2) / (rect.width - thumb)));
	}
</script>

<div class={['seek z-mono', { stacked }]}>
	<span>{formatTime(shown)}</span>
	<div class="rail">
		<input
			class="player-range"
			type="range"
			min="0"
			max={player.duration || 0}
			step="1"
			value={shown}
			disabled={!player.duration}
			style:--progress="{fraction * 100}%"
			aria-label="Position"
			aria-valuetext="{formatTime(shown)} of {formatTime(player.duration)}"
			oninput={(event) => (drag = Number(event.currentTarget.value))}
			onchange={release}
			onpointermove={point}
			onpointerleave={() => (preview = undefined)}
			onpointerup={release}
			onpointercancel={() => (drag = preview = undefined)}
		/>
		{#if preview !== undefined && player.duration}
			<span class="preview" aria-hidden="true" style:left="{preview * 100}%">
				{formatTime(drag ?? Math.round(preview * player.duration))}
			</span>
		{/if}
	</div>
	<span>{formatTime(player.duration)}</span>
</div>

<style>
	.seek {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0 10px;
		color: var(--z-soft);
		font-size: 12px;
	}
	.rail {
		position: relative;
		flex: 1;
		min-width: 0;
	}
	.stacked {
		flex-wrap: wrap;
		margin-top: 8px;
	}
	.stacked .rail {
		order: -1;
		flex-basis: 100%;
	}
	.preview {
		position: absolute;
		bottom: 100%;
		translate: -50% 0;
		padding: 2px 6px;
		border-radius: 4px;
		background: var(--z-accent);
		color: var(--z-accent-fg);
		pointer-events: none;
	}
</style>
