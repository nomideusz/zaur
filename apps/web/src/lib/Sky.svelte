<script lang="ts">
	import { onMount } from 'svelte';
	import { t } from '#lib/i18n';
	import { places, skyTitle, whereAmI, type Place } from '#lib/places';
	import type { WorldHandle } from '@nomideusz/zaur-world';

	// The first thing on the page to play with: tonight's real sky in the poster's
	// column, with Radio Bartek and the 24-hour weather tour. It opens over Kraków, whose weather the DJ talks about; its title is
	// a menu of other places, the visitor's own among them.
	let { href, place = $bindable('krakow') }: { href: string; place?: Place } = $props();

	const api = $derived(new URL('/api/now-playing', href).href);
	const stream = $derived(new URL('/stream.mp3', href).href);
	const looks = ['storm', 'snow', 'fog'] as const;
	type Look = (typeof looks)[number];

	let canvas: HTMLCanvasElement;
	let foreground: HTMLCanvasElement;
	let worldRoot: HTMLElement;
	let music: ReturnType<typeof import('./skyMusic').skyMusic> | undefined;
	let radio = $state(true);
	let volume = $state(1);
	let second = $state(0);
	let daylight = $state(false);
	let attempt = 0;
	let audio: HTMLAudioElement;
	let sky: WorldHandle | undefined;
	let status = $state<'idle' | 'loading' | 'playing' | 'offline'>('idle');
	let now = $state<{ title: string; artist: string; subsonic_id?: string; duration?: number; timestamp?: number } | null>(null);
	let dj = $state('');
	let hour = $state(12);
	let live = $state(true);
	let look = $state<Look | null>(null);
	let touring = $state(false);
	let finding = $state(false);
	let lost = $state(false);

	const elapsed = $derived(now?.timestamp ? Math.max(0, second - now.timestamp) : 0);
	const progress = $derived(now?.duration ? Math.min(1, elapsed / now.duration) : 0);
	const cover = $derived(now?.subsonic_id ? new URL('/api/cover/' + encodeURIComponent(now.subsonic_id), href).href : '');
	const listening = $derived(status === 'playing' || status === 'loading');
	const action = $derived(t(listening ? 'radio.pause' : 'radio.listen'));
	const stamp = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

	const label = $derived(`${String(Math.floor(hour) % 24).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`);

	/** The moment `h` hours into today at the sky's own place, whatever the visitor's clock says. */
	function at(h: number) {
		const offset = sky?.utcOffsetSeconds() ?? -new Date().getTimezoneOffset() * 60;
		const day = 86_400;
		const midnight = Math.floor((Date.now() / 1000 + offset) / day) * day - offset;
		return new Date((midnight + h * 3600) * 1000);
	}
	let moment = new Date();
	function scrubTo(h: number) {
		hour = h;
		moment = at(h);
		if (live) {
			live = false;
			sky?.setTime(() => moment);
		}
		sky?.setForecastHour(Math.floor(h) % 24);
	}
	const toLive = () => {
		stopTour();
		live = true;
		look = null;
		sky?.setTime(undefined);
		sky?.setForecastHour(null);
		sky?.setWeatherPreview(null);
		if (sky) hour = sky.localHour();
	};
	function pickLook(l: Look) {
		look = look === l ? null : l;
		sky?.setWeatherPreview(look);
	}

	// The spot itself stays out of the page's state; a name is passed so the package looks none up.
	let spot: { lat: number; lon: number } = places.krakow;
	let pick = 0;
	async function moveTo(select: HTMLSelectElement) {
		const to = select.value as Place;
		const turn = ++pick;
		lost = false;
		finding = to === 'here';
		const found = to === 'here' ? await whereAmI() : places[to];
		// A place picked while the browser was still asking wins.
		if (turn !== pick) return;
		finding = false;
		if (!found) {
			lost = true;
			select.value = place;
			return;
		}
		place = to;
		spot = found;
		await sky?.setGeo({ ...found, city: to });
		if (turn !== pick || !sky) return;
		// The clock keeps its hour, read at the new place: now there, or the hour the slider holds.
		if (live) hour = sky.localHour();
		else scrubTo(hour);
	}

	// A day in thirty seconds, from wherever the slider stands.
	let tourFrame = 0;
	function stopTour() {
		cancelAnimationFrame(tourFrame);
		touring = false;
	}
	function tour() {
		if (touring) return stopTour();
		touring = true;
		let last = performance.now();
		let h = hour;
		const step = (t: number) => {
			h = (h + ((t - last) / 30_000) * 24) % 24;
			last = t;
			scrubTo(h);
			tourFrame = requestAnimationFrame(step);
		};
		tourFrame = requestAnimationFrame(step);
	}

	async function refresh() {
		try {
			const j = await (await fetch(api)).json();
			now = j.nowPlaying ?? null;
			dj = j.dj?.name ?? '';
			if (!listening) status = j.streamOnline === false ? 'offline' : 'idle';
		} catch {
			now = null;
		}
	}

	function toggle() {
		const current = ++attempt;
		if (listening) {
			// A live stream can't resume where it paused: drop it, reconnect on play.
			audio.pause();
			audio.removeAttribute('src');
			audio.load();
			status = 'idle';
			return;
		}
		music?.connect();
		audio.src = stream;
		status = 'loading';
		audio.play().catch(() => { if (current === attempt) status = 'offline'; });
	}

	onMount(() => {
		const player = audio;
		let timer: ReturnType<typeof setInterval> | undefined;
		let clock: ReturnType<typeof setInterval> | undefined;
		let gone = false;
		let visible = false;
		let loading = false;
		const tick = () => {
			if (!visible || !sky) return;
			second = Math.floor(Date.now() / 1000);
			daylight = sky.atmosphere().isDay;
			if (live) hour = sky.localHour();
		};
		hour = new Date().getHours() + new Date().getMinutes() / 60;
		// The sky loads after the page has painted, and stops, with
		// the now-playing line, when the band leaves the screen.
		const io = new IntersectionObserver(
			async ([e]) => {
				visible = e.isIntersecting;
				if (!visible) {
					music?.display(false);
					sky?.pause();
					stopTour();
					clearInterval(timer);
					timer = undefined;
					return;
				}
				if (loading) return;
				if (!sky) {
					loading = true;
					const [{ createWorld }, { skyMusic }] = await Promise.all([import('@nomideusz/zaur-world'), import('./skyMusic')]);
					if (gone) return;
					sky = createWorld(canvas, { geo: { ...spot, city: place }, terrain: true, cache: false, atmosphereRoot: worldRoot, gridColor: null, quality: 'auto' });
					music = skyMusic(foreground, audio, sky);
					if (listening) music.connect();
					if (!live) sky.setTime(() => moment);
					if (look) sky.setWeatherPreview(look);
					clock = setInterval(tick, 1000);
					loading = false;
					if (!visible) return sky.pause();
				}
				sky.resume();
				music?.display(true);
				tick();
				if (!timer) {
					refresh();
					// The sky is on the first screen, so a forgotten tab must not keep asking.
					timer = setInterval(() => document.hidden || refresh(), 20_000);
				}
			},
			{ rootMargin: '20% 0px' }
		);
		io.observe(canvas);
		return () => {
			gone = true;
			io.disconnect();
			clearInterval(timer);
			clearInterval(clock);
			stopTour();
			pick++;
			attempt++;
			player.pause();
			player.removeAttribute('src');
			player.load();
			music?.destroy();
			sky?.destroy();
		};
	});
