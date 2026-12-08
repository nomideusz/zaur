/**
 * Trix writes bare <blockquote>, <h1> and <pre>. Mail has no stylesheet to lean
 * on — most clients draw a quote as an indent with no rule, and a heading at 2em —
 * so their look goes inline on the way out, matching the editor.
 */
/**
 * The signature as a block of its own in the editor, which marks it as not to be
 * spell-checked (RichBody's `markSignature`). It starts at the "-- " line and runs
 * to the quote, if there is one. The editor's HTML from a plain-text seed
 * (`plainTextToSafeHtml`) has the whole message in one run of <br>s; what is above
 * the signature becomes the first block, unchanged, so the lines and the
 * text/plain reading stay as they were.
 */
export function signatureBlock(html: string): string {
	const found = /(?:^|<br>)(--(?: |&nbsp;|\u00a0)<br>)/.exec(html);
	if (!found) return html;
	const at = found.index + found[0].length - found[1].length;
	const quote = html.indexOf('<blockquote', at);
	const end = quote < 0 ? html.length : quote;
	const above = html.slice(0, at);
	return `${above ? `<div>${above}</div>` : ''}<div>${html.slice(at, end)}</div>${html.slice(end)}`;
}

const QUOTE_STYLE = 'margin:0 0 0 .8ex;border-left:1px solid #ccc;padding-left:1ex';
const HEADING_STYLE = 'margin:.4em 0 .2em;font-size:1.25em;font-weight:600;line-height:1.3';
const CODE_STYLE =
	'margin:.4em 0;padding:.6em .8em;border-radius:6px;background:#f4f4f5;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9em;white-space:pre-wrap';

export function outgoingHtml(html: string): string {
	return html
		.replaceAll(' spellcheck="false"', '')
		.replaceAll('<blockquote>', `<blockquote style="${QUOTE_STYLE}">`)
		.replaceAll('<h1>', `<h1 style="${HEADING_STYLE}">`)
		.replaceAll('<pre>', `<pre style="${CODE_STYLE}">`);
}
