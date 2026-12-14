<script lang="ts">
	import type { MailboxDTO, SharedMailboxDTO } from '#lib/mail/types';
	import { acceptsMoves } from '#lib/mail/folders';
	import NavIcon, { mailboxIcon, type NavIconName } from './NavIcon.svelte';
	import SideBrand from './SideBrand.svelte';
	import SideSections from './SideSections.svelte';

	interface Props {
		mailboxes: MailboxDTO[] | undefined;
		/** Mailboxes other people share with you, each its own group. */
		shared?: SharedMailboxDTO[];
		/** Which of those is open; null for your own. */
		activeAccount?: string | null;
		activeMailboxId: string | null;
		onSelectMailbox: (id: string, account: string | null) => void;
		/** A list row dragged onto one of your own folders (one that takes moves: `acceptsMoves`). */
		onDropThread?: (mailboxId: string, threadId: string) => void;
	}

	let {
		mailboxes,
		shared = [],
		activeAccount = null,
		activeMailboxId,
		onSelectMailbox,
		onDropThread
	}: Props = $props();

	/** What a dragged list row carries (`MailList`). */
	const THREAD = 'text/x-zaur-thread';
	let dropOn = $state<string | null>(null);

</script>

<!--
	A row of the sidebar: a glyph, a name, an unseen count in the mono. Where
	you are sits one step darker and bold; nothing else marks it. The sidebar
	names places and nothing else: what the list shows of a place (unseen,
	flagged, a category) is picked at the head of the list (`FilterMenu`).
	Colour is state: a folder takes red only while junk is waiting in it.
-->
{#snippet navRow(name: string, icon: NavIconName, on: boolean, count: number, onclick: () => void, options: { depth?: number; dropId?: string | null; alarm?: boolean } = {})}
	{@const dropId = options.dropId ?? null}
	<button
		type="button"
		class="z-nav-row {dropId && dropOn === dropId ? 'z-nav-drop' : ''}"
		style:padding-left={options.depth ? `${10 + options.depth * 14}px` : undefined}
		aria-current={on ? 'true' : undefined}
		{onclick}
		ondragover={(event) => {
			if (!dropId || !onDropThread || !event.dataTransfer?.types.includes(THREAD)) return;
			event.preventDefault();
			dropOn = dropId;
		}}
		ondragleave={(event) => {
			if (!event.currentTarget.contains(event.relatedTarget as Node | null)) dropOn = null;
		}}
		ondrop={(event) => {
			const threadId = event.dataTransfer?.getData(THREAD);
			dropOn = null;
			if (!dropId || !threadId) return;
			event.preventDefault();
			onDropThread?.(dropId, threadId);
		}}
	>
		<span class="z-nav-glyph" style:color={options.alarm ? 'var(--z-ch-discard-stroke)' : undefined}>
			<NavIcon name={icon} class="size-[19px]" />
		</span>
		<span class="min-w-0 flex-1 truncate">{name}</span>
		{#if count > 0}
			<span class="z-nav-count" style:color={options.alarm ? 'var(--z-danger)' : undefined}>
				{count}<span class="sr-only">&nbsp;unread</span>
			</span>
		{/if}
	</button>
{/snippet}

<aside class="z-side flex h-full w-full shrink-0 flex-col select-none" aria-label="Mailboxes">
	<!-- The name of the place. A phone's bar has its own. -->
	<div class="z-side-head shrink-0 pr-3 pl-4 max-md:hidden">
		<SideBrand class="max-md:hidden" />
	</div>

	<div class="min-h-0 flex-1 overflow-y-auto pr-2.5 pb-3 pl-3 max-md:pt-3">
		<ul class="flex flex-col gap-[3px]" role="list">
			{#if mailboxes}
				{#each mailboxes as mailbox (mailbox.id)}
					{@const isSelected = !activeAccount && mailbox.id === activeMailboxId}
					<li>
						{@render navRow(mailbox.name, mailboxIcon(mailbox.kind), isSelected, mailbox.unread, () => onSelectMailbox(mailbox.id, null), {
							depth: mailbox.depth,
							dropId: isSelected || !acceptsMoves(mailbox) ? null : mailbox.id,
							alarm: mailbox.kind === 'junk' && mailbox.unread > 0
						})}
					</li>
				{/each}
			{:else}
				{#each ['Inbox', 'Drafts', 'Sent', 'Archive', 'Trash'] as name (name)}
					<li class="z-skeleton h-[29px] rounded-[5px] bg-[var(--z-sunken)] max-md:h-11"></li>
				{/each}
			{/if}
		</ul>

		<!--
			A mailbox shared with you is a group of its own, under its owner's
			address: just its Inbox until you open it, then every folder you can see.
		-->
		{#each shared as box (box.id)}
			{@const open = box.id === activeAccount}
			<div class="z-seam mx-1 mt-[13px] mb-[9px]" aria-hidden="true"></div>
			<h2 class="z-caption mb-1 flex items-baseline gap-2 px-2.5" title="Shared with you by {box.name}">
				<span class="z-mono min-w-0 flex-1 truncate text-[12px]">{box.name}</span>
				<span class="shrink-0">Shared</span>
			</h2>
			<ul class="flex flex-col gap-[3px]" role="list">
				{#each open ? box.mailboxes : box.mailboxes.filter((mailbox) => mailbox.kind === 'inbox') as mailbox (mailbox.id)}
					<li>
						{@render navRow(mailbox.name, mailboxIcon(mailbox.kind), open && mailbox.id === activeMailboxId, mailbox.unread, () => onSelectMailbox(mailbox.id, box.id), {
							depth: open ? mailbox.depth : 0
						})}
					</li>
				{/each}
			</ul>
		{/each}
	</div>

	<!-- The suite's sections and the account, under the mail they sit beside. -->
	<SideSections />
</aside>

<style>
	.z-side {
		background: var(--z-canvas);
		border-right: 1px solid var(--z-hairline);
	}

</style>
