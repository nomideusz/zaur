<script lang="ts">
	import { page, updated } from '$app/state';
	import { online } from 'svelte/reactivity/window';
	import { compose } from '#lib/compose/store.svelte.ts';
	import { offered } from '#lib/features';
	import { getShell } from '#lib/shell.svelte.ts';
	import { storageMeter } from '#lib/storage';
	import { uploads } from '#lib/uploads.svelte.ts';
	import { quota } from '../../../routes/mail.remote';
	import { whoami } from '../../../routes/session.remote';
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
	 *
	 * Over the account, always: how much room is left. Mail and Files share the
	 * account's quota, so it is the same meter in every section, and it is read
	 * again whenever a push says mail or files changed.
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

	const shell = getShell();
	const who = whoami();
	const space = $derived(who.current ? quota() : undefined);
	const meter = $derived(storageMeter(space?.current));

	// Mail arriving or a file landing moves the number. A burst of pushes is one read, a few seconds on.
	$effect(() => {
		let timer: ReturnType<typeof setTimeout> | undefined;
		const stop = shell?.onLive(({ email, file }) => {
			if (!email && !file) return;
			clearTimeout(timer);
			timer = setTimeout(() => void space?.refresh(), 3000);
		});
		return () => {
			clearTimeout(timer);
			stop?.();
		};
	});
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
		{:else if uploads.active && page.url.pathname !== '/files'}
			<!-- Files' uploads go on while you are elsewhere; this is where they say so. -->
			<p class="z-side-note" role="status">
				<a href="/files" class="z-side-note-link" title="Uploads go on while you are elsewhere in Zaur. Closing the tab stops them">
					{uploads.status}{#if uploads.current?.percent != null}<span class="z-mono">&nbsp;{uploads.current.percent}%</span>{/if}
				</a>
			</p>
		{:else if uploads.summary && page.url.pathname !== '/files'}
			<p class="z-side-note" role="status"><a href="/files" class="z-side-note-link">{uploads.summary}</a></p>
		{:else if updated.current}
			<button type="button" class="z-side-note z-side-note-act" onclick={() => location.reload()}>
				A new version is ready. Reload
			</button>
		{/if}
		{#if meter}
			<!-- How much room is left: the words first, the bar under them. Settings has the rest. -->
			<a
				href="/settings"
				class="z-storage"
				data-tone={meter.tone}
				title={meter.detail}
				aria-label="Storage: {meter.detail}"
			>
				<span class="flex items-baseline justify-between gap-2">
					<span class="truncate">{meter.free}</span>
					<span class="z-mono shrink-0 text-[11px] text-[var(--z-soft)]">{meter.of}</span>
				</span>
				<span class="z-storage-track" aria-hidden="true">
					<span class="z-storage-fill" style:width="{Math.max(meter.percent, 2)}%"></span>
				</span>
			</a>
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

	.z-storage {
		display: flex;
		flex-direction: column;
		gap: 5px;
		padding: 5px 10px 7px;
		border-radius: 5px;
		font-size: 12.5px;
		line-height: 16px;
		color: var(--z-muted);
	}

	@media (hover: hover) {
		.z-storage:hover {
			background: color-mix(in oklab, var(--z-ink) 4%, transparent);
			color: var(--z-ink);
		}
	}

	.z-storage:focus-visible {
		outline: 1px solid var(--z-ink);
		outline-offset: -1px;
	}

	.z-storage-track {
		display: block;
		height: 4px;
		overflow: hidden;
		border-radius: 999px;
		background: var(--z-sunken);
		box-shadow: inset 0 0 0 1px var(--z-hairline);
	}

	.z-storage-fill {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--z-strong);
		transition: width 160ms ease;
	}

	/* Running low says so in the bar and the words; full is the discard channel's red. */
	.z-storage[data-tone='low'] {
		color: var(--z-ch-needs-ink);
	}

	.z-storage[data-tone='low'] .z-storage-fill {
		background: var(--z-ch-needs-solid);
	}

	.z-storage[data-tone='full'] {
		color: var(--z-ch-discard-ink);
		font-weight: 600;
	}

	.z-storage[data-tone='full'] .z-storage-fill {
		background: var(--z-ch-discard-solid);
	}

	.z-side-note-link {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	@media (hover: hover) {
		.z-side-note-link:hover {
			color: var(--z-ink);
		}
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
