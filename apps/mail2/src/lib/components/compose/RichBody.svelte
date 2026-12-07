<!--
	The message box: Basecamp's Trix, as a web component. It is uncontrolled —
	seeded once from the draft, then it reports what was written as both HTML and
	its plain-text reading (`richToText`: the text/plain alternative, and what the rest of
	compose still reasons about). The toolbar is RichToolbar, found by id.

	Images pasted or dropped into it stay in the text: Trix previews them while
	`onimage` uploads them, then points them at the uploaded blob, and the server
	sends them as inline parts (`#lib/server/inline-images.ts`). Other files go
	to the attachment strip.
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { plainTextToSafeHtml } from '@zaur/mail-core/email/text';
	import { richToText } from '#lib/compose/plain';
	import { prepareEditorHtml } from '#lib/email/html';
	import { HELD_SELECTION, loadTrix } from '#lib/compose/trix';
	import { signatureBlock } from '#lib/compose/html';
	import { normalizeLinkAddress, trailingAddress } from '#lib/compose/links';

	interface TrixAttachment {
		file?: File;
		setUploadProgress(percent: number): void;
		setAttributes(attributes: { url: string }): void;
		remove(): void;
	}

	interface TrixBlockJSON {
		text: { string?: string }[];
		attributes: string[];
		htmlAttributes?: Record<string, string>;
	}

	interface TrixElement extends HTMLElement {
		value: string;
		editor: {
			loadHTML(html: string): void;
			toJSON(): { document: TrixBlockJSON[]; selectedRange: [number, number] };
			loadJSON(json: { document: TrixBlockJSON[]; selectedRange: [number, number] }): void;
			getSelectedRange(): [number, number];
			setSelectedRange(range: number | [number, number]): void;
			activateAttribute(name: string, value?: string): void;
			deactivateAttribute(name: string): void;
			recordUndoEntry(description: string): void;
			getDocument(): {
				toString(): string;
				getCommonAttributesAtRange(range: [number, number]): Record<string, unknown>;
				getBlockAtPosition(position: number): { getAttributes(): string[] } | undefined;
			};
		};
	}

	interface Props {
		id: string;
		/** Id of the <trix-toolbar> that drives this editor. */
		toolbar: string;
		html: string;
		/** Seeds the editor when there is no HTML yet: a reply's quote, an old plain draft. */
		text: string;
		class?: string;
		height?: string;
		onchange: (body: string, bodyHtml: string) => void;
		onfocus?: () => void;
		/** The link box is opening: the panel shows the row it lives in. */
		ondialog?: () => void;
		/** Files dropped or pasted into the text that are not images: they are attachments. */
		onfiles: (files: File[]) => void;
		/** Uploads an image written into the text; resolves to the URL it is shown from. */
		onimage: (file: File) => Promise<string>;
		/** The editor could not be loaded: there is no box to write in. */
		onfail: () => void;
	}

	let { id, toolbar, html, text, class: className = '', height, onchange, onfocus, ondialog, onfiles, onimage, onfail }: Props =
		$props();

	let el = $state<TrixElement | null>(null);
	/** What the editor holds that the draft already knows — loading is not writing. */
	let known = '';
	let loading = false;

	/**
	 * The block that starts at the "-- " line is the signature (`signatureBlock` gave it
	 * a block of its own): it becomes Trix's `signature` block, which is not spell-checked.
	 * HTML cannot carry that in (Trix's sanitizer keeps no spellcheck attribute), so it
	 * goes in as the editor's own document, and again each time a draft is opened.
	 */
	function markSignature(node: TrixElement) {
		try {
			mark(node);
		} catch {
			// Unmarked, the signature is only spell-checked: never a reason to lose the editor.
		}
	}

	function mark(node: TrixElement) {
		// `toJSON` hands back the live document; this is a copy of it as data.
		const json = JSON.parse(JSON.stringify(node.editor.toJSON())) as ReturnType<TrixElement['editor']['toJSON']>;
		const block = json.document.find((candidate) =>
			/^--[ \u00a0]\n/.test(candidate.text.map((piece) => piece.string ?? '').join(''))
		);
		if (!block || block.attributes.length > 0) return;
		block.attributes = ['signature'];
		block.htmlAttributes = { spellcheck: 'false' };
		node.editor.loadJSON(json);
	}

	/** The document without the picture sizes Trix writes into it: only ever found in markup. */
	const unsized = (value: string) =>
		value.replace(/,?&quot;(?:width|height)&quot;:\d+|(<img [^>]*?) width="\d+" height="\d+"/g, '$1');

	onMount(() => {
		// A chunk of its own, so it can fail by itself: offline, or a deploy that retired it.
		loadTrix().catch(onfail);
	});

	$effect(() => {
		const node = el;
		if (!node) return;
		const init = () => {
			// The one door HTML comes in by. What was written here passes unchanged; a draft
			// from elsewhere loses what would make this page fetch (`prepareEditorHtml`).
			// The `---` over a quote marks it in plain text; here the quote is marked already.
			const seed =
				(html && prepareEditorHtml(html)) ||
				signatureBlock(plainTextToSafeHtml(text).replace(/(<blockquote class="z-email-quote">)-{3}<br>/, '$1'));
			loading = true;
			// A reply opens on an empty line above its quote, not inside it.
			node.editor.loadHTML(seed.startsWith('<blockquote') ? `<div><br></div>${seed}` : seed);
			markSignature(node);
			// Placing the caret focuses the editor. Trix loads lazily, so on the first panel
			// this runs after the panel focused To or Subject: hand that focus back. Only to
			// a field: a reply wants the body, and until now the focus was still on the list
			// row or the Reply button, where what is typed would run as shortcuts.
			const focused = document.activeElement;
			node.editor.setSelectedRange(0);
			if (focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement) focused.focus();
			loading = false;
			known = node.value;
			length = node.editor.getDocument().toString().length;
		};
		/**
		 * A web address becomes a link as the space or Enter after it is typed, and
		 * when one is pasted on its own. Not in a code block, and not twice: an
		 * address unlinked by hand stays as it was until something is typed after it.
		 */
		let length = 0;
		let linking = false;
		const link = (range: [number, number], href: string) => {
			const { editor } = node;
			try {
				const document = editor.getDocument();
				if (document.getBlockAtPosition(range[0])?.getAttributes().includes('code')) return;
				if (document.getCommonAttributesAtRange(range).href) return;
				const [from, to] = editor.getSelectedRange();
				linking = true;
				editor.recordUndoEntry('Link');
				editor.setSelectedRange(range);
				editor.activateAttribute('href', href);
				editor.setSelectedRange([from, to]);
			} catch {
				// An editor that will not say what is at a position links nothing.
			} finally {
				linking = false;
			}
		};
		const autolink = () => {
			if (linking || loading) return;
			const text = node.editor.getDocument().toString();
			const typed = text.length - length === 1;
			length = text.length;
			if (!typed) return;
			const [from, to] = node.editor.getSelectedRange();
			if (from !== to || from < 2 || !/\s/.test(text[from - 1])) return;
			const found = trailingAddress(text.slice(0, from - 1));
			if (found) link([found.start, found.end], found.href);
		};
		const pasted = (event: Event) => {
			const { paste } = event as Event & { paste?: { string?: string; range?: [number, number] } };
			const string = paste?.string?.trim();
			if (!string || !paste?.range || !/^(?:https?:\/\/|www\.)\S+$/i.test(string)) return;
			const href = normalizeLinkAddress(string);
			// After Trix has finished with the paste: a change made inside its handler is never drawn.
			const range = paste.range;
			if (href) setTimeout(() => node.isConnected && link(range, href), 0);
		};
		/**
		 * The link box holds the selection while it is open and puts it back as it
		 * closes. With nothing selected, Trix writes the address in as a link and
		 * the caret then goes back to where it was: in front of the link, where
		 * the next words (and the next paragraph) joined it. It goes after it.
		 */
		let held: { at: number; length: number } | null = null;
		const dialogShown = () => {
			const [from, to] = node.editor.getSelectedRange();
			held = from === to ? { at: from, length: node.editor.getDocument().toString().length } : null;
			ondialog?.();
		};
		const dialogHidden = () => {
			const was = held;
			held = null;
			if (!was) return;
			const grown = node.editor.getDocument().toString().length - was.length;
			if (grown <= 0) return;
			node.editor.setSelectedRange(was.at + grown);
			node.editor.deactivateAttribute('href');
		};
		const change = () => {
			autolink();
			if (loading || node.value === known) return;
			// While the link dialog is up Trix paints the held selection into the document
			// itself (a span in HELD_SELECTION). It is gone on close, which reports again.
			if (node.value.includes(HELD_SELECTION)) return;
			// Trix measures a picture once it has loaded and writes the size in. That is the
			// editor settling, not the reader writing: a draft only opened is not saved back.
			const settled = unsized(node.value) === unsized(known);
			known = node.value;
			if (settled) return;
			const body = richToText(node.value);
			onchange(body, body ? node.value : '');
		};
		const accept = (event: Event) => {
			const file = (event as Event & { file?: File }).file;
			if (file?.type.startsWith('image/')) return;
			event.preventDefault();
			if (file) onfiles([file]);
		};
		// Trix's own progress bar has nothing finer to show than started and done.
		const upload = (event: Event) => {
			const { attachment } = event as Event & { attachment: TrixAttachment };
			if (!attachment.file) return; // one loaded with the draft, already uploaded
			attachment.setUploadProgress(15);
			onimage(attachment.file).then(
				(url) => {
					attachment.setUploadProgress(100);
					attachment.setAttributes({ url });
				},
				() => attachment.remove()
			);
		};
		const focus = () => onfocus?.();
		// A link in the text is text being edited. The browser does not follow one in an
		// editor, but SvelteKit's router takes any click on a link to this app: a planted
		// `/oidc/logout` in a draft signed the reader out. No click here ever navigates.
		const inert = (event: Event) => {
			if ((event.target as Element | null)?.closest?.('a')) event.preventDefault();
		};
		// A tap on the blank under the text puts the caret at the very end, which is the
		// signature's last line. What is written goes above the signature.
		const above = (event: MouseEvent) => {
			const last = node.lastElementChild;
			if (event.target !== node || !last || event.clientY < last.getBoundingClientRect().bottom) return;
			const text = node.editor.getDocument().toString();
			let at = text.search(/\n--[ \u00a0]\n/);
			if (at < 0) return;
			while (at > 0 && text[at - 1] === '\n') at -= 1;
			node.editor.setSelectedRange(at);
		};
		// Once Trix is loaded (a second panel, a switch back from plain) the element
		// initializes as it connects — before this effect can listen for it. Untracked:
		// otherwise every keystroke's `html` re-seeds the editor, caret at 0 ("olleh").
		if (node.editor) untrack(init);
		else node.addEventListener('trix-initialize', init);
		node.addEventListener('trix-change', change);
		node.addEventListener('trix-file-accept', accept);
		node.addEventListener('trix-attachment-add', upload);
		node.addEventListener('trix-focus', focus);
		node.addEventListener('trix-paste', pasted);
		node.addEventListener('trix-toolbar-dialog-show', dialogShown);
		node.addEventListener('trix-toolbar-dialog-hide', dialogHidden);
		node.addEventListener('click', inert);
		node.addEventListener('click', above);
		node.addEventListener('auxclick', inert);
		return () => {
			node.removeEventListener('trix-initialize', init);
			node.removeEventListener('trix-change', change);
			node.removeEventListener('trix-file-accept', accept);
			node.removeEventListener('trix-attachment-add', upload);
			node.removeEventListener('trix-focus', focus);
			node.removeEventListener('trix-paste', pasted);
			node.removeEventListener('trix-toolbar-dialog-show', dialogShown);
			node.removeEventListener('trix-toolbar-dialog-hide', dialogHidden);
			node.removeEventListener('click', inert);
			node.removeEventListener('click', above);
			node.removeEventListener('auxclick', inert);
		};
	});
