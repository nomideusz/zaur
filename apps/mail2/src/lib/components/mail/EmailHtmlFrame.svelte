<script lang="ts" module>
	import sansLatin from '@zaur/ui/fonts/SourceSans3-latin-normal.woff2?url';
	import sansLatinExt from '@zaur/ui/fonts/SourceSans3-latin-ext-normal.woff2?url';
	import sansLatinItalic from '@zaur/ui/fonts/SourceSans3-latin-italic.woff2?url';
	import sansLatinExtItalic from '@zaur/ui/fonts/SourceSans3-latin-ext-italic.woff2?url';

	const LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
	const LATIN_EXT = 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF';

	/**
	 * The reading face for the frame. Its policy lets it load images and nothing
	 * else, and that stays so: the page fetches the font files it already uses
	 * (once, for every frame) and adds them to the frame's font set as bytes.
	 * The frame itself still makes no request for them.
	 */
	const READING_FACES = [
		[sansLatin, 'normal', LATIN],
		[sansLatinExt, 'normal', LATIN_EXT],
		[sansLatinItalic, 'italic', LATIN],
		[sansLatinExtItalic, 'italic', LATIN_EXT]
	] as const;
	let readingFonts: Promise<{ bytes: ArrayBuffer; style: string; unicodeRange: string }[]> | undefined;

	export function loadReadingFonts() {
		readingFonts ??= Promise.all(
			READING_FACES.map(async ([url, style, unicodeRange]) => ({
				bytes: await (await fetch(url)).arrayBuffer(),
				style,
				unicodeRange
			}))
		);
		// A failed fetch is not kept: the next message tries again.
		readingFonts.catch(() => (readingFonts = undefined));
		return readingFonts;
	}

	/** The longest a mail is held back for its face and pictures. */
	const SETTLE_MS = 120;
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import { browser } from '$app/env';
	import { buildEmailFrameSrcdoc } from '#lib/email/frame';
	import { needsLightPlate } from '#lib/email/plate';
	import { theme } from '#lib/theme.svelte.ts';

	interface Props {
		/** Sanitized + post-processed email HTML (from `renderMessageBody`). */
		html: string;
		/** True when the html was produced from a plain-text body. */
		plain: boolean;
		/** Remote images are allowed for this message; otherwise the frame's CSP refuses them. */
		remote?: boolean;
		/** On a dark shell: this mail was designed for a light page and keeps one (html.ts). */
		lightSurface?: boolean;
		/** The mail is laid out at its height and can be shown. */
		onready?: () => void;
		/** A key pressed inside the mail does not bubble to the reader. */
		onEscape?: () => void;
	}

	let { html, plain, remote = false, lightSurface = false, onready, onEscape }: Props = $props();

	let frame: HTMLIFrameElement | undefined = $state();
	let observer: ResizeObserver | undefined;
	let pending = false;

	/**
	 * The frame cannot see the shell's tokens, so it is told which palette to
	 * use: the dark one when the shell is dark and the mail stands on it.
	 */
	const card = $derived(theme.dark && !plain && lightSurface);
	const dark = $derived(theme.dark && !card);

	/**
	 * A mail with a layout of its own (a fixed-width wrapper the sanitizer
	 * tagged, or content that does not fit the measure: a wide table) is given
	 * the mail column instead of the text measure; the reader widens on the
	 * class below. Kept per mail, and never taken back, so it cannot flap.
	 */
	let overflowed = $state<string | null>(null);
	/** A fixed-width wrapper is a mail that draws its own page, margins included. */
	const designed = $derived(!plain && html.includes('data-z-fixed-width'));
	const wide = $derived(designed || (!plain && overflowed === html));

	// The origin is for the frame's CSP, which names the inline-image address in full.
	const origin = browser ? location.origin : undefined;
	const srcdoc = $derived(buildEmailFrameSrcdoc({ html, plain, dark, remote, origin }));

	function applyHeight() {
		pending = false;
		const el = frame;
		const root = el?.contentDocument?.documentElement;
		if (!el || !root) return;
		// Collapse first, then read documentElement.scrollHeight. documentElement is floored by the
		// iframe's current viewport height, so collapsing lets it shrink *and* grow accurately;
		// it also counts trailing child margins that escape body.scrollHeight (which undercounts).
		// Both writes happen in this one rAF, so the 0px state is never painted (no flicker).
		el.style.height = '0';
		const next = root.scrollHeight > 0 ? root.scrollHeight : 48;
		el.style.height = `${next}px`;
		// Fixed-width mail scrolls horizontally (overflow-x on html); a classic bottom scrollbar
		// would otherwise overlay the last line. Measured after the height is applied so the
		// scrollbar has laid out.
		if (root.scrollWidth > root.clientWidth) {
			if (!plain && overflowed !== html) overflowed = html;
			const scrollbar = el.clientHeight - root.clientHeight;
			if (scrollbar > 0) el.style.height = `${next + scrollbar}px`;
		}
	}

	/**
	 * The frame runs no scripts (sandbox omits `allow-scripts`), so it can't size itself. We
	 * measure from the parent — which `allow-same-origin` permits — and re-measure on any reflow
	 * (late image/font loads, responsive width changes) via a ResizeObserver on the frame body.
	 */
	function measure() {
		if (pending) return;
		pending = true;
		requestAnimationFrame(applyHeight);
	}

	/**
	 * On the dark page, a picture drawn for a white one is given a light plate
	 * (plate.ts). Its pixels are read here, small. Another server's picture
	 * cannot be read, so it gets the plate too: behind a photograph it does not
	 * show, and a logo that can be read matters more than one that looks neat.
	 */
	function plate(img: HTMLImageElement) {
		const width = img.naturalWidth || img.width;
		const height = img.naturalHeight || img.height;
		// A blocked picture is drawn as its own quiet box; a pixel or a spacer is nothing to see.
		if (img.hasAttribute('data-blocked-src') || width <= 2 || height <= 2) return;
		let needed = true;
		try {
			const canvas = document.createElement('canvas');
			canvas.width = Math.min(48, width);
			canvas.height = Math.min(48, height);
			const context = canvas.getContext('2d', { willReadFrequently: true });
			if (!context) return;
			context.drawImage(img, 0, 0, canvas.width, canvas.height);
			needed = needsLightPlate(context.getImageData(0, 0, canvas.width, canvas.height).data);
		} catch {
			// Not ours to read: the plate stays.
		}
		img.toggleAttribute('data-z-plate', needed);
	}

	/** The document already set up, so the early look and the load event do it once between them. */
	let prepared: Document | undefined;
	/** Nothing shows before its first measure: a frame starts at a height of the browser's choosing. */
	let ready = $state(false);

	function prepare(doc: Document) {
		if (doc === prepared) return;
		prepared = doc;
		doc.addEventListener('keydown', (event) => {
			if (event.key === 'Escape' && !event.defaultPrevented) onEscape?.();
		});

		observer?.disconnect();
		observer = new ResizeObserver(measure);
		if (doc.body) observer.observe(doc.body);

		// The reading face, from the page's side (see `loadReadingFonts`). Late, the
		// text is up in the fallback at the same x-height, and the observer above
		// takes the new height when the face lands.
		const fonts = loadReadingFonts()
			.then((faces) => {
				if (frame?.contentDocument !== doc) return;
				const FrameFontFace = (doc.defaultView as (Window & typeof globalThis) | null)?.FontFace ?? FontFace;
				for (const face of faces) {
					doc.fonts.add(
						new FrameFontFace('Source Sans 3', face.bytes.slice(0), {
							weight: '200 900',
							style: face.style,
							unicodeRange: face.unicodeRange
						})
					);
				}
				return doc.fonts.ready.then(measure);
			})
			.catch(() => {});

		// Images that arrive after first paint shift layout — re-measure when each settles.
		const onDarkPage = dark && !plain;
		const pictures: Promise<void>[] = [];
		for (const img of Array.from(doc.images)) {
			if (img.complete) {
				if (onDarkPage) plate(img);
				continue;
			}
			pictures.push(
				new Promise((resolve) => {
					img.addEventListener(
						'load',
						() => {
							if (onDarkPage) plate(img);
							measure();
							resolve();
						},
						{ once: true }
					);
					img.addEventListener(
						'error',
						() => {
							measure();
							resolve();
						},
						{ once: true }
					);
				})
			);
		}

		measure();

		// Shown once, at its size: the face and cached pictures are a few
		// milliseconds away, and anything slower is not waited for.
		const enough = new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
		void Promise.race([Promise.all([fonts, ...pictures]), enough]).then(async () => {
			if (frame?.contentDocument !== doc) return;
			applyHeight();
			// The first measure can widen the column (`overflowed`), which changes the height.
			await tick();
			if (frame?.contentDocument !== doc) return;
			applyHeight();
			ready = true;
			onready?.();
		});
	}

	/**
	 * The frame's load event waits for every picture in the mail, so the text
	 * would too. It is looked for instead, and set up once it has been parsed;
	 * the event stays as the fallback (a hidden tab runs no animation frames).
	 */
	$effect(() => {
		void srcdoc;
		const before = prepared;
		let raf = 0;
		const look = () => {
			if (prepared !== before) return;
			const doc = frame?.contentDocument;
			if (doc && doc !== before && doc.URL === 'about:srcdoc' && doc.readyState !== 'loading') prepare(doc);
			else raf = requestAnimationFrame(look);
		};
		look();
		return () => cancelAnimationFrame(raf);
	});

	function handleLoad() {
		const doc = frame?.contentDocument;
		if (!doc) return;
		prepare(doc);
		measure();
	}

	$effect(() => () => observer?.disconnect());
</script>

<!-- Mail designed for a light page keeps it in dark: a card in the light
     theme's surface, the page it would have had there. -->
<div class={[card && 'z-html-card', card && designed && 'z-html-card--flush', wide && 'z-frame-wide']}>
	<iframe
		bind:this={frame}
		title="Email message"
		{srcdoc}
		sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
		onload={handleLoad}
		class="w-full border-0 align-top"
		style:visibility={ready ? undefined : 'hidden'}
	></iframe>
</div>

<style>
	.z-html-card {
		padding: 14px 16px;
		border-radius: 5px;
		background: #f4f6fa;
	}

	/* A mail that draws its own page brings its own margins: the card adds none, least of all on a phone. */
	.z-html-card--flush {
		padding: 0;
		overflow: hidden;
	}
</style>
