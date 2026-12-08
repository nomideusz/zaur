/**
 * Builds the self-contained `srcdoc` document for rendering an email body inside a
 * sandboxed iframe. The iframe is a CSS + script isolation boundary on top of the
 * DOMPurify sanitization in `html.ts` (defense in depth — the frame runs no scripts).
 *
 * A frame cannot read the shell's tokens, so the letter's typography is baked
 * in from the design system (17px on a 25px line in the body ink, mono for
 * code, ink underlined for links) in two palettes. On a dark shell the dark
 * one is for mail that stands on the page: plain text, HTML that paints no
 * background of its own, and HTML designed dark. HTML designed for a light
 * page keeps the light palette and the frame sits on a light card, because
 * recolouring someone else's layout is how you get invisible text. Which of
 * these a mail is, the sanitizer decides (html.ts, `lightSurface`).
 *
 * The frame's policy lets it load images and nothing else, so it cannot fetch
 * the reading face. `EmailHtmlFrame` hands it Source Sans 3 from the page's
 * side instead (bytes the page already has, added to the frame's font set);
 * until that lands, and wherever it cannot, the humanist system stack stands
 * in at the same x-height.
 */
import { INLINE_IMAGE_PATH } from './urls';

const LIGHT = {
	ink: '#1b1c20',
	quote: '#474a52',
	deepQuote: '#5a5d66',
	link: '#0e0f11',
	linkHover: '#474a52',
	rule: '#c3c7d0',
	line: '#adb2bb',
	deepRule: '#dadee6',
	well: '#e8ebf1'
};

const DARK = {
	ink: '#d3d6db',
	quote: '#a6abb3',
	deepQuote: '#9197a0',
	link: '#e8eaed',
	linkHover: '#ffffff',
	rule: '#4a4f58',
	line: '#6b717b',
	deepRule: '#32363c',
	well: '#1b1d21'
};

function frameStyles(palette: typeof LIGHT, scheme: 'light' | 'dark'): string {
	return `
	:root { color-scheme: ${scheme}; }
	/* A mail too wide for the column (a table) scrolls sideways; the bar is thin, in the seam's colour, and always there to say so. */
	html { overflow-x: auto; scrollbar-width: thin; scrollbar-color: ${palette.line} transparent; }
	body {
		margin: 0;
		font-family: 'Source Sans 3', 'Source Sans Pro', Seravek, 'Gill Sans Nova', Ubuntu, Calibri, 'DejaVu Sans', sans-serif;
		font-size: 17px;
		/* As the page does: every face in the stack at one x-height. */
		font-size-adjust: 0.56;
		line-height: 25px;
		letter-spacing: -0.01em;
		color: ${palette.ink};
		overflow-wrap: anywhere;
	}
	p { margin: 0; }
	p + p, p + ul, p + ol, ul + p, ol + p, p + pre, pre + p { margin-top: 0.9em; }
	.z-email-body--plain p + p { margin-top: 0; }
	/* A blank line in plain text is a paragraph's gap, not a whole empty line (html.ts). */
	.z-email-gap { display: block; height: 0.7em; }
	/* Only what can be followed looks like a link: html.ts takes the address off some. */
	a:any-link { color: ${palette.link}; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.18em; }
	a:any-link:hover { color: ${palette.linkHover}; }
	img, video { max-width: 100%; height: auto; }
	/* A dark, see-through picture on the dark page gets a light plate (EmailHtmlFrame, plate.ts). */
	/* The plate's margin is taken from the picture's own box, so nothing around it moves and nothing overflows. */
	img[data-z-plate] { background: #f4f6fa; padding: 4px; box-sizing: border-box; border-radius: 3px; }
	/* A remote image that was not fetched (html.ts): a quiet box of the size it was given. */
	img[data-blocked-src] { background: ${palette.well}; outline: 1px dashed ${palette.rule}; outline-offset: -1px; border-radius: 4px; }
	table { max-width: 100%; }
	/* A column's label is a word or two: it stays whole, however narrow the table gets. */
	th { overflow-wrap: normal; }
	/* Fixed-width marketing wrappers (tagged by the sanitizer) reflow to the column. */
	[data-z-fixed-width] { width: 100% !important; max-width: 100% !important; }
	blockquote {
		margin: 1rem 0 0;
		padding: 0 0 0 1rem;
		border: 0;
		border-left: 2px solid ${palette.rule};
		border-radius: 0;
		background: transparent;
		color: ${palette.quote};
	}
	blockquote blockquote {
		margin-top: 0.75rem;
		padding-left: 0.75rem;
		border-left-width: 1px;
		border-left-color: ${palette.deepRule};
		color: ${palette.deepQuote};
	}
	.z-email-quote { white-space: pre-wrap; }
	.z-email-quote:not(blockquote) {
		display: block;
		margin-top: 1rem;
		padding: 0 0 0 1rem;
		border-left: 2px solid ${palette.rule};
		color: ${palette.quote};
	}
	/* A quote the thread already shows above, folded (html.ts foldQuotedHistory). */
	.z-email-fold { margin-top: 1rem; }
	.z-email-fold > summary {
		display: inline-block;
		padding: 1px 8px;
		border: 1px solid ${palette.rule};
		border-radius: 4px;
		color: ${palette.quote};
		font-size: 13px;
		cursor: pointer;
		list-style: none;
		user-select: none;
	}
	.z-email-fold > summary::-webkit-details-marker { display: none; }
	.z-email-fold > .z-email-quote { margin-top: 0.6rem; }
	/* The system mono, as --font-mail-mono: Ioskeley is for the interface, not for mail. */
	pre, code {
		font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, Consolas, 'DejaVu Sans Mono', monospace;
		font-size: 0.9em;
	}
	/* Wraps rather than scrolls: inside a layout table an unwrapped line is the table's
	   minimum width, and the whole mail would be as wide as its longest line of code. */
	pre { background: ${palette.well}; border: 1px solid ${palette.rule}; border-radius: 4px; padding: 12px; overflow-x: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
	code { background: ${palette.well}; border-radius: 3px; padding: 1px 4px; }
	::selection { background: ${palette.deepRule}; }
	hr { border: 0; border-top: 1px solid ${palette.rule}; margin: 1rem 0; }
`;
}

