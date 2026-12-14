<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Menu } from '@ark-ui/svelte/menu';
	import { Portal } from '@ark-ui/svelte/portal';
	import { filingTargets } from '#lib/mail/folders';
	import type { MailboxDTO } from '#lib/mail/types';
	import type { BulkAction } from '../../../routes/mail.remote';
	import ActionIcon from './ActionIcon.svelte';
	import NavIcon, { mailboxIcon } from './NavIcon.svelte';

	/**
	 * A phone's reader has this one bar and nothing along the bottom: Back, then
	 * the two ways to be done with a message, then everything else in words
	 * behind the dots. It steps out of the way while you read on (`away`) and
	 * comes back when you scroll up. No reply arrow here: beside Back it points
	 * the same way. Replies are at the end of the letter, and first in the menu.
	 */
	interface Props {
		onBack: () => void;
		/** A letter is open, or on its way: there is something to act on. */
		ready: boolean;
		/** Scrolled off the top, while reading down. */
		away: boolean;
		/** The letter is under the bar, not below it. */
		over: boolean;
		mailboxes?: MailboxDTO[];
		source: MailboxDTO | null;
		unread: boolean;
		starred: boolean;
		important: boolean;
		busy?: boolean;
		/** Reply all would reach someone Reply does not. */
		several: boolean;
		onReply: (mode: 'reply' | 'replyAll' | 'forward') => void;
		onAction?: (action: BulkAction, mailboxId?: string) => void;
		/** What stands in the middle: a reply that came. */
		children?: Snippet;
	}

	let {
		onBack,
		ready,
		away,
		over,
		mailboxes = [],
		source,
		unread,
		starred,
		important,
		busy = false,
		several,
		onReply,
		onAction,
		children
	}: Props = $props();

	const { archive, junk, spam, folders } = $derived(filingTargets(mailboxes, source));
	const inTrash = $derived(source?.kind === 'trash');
	/** The menu turned to its second page, the folders. */
	let moving = $state(false);
</script>