</script>

<trix-editor
	bind:this={el}
	{id}
	{toolbar}
	class="z-rich {className}"
	style:height
	style:transition="height 200ms ease"
	aria-label="Message"
	autocapitalize="sentences"
	enterkeyhint="enter"
	data-sveltekit-preload-data="false"
></trix-editor>

<style>
	/* Trix ships its own sheet; this is the part of it mail2 needs, in mail2's tokens. */
	:global(trix-editor.z-rich) {
		display: block;
		overflow-y: auto;
		outline: none;
		/* The box reaches the pane's edge so its scrollbar sits there; the measure is on the blocks. */
		scrollbar-width: thin;
		scrollbar-color: var(--z-line) transparent;
	}
	:global(trix-editor.z-rich > div) {
		margin: 0;
	}
	:global(trix-editor.z-rich :is(ul, ol)) {
		margin: 0;
		padding-left: 1.4em;
	}
	:global(trix-editor.z-rich ul) {
		list-style: disc;
	}
	:global(trix-editor.z-rich ol) {
		list-style: decimal;
	}
	:global(trix-editor.z-rich blockquote) {
		margin: 0.4em 0;
		border-left: 2px solid var(--z-line);
		padding-left: 0.8em;
		color: var(--z-soft);
	}
	:global(trix-editor.z-rich h1) {
		margin: 0.4em 0 0.2em;
		font-size: 1.25em;
		font-weight: 600;
		line-height: 1.3;
	}
	:global(trix-editor.z-rich pre) {
		margin: 0.4em 0;
		padding: 0.6em 0.8em;
		border-radius: 5px;
		background: var(--z-sunken);
		font-family: var(--font-mail-mono);
		font-size: 0.9em;
		white-space: pre-wrap;
	}
	:global(trix-editor.z-rich a) {
		color: var(--z-accent);
		text-decoration: underline;
	}

	/* Images in the text: trix.css's attachment rules, cut to what a preview needs. */
	:global(trix-editor.z-rich .attachment) {
		display: inline-block;
		position: relative;
		max-width: 100%;
		margin: 0.3em 0;
		cursor: default;
	}
	/* An image takes its own line, as it will in the sent mail. */
	:global(trix-editor.z-rich .attachment--preview) {
		width: 100%;
	}
	:global(trix-editor.z-rich .attachment img) {
		display: block;
		max-width: 100%;
		height: auto;
		border-radius: 5px;
	}
	:global(trix-editor.z-rich [data-trix-mutable]:not(.attachment__caption-editor)) {
		user-select: none;
	}
	:global(trix-editor.z-rich [data-trix-mutable] ::selection),
	:global(trix-editor.z-rich [data-trix-mutable]::selection),
	:global(trix-editor.z-rich [data-trix-cursor-target]::selection) {
		background: none;
	}
	:global(trix-editor.z-rich [data-trix-mutable].attachment img) {
		box-shadow: 0 0 0 2px var(--z-accent);
	}
	:global(trix-editor.z-rich .attachment-gallery) {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5em;
	}
	:global(trix-editor.z-rich .attachment-gallery .attachment) {
		flex: 1 0 30%;
		max-width: 32%;
	}
	:global(trix-editor.z-rich .attachment-gallery:is(.attachment-gallery--2, .attachment-gallery--4) .attachment) {
		flex-basis: 45%;
		max-width: 49%;
	}
	:global(trix-editor.z-rich .attachment__progress) {
		position: absolute;
		z-index: 1;
		top: calc(50% - 3px);
		left: 10%;
		width: 80%;
		height: 6px;
		accent-color: var(--z-accent);
		transition: opacity 200ms ease-in;
	}
	:global(trix-editor.z-rich .attachment__progress[value='100']) {
		opacity: 0;
	}
	:global(trix-editor.z-rich .attachment__caption) {
		margin-top: 0.25em;
		color: var(--z-soft);
		font-size: 0.9em;
		line-height: 1.3;
	}
	:global(trix-editor.z-rich .attachment__caption-editor) {
		width: 100%;
		margin: 0;
		padding: 0;
		border: none;
		outline: none;
		background: transparent;
		color: inherit;
		font: inherit;
		appearance: none;
	}
	/* The remove button Trix puts on a selected image. */
	:global(trix-editor.z-rich .attachment__toolbar) {
		position: absolute;
		z-index: 1;
		top: 6px;
		right: 6px;
	}
	:global(trix-editor.z-rich .trix-button--remove) {
		position: relative;
		display: block;
		width: 26px;
		height: 26px;
		padding: 0;
		border: 1px solid var(--z-line);
		border-radius: 50%;
		background: var(--z-surface);
		box-shadow: var(--z-shadow-tactile);
		text-indent: -9999px;
		overflow: hidden;
		cursor: pointer;
	}
	:global(trix-editor.z-rich .trix-button--remove::before) {
		content: '';
		position: absolute;
		inset: 0;
		background: var(--z-ink);
		mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M18 6 6 18M6 6l12 12' stroke='black' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E")
			center / 14px no-repeat;
	}
	:global(trix-editor.z-rich .attachment__metadata-container) {
		display: none;
	}
</style>
