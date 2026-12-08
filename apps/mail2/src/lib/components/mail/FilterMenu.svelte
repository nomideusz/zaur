<script lang="ts">
	import { goto } from '$app/navigation';
	import { Menu } from '@ark-ui/svelte/menu';
	import { Portal } from '@ark-ui/svelte/portal';
	import { LIST_FILTERS, filterName, type FilterCounts, type ListFilter } from '#lib/mail/labels';
	import { labelChannel } from '#lib/mail/colors';
	import NavIcon from './NavIcon.svelte';

	/**
	 * What the list shows of the open folder: all of it, or one narrowing. One
	 * control at the head of the list (a phone's bar carries the same menu), so
	 * the sidebar names places and nothing else. A category is offered only
	 * while the folder holds mail of that kind; the rest are always there.
	 */
	interface Props {
		filter: ListFilter;
		onFilter: (value: ListFilter) => void;
		/** What each filter would show of the open folder. */
		counts: FilterCounts | undefined;
		/** The open folder's unseen count, the one the sidebar shows. */
		unseen: number;
		/** A phone's bar: a 44px button, taller items. */
		phone?: boolean;
	}

	let { filter, onFilter, counts, unseen, phone = false }: Props = $props();

	const isKind = (value: ListFilter) => value.startsWith('cat:');
	const marks = LIST_FILTERS.filter((value) => value !== 'unseen' && !isKind(value));
	const kinds = $derived(
		LIST_FILTERS.filter((value) => isKind(value) && (value === filter || (counts?.[value] ?? 0) > 0))
	);
	const on = $derived(filter !== 'all');
</script>

{#snippet item(value: ListFilter)}
	{@const picked = filter === value}
	{@const count = value === 'all' ? 0 : value === 'unseen' ? unseen : (counts?.[value] ?? 0)}
	<Menu.Item
		{value}
		onSelect={() => onFilter(picked ? 'all' : value)}
		class="z-menu-item {phone ? 'min-h-11' : ''} {picked ? '!bg-[var(--z-selected)] !font-semibold !text-[var(--z-ink)]' : ''}"
		aria-current={picked ? 'true' : undefined}
	>
		<span class="z-filter-slot" aria-hidden="true">
			{#if value === 'attachment'}
				<NavIcon name="clip" class="size-[14px] text-[var(--z-soft)]" />
			{:else if value === 'unseen'}
				<span class="z-filter-dot" style:background="var(--z-accent)"></span>
			{:else if value !== 'all'}
				<span class="z-filter-dot" style:background={labelChannel(value).stroke}></span>
			{/if}
		</span>
		<span class="min-w-0 flex-1 truncate">{filterName(value)}</span>
		{#if count > 0}
			<span class="z-filter-count">{count}</span>
		{/if}
	</Menu.Item>
{/snippet}

<Menu.Root positioning={{ placement: 'bottom-end', gutter: 6, overflowPadding: 12 }} lazyMount unmountOnExit>
	{#if phone}
		<Menu.Trigger
			class="btn-tactile h-11 min-w-11 shrink-0 px-2.5 text-[13px] font-semibold {on ? '!border-[var(--z-accent-line)] !text-[var(--z-accent-ink)]' : ''}"
			aria-label="Filter, {filterName(filter)}"
		>
			<!-- Quiet while the list is whole; once it narrows the list, it says how. -->
			{#if on}
				{filterName(filter)}
			{:else}
				<svg class="size-[18px] text-[var(--z-strong)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="M2.5 4.5h11M4.5 8h7M6.5 11.5h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
				</svg>
			{/if}
		</Menu.Trigger>
	{:else}
		<!-- The word says what the list is showing; narrowed, it stands in the ink, underlined. -->
		<Menu.Trigger
			class="inline-flex shrink-0 items-baseline gap-[5px] text-[13px] transition-colors hover:text-[var(--z-ink)] {on
				? 'font-semibold text-[var(--z-ink)]'
				: 'font-medium text-[var(--z-soft)]'}"
			aria-label="Filter, {filterName(filter)}"
		>
			<span class={on ? 'underline decoration-1 underline-offset-[0.22em]' : ''}>{filterName(filter)}</span>
			<svg class="size-[9px] translate-y-[-1px]" viewBox="0 0 10 10" fill="none" aria-hidden="true">
				<path d="M1.8 3.6L5 6.8l3.2-3.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		</Menu.Trigger>
	{/if}
	<Portal>
		<Menu.Positioner>
			<Menu.Content class="z-menu z-40 w-[214px]">
				{@render item('all')}
				{@render item('unseen')}
				<div class="z-filter-rule" role="separator"></div>
				{#each marks as value (value)}
					{@render item(value)}
				{/each}
				{#if kinds.length > 0}
					<div class="z-filter-rule" role="separator"></div>
					{#each kinds as value (value)}
						{@render item(value)}
					{/each}
				{/if}
				<div class="z-filter-rule" role="separator"></div>
				<Menu.Item value="rules" class="z-menu-item {phone ? 'min-h-11' : ''} !font-normal !text-[var(--z-muted)]" onSelect={() => goto('/settings/rules')}>
					<span class="z-filter-slot" aria-hidden="true"></span>
					<span class="min-w-0 flex-1 truncate">Rules &amp; categories</span>
				</Menu.Item>
			</Menu.Content>
		</Menu.Positioner>
	</Portal>
</Menu.Root>

<style>
	/* One slot for the mark, so every name starts on one edge, All included. */
	.z-filter-slot {
		display: grid;
		flex-shrink: 0;
		place-items: center;
		width: 14px;
		height: 14px;
	}

	.z-filter-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
	}

	.z-filter-count {
		flex-shrink: 0;
		font-family: var(--font-mono);
		font-size: 12px;
		font-weight: 400;
		font-variant-numeric: tabular-nums;
		color: var(--z-soft);
	}

	.z-filter-rule {
		height: 1px;
		margin: 4px 9px;
		background: var(--z-hairline);
	}
</style>
