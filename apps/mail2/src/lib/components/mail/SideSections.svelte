<script lang="ts">
	import { page, updated } from '$app/state';
	import { online } from 'svelte/reactivity/window';
	import { compose } from '#lib/compose/store.svelte.ts';
	import { offered } from '#lib/features';
	import AccountMenu from './AccountMenu.svelte';
	import NavIcon, { type NavIconName } from './NavIcon.svelte';
	import { sections } from './SectionTabs.svelte';

	/**
	 * The foot of the left column, the same in every section and in the same
	 * place: the suite's sections, then whose account this is. Between them,
	 * and only while it is true, the one thing the whole app should say: the
	 * connection is gone, messages are waiting in the outbox, or a newer
	 * version is waiting for a reload. (Below 1024px the header says these.)
	 * In a phone's drawer the sections are one row, so the folders keep the
	 * height: a mailbox shared with you was under the fold behind five rows.
	 */
	let { class: className = '' }: { class?: string } = $props();

	const ICONS: Record<string, NavIconName> = {
		'/': 'mail',
		'/contacts': 'contacts',
		'/calendar': 'calendar',
		'/files': 'files',
		'/settings': 'settings'
	};
	const current = $derived(sections.find((section) => section.match(page.url.pathname)) ?? null);
	const waiting = $derived(compose.outboxCount);
</script>

<nav class="shrink-0 pr-2.5 pb-[13px] pl-3 {className}" aria-label="Sections">
	<div class="z-seam mx-1 mb-[9px]" aria-hidden="true"></div>
	<ul class="z-sections flex flex-col gap-[3px]" role="list">
		{#each sections.filter((section) => offered(section.href, page.data.features)) as section (section.href)}
			<li>
				<a
					href={section.href}
					class="z-nav-row"
					aria-current={current?.href === section.href ? 'page' : undefined}
					data-sveltekit-preload-data="hover"
					onclick={(event) => {
						// Already there: a link to the address in the bar is a refresh to Kit, and
						// offline a refresh that fails takes the whole app down to the error card.
						if (page.url.pathname === section.href && !page.url.search) event.preventDefault();
					}}
				>
					<span class="z-nav-glyph"><NavIcon name={ICONS[section.href] ?? 'folder'} class="size-[19px]" /></span>
					<span class="min-w-0 flex-1 truncate">{section.label}</span>
				</a>
			</li>
		{/each}
	</ul>

	<div class="mt-[9px] flex flex-col gap-[3px]">
		{#if online.current === false}
			<p class="z-side-note" role="status">
				Offline{#if waiting > 0}<span class="z-mono">&nbsp;· {waiting}</span>&nbsp;waiting to send{/if}
			</p>
		{:else if waiting > 0}
			<p class="z-side-note text-[var(--z-ch-needs-ink)]" role="status" title="{waiting === 1 ? 'It goes' : 'They go'} out when the server can be reached">
				<span class="z-mono">{waiting}</span>&nbsp;waiting to send
			</p>
		{:else if updated.current}
			<button type="button" class="z-side-note z-side-note-act" onclick={() => location.reload()}>
				A new version is ready. Reload
			</button>
		{/if}
		<!-- Whose mail this is, and the way to another account or out. -->
		<AccountMenu row />
	</div>
</nav>

<style>
	@media (max-width: 767px) {
		.z-sections {
			flex-direction: row;
			gap: 0;
		}

		/* As wide as its word and an even share of the rest: equal columns ran Contacts into Calendar. */
		.z-sections > li {
			flex: 1 0 auto;
			min-width: 44px;
		}

		.z-sections > li > :global(a) {
			flex-direction: column;
			justify-content: center;
			gap: 3px;
			height: 54px;
			padding: 0;
			font-size: 12px;
			line-height: 16px;
			color: var(--z-muted);
		}

		.z-sections :global(a > :last-child) {
			flex: none;
			max-width: 100%;
		}

		.z-sections > li > :global(a[aria-current]) {
			color: var(--z-ink);
		}
	}

	.z-side-note {
		display: flex;
		align-items: center;
		min-height: 29px;
		padding: 0 10px;
		font-size: 13px;
		color: var(--z-muted);
		text-align: left;
	}

	.z-side-note-act {
		width: 100%;
		border-radius: 5px;
		font-weight: 600;
		color: var(--z-ink);
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 0.18em;
	}
</style>
