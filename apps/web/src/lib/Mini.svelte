<script module lang="ts">
	// One site at a time: the rows sit close together, and four sites starting at
	// once would stutter the scroll that brought them into view.
	let line: Promise<unknown> = Promise.resolve();
	const turn = () => {
		let done!: () => void;
		const before = line;
		line = new Promise<void>((resolve) => (done = resolve));
		return { before, done };
	};
</script>

<script lang="ts">
	import { onMount, type Snippet } from 'svelte';

	// A product's row picture as the site itself, small and only to look at: the
	// whole picture is a link to it. The capture (children) stays underneath until
	// the site has drawn, and is all a phone or a data-saving visitor gets.
	let { src, href, on, children }: { src: string; href: string; on: boolean; children: Snippet } = $props();

	const WIDTH = 1280;
	let w = $state(0);
	let h = $state(0);
	let started = $state(false);
	let drawn = $state(false);
	let box: HTMLDivElement;
	let frame = $state<HTMLIFrameElement>();
	let loaded = () => {};
	const scale = $derived(w / WIDTH);

	// A framed site can focus itself as it loads, inert or not: hand the keyboard back.
	const release = () => {
		if (frame && document.activeElement === frame) frame.blur();
	};

	onMount(() => {
		const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
		if (!on || saving || matchMedia('(max-width: 600px)').matches) return;
		let gone = false;
		let timers: ReturnType<typeof setTimeout>[] = [];
		let finish = () => {};
		const io = new IntersectionObserver(
			async ([e]) => {
				if (!e.isIntersecting) return;
				io.disconnect();
				const { before, done } = turn();
				finish = done;
				await before;
				if (gone) return;
				loaded = () => {
					release();
					done();
					// A map or a list fetched after load needs a moment more.
					timers.push(setTimeout(() => (drawn = true), 1200));
				};
				started = true;
				// A slow site doesn't hold up the ones after it.
				timers.push(setTimeout(done, 6000));
			},
			{ rootMargin: '25% 0px' }
		);
		io.observe(box);
		const stolen = () => timers.push(setTimeout(release));
		addEventListener('blur', stolen);
		return () => {
			gone = true;
			finish();
			io.disconnect();
			timers.forEach(clearTimeout);
			removeEventListener('blur', stolen);
		};
	});
</script>

<div class="shot mini" bind:this={box} bind:clientWidth={w} bind:clientHeight={h}>
	{@render children()}
	{#if on && started && w}
		<!-- The name tells stats.zaur.app's s.js that nobody is visiting (apps/stats/static/s.js). -->
		<iframe
			bind:this={frame}
			{src}
			name="zaur-preview"
			title=""
			inert
			aria-hidden="true"
			tabindex="-1"
			scrolling="no"
			class:drawn
			style:width="{WIDTH}px"
			style:height="{Math.ceil((h + 1) / scale)}px"
			style:transform="scale({scale})"
			onload={() => loaded()}
		></iframe>
	{/if}
	<a {href} tabindex="-1" aria-hidden="true"></a>
</div>

<style>
	.mini {
		position: relative;
	}
	iframe {
		position: absolute;
		top: 0;
		left: 0;
		border: 0;
		background: var(--paper);
		transform-origin: 0 0;
		pointer-events: none;
		opacity: 0;
	}
	iframe.drawn {
		opacity: 1;
	}
	a {
		position: absolute;
		inset: 0;
	}
</style>
