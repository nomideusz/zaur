<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { online } from 'svelte/reactivity/window';
	import { Menu } from '@ark-ui/svelte/menu';
	import { Portal } from '@ark-ui/svelte/portal';
	import type { MailboxDTO } from '#lib/mail/types';
	import type { RowGroup, ListRow } from '#lib/mail/rows';
	import type { BulkAction, ListFilter } from '../../../routes/mail.remote';
	import { filterKeyword, filterName, type FilterCounts } from '#lib/mail/labels';
	import FilterMenu from './FilterMenu.svelte';
	import { acceptsMoves } from '#lib/mail/folders';
	import { formatListTime, formatReaderTime } from '#lib/mail/rows';
	import { searchOperatorHint } from '@zaur/mail-core';
	import NavIcon, { mailboxIcon } from './NavIcon.svelte';
	import NewAction from './NewAction.svelte';
	import { prefs } from '#lib/settings.svelte.ts';
	import { viewport } from '#lib/viewport.svelte.ts';

	interface Props {
		/** The page hides this pane on a phone while the reader is open. */
		class?: string;
		mailbox: MailboxDTO | null;
		mailboxes: MailboxDTO[] | undefined;
		groups: RowGroup[] | undefined;
		loading: boolean;
		error: unknown;
		/** All of the folder, or one narrowing of it: the menu at the head of the list sets it. */
		filter: ListFilter;
		/** What each filter would show of the open folder. */
		counts?: FilterCounts;
		cursorId: string | null;
		/** The thread in the reader — the one row that has to be findable at a glance. */
		openThreadId?: string | null;
		selection: Set<string>;
		onFilter: (value: ListFilter) => void;
		/** Non-empty while the list is showing results rather than a folder. */
		searchQuery?: string;
		onClearSearch?: () => void;
		/**
		 * The search field stands over the list it searches wherever the sidebar is
		 * a column beside it (from 1024px, sidebar open); elsewhere the header has it.
		 */
		showSearch?: boolean;
		onSearch?: (query: string) => void;
		onSetSelection: (ids: Set<string>) => void;
		onToggleSelect: (threadId: string) => void;
		onOpen: (threadId: string) => void;
		/** Without `threadIds` the action runs on the selection; with them, on those rows. */
		onBulk: (action: BulkAction, mailboxId?: string, threadIds?: string[]) => void;
		busy?: boolean;
		onRetry: () => void;
		onNewMessage: (anchor: { left: number; top: number; right: number; bottom: number }) => void;
		/** Older mail than the list holds. */
		hasMore?: boolean;
		onLoadMore?: () => void;
		/** Results come from every folder, not only `mailbox`. */
		searchAll?: boolean;
		onSearchAll?: (all: boolean) => void;
		/** Trash and Spam: delete everything in the folder. */
		onEmpty?: () => void;
	}

	let {
		class: className = '',
		mailbox,
		mailboxes,
		groups,
		loading,
		error,
		filter,
		counts,
		cursorId,
		openThreadId = null,
		selection,
		searchQuery = '',
		onClearSearch,
		showSearch = false,
		onSearch,
		onFilter,
		onSetSelection,
		onToggleSelect,
		onOpen,
		onBulk,
		busy = false,
		onRetry,
		onNewMessage,
		hasMore = false,
		onLoadMore,
		searchAll = false,
		onSearchAll,
		onEmpty
	}: Props = $props();

	/**
	 * The end of the list coming into view asks for more, so a scroll never hits
	 * a wall; the button is there for the keyboard, and in case this does not fire.
	 */
	function nearEnd(node: HTMLElement) {
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries[0]?.isIntersecting && !loading) onLoadMore?.();
			},
			{ rootMargin: '200px' }
		);
		observer.observe(node);
		return () => observer.disconnect();
	}

	let listContainer = $state<HTMLDivElement | undefined>();

	// There is no hover to reveal a checkbox on touch. Select exposes the
	// boxes before the first tap. Replacing the selection (including a folder
	// change or clearing the last tick) hands control back to the count.
	const touchList = new MediaQuery('(max-width: 767px), (hover: none), (pointer: coarse)');
	let selecting = $derived(selection.size > 0);
	const tapToSelect = $derived(touchList.current && selecting);

	const flatRows = $derived((groups ?? []).flatMap((group) => group.rows));
	const selectedRows = $derived(flatRows.filter((row) => selection.has(row.threadId)));
	/** Toggles act on the majority state: all-read selection → "Mark unread". */
	const allRead = $derived(selectedRows.length > 0 && selectedRows.every((row) => !row.unread));
	const allStarred = $derived(selectedRows.length > 0 && selectedRows.every((row) => row.starred));
	const allImportant = $derived(selectedRows.length > 0 && selectedRows.every((row) => row.important));
	const moveTargets = $derived(
		(mailboxes ?? []).filter((box) => box.id !== mailbox?.id && acceptsMoves(box))
	);
	/** Archive is the one move worth a button of its own on the row. */
	const archiveTarget = $derived(
		(mailboxes ?? []).find((box) => box.kind === 'archive' && box.id !== mailbox?.id)
	);
	/** In Trash a delete destroys; results from every folder only ever go to Trash. */
	const destroys = $derived(mailbox?.kind === 'trash' && !(searchQuery && searchAll));

	$effect(() => {
		if (!cursorId || !listContainer) return;
		const element = listContainer.querySelector(`[data-row-id="${CSS.escape(cursorId)}"]`);
		element?.scrollIntoView({ block: 'nearest' });
		const active = document.activeElement;
		if (active === document.body || (active && listContainer.contains(active))) {
			element?.querySelector<HTMLElement>('.z-row-open')?.focus({ preventScroll: true });
		}
	});

	/**
	 * The list is one tab stop: the cursor row, else the open one, else the
	 * first. j / k (and the arrows, inside the list) move it, and focus goes
	 * with it while the keyboard is in the list, so a screen reader reads the
	 * row the cursor is on.
	 */
	const focusId = $derived(
		[cursorId, openThreadId].find((id) => id && flatRows.some((row) => row.threadId === id)) ??
			flatRows[0]?.threadId ??
			null
	);

	/** What a row says to a screen reader: the state its colour and weight show, then who, what and when. */
	function rowLabel(row: ListRow): string {
		return [
			row.unread && 'Unread',
			row.starred && 'Flagged',
			row.important && 'Important',
			row.senderLabel,
			row.subject || '(no subject)',
			// The row shows only the time; a screen reader gets the day the divider shows.
			formatReaderTime(row.receivedAt),
			row.messageCount > 1 && `${row.messageCount} messages`,
			row.hasAttachment && 'has attachment'
		]
			.filter(Boolean)
			.join(', ');
	}

	function selectAll() {
		onSetSelection(new Set(flatRows.map((row) => row.threadId)));
	}

	function selectNone() {
		onSetSelection(new Set());
	}

	function selectWhere(predicate: (row: ListRow) => boolean) {
		onSetSelection(new Set(flatRows.filter(predicate).map((row) => row.threadId)));
	}

	const EMPTY_COPY: Record<string, { title: string; hint: string }> = {
		inbox: { title: 'Inbox zero', hint: 'Unseen messages appear here as soon as they arrive.' },
		drafts: { title: 'No drafts', hint: 'Composing a message saves a draft here automatically.' },
		sent: { title: 'Nothing sent yet', hint: 'Messages you send will show up here.' },
		archive: { title: 'Archive is empty', hint: 'Move messages here to keep the inbox quiet.' },
		junk: { title: 'No junk', hint: 'Messages marked as junk land here.' },
		trash: { title: 'Trash is empty', hint: 'Deleted messages stay here before final removal.' },
		scheduled: { title: 'Nothing scheduled', hint: 'Messages you schedule wait here until they go out.' }
	};

	// An empty label is not an empty folder: "Inbox zero" over a filtered inbox would lie.
	const emptyCopy = $derived(
		filter === 'unseen'
			? {
					title: 'No unread messages',
					hint: `You’re caught up in ${mailbox?.name ?? 'this folder'}.`
				}
			: filter === 'attachment'
			? {
					title: 'Nothing with an attachment',
					hint: `No message in ${mailbox?.name ?? 'this folder'} has a file attached.`
				}
			: filterKeyword(filter)
			? {
					title: `Nothing labelled ${filterName(filter)}`,
					hint: `No message in ${mailbox?.name ?? 'this folder'} carries this label.`
				}
			: (EMPTY_COPY[mailbox?.kind ?? ''] ?? {
					title: `Nothing in ${mailbox?.name ?? 'this folder'}`,
					hint: 'Messages will appear here as soon as they arrive.'
				})
	);

	/**
	 * What is typed in the field; it becomes the search once Enter says so. It
	 * follows the search itself: one cleared from outside (Escape in the list, a
	 * folder switch) empties the field too, or the next Enter would run a query
	 * that is gone.
	 */
	let draft = $derived(searchQuery);
	let searchEl = $state<HTMLInputElement | null>(null);

	/** The `/` key. False when the field is not on screen, so the header's can take it. */
	export function focusSearch(): boolean {
		if (!searchEl?.offsetParent) return false;
		searchEl.focus();
		searchEl.select();
		return true;
	}

	function onSearchKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			event.preventDefault();
			onSearch?.(draft.trim());
		} else if (event.key === 'Escape') {
			event.preventDefault();
			if (draft || searchQuery) {
				draft = '';
				onSearch?.('');
			}
			searchEl?.blur();
		}
	}

