import { rhythm } from './rhythm';
// mountZaur owns a fixed, viewport-sized canvas. Use the same 2.1.1 frames
// here so the walker is clipped to the poster, even when the page scrolls.
import { pixelColor, SPRITE_GRID_H, SPRITE_GRID_W, type FrameId } from '../../node_modules/@nomideusz/zaur-world/dist/sprite-frames.js';
import type { WorldHandle } from '@nomideusz/zaur-world';

export function skyMusic(canvas: HTMLCanvasElement, audio: HTMLAudioElement, world: WorldHandle) {
	const ctx = canvas.getContext('2d')!;
	const reduced = matchMedia('(prefers-reduced-motion: reduce)');
	const analyse = rhythm();
	let graph: AudioContext | undefined;
	let fft: AnalyserNode | undefined;
	let bins: Uint8Array<ArrayBuffer>;
	let frame = 0, last = 0, distance = 0;
	let visible = false;

	// Only attach on a play gesture. WebKit on iOS needs plain media playback
	// to keep the stream audible in the background.
	function connect() {
		if (reduced.matches || !window.AudioContext || /iPhone|iPad|iPod/.test(navigator.userAgent) ||
			(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return;
		try {
			if (!graph) {
				graph = new AudioContext();
				fft = graph.createAnalyser();
				fft.fftSize = 4096;
				fft.smoothingTimeConstant = 0.7;
				bins = new Uint8Array(fft.frequencyBinCount);
				graph.createMediaElementSource(audio).connect(fft).connect(graph.destination);
			}
			void graph.resume().catch(() => {});
		} catch {
			void graph?.close();
			graph = undefined;
			fft = undefined;
		}
	}

	function draw(time: number) {
		frame = requestAnimationFrame(draw);
		if (time - last < 33) return;
		const calm = reduced.matches;
		if (!calm) distance += Math.min(time - last, 100) * .026;
		last = time;
		const w = canvas.clientWidth, h = canvas.clientHeight;
		if (!w || !h) return;
		if (canvas.width !== w || canvas.height !== h) {
			canvas.width = w;
			canvas.height = h;
		}
		ctx.clearRect(0, 0, w, h);
		let lift = 0;
		if (!calm && fft && !audio.paused && audio.readyState >= 2 && audio.volume && !audio.muted) {
			fft.getByteFrequencyData(bins);
			const energy = analyse(bins, fft.context.sampleRate, time);
			lift = energy.lift;
			ctx.save();
			ctx.globalCompositeOperation = 'lighter';
			for (let layer = 0; layer < 2; layer++) {
				const wash = ctx.createLinearGradient(0, 0, 0, -h * .48);
				wash.addColorStop(0, 'transparent');
				wash.addColorStop(.12, layer ? '#bf7bff' : '#50ffda');
				wash.addColorStop(1, 'transparent');
				ctx.fillStyle = wash;
				for (let x = 0; x < w; x += 3) {
					const t = x / w;
					const mag = (bins[Math.floor(50 * 200 ** t * fft.fftSize / fft.context.sampleRate)] ?? 0) / 255;
					ctx.globalAlpha = .38 * energy.mid + .3 * mag + .12 * lift;
					const y = h * (.66 + .09 * Math.sin(t * 9 + distance / 50 + layer * 2) - energy.bass * .08);
					ctx.setTransform(1, 0, .12, .4 + mag, x, y);
					ctx.fillRect(0, -h * .48, 3, h * .48);
				}
			}
			ctx.resetTransform();
			ctx.fillStyle = '#fff5cb';
			ctx.globalAlpha = Math.min(1, energy.high * 2);
			for (let i = 1; i <= 28; i++) ctx.fillRect(i * 137 % w, h * (.75 - .55 * ((i * .618 + distance / 500) % 1)), 2, 2);
			ctx.restore();
		}
		const size = w > 620 ? 3 : 2;
		const length = Math.max(1, w - SPRITE_GRID_W * size);
		const x = (distance + length * .35) % (2 * length);
		const pose: FrameId = calm ? 'idle' : lift > .3 ? 'happy' : Math.floor(distance / 6) % 2 ? 'walk_a' : 'walk_b';
		const weather = world.conditions();
		ctx.save();
		ctx.translate(Math.round(x <= length ? x : 2 * length - x + SPRITE_GRID_W * size), h - size * SPRITE_GRID_H - 3 - Math.round(lift * 18));
		if (x > length) ctx.scale(-1, 1);
		for (let row = 0; row < SPRITE_GRID_H; row++) {
			for (let col = 0; col < SPRITE_GRID_W; col++) {
				const ink = pixelColor(pose, col, row, (weather?.temperatureC ?? 20) < 10, weather?.precipitation === 'rain');
				if (!ink) continue;
				ctx.fillStyle = ink;
				ctx.fillRect(col * size, row * size, size, size);
			}
		}
		ctx.restore();
	}
	function display(on: boolean) {
		if (visible === on) return;
		visible = on;
		if (on) frame = requestAnimationFrame(draw);
		else cancelAnimationFrame(frame);
	}
	return { display, connect, destroy() { display(false); void graph?.close(); } };
}
