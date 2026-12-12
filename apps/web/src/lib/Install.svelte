<script lang="ts">
	// An install line and the button that copies it. The line stays selectable where
	// the clipboard is refused.
	import { onDestroy } from 'svelte';
	import { t } from '#lib/i18n';

	let { cmd }: { cmd: string } = $props();
	let code: HTMLElement;
	let state = $state<'copy' | 'copied' | 'manual'>('copy');
	let timer: ReturnType<typeof setTimeout>;
	onDestroy(() => clearTimeout(timer));

	async function copy() {
		clearTimeout(timer);
		try {
			await navigator.clipboard.writeText(cmd);
			state = 'copied';
		} catch {
			// In insecure contexts and denied clipboard permissions, leave the
			// full command selected for the browser's native copy action.
			window.getSelection()?.selectAllChildren(code);
			state = 'manual';
		}
		timer = setTimeout(() => (state = 'copy'), state === 'manual' ? 6000 : 2000);
	}
</script>

<span class="p-install">
	<code bind:this={code}>{cmd}</code>
	<button type="button" onclick={copy}>
		<span class="size" aria-hidden="true">{t('packages.copied')}</span>
		<span aria-live="polite">{t(state === 'copied' ? 'packages.copied' : 'packages.copy')}</span>
	</button>
	{#if state === 'manual'}<span class="manual" role="status">{t('packages.manualCopy')}</span>{/if}
</span>

<style>
	/* The command and its copy button in one outline, split by a rule. Currentcolor,
	   as it also stands on the sky's ink board. */
	.p-install {
		display: inline-grid;
		grid-template-columns: minmax(0, 1fr) auto;
		max-width: 100%;
		min-height: 1.75rem;
		border: var(--rule) solid currentColor;
		border-radius: 3px;
		font-size: 0.875rem;
	}
	/* The command takes any spare width, so Copy always closes the outline. */
	code {
		align-self: center;
		padding: 0.1rem 0.45rem;
		font: inherit;
		user-select: all;
		overflow-wrap: anywhere;
	}
	button {
		display: grid;
		place-items: center;
		padding: 0 0.6rem;
		border: 0;
		border-left: var(--rule) solid currentColor;
		background: none;
		color: inherit;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	button span { grid-area: 1 / 1; }
	.size { visibility: hidden; }
	.manual {
		grid-column: 1 / -1;
		padding: 0.35rem 0.45rem;
		border-top: var(--rule) solid currentColor;
	}
	button:hover {
		background: var(--chip);
		color: var(--ink);
	}
	button:focus-visible {
		outline-color: currentColor;
		outline-offset: -4px;
	}
	@media (pointer: coarse) {
		.p-install {
			min-height: 2.75rem;
		}
		/* Over the outline's own rules, so the whole 44px is the button. */
		button {
			margin-block: calc(-1 * var(--rule));
		}
	}
</style>