<div class="z-reader-bar md:hidden" data-away={away ? '' : undefined} data-over={over ? '' : undefined}>
	<button type="button" class="z-icon-btn !size-11" onclick={onBack} aria-label="Back to the message list">
		<svg class="size-[18px] text-[var(--z-ink)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path d="M10 3.5L5.5 8l4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
		</svg>
	</button>
	<div class="flex min-w-0 flex-1 items-center justify-center" role="status">
		{@render children?.()}
	</div>
	{#if ready}
		{#if onAction}
			{#if archive}
				<button type="button" class="z-icon-btn !size-11" disabled={busy} aria-label="Archive" onclick={() => onAction('move', archive.id)}>
					<ActionIcon name="archive" class="size-[19px]" />
				</button>
			{/if}
			<button type="button" class="z-icon-btn !size-11" disabled={busy} aria-label={inTrash ? 'Delete forever' : 'Delete'} onclick={() => onAction('delete')}>
				<NavIcon name="trash" class="size-[19px]" />
			</button>
		{/if}
		<Menu.Root
			positioning={{ placement: 'bottom-end', gutter: 4, overflowPadding: 8 }}
			lazyMount
			unmountOnExit
			onOpenChange={({ open }) => open && (moving = false)}
		>
			<Menu.Trigger class="z-icon-btn !size-11" aria-label="More actions">
				<svg class="size-[18px]" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
					<circle cx="3" cy="8" r="1.3" /><circle cx="8" cy="8" r="1.3" /><circle cx="13" cy="8" r="1.3" />
				</svg>
			</Menu.Trigger>
			<Portal>
				<Menu.Positioner>
					<Menu.Content class="z-menu z-40 max-h-[var(--available-height)] w-60 overflow-y-auto overscroll-contain [&_.z-menu-item]:min-h-11 [&_.z-menu-item]:gap-3 [&_.z-menu-item]:text-[15px]">
						{#if moving}
							<div class="z-menu-caption">Move to</div>
							{#each folders as box (box.id)}
								<Menu.Item value={box.id} class="z-menu-item" onSelect={() => onAction?.('move', box.id)}>
									<NavIcon name={mailboxIcon(box.kind)} class="size-[18px] text-[var(--z-muted)]" />
									<span class="truncate">{box.name}</span>
								</Menu.Item>
							{/each}
						{:else}
							<Menu.Item value="reply" class="z-menu-item" onSelect={() => onReply('reply')}>
								<NavIcon name="reply" class="size-[18px] text-[var(--z-muted)]" /> Reply
							</Menu.Item>
							{#if several}
								<Menu.Item value="reply-all" class="z-menu-item" onSelect={() => onReply('replyAll')}>
									<NavIcon name="reply-all" class="size-[18px] text-[var(--z-muted)]" /> Reply all
								</Menu.Item>
							{/if}
							<Menu.Item value="forward" class="z-menu-item" onSelect={() => onReply('forward')}>
								<NavIcon name="forward" class="size-[18px] text-[var(--z-muted)]" /> Forward
							</Menu.Item>
							{#if onAction}
								<div class="my-1 h-px bg-[var(--z-hairline)]" aria-hidden="true"></div>
								<Menu.Item value="unread" class="z-menu-item" disabled={busy} onSelect={() => onAction(unread ? 'read' : 'unread')}>
									<ActionIcon name={unread ? 'mail-open' : 'mail'} class="size-[18px] text-[var(--z-muted)]" />
									{unread ? 'Mark read' : 'Mark unread'}
								</Menu.Item>
								<Menu.Item value="flag" class="z-menu-item" disabled={busy} onSelect={() => onAction(starred ? 'unstar' : 'star')}>
									<ActionIcon name={starred ? 'flag-filled' : 'flag'} class="size-[18px] {starred ? 'text-[var(--z-ch-flagged-stroke)]' : 'text-[var(--z-muted)]'}" />
									{starred ? 'Remove flag' : 'Flag'}
								</Menu.Item>
								<Menu.Item value="important" class="z-menu-item" disabled={busy} onSelect={() => onAction(important ? 'unimportant' : 'important')}>
									{#if important}
										<NavIcon name="important" class="size-[18px] text-[var(--z-ch-needs-stroke)]" />
									{:else}
										<ActionIcon name="important" class="size-[18px] text-[var(--z-muted)]" />
									{/if}
									{important ? 'Not important' : 'Mark important'}
								</Menu.Item>
								{#if folders.length}
									<!-- The same menu turns to the folders: a second one beside it has no room on a phone. -->
									<Menu.Item value="move" class="z-menu-item" disabled={busy} closeOnSelect={false} onSelect={() => (moving = true)}>
										<NavIcon name="folder" class="size-[18px] text-[var(--z-muted)]" /> Move to…
									</Menu.Item>
								{/if}
								{#if spam}
									<Menu.Item value="spam" class="z-menu-item" disabled={busy} onSelect={() => onAction('move', spam.id)}>
										<ActionIcon name={junk ? 'not-spam' : 'spam'} class="size-[18px] text-[var(--z-muted)]" />
										{junk ? 'Not spam' : 'Mark as spam'}
									</Menu.Item>
								{/if}
							{/if}
						{/if}
					</Menu.Content>
				</Menu.Positioner>
			</Portal>
		</Menu.Root>
	{/if}
</div>

<style>
	/* Over the letter, which starts below it: sliding away moves no text. */
	.z-reader-bar {
		position: absolute;
		inset: 0 0 auto;
		z-index: 10;
		display: flex;
		align-items: center;
		height: 52px;
		padding: 0 6px;
		border-bottom: 1px solid transparent;
		background: var(--z-surface);
	}

	/* The seam is there only when there is text passing under it. */
	.z-reader-bar[data-over] {
		border-color: var(--z-hairline);
	}

	.z-reader-bar[data-away]:not(:has(:focus-visible)) {
		transform: translateY(-100%);
	}

	@media (prefers-reduced-motion: no-preference) {
		.z-reader-bar {
			transition: transform 200ms var(--z-ease-out);
		}
	}
</style>
