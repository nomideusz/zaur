import page from '#lib/offline.html?raw';
import { BIRD } from '#lib/bird';
import { appName, brandName, hasBird, MARK } from '#lib/brand';
import type { RequestHandler } from './$types';

/** The brand mark, inline: an offline page can fetch nothing, not even its icon. */
const mark = hasBird
	? `<svg width="30" viewBox="0 0 ${BIRD.width} ${BIRD.height}" aria-hidden="true">` +
		BIRD.shapes
			.map(([colour, d]) => `<path fill="${colour}" stroke="${colour}" stroke-width="2" stroke-linejoin="round" fill-rule="evenodd" d="${d}" />`)
			.join('') +
		'</svg>'
	: '<svg width="22" height="22" viewBox="0 0 16 16" aria-hidden="true">' +
		'<g fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">' +
		`<path d="${MARK.bold}" /><path d="${MARK.faint}" /></g></svg>`;

/** The service worker's offline page (#lib/offline.html), in this deployment's names. */
const html = page.replaceAll('{{APP_NAME}}', appName).replaceAll('{{BRAND_NAME}}', brandName).replaceAll('{{MARK}}', mark);

export const GET: RequestHandler = () =>
	new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
