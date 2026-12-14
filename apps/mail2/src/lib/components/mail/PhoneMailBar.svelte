<script lang="ts">
	import NavIcon from '#lib/components/mail/NavIcon.svelte';
	import { tick } from 'svelte';
	import type { MailboxDTO } from '#lib/mail/types';
	import type { ListFilter } from '../../../routes/mail.remote';
	import type { FilterCounts } from '#lib/mail/labels';
	import FilterMenu from './FilterMenu.svelte';

	interface Props {
		class?: string;
		activeMailbox: MailboxDTO | null;
		sidebarOpen?: boolean;
		onToggleSidebar?: () => void;
		searchQuery?: string;
		onSearch?: (query: string) => void;
		filter: ListFilter;
		onFilter: (value: ListFilter) => void;
		/** What each filter would show of the open folder. */
		counts?: FilterCounts;
		onNewMessage: (anchor: { left: number; top: number; right: number; bottom: number }) => void;
	}

	let {
		class: className = '',
		activeMailbox,
		sidebarOpen = false,
		onToggleSidebar,
		searchQuery = '',
		onSearch,
		filter,
		counts,
		onFilter,
		onNewMessage
	}: Props = $props();

	let searchEl = $state<HTMLInputElement | null>(null);
	/**
	 * What is typed. A committed query from outside replaces it; typing sticks
	 * until that happens.
	 */
	let draft = $derived(searchQuery);
	/** The field was asked for. A committed query keeps it open on its own. */
	let searchWanted = $state(false);

	const searchOpen = $derived(searchWanted || searchQuery.length > 0);

	export async function focusSearch() {
		searchWanted = true;
		await tick();
		searchEl?.focus();
	}

	function commitSearch() {
		onSearch?.(draft.trim());
	}

	function closeSearch() {
		draft = '';
		searchWanted = false;
		onSearch?.('');
	}

</script>

<header
	class="z-bar-bare flex h-14 shrink-0 items-center gap-1 border-b border-[var(--z-hairline)] bg-[var(--z-surface)] px-1.5 select-none md:hidden {className}"
	aria-label="Mail"
>
	{#if searchOpen && onSearch}
		<button type="button" class="btn-tactile size-11 shrink-0 p-0" aria-label="Close search" onclick={closeSearch}>
			<svg class="size-5 text-[var(--z-strong)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<path d="M10 3.5L5.5 8 10 12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		</button>
		<div class="relative min-w-0 flex-1">
			<input
				bind:this={searchEl}
				bind:value={draft}
				type="search"
				inputmode="search"
				enterkeyhint="search"
				autocomplete="off"
				autocapitalize="off"
				autocorrect="off"
				spellcheck="false"
				aria-label="Search mail"
				placeholder={activeMailbox ? `Search ${activeMailbox.name}…` : 'Search mail…'}
				class="z-field h-11 w-full pr-11 pl-3 text-base"
				onkeydown={(event) => {
					if (event.key === 'Enter') {
						event.preventDefault();
						commitSearch();
					} else if (event.key === 'Escape') {
						event.preventDefault();
						closeSearch();
					}
				}}
			/>
			{#if draft || searchQuery}
				<button
					type="button"
					class="absolute top-0 right-0 flex size-11 items-center justify-center rounded-[5px] text-[var(--z-strong)]"
					aria-label="Clear search"
					onclick={() => {
						draft = '';
						onSearch('');
						searchEl?.focus();
					}}
				>
					<svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
					</svg>
				</button>
			{/if}
		</div>
	{:else}
		<div class="flex min-w-0 flex-1 items-center gap-1">
		{#if onToggleSidebar}
			<button
				type="button"
				class="flex h-11 min-w-0 items-center gap-1.5 rounded-[5px] pr-1.5 pl-1 text-left text-[var(--z-ink)] active:bg-[var(--z-hover)]"
				aria-expanded={sidebarOpen}
				aria-label="{activeMailbox?.name ?? 'Folder'}. {sidebarOpen ? 'Close folder list' : 'Open folder list'}"
				onclick={onToggleSidebar}
			>
				<svg class="size-5 shrink-0 text-[var(--z-strong)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
					{#if sidebarOpen}<rect x="2" y="2.5" width="4" height="11" rx="2" fill="currentColor" opacity="0.35" />{/if}
					<rect x="2" y="2.5" width="12" height="11" rx="2" stroke="currentColor" stroke-width="1.3" />
					<line x1="6" y1="2.5" x2="6" y2="13.5" stroke="currentColor" stroke-width="1.3" />
				</svg>
				<span class="min-w-0 truncate text-[15px] font-semibold">{activeMailbox?.name ?? 'Folder'}</span>
				{#if activeMailbox && activeMailbox.unread > 0}
					<!-- The count lives in the drawer too; on a very narrow phone the name wins. -->
					<span class="z-mono text-[14px] font-medium text-[var(--z-muted)] max-[359px]:hidden">
						{activeMailbox.unread}
					</span>
				{/if}
			</button>
		{:else}
			<span class="min-w-0 truncate px-2 text-[15px] font-semibold">{activeMailbox?.name ?? 'Folder'}</span>
		{/if}
		</div>

		<div class="flex shrink-0 items-center gap-1">

		{#if !searchQuery}
			<FilterMenu phone {filter} {onFilter} {counts} unseen={activeMailbox?.unread ?? 0} />
		{/if}

		{#if onSearch}
			<button type="button" class="btn-tactile size-11 shrink-0 p-0" aria-label="Search mail" onclick={() => void focusSearch()}>
				<svg class="size-[18px] text-[var(--z-strong)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<circle cx="7" cy="7" r="4.4" stroke="currentColor" stroke-width="1.6" />
					<path d="M10.4 10.4L14 14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
				</svg>
			</button>
		{/if}

		<button
			type="button"
			class="btn-tactile btn-primary size-11 shrink-0 p-0"
			aria-label="New message"
			onclick={(event) => onNewMessage(event.currentTarget.getBoundingClientRect())}
		>
			<!-- The glyph the desk's New message wears, so the action looks the same wherever it is found. -->
			<NavIcon name="compose" class="size-[18px]" />
		</button>
		</div>
	{/if}
</header>
