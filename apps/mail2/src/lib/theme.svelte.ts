import { browser } from '$app/env';
import { prefs } from '#lib/settings.svelte.ts';

/**
 * Whether the shell is dark right now: the chosen theme, or the system's when
 * none is chosen (re-read when the system flips). Read at module load, so the
 * first render already has it: a mail frame whose `srcdoc` changes right after
 * mount is a second navigation, and WebKit files it in history (Back then had
 * to be pressed twice to leave a message in dark mode).
 */
const media = browser ? window.matchMedia('(prefers-color-scheme: dark)') : undefined;
let systemDark = $state(media?.matches ?? false);
media?.addEventListener('change', () => (systemDark = media.matches));

export const theme = {
	get dark(): boolean {
		return prefs.theme === 'dark' || (prefs.theme === 'system' && systemDark);
	}
};
