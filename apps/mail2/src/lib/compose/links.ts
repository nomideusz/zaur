/**
 * Addresses in the message: what the link box accepts, and what is turned into
 * a link as it is typed.
 */

const SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/**
 * What was typed into the link box, as an address a link can carry, or null
 * when it is not one. `example.org/page` gets its scheme and `ann@example.org`
 * becomes a mailto; "not a url" is refused instead of becoming
 * `https://not a url`, which every reader would show as a dead link.
 */
export function normalizeLinkAddress(input: string): string | null {
	const value = input.trim();
	if (!value || /\s/.test(value)) return null;
	const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
	const candidate = hasScheme ? value : (/^[^\s/@]+@[^\s/@]+$/.test(value) ? 'mailto:' : 'https://') + value;
	let url: URL;
	try {
		url = new URL(candidate);
	} catch {
		return null;
	}
	if (!SCHEMES.has(url.protocol)) return null;
	if (url.protocol === 'mailto:') return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+/i.test(candidate) ? candidate : null;
	if (url.protocol === 'tel:') return /^tel:\+?[\d\s().-]{3,}$/i.test(candidate) ? candidate : null;
	// A host is a name with a dot in it, or this machine.
	if (url.hostname !== 'localhost' && !/^[^.]+(\.[^.]+)+$/.test(url.hostname)) return null;
	return candidate;
}

/**
 * The web address the text ends with, if it ends with one: `https://…`,
 * `http://…` or `www.…`, standing after a space, a bracket or the start. The
 * full stop or bracket that closes the sentence is not part of it.
 */
export function trailingAddress(text: string): { start: number; end: number; href: string } | null {
	const match = /(?:^|[\s(<\[])((?:https?:\/\/|www\.)[^\s<>]+)$/i.exec(text);
	if (!match) return null;
	const raw = match[1].replace(/[.,;:!?)\]'"]+$/, '');
	const href = normalizeLinkAddress(raw);
	if (!href) return null;
	const start = text.length - match[1].length;
	return { start, end: start + raw.length, href };
}