/**
 * The frame loads images and nothing else: `data:`, `blob:`, inline (`cid:`)
 * images from the one address that serves them, and other servers' only once
 * the reader has said yes. Never `'self'`: the frame resolves a mail's URLs
 * against the app and sends its cookies, so the app's own addresses are the
 * ones a mail must not reach (`<img src="/oidc/logout">`). The sanitizer takes
 * all of this out first (html.ts); this is the browser holding the same line
 * for whatever markup or CSS trick it did not think of. It can only narrow
 * the app's own policy, which the frame inherits.
 *
 * ponytail: `https:` cannot leave out the app's own host, so with images
 * allowed the sanitizer alone keeps a mail off it. A `<base>` on a dead origin
 * would cover relative URLs, but the app's `base-uri 'self'` refuses it.
 */
function frameCsp(remote: boolean, origin: string | undefined): string {
	const inline = origin ? ` ${origin}${INLINE_IMAGE_PATH}` : '';
	const images = `data: blob:${inline}${remote ? ' https:' : ''}`;
	return `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${images}; style-src 'unsafe-inline'">`;
}

const LIGHT_STYLES = frameStyles(LIGHT, 'light');
const DARK_STYLES = frameStyles(DARK, 'dark');

export function buildEmailFrameSrcdoc(options: {
	html: string;
	plain: boolean;
	/** Use the dark palette: the shell is dark and this mail stands on it; see the module note. */
	dark?: boolean;
	/** The reader said yes to remote images. Anything else keeps the frame offline. */
	remote?: boolean;
	/** The app's origin, for the one address of it the frame may load: inline images. */
	origin?: string;
}): string {
	const bodyClass = options.plain ? 'z-email-body z-email-body--plain' : 'z-email-body';
	const styles = options.dark ? DARK_STYLES : LIGHT_STYLES;
	return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
${frameCsp(options.remote === true, options.origin)}
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${styles}</style>
</head>
<body class="${bodyClass}">${options.html}</body>
</html>`;
}
