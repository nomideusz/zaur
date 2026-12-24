<script lang="ts">
	import { onDestroy } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { online } from 'svelte/reactivity/window';
	import { Menu } from '@ark-ui/svelte/menu';
	import { Portal } from '@ark-ui/svelte/portal';
	import type { MailboxDTO } from '#lib/mail/types';
	import type { RowGroup, ListRow } from '#lib/mail/rows';
	import type { BulkAction, ListFilter } from '../../../routes/mail.remote';
	import { filterKeyword, filterName, type FilterCounts } from '#lib/mail/labels';
	import FilterMenu from './FilterMenu.svelte';
	import MessageTools from './MessageTools.svelte';
	import { formatListTime, formatReaderTime } from '#lib/mail/rows';
	import { searchOperatorHint } from '@zaur/mail-core';
	import NavIcon from './NavIcon.svelte';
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
		selecting: boolean;
		onStartSelection: () => void;
		onToggleSelect: (threadId: string, range?: boolean) => void;
		onOpen: (threadId: string) => void;
		/** The pointer rests on a row: it may be opened next. */
		onWarm?: (threadId: string) => void;
		onBulk: (action: BulkAction, mailboxId?: string) => void;
		busy?: boolean;
		onRetry: () => void;
		onNewMessage: () => void;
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
		selecting,
		onStartSelection,
		onToggleSelect,
		onOpen,
		onWarm,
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

	// Native scrolling keeps ownership of the gesture. A completed hold consumes
	// only its own click, including when a browser synthesizes one on release.
	let hold: { timer: number; x: number; y: number } | undefined;
	let heldRow: string | null = null;
	let touch = false;

	function cancelHold() {
		if (hold) window.clearTimeout(hold.timer);
		hold = undefined;
	}

	function startHold(event: PointerEvent, id: string) {
		cancelHold();
		heldRow = null;
		touch = event.pointerType === 'touch';
		if (!touch || !event.isPrimary || selecting || busy) return;
		const node = event.currentTarget as HTMLElement;
		hold = {
			x: event.clientX,
			y: event.clientY,
			timer: window.setTimeout(() => {
				hold = undefined;
				if (!node.isConnected || !node.offsetWidth || selecting || busy) return;
				heldRow = id;
				onToggleSelect(id);
			}, 450)
		};
	}

	function moveHold(event: PointerEvent) {
		if (hold && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 9) cancelHold();
	}

	onDestroy(cancelHold);

	// A mouse says which row is next a moment before it clicks. Passing over is
	// not resting, and a finger only lands on a row it opens or scrolls by.
	let resting: number | undefined;

	function startRest(event: PointerEvent, id: string) {
		clearTimeout(resting);
		if (event.pointerType === 'touch' || selecting || !onWarm) return;
		resting = window.setTimeout(() => onWarm(id), 60);
	}

	function endRest() {
		clearTimeout(resting);
	}

	onDestroy(endRest);

	const flatRows = $derived((groups ?? []).flatMap((group) => group.rows));
	const selectedRows = $derived(flatRows.filter((row) => selection.has(row.threadId)));
	const coarse = new MediaQuery('pointer: coarse');
	const toolsBelow = $derived(viewport.phone || coarse.current);
	const allSelected = $derived(flatRows.length > 0 && selectedRows.length === flatRows.length);
	const source = $derived(searchQuery && searchAll ? null : mailbox);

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

	const subsets: { label: string; matches: (row: ListRow) => boolean }[] = [
		{ label: 'Unread', matches: (row) => row.unread },
		{ label: 'Read', matches: (row) => !row.unread },
		{ label: 'Flagged', matches: (row) => row.starred },
		{ label: 'Important', matches: (row) => row.important },
		{ label: 'With attachments', matches: (row) => row.hasAttachment }
	];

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

