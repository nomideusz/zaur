let loading: Promise<void> | undefined;

/**
 * The selection held while the link box has the caret. Trix paints it into the
 * document itself, in the system's Highlight blue; it is drawn as the page's own
 * selection instead. The editor knows the document is mid-dialog by this colour.
 */
export const HELD_SELECTION = 'color-mix(in oklab, var(--z-accent) 24%, transparent)';

/**
 * The editor: a chunk of its own, fetched by the first panel — or before it,
 * by a page that expects one — and set up once, before any editor draws.
 * It can fail by itself (offline, a deploy that retired the chunk); the next
 * call tries again.
 */
export function loadTrix(): Promise<void> {
	return (loading ??= import('trix').then(
		({ default: Trix }) => {
			// The name and size under an image are editor furniture, not part of the letter.
			Trix.config.attachments.preview.caption = { name: false, size: false };
			Trix.config.textAttributes.frozen = { style: { backgroundColor: HELD_SELECTION } };
			// The signature: a plain block that is not spell-checked (a name, a company, an
			// address are not misspelt words). Never read from HTML (any div would match):
			// the editor marks it as it loads (RichBody's `markSignature`). Trix then keeps it,
			// and its spellcheck attribute, through every edit and render.
			// Enter at its end starts a plain block; inside it, it splits it in two, both still
			// the signature. (Without this, a typed line after Enter came out a line lower.)
			Trix.config.blockAttributes.signature = {
				tagName: 'div',
				parse: false,
				breakOnReturn: true,
				htmlAttributes: ['spellcheck']
			};
		},
		(cause) => {
			loading = undefined;
			throw cause;
		}
	));
}