</script>

<section class="world" id="sky" aria-labelledby="sky-h" bind:this={worldRoot}>
	<canvas bind:this={canvas} aria-hidden="true"></canvas>
	<canvas bind:this={foreground} aria-hidden="true"></canvas>
	<header>
		<div class="place">
			<h2 id="sky-h">{skyTitle(place)}</h2>
			<svg width="12" height="8" aria-hidden="true"><path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2"/></svg>
			<select aria-label={t('sky.place')} value={place} onchange={(e) => moveTo(e.currentTarget)}>
				<option value="here">{t('sky.here')}</option>
				{#each Object.keys(places) as p (p)}<option value={p}>{t(`sky.city.${p}`)}</option>{/each}
			</select>
		</div>
		<div class="views" role="group" aria-label={t('sky.controls')}>
			<button type="button" aria-pressed={radio} onclick={() => { stopTour(); radio = true; }}>{t('radio.view')}</button>
			<button type="button" aria-pressed={!radio} onclick={() => (radio = false)}>{t('radio.sky')}</button>
		</div>
	</header>
	{#if finding || lost}
		<p class="find" role="status">{t(finding ? 'sky.finding' : 'sky.lost')}</p>
	{/if}

	{#snippet play()}
		<button class="play" type="button" aria-label={action} title={action} onclick={toggle}>
			{#if cover}<img src={cover} alt="" onerror={(e) => e.currentTarget.setAttribute("hidden", "")} onload={(e) => e.currentTarget.removeAttribute("hidden")} />{/if}
			<svg viewBox="0 0 24 24" aria-hidden="true">
				{#if listening}<path d="M7 5h3v14H7zM14 5h3v14h-3z" />{:else}<path d="M8 5v14l11-7z" />{/if}
			</svg>
		</button>
	{/snippet}
	{#if radio}
		<div class="panel">
			<div class="brand">
				<a {href} target="_blank" rel="noreferrer">Radio Bartek ↗</a>
				<span>{status === 'loading' ? t('radio.tuning') : dj ? t('radio.dj', { name: dj }) : ''}</span>
			</div>
			<div class="song">
				{@render play()}
				<div aria-live="polite">
					<p class="title">{now?.title || t('radio.listen')}</p>
					<p class="artist">{status === 'offline' ? t('radio.offline') : now?.artist || t('radio.idle')}</p>
				</div>
			</div>
			{#if now?.duration && now.timestamp}
				<div class="progress">
					<span>{stamp(Math.min(elapsed, now.duration))}</span>
					<div class="arc">
						<svg viewBox="0 0 300 36" preserveAspectRatio="none" aria-hidden="true">
							<path fill="currentColor" opacity=".22" d="M0 32L29 21 41 25 61 16 84 26 101 22 130 31 166 24 198 30 231 17 264 26 275 22 300 32V36H0Z"/>
							<path d="M0 22Q150 -10 300 22" fill="none" stroke="currentColor" opacity=".45" stroke-dasharray="2 3"/>
							<path d="M0 22Q150 -10 300 22" fill="none" stroke="currentColor" stroke-width="1.6" pathLength="1" stroke-dasharray="1" stroke-dashoffset={1 - progress}/>
						</svg>
						<i aria-hidden="true" style:left={progress * 100 + '%'} style:top={22 - 64 * progress * (1 - progress) + 'px'}>{daylight ? '☀' : '☾'}</i>
					</div>
					<span>{stamp(now.duration)}</span>
				</div>
			{/if}
			<div class="bottom">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14" stroke="currentColor" stroke-width="1.6" fill="none"/></svg>
				<input type="range" min="0" max="1" step=".01" bind:value={volume} aria-label={t('radio.volume')} />
				<a href="#pkg-zaur-world">zaur-world</a>
			</div>
		</div>
	{:else}
		<div class="panel sky">
			<div class="clock">
				<output for="sky-hour">{label}</output>
				<input id="sky-hour" aria-label={t('sky.scrub')} type="range" min="0" max="23.99" step="0.05" value={hour} aria-valuetext={label} oninput={(e) => { stopTour(); scrubTo(+e.currentTarget.value); }} />
			</div>
			<div class="seg" role="group" aria-label={t('sky.controls')}>
				<button type="button" aria-pressed={live && !look} onclick={toLive}>{t('sky.now')}</button>
				<button type="button" aria-pressed={touring} onclick={tour}>{t(touring ? 'sky.stop' : 'sky.tour')}</button>
				{#each looks as l (l)}<button type="button" aria-pressed={look === l} onclick={() => pickLook(l)}>{t(`sky.look.${l}`)}</button>{/each}
			</div>
		</div>
		<div class="mini">{@render play()}<span>{status === 'offline' ? t('radio.offline') : now?.title || t('radio.idle')}</span></div>
	{/if}
	<audio bind:this={audio} bind:volume crossorigin="anonymous" preload="none"
		onplaying={() => (status = 'playing')}
		onwaiting={() => status === 'playing' && (status = 'loading')}
		onerror={() => audio.getAttribute('src') && (status = 'offline')}
	></audio>
</section>

<style>
	.world {
		--accent: #ffda88;
		--shade: 15, 18, 54;
		position: relative;
		isolation: isolate;
		container-type: inline-size;
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
		min-height: 360px;
		padding: 14px 14px 68px;
		border-top: var(--rule) solid var(--ink);
		background: var(--lilac);
		color: #faf8ff;
		font: 14px/1.35 "Segoe UI", system-ui, sans-serif;
		font-variant-numeric: tabular-nums;
	}
	.world:global([data-zw-mood="day"]) { --accent: #ffe066; --shade: 18, 46, 104; }
	.world:global([data-zw-mood="dusk"]), .world:global([data-zw-mood="dawn"]) { --accent: #ffb1be; --shade: 52, 22, 70; }
	.world:global([data-zw-mood="storm"]), .world:global([data-zw-mood="fog"]) { --accent: #d3baff; --shade: 36, 30, 84; }
	.world:global([data-zw-mood="snow"]) { --accent: #9fe3ff; --shade: 28, 46, 92; }
	canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: -1; }
	header, .place, .views, .seg, .brand, .song, .bottom, .progress, .clock, .mini {
		display: flex; align-items: center; gap: 8px; min-width: 0;
	}
	header, .brand { justify-content: space-between; flex-wrap: wrap; }
	.place, .views, .find, .mini { background: rgba(var(--shade), .84); border-radius: 24px; padding: 3px; }
	.place { position: relative; padding: 0 12px; min-height: 40px; }
	h2 { font: 500 14px/1.3 "Segoe UI", system-ui, sans-serif; }
	.place svg { flex: none; }
	.place h2, .brand, .seg button { overflow-wrap: anywhere; }
	select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
	.place:focus-within, .world :focus-visible { outline: 2px solid white; outline-offset: 3px; }
	.views { gap: 2px; margin-left: auto; }
	button { font: inherit; color: inherit; background: transparent; cursor: pointer; border: 0; }
	.views button, .seg button { padding: 0 12px; min-height: 34px; border-radius: 20px; font-weight: 500; }
	button:hover { background-color: #ffffff20; }
	button[aria-pressed=true] { color: #14142e; background: var(--accent); }
	.find { padding: 6px 12px; }
	.panel {
		width: min(100%, 520px); margin: auto; padding: clamp(14px, 4cqw, 24px);
		border-radius: 24px; background: linear-gradient(125deg, rgba(var(--shade), .91), rgba(var(--shade), .73));
		border: 1px solid #ffffff36; backdrop-filter: blur(20px);
		box-shadow: 0 14px 45px #08082838;
	}
	.brand a { font-size: 19px; font-weight: 600; letter-spacing: -.035em; }
	a { color: inherit; text-decoration: none; }
	a:hover { text-decoration: underline; }
	.brand span, .bottom a, .progress { font-size: 12px; opacity: .9; }
	.song { gap: clamp(18px, 5cqw, 28px); margin: 20px 0 16px 6px; }
	.play {
		position: relative; display: grid; place-items: center; flex: none; width: clamp(54px, 16cqw, 90px);
		aspect-ratio: 1; border-radius: 50%; overflow: hidden; background: rgba(var(--shade), .82);
		outline: 2px solid var(--accent); outline-offset: 4px; box-shadow: 0 0 22px color-mix(in srgb, var(--accent) 45%, transparent);
	}
	.play img { position: absolute; inset: 0; object-fit: cover; width: 100%; height: 100%; }
	.play svg { position: relative; width: 34px; padding: 4px; fill: #14142e; background: var(--accent); border-radius: 50%; }
	.play:hover svg { background: white; }
	.song div { min-width: 0; }
	.title { font: 300 clamp(23px, 7cqw, 38px)/1.12 "Segoe UI Light", "Segoe UI", system-ui, sans-serif; letter-spacing: -.035em;
		overflow-wrap: anywhere; display: -webkit-box; line-clamp: 2; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
	.artist, .mini span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
	.artist { margin-top: 5px; opacity: .85; }
	.progress { gap: 14px; }
	.arc { position: relative; flex: 1; height: 36px; color: var(--accent); }
	.arc svg { width: 100%; height: 100%; }
	.arc i { position: absolute; transform: translate(-50%, -50%); font: 18px/1 system-ui; text-shadow: 0 0 7px currentColor; }
	.bottom svg { width: 18px; }
	.bottom a { margin-left: auto; }
	input { margin: 0; height: 36px; min-width: 0; accent-color: var(--accent); cursor: pointer; }
	.bottom input { width: 32%; }
	.sky { margin: 0 auto; }
	.clock input { flex: 1; }
	output { font-size: 26px; font-weight: 300; }
	.seg { margin-top: 8px; gap: 4px; flex-wrap: wrap; }
	.seg button { background: #ffffff16; font-size: 13px; padding-inline: 9px; }
	.seg button[aria-pressed=true] { background: var(--accent); }
	.mini { margin-top: auto; align-self: flex-start; padding: 8px 14px 8px 9px; gap: 14px; max-width: 100%; }
	.mini .play { width: 36px; outline-offset: 2px; }
	.mini .play svg { width: 22px; }
	@media (max-width: 900px) { .world { flex: none; min-height: max(440px, 60svh); border-top: 0; } }
	@media (pointer: coarse) { .views button, .place, .seg button, input, .mini .play { min-height: 44px; } }
</style>