{#snippet selectionTools()}
	<MessageTools
		bulk
		{mailboxes}
		{source}
		unread={selectedRows.some((row) => row.unread)}
		starred={!!selectedRows.length && selectedRows.every((row) => row.starred)}
		important={!!selectedRows.length && selectedRows.every((row) => row.important)}
		onAction={onBulk}
		disabled={busy || !selectedRows.length}
	/>
{/snippet}

{#snippet selectControl()}
	{@const label = allSelected ? 'Deselect all' : hasMore ? 'Select all loaded conversations' : 'Select all'}
	<div class="z-select-control" role="group" aria-label="Select conversations">
		<button
			type="button"
			class="z-icon-btn z-master"
			role="checkbox"
			aria-checked={allSelected ? true : selectedRows.length ? 'mixed' : false}
			aria-label={label}
			title={allSelected ? label : `${label} (${flatRows.length})`}
			disabled={busy || !flatRows.length}
			onclick={allSelected ? selectNone : selectAll}
		>
			<span class="hobday-checkbox !size-4" data-checked={!!selectedRows.length} aria-hidden="true"></span>
			<span class="md:hidden">{hasMore && !allSelected ? `Select ${flatRows.length}` : label}</span>
		</button>
		<Menu.Root positioning={{ placement: 'bottom-start', gutter: 6, overflowPadding: 12 }} lazyMount unmountOnExit>
			<Menu.Trigger class="z-icon-btn z-presets" disabled={busy || !flatRows.length} aria-label="Selection options" title="Selection options">
				<svg class="size-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="M3.5 6l4.5 4.5L12.5 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
				</svg>
			</Menu.Trigger>
			<Portal>
				<Menu.Positioner>
					<Menu.Content class="z-menu z-40 w-56 max-h-[var(--available-height)] overflow-y-auto pointer-coarse:[&_.z-menu-item]:min-h-11">
						<div class="z-menu-caption">{hasMore ? 'Select from loaded mail' : 'Select conversations'}</div>
						<Menu.Item class="z-menu-item" value="all" onSelect={selectAll}>
							All
							<span class="z-mono ml-auto text-[12px] text-[var(--z-soft)]">{flatRows.length}</span>
						</Menu.Item>
						{#each subsets as subset (subset.label)}
							{@const rows = flatRows.filter(subset.matches)}
							<Menu.Item
								class="z-menu-item"
								value={subset.label}
								disabled={!rows.length}
								onSelect={() => onSetSelection(new Set(rows.map((row) => row.threadId)))}
							>
								{subset.label}
								<span class="z-mono ml-auto text-[12px] text-[var(--z-soft)]">{rows.length}</span>
							</Menu.Item>
						{/each}
						{#if !selecting}
							<div class="my-1 border-t border-[var(--z-hairline)]" role="separator"></div>
							<Menu.Item class="z-menu-item" value="individual" onSelect={onStartSelection}>Select individually</Menu.Item>
						{/if}
					</Menu.Content>
				</Menu.Positioner>
			</Portal>
		</Menu.Root>
	</div>
{/snippet}

{#snippet selectionStatus()}
	<div class="z-selection-status">
		<span class="truncate font-semibold tabular-nums" role="status" aria-atomic="true">
			{#if selection.size}
				{selection.size}<span class="z-count-label">{' selected'}</span>
			{:else}
				Select messages
			{/if}
		</span>
		<button type="button" class="z-icon-btn z-clear" disabled={busy} onclick={selectNone} title="Clear selection (esc)" aria-label="Clear selection">
			<svg class="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
			</svg>
		</button>
	</div>
{/snippet}

<section
	class="z-list @container flex h-full min-h-0 flex-col overflow-hidden select-none {className}"
	aria-label="Message list"
>
	<h1 class="sr-only">{searchQuery ? `Search results for ${searchQuery}` : (mailbox?.name ?? 'Mail')}</h1>
	{#if selecting && viewport.phone}
		<div class="z-selection">
			{@render selectionStatus()}
			{@render selectControl()}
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
		class="min-h-0 flex-1 overflow-y-auto pb-3 overscroll-contain"
		data-selecting={selecting || undefined}
		aria-busy={loading && !groups}
		onscroll={cancelHold}
	>
		{#if error}
			<div class="z-list-state" role="alert">
				<p class="z-list-state-title">Couldn't load messages</p>
				<p>{online.current === false ? "You're offline." : "The mail server couldn't be reached."}</p>
				<button type="button" class="btn-tactile mt-3 !h-8 max-md:!h-11" onclick={onRetry}>Retry</button>
			</div>
		{:else if loading && !groups}
			<span class="sr-only" role="status">Loading messages</span>
			<div class="z-skeleton" aria-hidden="true">
				<div class="z-list-day"><span class="placeholder block w-12"></span></div>
				{#each [72, 86, 59, 78, 64, 81, 52, 70] as width, index (index)}
					<div class="z-row pointer-events-none">
						<span class="z-row-lead"><span class="placeholder w-9"></span></span>
						<span class="z-row-dot"></span>
						<span class="z-row-who"><span class="placeholder block" style:width={width - 22 + '%'}></span></span>
						<span class="z-row-what"><span class="placeholder" style:width={width + '%'}></span></span>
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
					<button type="button" class="btn-tactile mt-3 !h-8 max-md:!h-11" onclick={onNewMessage}>
						New message
					</button>
				{/if}
			</div>
		{:else if groups}
			{#if onEmpty && !searchQuery && (mailbox?.kind === 'trash' || mailbox?.kind === 'junk')}
				<!-- Keep rows still and the whole-folder action out of selection mode. -->
				<div class="z-list-line min-h-10 max-md:min-h-14 pointer-coarse:min-h-14">
					{#if selecting}
						<span>{mailbox.kind === 'trash' ? 'Deleting from Trash is permanent.' : 'Delete moves selected mail to Trash.'}</span>
					{:else}
						<span class="min-w-0 flex-1">This can’t be undone.</span>
						<button type="button" class="btn-tactile btn-danger !h-7 shrink-0 !px-2.5 max-md:!h-11 pointer-coarse:!h-11" disabled={busy} onclick={onEmpty}>
							Empty {mailbox.name}
						</button>
					{/if}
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
			<!-- One sticky control row. Keep the master directly above the row checkboxes. -->
			{#if viewport.phone}
				{#if !selecting}
					<div class="z-list-tools">
						<button type="button" class="z-select-mode" title="Select conversations" onclick={onStartSelection}>Select</button>
					</div>
				{/if}
			{:else}
				<div class="z-list-tools" class:active={selecting}>
					{@render selectControl()}
					{#if selecting}
						{@render selectionStatus()}
						{#if selection.size && !toolsBelow}{@render selectionTools()}{/if}
					{:else if !searchQuery}
						<FilterMenu {filter} {onFilter} {counts} unseen={mailbox?.unread ?? 0} />
					{/if}
				</div>
			{/if}
			{#each groups as group, day (group.label)}
				<div role="list" aria-label={group.label}>
					<div class="z-list-day" class:first-day={day === 0} aria-hidden="true">{group.label}</div>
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
							onpointerenter={(event) => startRest(event, row.threadId)}
							onpointerleave={endRest}
							onpointerdown={(event) => startHold(event, row.threadId)}
							onpointermove={moveHold}
							onpointercancel={cancelHold}
							onpointerup={cancelHold}
							oncontextmenu={(event) => { if (touch) event.preventDefault(); }}
							onclickcapture={(event) => {
								if (event.detail && heldRow === row.threadId) {
									event.stopPropagation();
									heldRow = null;
								}
							}}
							onclick={(event) => {
								if (selecting || event.shiftKey) onToggleSelect(row.threadId, event.shiftKey);
								else onOpen(row.threadId);
							}}
							draggable={viewport.compact || (selecting && !isSelected) ? undefined : true}
							ondragstart={(event) => event.dataTransfer?.setData('text/x-zaur-thread', row.threadId)}
							role="listitem"
						>
							<button
								type="button"
								class="z-row-open"
								tabindex={row.threadId === focusId ? 0 : -1}
								aria-label={selecting ? `Select ${rowLabel(row)}` : rowLabel(row)}
								aria-pressed={selecting ? isSelected : undefined}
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
										onToggleSelect(row.threadId, event.shiftKey);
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
	{#if selecting && toolsBelow}
		<div class="z-bulk-bottom">{@render selectionTools()}</div>
	{/if}
</section>

<style>
	.z-list {
		background: var(--z-canvas);
		--selection-height: 42px;
		--day-inset: 74px;
	}

	/* 13px above the field, 32px of field: the first day's heading starts under it. */
	/* A row (the field, then the New action), laid out by utilities at the call site: a `display` here would outrank the `max-lg:hidden` that keeps it off a phone. */
	.z-list-head {
		flex-shrink: 0;
		padding: 13px 14px 0;
	}

	/* Share the first date's line so that picking a conversation never moves the next one. */
	.z-list-tools {
		position: sticky;
		top: 0;
		z-index: calc(var(--z-splitter) + 1);
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: var(--selection-height);
		margin-bottom: calc(-1 * var(--selection-height));
		padding: 8px 14px 0 6px;
	}

	.z-list-tools.active {
		padding-right: 6px;
		background: var(--z-canvas);
	}

	.z-bulk-bottom {
		flex-shrink: 0;
		background: var(--z-surface);
		border-top: 1px solid var(--z-hairline);
		padding: 5px 8px 6px;
	}

	.z-select-control,
	.z-selection-status,
	.z-selection {
		display: flex;
		align-items: center;
		flex-shrink: 0;
		color: var(--z-ink);
		font-size: 13px;
	}

	.z-master,
	.z-clear,
	.z-select-control :global(.z-presets) {
		width: 32px;
		height: 32px;
		flex-shrink: 0;
	}

	.z-select-control :global(.z-presets) {
		width: 24px;
	}

	.z-master[aria-checked='mixed'] > .hobday-checkbox::before {
		mask: none;
		height: 2px;
		width: 9px;
		border-radius: 1px;
	}

	.z-selection-status {
		min-width: 0;
		flex: 1;
		gap: 4px;
		margin-left: 12px;
	}

	@media (min-width: 768px) {
		[data-selecting] .z-list-day {
			position: static;
		}

		[data-selecting] .first-day {
			visibility: hidden;
		}
	}

	@media (pointer: coarse), (max-width: 767px) {
		.z-row {
			-webkit-user-select: none;
			user-select: none;
		}

		.z-master,
		.z-clear,
		.z-select-control :global(.z-presets) {
			width: 44px;
			height: 44px;
		}

		.z-list-tools {
			padding-left: 0;
			padding-top: 0;
		}

		.z-selection-status {
			margin-left: 4px;
		}
	}

	@media (pointer: coarse) and (min-width: 768px) {
		.z-list {
			--selection-height: 48px;
			--day-inset: 96px;
		}
	}

	@media (max-width: 767px) {
		.z-list-tools {
			justify-content: flex-end;
			padding-right: 0;
			width: fit-content;
			margin-left: auto;
		}

		.z-select-mode {
			min-height: 44px;
			padding: 8px 14px 0;
			font-size: 14px;
			font-weight: 600;
			color: var(--z-strong);
		}

		.z-selection {
			height: 56px;
			padding: 0 6px;
			background: var(--z-surface);
			border-bottom: 1px solid var(--z-hairline);
		}

		.z-selection-status {
			flex-direction: row-reverse;
			justify-content: flex-end;
			margin: 0;
			font-size: 15px;
		}

		.z-master {
			width: auto;
			gap: 8px;
			padding-inline: 8px;
			white-space: nowrap;
			font-weight: 500;
		}
	}

	@media (min-width: 768px) and (pointer: fine) {
		@container (max-width: 390px) {
			.z-selection-status {
				margin-left: 4px;
				gap: 0;
			}

			.z-count-label {
				position: absolute;
				width: 1px;
				height: 1px;
				overflow: hidden;
				clip-path: inset(50%);
			}
		}
	}

	.placeholder {
		height: 10px;
		background: color-mix(in oklab, var(--z-ink) 13%, transparent);
		border-radius: 3px;
	}

	.z-skeleton {
		animation-delay: 150ms;
	}

	.z-skeleton .z-list-day {
		display: flex;
		height: 42px;
		align-items: center;
	}

	.z-skeleton .z-row {
		row-gap: 9px;
	}

	/* The day heading. More room above it than below: it belongs to the rows under it. */
	.z-list-day {
		position: sticky;
		top: 0;
		z-index: var(--z-splitter);
		padding: 15px 14px 7px var(--day-inset);
		min-height: var(--selection-height);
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
	/* Only rows need to clear the sticky toolbar. Padding the scrollport
	   itself scrolls the list when focus moves between toolbar buttons. */
	.z-row,
	.z-row-open {
		scroll-margin-top: var(--selection-height);
	}

	.z-row {
		-webkit-touch-callout: none;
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

		.z-row:not([data-state='selected']):has(.z-row-open:active) {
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
	}
</style>
