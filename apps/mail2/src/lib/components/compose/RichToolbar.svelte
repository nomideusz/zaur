<!--
	Trix's toolbar, in mail2's buttons. Trix fills an empty <trix-toolbar> with its
	own markup and sprite sheet; given children it uses them, and only reads the
	data-trix-* attributes. It marks the pressed ones `.trix-active`.
-->
<script lang="ts">
	import { normalizeLinkAddress } from '#lib/compose/links';

	interface Props {
		id: string;
		/**
		 * Plain-text mode. The toolbar stays in the document regardless: a <trix-editor>
		 * looks its toolbar up as it connects and throws if it is not there yet.
		 */
		off?: boolean;
		class?: string;
		/** Phone: each control is a 44px target, six to a row. The row wraps; it never scrolls. */
		large?: boolean;
	}

	let { id, off = false, large = false, class: className = '' }: Props = $props();

	/**
	 * One tab stop, as a toolbar is: Tab lands on the first button and the arrows
	 * walk the rest, so eleven buttons do not stand between the message and Send.
	 */
	function rove(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
		if (!(event.target instanceof HTMLButtonElement)) return; // the link field keeps its arrows
		const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
		const next = buttons[buttons.indexOf(event.target) + (event.key === 'ArrowRight' ? 1 : -1)];
		if (!next) return;
		event.preventDefault();
		next.focus();
	}

	/** Trix acts on mousedown, which Enter and Space on a focused button never send. */
	function press(event: MouseEvent) {
		if (event.detail !== 0) return;
		(event.target as HTMLElement)
			.closest('button')
			?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
	}

	/**
	 * `example.org/page` is an address to everyone but <input type="url">, which refused
	 * it with nothing but a red field; and "not a url" is one to it once it has a scheme.
	 * So the field is checked here, before Trix reads it: an address gets its scheme,
	 * anything else is refused, which keeps the box open with the reason under it.
	 */
	function scheme(event: Event & { currentTarget: HTMLElement }) {
		if (event instanceof KeyboardEvent ? event.key !== 'Enter' : !(event.target as Element).matches('[data-trix-method="setAttribute"]')) return;
		const input = event.currentTarget.querySelector<HTMLInputElement>('input[name="href"]');
		if (!input) return;
		const href = normalizeLinkAddress(input.value);
		if (href) {
			input.removeAttribute('data-trix-validate');
			input.value = href;
			return;
		}
		// Trix would take any text for an address: it never hears of this one.
		event.preventDefault();
		event.stopPropagation();
		input.setCustomValidity('Not an address');
		input.setAttribute('data-trix-validate', '');
		input.focus();
	}

	function clearRefusal(event: Event & { currentTarget: HTMLInputElement }) {
		event.currentTarget.setCustomValidity('');
		event.currentTarget.removeAttribute('data-trix-validate');
	}

	/**
	 * Trix says a format is on with a class alone, which a screen reader never hears:
	 * each toggle's aria-pressed follows it. (Not the link button: it opens a box.)
	 * The link box, as it opens, notes whether there is a link to take away: Trix has
	 * put that link's address in the field by then, and an empty one means none.
	 */
	function pressed(node: HTMLElement) {
		let open = false;
		const sync = () => {
			for (const button of node.querySelectorAll<HTMLButtonElement>('button[data-trix-attribute]:not([data-trix-attribute="href"])')) {
				button.setAttribute('aria-pressed', String(button.classList.contains('trix-active')));
			}
			const box = node.querySelector<HTMLElement>('[data-trix-dialog="href"]');
			const opened = !!box?.classList.contains('trix-active');
			if (box && opened && !open) {
				box.toggleAttribute('data-has-link', !!box.querySelector<HTMLInputElement>('input[name="href"]')?.value);
			}
			open = opened;
		};
		sync();
		const watch = new MutationObserver(sync);
		watch.observe(node, { subtree: true, attributeFilter: ['class'] });
		return { destroy: () => watch.disconnect() };
	}

	const tools = [
		{ attribute: 'bold', key: 'b', label: 'Bold', glyph: 'B', style: 'font-weight:700' },
		{ attribute: 'italic', key: 'i', label: 'Italic', glyph: 'I', style: 'font-style:italic;font-family:var(--font-serif, serif)' },
		{ attribute: 'strike', label: 'Strikethrough', glyph: 'S', style: 'text-decoration:line-through' }
	];