</script>

<section
	class="z-list @container flex h-full min-h-0 flex-col overflow-hidden select-none {className}"
	aria-label="Message list"
>
	<h1 class="sr-only">{searchQuery ? `Search results for ${searchQuery}` : (mailbox?.name ?? 'Mail')}</h1>
	<!--
		One row over the list, and only when it has something to hold: the search
		field, standing over what it searches, or, once a message is ticked, what
		can be done with the ticked ones. The two swap in place, the same height,
		so the rows never move under the pointer that ticked them. Nothing else
		lives here: the folder is named in the sidebar, the filter sits on the
		sticky date line, and a message's own actions are in the reader and on the keys.
		A phone has PhoneMailBar for both.
	-->
	{#if selection.size > 0}
		<div class="z-list-head z-list-bar flex items-center max-md:hidden">
			<div class="z-bulk flex h-8 min-w-0 flex-1 items-center gap-1" role="group" aria-label="Selection actions">
				<span class="z-mono mr-1.5 shrink-0 text-[13px] font-medium text-[var(--z-ink)]">
					{selection.size}<span class="font-sans @max-[380px]:sr-only">&nbsp;selected</span>
				</span>
				{#if archiveTarget}
					<button type="button" class="z-text-btn" disabled={busy} title="Archive (e)" onclick={() => onBulk('move', archiveTarget.id)}>Archive</button>
				{/if}
				<button type="button" class="z-text-btn" disabled={busy} onclick={() => onBulk(allRead ? 'unread' : 'read')}>
					{allRead ? 'Unread' : 'Read'}
				</button>
				<Menu.Root positioning={{ placement: 'bottom-start', gutter: 6, overflowPadding: 12 }} lazyMount unmountOnExit>
					<Menu.Trigger class="z-text-btn" disabled={busy}>More</Menu.Trigger>
					<Portal>
						<Menu.Positioner>
							<Menu.Content class="z-menu z-40 max-h-[var(--available-height)] w-56 overflow-y-auto">
								<Menu.Item value="flag" class="z-menu-item" onSelect={() => onBulk(allStarred ? 'unstar' : 'star')}>
									{allStarred ? 'Remove flag' : 'Flag'}
								</Menu.Item>
								<Menu.Item value="important" class="z-menu-item" onSelect={() => onBulk(allImportant ? 'unimportant' : 'important')}>
									{allImportant ? 'Not important' : 'Mark important'}
								</Menu.Item>
								{#if moveTargets.length > 0}
									<div class="my-1 h-px bg-[var(--z-hairline)]" aria-hidden="true"></div>
									<div class="z-menu-caption">Move to</div>
									{#each moveTargets as target (target.id)}
										<Menu.Item value="move:{target.id}" onSelect={() => onBulk('move', target.id)} class="z-menu-item">
											<NavIcon name={mailboxIcon(target.kind)} class="size-[15px] text-[var(--z-muted)]" />
											<span class="truncate">{target.name}</span>
										</Menu.Item>
									{/each}
								{/if}
								<div class="my-1 h-px bg-[var(--z-hairline)]" aria-hidden="true"></div>
								<div class="z-menu-caption">Select</div>
								<Menu.Item value="all" onSelect={selectAll} class="z-menu-item">All</Menu.Item>
								<Menu.Item value="unseen" onSelect={() => selectWhere((row) => row.unread)} class="z-menu-item">Unseen</Menu.Item>
								<Menu.Item value="seen" onSelect={() => selectWhere((row) => !row.unread)} class="z-menu-item">Seen</Menu.Item>
								<Menu.Item value="flagged" onSelect={() => selectWhere((row) => row.starred)} class="z-menu-item">Flagged</Menu.Item>
							</Menu.Content>
						</Menu.Positioner>
					</Portal>
				</Menu.Root>
				<span class="min-w-3 flex-1" aria-hidden="true"></span>
				<!-- Apart from the rest, and the one dashed edge in the row. -->
				<button
					type="button"
					class="btn-tactile btn-danger !h-7 shrink-0 !px-2.5"
					disabled={busy}
					title={destroys ? 'Delete forever (#)' : 'Delete (#)'}
					onclick={() => onBulk('delete')}
				>
					{destroys ? 'Delete forever' : 'Delete'}
				</button>
				<button type="button" class="z-icon-btn ml-1 !size-7 shrink-0" onclick={selectNone} title="Clear selection (esc)" aria-label="Clear selection">
					<svg class="size-3" viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
					</svg>
				</button>
			</div>
		</div>
	{:else if showSearch && onSearch}
		<div class="z-list-head flex items-center gap-2 max-lg:hidden">
			<label class="z-search">
				<NavIcon name="search" class="size-[15px] shrink-0 text-[var(--z-muted)]" />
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
					placeholder={mailbox ? `Search ${mailbox.name}` : 'Search mail'}
					onkeydown={onSearchKeydown}
				/>
				{#if draft || searchQuery}
					<button
						type="button"
						class="z-icon-btn -mr-1.5 !size-6 shrink-0"
						aria-label="Clear search"
						title="Clear search (esc)"
						onclick={() => {
							draft = '';
							onSearch('');
							searchEl?.focus();
						}}
					>
						<svg class="size-3" viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
						</svg>
					</button>
				{:else}
					<kbd class="z-kbd shrink-0" aria-hidden="true">/</kbd>
				{/if}
			</label>
			<NewAction site="head" />
		</div>
	{/if}

	<!-- Scrollable list -->
	<div
		bind:this={listContainer}
		class="min-h-0 flex-1 overflow-y-auto pb-3 [scroll-padding-top:44px] overscroll-contain"
		data-selecting={selection.size || tapToSelect ? 'true' : undefined}
	>
		{#if error}
			<div class="z-list-state" role="alert">
				<p class="z-list-state-title">Couldn't load messages</p>
				<p>{online.current === false ? "You're offline." : "The mail server couldn't be reached."}</p>
				<button type="button" class="btn-tactile mt-3 !h-8 max-md:!h-11" onclick={onRetry}>Retry</button>
			</div>
		{:else if loading && !groups}
			<div class="z-skeleton px-3.5 pt-[52px]" aria-hidden="true">
				{#each ['46%', '62%', '38%', '58%', '50%', '66%', '42%', '54%'] as width, index (index)}
					<div class="flex h-[35px] items-center gap-4 border-t border-[var(--z-hairline)]">
						<span class="h-2.5 w-9 rounded-[2px] bg-[var(--z-sunken)]"></span>
						<span class="h-2.5 rounded-[2px] bg-[var(--z-sunken)]" style:width></span>
					</div>
				{/each}
			</div>
		{:else if groups && groups.length === 0 && searchQuery}
			<!-- No results is a different empty than an empty folder, and the useful
			     thing to offer is what the query language can do. -->
			<div class="z-list-state">
				<p class="z-list-state-title">No matches</p>
				<p>
					Nothing in {searchAll ? 'any folder' : (mailbox?.name ?? 'this folder')} matches
					<span class="font-semibold text-[var(--z-ink)]">{searchQuery}</span>.
				</p>
				<p class="z-mono mt-2 text-[12px] leading-relaxed text-[var(--z-soft)]">{searchOperatorHint()}</p>
				<div class="mt-3 flex flex-wrap gap-2">
					{#if !searchAll && onSearchAll}
						<button type="button" class="btn-tactile btn-primary !h-8 max-md:!h-11" onclick={() => onSearchAll(true)}>Search all folders</button>
					{/if}
					{#if onClearSearch}
						<button type="button" class="btn-tactile !h-8 max-md:!h-11" onclick={onClearSearch}>Clear search</button>
					{/if}
				</div>
			</div>
		{:else if groups && groups.length === 0}
			<div class="z-list-state">
				<p class="z-list-state-title">{emptyCopy.title}</p>
				<p>{emptyCopy.hint}</p>
				{#if filter !== 'all'}
					<button type="button" class="btn-tactile mt-3 !h-8 max-md:!h-11 max-md:!px-4" onclick={() => onFilter('all')}>Show all</button>
				{:else}
					<button type="button" class="btn-tactile mt-3 !h-8 max-md:!h-11" onclick={(event) => onNewMessage(event.currentTarget.getBoundingClientRect())}>
						New message
					</button>
				{/if}
			</div>
		{:else if groups}
			{#if onEmpty && !searchQuery && (mailbox?.kind === 'trash' || mailbox?.kind === 'junk')}
				<div class="z-list-line">
					<span class="min-w-0 flex-1">Empty {mailbox.name} to delete everything in it for good.</span>
					<button type="button" class="btn-tactile btn-danger !h-7 shrink-0 !px-2.5 max-md:!h-11 max-md:!px-3.5" disabled={busy} onclick={onEmpty}>
						Empty {mailbox.name}
					</button>
				</div>
			{/if}
			{#if searchQuery && onSearchAll}
				<div class="z-list-line">
					<span class="shrink-0">Search in</span>
					<div class="z-group min-w-0" role="group" aria-label="Search in">
						<button type="button" class="z-segment !h-6 max-w-[160px] truncate !px-2.5 max-md:!h-10 max-md:!px-3.5" aria-pressed={!searchAll} onclick={() => onSearchAll(false)}>
							{mailbox?.name ?? 'This folder'}
						</button>
						<button type="button" class="z-segment !h-6 shrink-0 !px-2.5 max-md:!h-10 max-md:!px-3.5" aria-pressed={searchAll} onclick={() => onSearchAll(true)}>
							All folders
						</button>
					</div>
				</div>
			{/if}
			<!-- One sticky set of controls shared by every day, including after scrolling. -->
			<div class="z-list-tools">
				{#if touchList.current && !selection.size}
					<button
						type="button"
						class="z-select-mode"
						aria-pressed={tapToSelect}
						onclick={() => (selecting = !selecting)}
					>
						{tapToSelect ? 'Cancel' : 'Select'}
					</button>
				{/if}
				{#if !searchQuery}
					<span class="inline-flex max-md:hidden">
						<FilterMenu {filter} {onFilter} {counts} unseen={mailbox?.unread ?? 0} />
					</span>
				{/if}
			</div>
			{#each groups as group (group.label)}
				<div role="list" aria-label={group.label}>
					<div class="z-list-day" aria-hidden="true">{group.label}</div>
					{#each group.rows as row (row.threadId)}
						{@const isCursor = row.threadId === cursorId}
						{@const isOpen = row.threadId === openThreadId}
						{@const isSelected = selection.has(row.threadId)}
						<!--
							One line: when, who, what. Four states, in rank: ticked sits on the
							selection step; open sits one step lighter, edge to edge, the same
							ground as the reading panel it opened into; the keyboard cursor is the
							focus ring over whatever the row already wears; rest is the ground.
							Unread is a dot. The row takes a click anywhere on it; the
							keyboard and a screen reader have the button laid over it.
						-->
						<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
						<div
							data-row-id={row.threadId}
							data-state={isSelected ? 'selected' : isOpen ? 'open' : isCursor ? 'cursor' : 'rest'}
							data-unread={row.unread ? 'true' : 'false'}
							class="z-row"
							onclick={() => tapToSelect ? onToggleSelect(row.threadId) : onOpen(row.threadId)}
							draggable={viewport.compact || tapToSelect ? undefined : true}
							ondragstart={(event) => event.dataTransfer?.setData('text/x-zaur-thread', row.threadId)}
							role="listitem"
						>
							<button
								type="button"
								class="z-row-open"
								tabindex={row.threadId === focusId ? 0 : -1}
								aria-label={tapToSelect ? `Select ${rowLabel(row)}` : rowLabel(row)}
								aria-pressed={tapToSelect ? isSelected : undefined}
								aria-current={isOpen ? 'true' : undefined}
							></button>

							<!-- The time, and in its place under the pointer (or once anything
							     is ticked) the box that ticks the row. -->
							<span class="z-row-lead">
								<time class="z-row-time" datetime={row.receivedAt} aria-hidden="true">{formatListTime(row.receivedAt)}</time>
								<button
									type="button"
									class="z-row-check"
									role="checkbox"
									aria-checked={isSelected}
									aria-label="Select conversation from {row.senderLabel}"
									title={isSelected ? 'Deselect (x)' : 'Select (x)'}
									tabindex={-1}
									onclick={(event) => {
										event.stopPropagation();
										onToggleSelect(row.threadId);
									}}
								>
									<span class="hobday-checkbox !size-4" data-checked={isSelected} aria-hidden="true"></span>
								</button>
							</span>

							<span class="z-row-dot" aria-hidden="true"></span>
							<span class="z-row-who" aria-hidden="true">{row.senderLabel}</span>
							<span class="z-row-what" aria-hidden="true">
								<span class="truncate">{row.subject || '(no subject)'}</span>
								{#if row.messageCount > 1}
									<span class="z-mono shrink-0 text-[12px] text-[var(--z-soft)]" title="{row.messageCount} messages in this conversation">{row.messageCount}</span>
								{/if}
								{#if prefs.showPreview && row.preview}
									<span class="z-row-preview truncate">{row.preview}</span>
								{/if}
								{#if row.hasAttachment || row.important || row.starred}
									<span class="z-row-marks">
										{#if row.hasAttachment}
											<NavIcon name="clip" class="size-[14px] text-[var(--z-soft)]" />
										{/if}
										{#if row.important}
											<NavIcon name="important" class="size-[14px] text-[var(--z-ch-needs-stroke)]" />
										{/if}
										{#if row.starred}
											<NavIcon name="flagged" class="size-[14px] text-[var(--z-ch-flagged-stroke)]" />
										{/if}
									</span>
								{/if}
							</span>
						</div>
					{/each}
				</div>
			{/each}
			{#if hasMore && onLoadMore}
				<div class="flex justify-center pt-3 pb-2" {@attach nearEnd}>
					<button type="button" class="btn-tactile !h-8 max-md:!h-11 max-md:!px-5" disabled={loading} onclick={onLoadMore}>
						{loading ? 'Loading…' : 'Load more'}
					</button>
				</div>
			{/if}
		{/if}
	</div>
</section>

<style>
	.z-list {
		background: var(--z-canvas);
	}

	/* 13px above the field, 32px of field: the first day's heading starts under it. */
	/* A row (the field, then the New action), laid out by utilities at the call site: a `display` here would outrank the `max-lg:hidden` that keeps it off a phone. */
	.z-list-head {
		flex-shrink: 0;
		padding: 13px 14px 0;
	}

	/* The tools sit on the same baseline as the date, without taking a row. */
	.z-list-tools {
		position: sticky;
		top: 0;
		z-index: calc(var(--z-splitter) + 1);
		display: flex;
		align-items: baseline;
		gap: 16px;
		width: fit-content;
		height: 0;
		margin-left: auto;
		padding-right: 14px;
		line-height: 20px;
	}

	.z-list-tools > span,
	.z-select-mode {
		margin-top: 15px;
	}

	.z-select-mode {
		position: relative;
		font-size: 13px;
		font-weight: 500;
		color: var(--z-muted);
	}

	@media (min-width: 768px) {
		.z-select-mode + span {
			padding-left: 14px;
			border-left: 1px solid var(--z-line);
		}
	}

	.z-select-mode::after {
		content: '';
		position: absolute;
		inset: -13px -7px -9px;
	}

	.z-select-mode[aria-pressed='true'] {
		color: var(--z-ink);
		font-weight: 600;
	}

	/* The day heading. More room above it than below: it belongs to the rows under it. */
	.z-list-day {
		position: sticky;
		top: 0;
		z-index: var(--z-splitter);
		padding: 15px 14px 7px;
		background: var(--z-canvas);
		font-size: 14px;
		font-weight: 500;
		line-height: 20px;
		color: var(--z-strong);
	}

	/* A line of context over the rows: what Empty does, where a search looks. */
	.z-list-line {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 14px 0;
		font-size: 13px;
		line-height: 1.4;
		color: var(--z-muted);
	}

	/* A folder with nothing to list, a search with no matches, a load that failed: words at the head of the list, set like the rows would be. */
	.z-list-state {
		padding: 28px 14px 0;
		font-size: 14px;
		line-height: 1.5;
		color: var(--z-muted);
		max-width: 34em;
		overflow-wrap: anywhere;
	}

	.z-list-state-title {
		margin-bottom: 2px;
		font-size: 16px;
		font-weight: 700;
		color: var(--z-ink);
	}

	/*
	 * The row. Fixed columns: the time, the unread dot, the sender and the
	 * subject start at the same place in every row and every folder; a state
	 * restyles a row and never moves a field. A row's marks stand at the end of
	 * the subject's own column, so they shorten one subject and move none. The
	 * seam above each row is inset to the text, so the open row's lighter
	 * ground can run edge to edge.
	 */
	.z-row {
		position: relative;
		display: grid;
		grid-template-columns: 44px 16px clamp(96px, 33%, 176px) minmax(0, 1fr);
		align-items: center;
		height: 35px;
		padding: 0 14px;
		font-size: 12px;
		color: var(--z-ink);
		cursor: pointer;
	}

	.z-row::before {
		content: '';
		position: absolute;
		inset: 0 14px auto;
		height: 1px;
		background: var(--z-hairline);
	}

	.z-row:last-child::after {
		content: '';
		position: absolute;
		inset: auto 14px 0;
		height: 1px;
		background: var(--z-hairline);
	}

	.z-row-open {
		position: absolute;
		inset: 0;
		cursor: pointer;
	}

	.z-row-open:focus-visible {
		outline: none;
	}

	.z-row-lead {
		position: relative;
		display: flex;
		align-items: center;
	}

	.z-row-time {
		font-family: var(--font-mono);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
		color: var(--z-strong);
	}

	.z-row-check {
		position: absolute;
		inset: 50% auto auto -6px;
		height: 35px;
		transform: translateY(-50%);
		display: flex;
		align-items: center;
		width: 34px;
		padding-left: 6px;
		opacity: 0;
		pointer-events: none;
	}

	.z-row-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		justify-self: start;
		margin-left: 2px;
	}

	.z-row[data-unread='true'] .z-row-dot {
		background: var(--z-ink);
	}

	.z-row-who {
		overflow: hidden;
		padding-right: 12px;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.z-row-what {
		display: flex;
		align-items: baseline;
		gap: 8px;
		min-width: 0;
	}

	/* The first words of the message, where the list is wide enough to spare them. */
	.z-row-preview {
		display: none;
		flex: 1;
		color: var(--z-soft);
	}

	@container (min-width: 620px) {
		.z-row-preview {
			display: block;
		}

		.z-row-what > :first-child {
			flex-shrink: 0;
			max-width: 60%;
		}
	}

	.z-row-marks {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		align-self: center;
		gap: 6px;
		margin-left: auto;
	}


	/* The open thread: one step lighter, edge to edge, and no seam drawn against it. */
	.z-row[data-state='open'] {
		background: var(--z-surface);
	}

	.z-row[data-state='selected'] {
		background: var(--z-accent-tint);
	}

	.z-row:is([data-state='open'], [data-state='selected'])::before,
	.z-row:is([data-state='open'], [data-state='selected'])::after,
	.z-row:is([data-state='open'], [data-state='selected']) + .z-row::before {
		display: none;
	}

	/*
	 * The keyboard cursor is the focus ring, drawn whether or not the row holds
	 * DOM focus (j / k from the reader move it too). A ring, not a fill: a fill
	 * is what open and ticked rows wear.
	 */
	.z-row[data-state='cursor'],
	.z-row:has(.z-row-open:focus-visible) {
		outline: 1px solid var(--z-ink);
		outline-offset: -1px;
	}

	/* Ticked, or any row while something is ticked: the box stands where the time was. */
	.z-row[data-state='selected'] .z-row-check,
	[data-selecting] .z-row-check {
		opacity: 1;
		pointer-events: auto;
	}

	.z-row[data-state='selected'] .z-row-time,
	[data-selecting] .z-row-time {
		visibility: hidden;
	}

	@media (hover: hover) and (min-width: 768px) {
		.z-row[data-state='rest']:hover {
			background: color-mix(in oklab, var(--z-ink) 4%, transparent);
		}

		.z-row:hover .z-row-check {
			opacity: 1;
			pointer-events: auto;
		}

		.z-row:hover .z-row-time {
			visibility: hidden;
		}
	}

	@media (pointer: coarse) {
		.z-row {
			min-height: 44px;
			font-size: 14px;
		}

		.z-row:has(.z-row-open:active) {
			background: var(--z-selected);
		}
	}

	/* A phone: a fingertip's height, the sender over the subject, the time at the far end. */
	@media (max-width: 767px) {
		.z-row {
			grid-template-columns: 16px minmax(0, 1fr) auto;
			grid-template-rows: auto auto;
			align-content: center;
			height: 58px;
			font-size: 15px;
		}

		.z-row-dot {
			grid-area: 1 / 1;
		}

		.z-row-who {
			grid-area: 1 / 2;
			padding-right: 8px;
		}

		.z-row-lead {
			grid-area: 1 / 3;
			justify-self: end;
		}

		.z-row-what {
			grid-area: 2 / 2 / auto / 4;
			color: var(--z-muted);
		}

		.z-row-check {
			inset: 50% -10px auto auto;
			/* The whole row toggles on touch. Centre the check on the time line. */
			height: 34px;
			justify-content: flex-end;
			width: 44px;
			padding: 0 10px 0 0;
		}

		.z-list-day,
		.z-list-line,
		.z-list-state {
			padding-inline: 14px;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.z-row {
			transition: background-color 100ms ease;
		}

		.z-bulk {
			animation: z-bulk-in 160ms cubic-bezier(0.16, 1, 0.3, 1);
		}
	}

	@keyframes z-bulk-in {
		from {
			opacity: 0;
			transform: translateY(-3px);
		}
	}
</style>
