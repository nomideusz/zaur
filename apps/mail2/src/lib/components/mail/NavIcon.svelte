<script lang="ts" module>
	export type NavIconName =
		| 'inbox'
		| 'drafts'
		| 'sent'
		| 'scheduled'
		| 'archive'
		| 'junk'
		| 'trash'
		| 'folder'
		| 'important'
		| 'flagged'
		| 'compose'
		| 'mail'
		| 'contacts'
		| 'calendar'
		| 'files'
		| 'settings'
		| 'account'
		| 'search'
		| 'reply'
		| 'reply-all'
		| 'forward'
		| 'clip'
		| 'plus'
		| 'upload'
		| 'down'
		| 'person';

	/** A folder's glyph, from the role the server gives it. */
	export function mailboxIcon(kind: string | null | undefined): NavIconName {
		switch (kind) {
			case 'inbox':
			case 'drafts':
			case 'sent':
			case 'scheduled':
			case 'archive':
			case 'junk':
			case 'trash':
				return kind;
			default:
				return 'folder';
		}
	}
</script>

<script lang="ts">
	/**
	 * The app's glyphs, one family: a 16px box, a 1.35 round stroke in the
	 * current ink. A place is a line drawing. The two marks a message row can
	 * carry (important, flagged) are solid, because they wear a colour, and a
	 * solid shape carries a hue where a hairline would lose it.
	 */
	let { name, class: className = 'size-4' }: { name: NavIconName; class?: string } = $props();

	const solid = $derived(name === 'important' || name === 'flagged');
</script>

<svg class="shrink-0 {className}" viewBox="0 0 16 16" fill="none" aria-hidden="true">
	{#if solid}
		<g fill="currentColor" fill-rule="evenodd">
			{#if name === 'important'}
				<path d="M8 1.8a6.2 6.2 0 1 0 0 12.4A6.2 6.2 0 0 0 8 1.8zM7.2 4.5h1.6v4.3H7.2zM7.2 10h1.6v1.6H7.2z" />
			{:else}
				<path d="M3.2 1.8h1.5v.9h8.1l-1.9 2.9 1.9 2.9H4.7v5.7H3.2z" />
			{/if}
		</g>
	{:else}
		<g stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
			{#if name === 'inbox'}
				<path d="M2.5 9.3l1.7-5.1a1 1 0 0 1 .95-.7h5.7a1 1 0 0 1 .95.7l1.7 5.1v2.2a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z" />
				<path d="M2.5 9.3h3.1l.8 1.4h3.2l.8-1.4h3.1" />
			{:else if name === 'drafts'}
				<path d="M4 2.5h5.3l2.7 2.7v7.8a.5.5 0 0 1-.5.5h-7.5a.5.5 0 0 1-.5-.5v-10a.5.5 0 0 1 .5-.5z" />
				<path d="M9.3 2.5v2.7h2.7M6 8.4h4M6 10.8h2.5" />
			{:else if name === 'sent'}
				<path d="M13.5 2.5l-11 4.3 4.4 1.8 1.8 4.4z" />
				<path d="M6.9 8.6l6.6-6.1" />
			{:else if name === 'scheduled'}
				<circle cx="8" cy="8" r="5.6" />
				<path d="M8 4.9v3.3l2.1 1.3" />
			{:else if name === 'archive'}
				<path d="M2.5 3.5h11v2.6h-11zM3.5 6.1v6.4h9V6.1M6.5 8.6h3" />
			{:else if name === 'junk'}
				<circle cx="8" cy="8" r="5.6" />
				<path d="M4.1 4.1l7.8 7.8" />
			{:else if name === 'trash'}
				<path d="M3 4.5h10M6.2 4.5V2.9h3.6v1.6M4.2 4.5l.6 8.6h6.4l.6-8.6M6.8 7.1v3.6M9.2 7.1v3.6" />
			{:else if name === 'folder' || name === 'files'}
				<path d="M2.5 4.5a1 1 0 0 1 1-1h3l1.5 1.5h4.5a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z" />
			{:else if name === 'compose'}
				<path d="M10.8 2.7l2.5 2.5-7.4 7.4-3.2.7.7-3.2z" />
				<path d="M9.3 4.2l2.5 2.5" />
			{:else if name === 'mail'}
				<rect x="2" y="3.5" width="12" height="9" rx="1.2" />
				<path d="M2.3 4.3L8 8.6l5.7-4.3" />
			{:else if name === 'contacts'}
				<circle cx="8" cy="5.5" r="2.5" />
				<path d="M3.5 13.5c.6-2.4 2.3-3.5 4.5-3.5s3.9 1.1 4.5 3.5" />
			{:else if name === 'calendar'}
				<rect x="2.5" y="3.5" width="11" height="10" rx="1.5" />
				<path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" />
			{:else if name === 'settings'}
				<circle cx="8" cy="8" r="2" />
				<path d="M8 2v1.5M8 12.5V14M2 8h1.5M12.5 8H14M3.8 3.8l1 1M11.2 11.2l1 1M3.8 12.2l1-1M11.2 4.8l1-1" />
			{:else if name === 'account'}
				<circle cx="8" cy="8" r="6" />
				<circle cx="8" cy="6.6" r="2" />
				<path d="M4.3 12.6c.7-1.7 2-2.5 3.7-2.5s3 .8 3.7 2.5" />
			{:else if name === 'search'}
				<circle cx="7" cy="7" r="4.4" />
				<path d="M10.4 10.4L14 14" />
			{:else if name === 'reply'}
				<path d="M6 3.5L1.8 7.7 6 11.9" />
				<path d="M1.8 7.7h7.7a4 4 0 0 1 4 4v.8" />
			{:else if name === 'reply-all'}
				<path d="M5.5 3.8 1.6 7.7l3.9 3.9M9.3 3.8 5.4 7.7l3.9 3.9" />
				<path d="M5.4 7.7h5a4 4 0 0 1 4 4v.8" />
			{:else if name === 'forward'}
				<path d="m10 3.5 4.2 4.2-4.2 4.2" />
				<path d="M14.2 7.7H6.5a4 4 0 0 0-4 4v.8" />
			{:else if name === 'plus'}
				<path d="M8 3v10M3 8h10" />
			{:else if name === 'upload'}
				<path d="M8 10.5V2.8M4.9 5.7L8 2.6l3.1 3.1M2.8 10.2v2.1a1 1 0 0 0 1 1h8.4a1 1 0 0 0 1-1v-2.1" />
			{:else if name === 'down'}
				<path d="M4.5 6.5L8 10l3.5-3.5" />
			{:else if name === 'person'}
				<circle cx="6.6" cy="5.5" r="2.5" />
				<path d="M2.1 13.5c.6-2.4 2.3-3.5 4.5-3.5 1.2 0 2.3.3 3.1 1M12.2 4.6v4.2M10.1 6.7h4.2" />
			{:else if name === 'clip'}
				<path d="M12.6 7.3l-4.7 4.7a2.7 2.7 0 0 1-3.8-3.8l5-5a1.8 1.8 0 0 1 2.5 2.5l-4.9 4.9a.9.9 0 0 1-1.3-1.3l4.4-4.3" />
			{/if}
		</g>
	{/if}
</svg>