</script>

<!-- Focus belongs to its buttons, not to the bar. -->
<!-- svelte-ignore a11y_interactive_supports_focus -->
<trix-toolbar
	{id}
	role="toolbar"
	aria-label="Formatting"
	class="z-rich-tools relative min-w-0 items-center {large ? 'gap-x-1' : 'gap-0.5'} {className}"
	class:z-rich-tools--grid={large}
	class:z-rich-tools--off={off}
	onkeydown={rove}
	onclick={press}
	onkeydowncapture={scheme}
	onclickcapture={scheme}
	use:pressed
>
	{#each tools as tool, index (tool.attribute)}
		<button
			type="button"
			class="z-icon-btn shrink-0 text-[13px] {large ? '!h-11 !w-full' : ''}"
			data-trix-attribute={tool.attribute}
			data-trix-key={tool.key}
			title={tool.label}
			aria-label={tool.label}
			tabindex={index === 0 ? 0 : -1}
		>
			<span style={tool.style} aria-hidden="true">{tool.glyph}</span>
		</button>
	{/each}
	<button type="button" class="z-icon-btn shrink-0 {large ? '!h-11 !w-full' : ''}" data-trix-attribute="href" data-trix-action="link" data-trix-key="k" title="Link" aria-label="Link" tabindex={-1}>
		<svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2-2a2.6 2.6 0 0 0-3.7-3.7l-.6.6M9.2 6.8a2.6 2.6 0 0 0-3.7 0l-2 2a2.6 2.6 0 0 0 3.7 3.7l.6-.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
		</svg>
	</button>
	{#if !large}<span class="mx-1 h-5 w-px shrink-0 bg-[var(--z-hairline)]" aria-hidden="true"></span>{/if}
	<button type="button" class="z-icon-btn shrink-0 {large ? '!h-11 !w-full' : ''}" data-trix-attribute="bullet" title="Bulleted list" aria-label="Bulleted list" tabindex={-1}>
		<svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path d="M6.5 4h7M6.5 8h7M6.5 12h7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
			<circle cx="3" cy="4" r="1" fill="currentColor" /><circle cx="3" cy="8" r="1" fill="currentColor" /><circle cx="3" cy="12" r="1" fill="currentColor" />
		</svg>
	</button>
	<button type="button" class="z-icon-btn shrink-0 {large ? '!h-11 !w-full' : ''}" data-trix-attribute="number" title="Numbered list" aria-label="Numbered list" tabindex={-1}>
		<svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path d="M6.5 4h7M6.5 8h7M6.5 12h7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
			<path d="M2.4 3l.9-.5v3M2.2 10.2c.3-.5 1.6-.6 1.6.3 0 .7-1.6 1.2-1.6 2h1.8" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
	</button>
	<button type="button" class="z-icon-btn shrink-0 {large ? '!h-11 !w-full' : ''}" data-trix-attribute="quote" title="Quote" aria-label="Quote" tabindex={-1}>
		<svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path d="M3 3v10M6.5 5h6.5M6.5 8h6.5M6.5 11h4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
		</svg>
	</button>

	<button type="button" class="z-icon-btn shrink-0 text-[13px] {large ? '!h-11 !w-full' : ''}" data-trix-attribute="heading1" title="Heading" aria-label="Heading" tabindex={-1}>
		<span style="font-weight:700" aria-hidden="true">H</span>
	</button>
	<button type="button" class="z-icon-btn shrink-0 {large ? '!h-11 !w-full' : ''}" data-trix-attribute="code" title="Code block" aria-label="Code block" tabindex={-1}>
		<svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
	</button>
	{#if !large}<span class="mx-1 h-5 w-px shrink-0 bg-[var(--z-hairline)]" aria-hidden="true"></span>{/if}
	<!-- Trix's own picker: images go into the text, anything else is refused into the attachment strip. -->
	<button type="button" class="z-icon-btn shrink-0 {large ? '!h-11 !w-full' : ''}" data-trix-action="attachFiles" title="Insert image" aria-label="Insert image" tabindex={-1}>
		<svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<rect x="2" y="3" width="12" height="10" rx="1.5" stroke="currentColor" stroke-width="1.4" />
			<circle cx="5.8" cy="6.3" r="1.1" fill="currentColor" />
			<path d="m2.5 11.5 3.5-3 2.5 2 2-1.5 3 2.5" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
		</svg>
	</button>
	{#if !large}<span class="mx-1 h-5 w-px shrink-0 bg-[var(--z-hairline)]" aria-hidden="true"></span>{/if}
	<!-- Trix disables these when there is nothing to undo or redo. -->
	<button type="button" class="z-icon-btn shrink-0 {large ? '!h-11 !w-full' : ''}" data-trix-action="undo" data-trix-key="z" title="Undo" aria-label="Undo" tabindex={-1}>
		<svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path d="M5 3.5 2.5 6 5 8.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
			<path d="M2.5 6h6.75a3.75 3.75 0 0 1 0 7.5H7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
		</svg>
	</button>
	<button type="button" class="z-icon-btn shrink-0 {large ? '!h-11 !w-full' : ''}" data-trix-action="redo" data-trix-key="shift+z" title="Redo" aria-label="Redo" tabindex={-1}>
		<svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path d="M11 3.5 13.5 6 11 8.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
			<path d="M13.5 6H6.75a3.75 3.75 0 0 0 0 7.5H9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
		</svg>
	</button>

	<!-- `contents`: the wrapper is no cell of the row; the dialog in it floats above, from the row's own
	     start, so in Focus it stands on the column with everything else. -->
	<div data-trix-dialogs class="contents">
		<div
			class="z-menu absolute bottom-[calc(100%+7px)] left-2 z-10 w-[min(360px,calc(100%-16px))]"
			data-trix-dialog="href"
			data-trix-dialog-attribute="href"
		>
			<div class="flex items-center gap-1.5 p-1">
				<input
					type="text"
					inputmode="url"
					name="href"
					class="z-field min-w-0 flex-1 {large ? '!h-11 !text-base' : '!text-[12.5px]'}"
					placeholder="example.org"
					aria-label="Link address"
					autocomplete="off"
					autocapitalize="none"
					spellcheck="false"
					required
					data-trix-input
					oninput={clearRefusal}
					onfocus={clearRefusal}
				/>
				<input type="button" class="btn-tactile {large ? '!h-11 !px-3 !text-[14px]' : '!h-8 !px-2.5 !text-[12px]'}" value="Link" data-trix-method="setAttribute" />
				<input type="button" class="btn-tactile {large ? '!h-11 !px-3 !text-[14px]' : '!h-8 !px-2.5 !text-[12px]'}" value="Unlink" data-trix-method="removeAttribute" />
			</div>
			<p class="z-link-why px-2 pb-1.5 text-xs text-[var(--z-danger)]">That is not a web or email address.</p>
		</div>
	</div>
</trix-toolbar>

<style>
	/* Trix injects an unlayered `trix-toolbar { display: block }`, which outranks any
	   Tailwind utility (those are layered) — so the row is declared here, unlayered. */
	:global(trix-toolbar.z-rich-tools) {
		display: flex;
		flex-wrap: wrap;
	}
	/* A phone: twelve 44px targets do not fit one row, so they stand six to a row, each a sixth wide. */
	:global(trix-toolbar.z-rich-tools--grid) {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
	}
	:global(trix-toolbar.z-rich-tools--off) {
		display: none;
	}
	/* Trix's sheet hides a closed dialog; until it has loaded (or if it never does), this does. */
	:global(.z-rich-tools [data-trix-dialog]:not([data-trix-active])) {
		display: none;
	}
	/* Refused: the field's line turns to the danger ink and says why. Trix's own sheet washed it pink. */
	:global(.z-rich-tools input[data-trix-input][data-trix-validate]:invalid) {
		border-color: var(--z-danger) !important;
		background-color: var(--z-surface) !important;
	}
	.z-link-why {
		display: none;
	}
	:global(.z-rich-tools [data-trix-dialog]:has(input[data-trix-validate]:invalid)) .z-link-why {
		display: block;
	}
	/* Unlink only where there is a link to take away. */
	:global(.z-rich-tools [data-trix-dialog]:not([data-has-link]) input[data-trix-method='removeAttribute']) {
		display: none;
	}
	:global(.z-rich-tools button.trix-active) {
		background: var(--z-accent-soft);
		color: var(--z-accent-edge);
	}
</style>
