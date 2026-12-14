<script lang="ts">
	import { untrack } from 'svelte';
	import { online } from 'svelte/reactivity/window';
	import { Menu } from '@ark-ui/svelte/menu';
	import { Portal } from '@ark-ui/svelte/portal';
	import { renderMessageBody } from '#lib/email/html';
	import { theme } from '#lib/theme.svelte.ts';
	import type { MessageAttachment, MessageDetail } from '@zaur/mail-core';
	import type { MailboxDTO } from '#lib/mail/types';
	import { prefs, setPref } from '#lib/settings.svelte.ts';
	import EmailHtmlFrame from './EmailHtmlFrame.svelte';
	import { attachmentUrl, formatBytes, formatReaderTime, previewKind } from '#lib/mail/rows';
	import { acceptsMoves } from '#lib/mail/folders';
	import AttachmentPreview from './AttachmentPreview.svelte';
	import NavIcon, { mailboxIcon } from './NavIcon.svelte';
	import { backLayer } from '#lib/back-layer.svelte.ts';
	import type { BulkAction } from '../../../routes/mail.remote';

	interface Props {
		/** The page hides this pane on a phone until a thread is open. */
		class?: string;
		messages: MessageDetail[] | undefined;
		loading: boolean;
		error: unknown;
		onRetry: () => void;
		onShowKeys: () => void;
		/** Every draft opens where a new message does, so no button rect travels with it. */
		onCompose: (mode: 'reply' | 'replyAll' | 'forward', message: MessageDetail) => void;
		/** Phone only: the reader is a screen there, so it needs a way back. */
		onBack?: () => void;
		/** The same four actions a row runs, on the thread being read. */
		onAction?: (action: BulkAction, mailboxId?: string) => void;
		/** How the thread stands in the list, so the toolbar can flip its icons. */
		threadState?: { starred: boolean; unread: boolean; important: boolean } | null;
		/** The folder the thread was opened from — it decides the channel for junk, trash, sent. */
		mailboxKind?: string | null;
		/** Archive is the one move worth a button — absent inside Archive itself. */
		archiveTarget?: { id: string } | null;
		/** Every folder: the menu's "Move to" list, and where spam goes. */
		mailboxes?: MailboxDTO[];
		/** The folder being read — it is not a destination for itself. */
		currentMailboxId?: string | null;
		/** In Trash, delete destroys; the bin says so by being red at rest. */
		inTrash?: boolean;
		/** In Scheduled: stop the send and take the message back as a draft. */
		onCancelSend?: (message: MessageDetail) => void;
		/** Set when the thread is in a mailbox someone shares with you. */
		shared?: { id: string; name: string } | null;
		/** Your own addresses, lower-cased: the address line calls them "me". */
		myEmails?: ReadonlySet<string>;
		/** Replies that have come to this conversation and are not on screen yet. */
		arrived?: { count: number; from: string | null } | null;
		/** Asked to show them: the page reloads the thread, and may hand back the promise of it. */
		onShowArrived?: () => unknown;
	}

	let {
		class: className = '',
		messages,
		loading,
		error,
		onRetry,
		onShowKeys,
		onCompose,
		onBack,
		onAction,
		threadState = null,
		mailboxKind = null,
		archiveTarget = null,
		mailboxes,
		currentMailboxId = null,
		inTrash = false,
		onCancelSend,
		shared = null,
		myEmails,
		arrived = null,
		onShowArrived
	}: Props = $props();

	let earlierExpanded = $state(false);
	/** The sender card's address line, opened into the full To / Cc / Bcc. */
	let recipientsOpen = $state(false);

	// Derived, so a refetch of the same thread (new array, same id) resets nothing.
	const threadId = $derived(messages?.[0]?.threadId);

	$effect(() => {
		// Reset the collapse when a different thread loads.
		void threadId;
		earlierExpanded = false;
		recipientsOpen = false;
		// Through the layer, so a preview's history entry never outlives the preview.
		untrack(closePreview);
	});

	/**
	 * A letter takes the pane: it settles in, quickly, so stepping through the
	 * list with j and k reads as one sheet replacing another and not as text
	 * changing under the eye. With motion reduced only a short fade is kept.
	 * (An attachment runs again when what it reads changes: the thread.)
	 */
	function settle(node: HTMLElement) {
		if (!threadId) return;
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		node.animate(
			still ? [{ opacity: 0.4 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
			{ duration: still ? 90 : 160, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
		);
	}

	const latest = $derived(messages && messages.length > 0 ? messages[messages.length - 1] : undefined);
	const earlier = $derived(messages && messages.length > 1 ? messages.slice(0, -1) : []);

	/**
	 * Remote images stay off until asked for, message by message, unless the
	 * account says always: a tracking pixel is a remote image. Keyed by message
	 * id rather than reset in an effect, so the next message never renders once
	 * with the last one's yes.
	 */
	let imagesFor = $state<string | null>(null);
	const showImages = $derived(prefs.showRemoteImages || (!!latest && imagesFor === latest.id));

	const rendered = $derived.by(() => {
		if (!latest) return undefined;
		const result = renderMessageBody({
			bodyHtml: latest.bodyHtml,
			bodyText: latest.bodyText,
			allowExternal: showImages,
			darkMode: theme.dark,
			// Its quote is the earlier messages again, and those are one tap above.
			foldQuotes: earlier.length > 0
		});
		return { ...result, attachments: latest.attachments };
	});

	/**
	 * The history, whole: each earlier message as it was sent, its own quote
	 * folded — that quote is the messages above it. Only worked out once asked for.
	 */
	const history = $derived(
		earlierExpanded
			? earlier.map((message) => ({
					message,
					...renderMessageBody({
						bodyHtml: message.bodyHtml,
						bodyText: message.bodyText,
						allowExternal: showImages,
						darkMode: theme.dark,
						foldQuotes: true
					})
				}))
			: []
	);
	const blockedExternal = $derived(
		!!rendered?.blockedExternal || history.some((item) => item.blockedExternal)
	);

	/**
	 * The replies that came, said only while a letter is up: a phone's back row
	 * outlives the message, and has nothing to say over a skeleton or an error.
	 */
	const notice = $derived(!error && latest && rendered && onShowArrived ? arrived : null);
	/** From the click until the reload settles: a second click would only ask again. */
	let showing = $state(false);

	/**
	 * The replies that came are asked for, and once they are in the newest of
	 * them is the letter, so it is read from its start. The scroller is looked
	 * for from the reader, since on a phone the notice stands outside it, and
	 * before the wait: by the end of it the notice, and this button, are gone.
	 */
	async function showArrived(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		const scroller = event.currentTarget.closest('.z-reader')?.querySelector('.z-letter');
		showing = true;
		try {
			await onShowArrived?.();
		} catch {
			// A reload that failed is the page's to say (`error`); the letter stays where it was.
			return;
		} finally {
			showing = false;
		}
		scroller?.scrollTo({ top: 0 });
	}

	/**
	 * What the preview can open, in the order the chips show them; the rest
	 * download. The whole thread's, so it pages from an old attachment to a new one.
	 */
	const previewable = $derived(
		(messages ?? []).flatMap((message) => message.attachments).filter((item) => previewKind(item))
	);
	let previewAt = $state<number | null>(null);
	/**
	 * The preview fills a phone's screen, so there it is a history entry of its
	 * own: Back closes the preview and leaves the message under it open.
	 */
	const previewLayer = backLayer('attachment-preview');

	function openPreview(at: number) {
		previewAt = at;
		previewLayer.show();
	}

	/**
	 * Reached more than once per close — the button, then the dialog's own
	 * `close` as it unmounts — and a second `hide()` before the first has landed
	 * would go back twice, out of the message. Hence the guard.
	 */
	function closePreview() {
		if (previewAt === null) return;
		previewAt = null;
		previewLayer.hide();
	}

	const MAX_THUMB_BYTES = 5 * 1024 * 1024;

	const starred = $derived(threadState?.starred ?? false);
	const unread = $derived(threadState?.unread ?? false);
	const important = $derived(threadState?.important ?? latest?.important ?? false);

	/** Who it went to, in a few words beside the sender's address. Bcc only ever comes back on mail you sent. */
	function recipientsLabel(message: MessageDetail): string {
		const everyone = [...message.to, ...message.cc, ...message.bcc];
		if (everyone.length === 0) return 'no recipients';
		const notSender = (person: { email: string }) => person.email.toLowerCase() !== message.from.email.toLowerCase();
		const open = [...message.to, ...message.cc].filter(notSender);
		const others = [...open, ...message.bcc.filter(notSender)];
		// You are "me" wherever you appear, and named first: "to me, +3", as a note to yourself is "to me".
		const isMe = (person: { email: string }) => myEmails?.has(person.email.toLowerCase()) ?? false;
		const named = (person: { name: string; email: string }) => (isMe(person) ? 'me' : person.name || person.email);
		// Sent to nobody but its sender: a note to yourself, or a list that writes to itself.
		if (others.length === 0) return `to ${myEmails ? named(message.from) : 'me'}`;
		// A Bcc-only message names its first hidden recipient as one.
		const shown = open.length > 0 ? open : others;
		const rest = others.length - 1;
		return `${open.length > 0 ? 'to' : 'bcc'} ${named(shown.find(isMe) ?? shown[0]!)}${rest > 0 ? `, +${rest}` : ''}`;
	}

	/** The same people in full, one row per header that has anyone in it. */
	const recipientRows = $derived(
		latest
			? (
					[
						['From', [latest.from]],
						// Where a reply goes, when that is not who wrote it.
						['Reply to', latest.replyTo ?? []],
						['To', latest.to],
						['Cc', latest.cc],
						['Bcc', latest.bcc]
					] as const
				).filter(([, people]) => people.length > 0)
			: []
	);

	/**
	 * Spam is a move, like Archive: Stalwart learns from the folder a message
	 * ends up in. Inside Junk the same button means the opposite and files it back
	 * to the inbox, which is the one way out of that folder worth a button.
	 */
	const inJunk = $derived(mailboxKind === 'junk');
	const spamTarget = $derived(
		(mailboxes ?? []).find((box) => box.kind === (inJunk ? 'inbox' : 'junk')) ?? null
	);
	/**
	 * Everywhere else this thread could go. A folder is not a destination for
	 * itself, and neither is one that already has a control of its own: Junk is
	 * the shield, Trash is the bin, and received mail does not go to Drafts or
	 * Sent, nor to Scheduled — nothing filed there is sent. Archive is listed here rather than twice — it is a move like any
	 * other, it just also earns a button where the pane is wide enough.
	 */
	const moveTargets = $derived(
		(mailboxes ?? []).filter(
			(box) =>
				box.id !== currentMailboxId &&
				box.id !== spamTarget?.id &&
				acceptsMoves(box) &&
				!MOVE_EXCLUDED.has(box.kind)
		)
	);

	/** On top of what no move may go into (`acceptsMoves`). */
	const MOVE_EXCLUDED = new Set(['sent', 'trash', 'junk']);

</script>

<section
	class="z-reader @container flex h-full min-h-0 flex-col select-none {className}"
	aria-label="Message reader"
>
	<!--
		A phone's way back. The reader is a screen there, and the shell's bar steps
		out while a thread is open (see `+page.svelte`), so this row is the only
		chrome above the letter, and it outlives the message: loading, an error
		and an empty thread still need a way out. A desk has no bar at all: what
		can be done with a message stands under it.
	-->
	{#if onBack}
		<div class="relative flex h-[52px] shrink-0 items-center border-b border-[var(--z-hairline)] px-1.5 md:hidden">
			<button type="button" class="z-icon-btn !size-11" onclick={onBack} aria-label="Back to the message list">
				<svg class="size-[18px] text-[var(--z-ink)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="M10 3.5L5.5 8l4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
				</svg>
			</button>
			<!--
				A reply that came is said here on a phone: the row holds nothing else,
				and over the letter the notice would cover the sender's name. It lies
				over the row, in the middle, 56px in from each end: clear of the back
				button on the narrowest screen, and the row is as it was without it.
			-->
			<div class="pointer-events-none absolute inset-x-14 inset-y-0 flex items-center justify-center" role="status">
				{@render arrivedPill()}
			</div>
		</div>
	{/if}

	{#if error}
		<div class="z-reader-state" role="alert">
			<p class="z-reader-state-title">Couldn't load the conversation</p>
			<p>{online.current === false ? "You're offline." : "The mail server couldn't be reached."}</p>
			<button type="button" class="btn-tactile mt-3 !h-8 max-md:!h-11" onclick={onRetry}>Retry</button>
		</div>
	{:else if loading && !messages}
		<div class="z-skeleton flex flex-1 flex-col px-6 pt-6 @max-md:px-4" aria-hidden="true">
			<div class="h-4 w-40 rounded-[2px] bg-[var(--z-sunken)]"></div>
			<div class="mt-3 h-3 w-52 rounded-[2px] bg-[var(--z-sunken)]"></div>
			<div class="mt-6 h-6 w-2/3 rounded-[2px] bg-[var(--z-sunken)]"></div>
			<div class="mt-5 h-px bg-[var(--z-hairline)]"></div>
			<div class="mt-7 max-w-[30em] space-y-3.5">
				<div class="h-3 w-full rounded-[2px] bg-[var(--z-sunken)]"></div>
				<div class="h-3 w-5/6 rounded-[2px] bg-[var(--z-sunken)]"></div>
				<div class="h-3 w-4/6 rounded-[2px] bg-[var(--z-sunken)]"></div>
			</div>
		</div>
	{:else if messages && messages.length === 0}
		<div class="z-reader-state">
			<p>This conversation has no messages.</p>
		</div>
	{:else if latest && rendered}
		<!--
			The message as a letter: who wrote it at the top left, when at the top
			right in the mono, the subject as the one large line, a seam, and the
			text at a letter's measure in the middle of the panel. No header box, no
			field labels, nothing over it.
		-->
		<div class="z-letter min-h-0 flex-1 overflow-x-hidden overflow-y-auto select-text overscroll-contain" {@attach settle}>
			<!--
				A reply that came is said here on a desk; a phone says it in its back
				row. The row has no height and is here before the notice, so nothing
				in the letter moves when the notice comes or goes, and a screen reader
				hears it put in.
			-->
			{#if !onBack}
				<div class="z-letter-arrived" role="status">
					{@render arrivedPill()}
				</div>
			{/if}

			<header class="z-letter-head">
				<div class="flex items-start justify-between gap-4">
					<div class="min-w-0">
						<p class="z-letter-name">{latest.from.name || latest.from.email}</p>
						<!-- The address line is the way into everyone the message went to: it
						     opens the full From / To / Cc under it. The ::before grows the target. -->
						<button
							type="button"
							class="z-letter-address before:absolute before:-inset-x-1.5 before:-inset-y-2 before:content-['']"
							aria-expanded={recipientsOpen}
							aria-controls="reader-recipients"
							title={recipientsOpen ? 'Hide recipients' : 'Show all recipients'}
							onclick={() => (recipientsOpen = !recipientsOpen)}
						>
							<!-- Two spans: a long sender address gives way first, and who it was sent to stays readable on a phone. -->
							<span class="min-w-[4ch] truncate">{latest.from.email}</span>
							<span class="shrink-0 text-[var(--z-soft)]">{recipientsLabel(latest)}</span>
						</button>
					</div>
					<!-- The one number you look up mid-read. What the message carries (important, flagged) is its row's to say, and the More menu's to change. -->
					<div class="flex shrink-0 items-center gap-2 pt-[7px]">
						<time class="z-mono text-[13px] whitespace-nowrap text-[var(--z-ink)] @max-md:text-[13px]" datetime={latest.receivedAt}>
							{formatReaderTime(latest.receivedAt)}
						</time>
					</div>
				</div>

				{#if recipientsOpen}
					<dl id="reader-recipients" class="z-letter-people">
						{#each recipientRows as [label, people] (label)}
							<dt>{label}</dt>
							<dd class="min-w-0">
								{#each people as person, at (at)}
									<div class="[overflow-wrap:anywhere]">
										<!-- A bare address comes through with itself for a name. -->
										{#if person.name && person.name !== person.email}<span class="font-semibold text-[var(--z-ink)]">{person.name}</span>{/if}
										<span class="z-mono text-[13px]">{person.email}</span>
									</div>
								{/each}
							</dd>
						{/each}
					</dl>
				{/if}

				<!-- A subject can be one long word (a URL, a ticket id): it breaks
				     rather than widening the column it heads. -->
				<h1 class="z-letter-subject">{latest.subject || '(no subject)'}</h1>
			</header>

			<div class="z-letter-body">
				<!--
					What came before comes before: the earlier messages sit above the
					latest one's text, oldest first, so the thread reads top to bottom in
					the order it was written. Shut, they are one line between seams.
				-->
				{#if earlier.length > 0 && !earlierExpanded}
					<button type="button" class="z-letter-fold" onclick={() => (earlierExpanded = true)}>
						<span><span class="z-mono">{earlier.length}</span> earlier {earlier.length === 1 ? 'message' : 'messages'}</span>
						<span class="text-[var(--z-soft)]">Show</span>
					</button>
				{/if}

				{#if earlierExpanded}
					<div class="z-letter-history">
						{#each history as item (item.message.id)}
							{@const message = item.message}
							<article class="z-letter-earlier">
								<div class="flex items-baseline justify-between gap-3">
									<span class="truncate text-[15px] font-semibold text-[var(--z-ink)]">{message.from.name || message.from.email}</span>
									<span class="flex shrink-0 items-center gap-2">
										<time class="z-mono text-[12.5px] text-[var(--z-muted)]" datetime={message.receivedAt}>
											{formatReaderTime(message.receivedAt)}
										</time>
										<!-- Answering an earlier message quotes that one, not the latest. -->
										<Menu.Root positioning={{ placement: 'bottom-end', gutter: 6, overflowPadding: 12 }} lazyMount unmountOnExit>
											<Menu.Trigger class="z-icon-btn !size-6 max-md:!size-10" aria-label="Reply to this message" title="Reply to this message">
												<NavIcon name="reply" class="size-[14px]" />
											</Menu.Trigger>
											<Portal>
												<Menu.Positioner>
													<Menu.Content class="z-menu z-40 w-44">
														<Menu.Item value="reply" class="z-menu-item" onSelect={() => onCompose('reply', message)}>Reply</Menu.Item>
														<Menu.Item value="reply-all" class="z-menu-item" onSelect={() => onCompose('replyAll', message)}>Reply all</Menu.Item>
														<Menu.Item value="forward" class="z-menu-item" onSelect={() => onCompose('forward', message)}>Forward</Menu.Item>
													</Menu.Content>
												</Menu.Positioner>
											</Portal>
										</Menu.Root>
									</span>
								</div>
								<div class="z-letter-text mt-1.5 !text-[15px] !leading-[22px] text-[var(--z-strong)]">
									<EmailHtmlFrame html={item.html} plain={!item.isHtml} remote={showImages} lightSurface={item.lightSurface} />
								</div>
								{#if message.attachments.length > 0}
									<div class="mt-3">{@render chips(message.attachments)}</div>
								{/if}
							</article>
						{/each}
						<button type="button" class="z-letter-fold" onclick={() => (earlierExpanded = false)}>
							<span>Latest message</span>
							<span class="text-[var(--z-soft)]">Hide earlier</span>
						</button>
					</div>
				{/if}

				{#if mailboxKind === 'scheduled' && onCancelSend}
					<div class="z-letter-note">
						<span class="min-w-0 flex-1">Waiting to be sent. Cancel to take it back as a draft.</span>
						<button type="button" class="btn-tactile !h-7 shrink-0 !px-2.5" onclick={() => onCancelSend(latest)}>Cancel send</button>
					</div>
				{/if}

				{#if shared}
					<p class="z-letter-note">
						<span>In <span class="font-semibold text-[var(--z-ink)]">{shared.name}</span>, shared with you. Replies go from your own address.</span>
					</p>
				{/if}

				{#if blockedExternal && !showImages}
					<!-- The sentence asks for a readable measure; where the pane cannot
					     give it that beside the buttons, they wrap under it. -->
					<div class="z-letter-note flex-wrap justify-end gap-y-1.5">
						<span class="min-w-0 flex-1 basis-52">Remote images are hidden, so the sender can't see that you opened this.</span>
						<span class="flex shrink-0 items-center gap-1.5">
							<button type="button" class="z-text-btn pointer-coarse:!h-11" onclick={() => setPref('showRemoteImages', true)}>Always show</button>
							<button type="button" class="btn-tactile !h-7 !px-2.5 pointer-coarse:!h-11 pointer-coarse:!px-3.5" onclick={() => (imagesFor = latest.id)}>Show images</button>
						</span>
					</div>
				{/if}

				<div class="z-letter-text">
					<EmailHtmlFrame html={rendered.html} plain={!rendered.isHtml} remote={showImages} lightSurface={rendered.lightSurface} />
				</div>

				{#if rendered.attachments.length > 0}
					<div class="mt-[21px]" role="group" aria-label="Attachments">
						{@render chips(rendered.attachments)}
					</div>
				{/if}
			</div>

			<!--
				What can be done with the letter stands under it, after a seam, where
				the reading ends: Reply at the left edge the text hangs from, the rest
				behind More, and Delete alone at the far end with nothing beside it.
				The row keeps to the foot of the panel while a long message scrolls.
			-->
			<div class="z-letter-acts" role="group" aria-label="Message actions">
				<button type="button" class="btn-tactile btn-primary z-letter-act" title="Reply (r)" onclick={() => latest && onCompose('reply', latest)}>
					<NavIcon name="reply" class="size-5" />
					<span>Reply</span>
				</button>
				<!-- The folder list has no upper bound, so the menu is as tall as the
				     room it has and scrolls inside itself. -->
				<Menu.Root positioning={{ placement: 'top-start', gutter: 8, overflowPadding: 12 }} lazyMount unmountOnExit>
					<Menu.Trigger class="z-text-btn z-letter-more" aria-label="More message actions">More</Menu.Trigger>
					<Portal>
						<Menu.Positioner>
							<Menu.Content class="z-menu z-40 max-h-[var(--available-height)] w-56 overflow-y-auto overscroll-contain max-md:[&_.z-menu-item]:min-h-11">
								<Menu.Item value="reply-all" class="z-menu-item" onSelect={() => latest && onCompose('replyAll', latest)}>Reply all</Menu.Item>
								<Menu.Item value="forward" class="z-menu-item" onSelect={() => latest && onCompose('forward', latest)}>Forward</Menu.Item>

								{#if onAction}
									<div class="my-1 h-px bg-[var(--z-hairline)]" aria-hidden="true"></div>
									<Menu.Item value="flag" class="z-menu-item" onSelect={() => onAction(starred ? 'unstar' : 'star')}>
										{starred ? 'Remove flag' : 'Flag'}
									</Menu.Item>
									<Menu.Item value="important" class="z-menu-item" onSelect={() => onAction(important ? 'unimportant' : 'important')}>
										{important ? 'Not important' : 'Mark important'}
									</Menu.Item>
									<Menu.Item value="seen" class="z-menu-item" onSelect={() => onAction(unread ? 'read' : 'unread')}>
										{unread ? 'Mark read' : 'Mark unread'}
									</Menu.Item>
									{#if archiveTarget}
										<Menu.Item value="archive" class="z-menu-item" onSelect={() => onAction('move', archiveTarget.id)}>Archive</Menu.Item>
									{/if}
									{#if spamTarget}
										<Menu.Item value="spam" class="z-menu-item" onSelect={() => onAction('move', spamTarget.id)}>
											{inJunk ? 'Not spam' : 'Mark as spam'}
										</Menu.Item>
									{/if}

									{#if moveTargets.filter((box) => box.id !== archiveTarget?.id).length > 0}
										<div class="my-1 h-px bg-[var(--z-hairline)]" aria-hidden="true"></div>
										<div class="z-menu-caption">Move to</div>
										{#each moveTargets.filter((box) => box.id !== archiveTarget?.id) as mailbox (mailbox.id)}
											<Menu.Item value="move:{mailbox.id}" class="z-menu-item" onSelect={() => onAction('move', mailbox.id)}>
												<NavIcon name={mailboxIcon(mailbox.kind)} class="size-[15px] text-[var(--z-muted)]" />
												<span class="truncate">{mailbox.name}</span>
											</Menu.Item>
										{/each}
									{/if}
								{/if}
							</Menu.Content>
						</Menu.Positioner>
					</Portal>
				</Menu.Root>

				{#if onAction}
					<button
						type="button"
						class="btn-tactile btn-danger z-letter-act ml-auto"
						title={inTrash ? 'Delete forever (#)' : 'Delete (#)'}
						onclick={() => onAction('delete')}
					>
						<NavIcon name="trash" class="size-[17px]" />
						<span>{inTrash ? 'Delete forever' : 'Delete'}</span>
					</button>
				{/if}
			</div>
		</div>

		{#if previewLayer.open && previewAt !== null && previewable.length > 0}
			<AttachmentPreview items={previewable} account={shared?.id} bind:index={previewAt} onClose={closePreview} />
		{/if}
	{:else}
		<div class="z-reader-state max-md:hidden">
			<p class="z-reader-state-title">Choose a conversation</p>
			<div class="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] pointer-coarse:hidden">
				<span class="flex items-center gap-1"><kbd class="z-kbd">j</kbd><kbd class="z-kbd">k</kbd> Move</span>
				<span class="flex items-center gap-1.5"><kbd class="z-kbd">↵</kbd> Open</span>
				<button
					type="button"
					class="flex items-center gap-1.5 hover:text-[var(--z-ink)]"
					aria-label="Keyboard shortcuts"
					aria-haspopup="dialog"
					onclick={onShowKeys}
				>
					<kbd class="z-kbd">?</kbd> <span class="underline underline-offset-3">Shortcuts</span>
				</button>
			</div>
		</div>
	{/if}
</section>

<!--
	A reply that came while this was open: said, and loaded when asked for. One
	button for the two places it can stand. In a phone's back row the ::before
	grows the target to 40px.
-->
{#snippet arrivedPill()}
	{#if notice}
		<button
			type="button"
			class="z-letter-arrived-pill max-md:before:absolute max-md:before:inset-x-0 max-md:before:-inset-y-1.5 max-md:before:content-['']"
			disabled={showing}
			aria-busy={showing}
			onclick={showArrived}
		>
			<span class="truncate">
				{#if notice.count > 1}
					<span class="z-mono">{notice.count}</span> new replies
				{:else if notice.from}
					New reply from {notice.from}
				{:else}
					New reply
				{/if}
			</span>
			<span class="z-letter-arrived-show">Show</span>
		</button>
	{/if}
{/snippet}

{#snippet chips(attachments: MessageAttachment[])}
	<div class="flex flex-wrap gap-2.5">
		<!-- Keyed by position: the same file attached twice is one blobId on a content-addressed store. -->
		{#each attachments as attachment, position (position)}
			{@const url = attachmentUrl(attachment.blobId, attachment.name, attachment.type, shared?.id)}
			{@const at = previewable.indexOf(attachment)}
			{#snippet chip()}
				<!-- An image is its own mark, up to a size worth fetching for a thumbnail. -->
				{#if previewKind(attachment) === 'image' && attachment.size <= MAX_THUMB_BYTES}
					<img src={url} alt="" loading="lazy" class="size-7 shrink-0 rounded-[3px] border border-[var(--z-line)] object-cover" />
				{:else}
					<NavIcon name="clip" class="size-[19px] text-[var(--z-muted)]" />
				{/if}
				<span class="z-mono flex min-w-0 flex-col text-left">
					<span class="truncate text-[13.5px] text-[var(--z-ink)]">{attachment.name}</span>
					<span class="text-[12.5px] text-[var(--z-muted)]">{formatBytes(attachment.size)}</span>
				</span>
			{/snippet}
			{#if at >= 0}
				<button type="button" class="z-letter-file" title="Open {attachment.name}" onclick={() => openPreview(at)}>
					{@render chip()}
				</button>
			{:else}
				<a href={url} download={attachment.name} class="z-letter-file" title="Download {attachment.name}">
					{@render chip()}
				</a>
			{/if}
		{/each}
	</div>
{/snippet}

<style>
	/* One step lighter than the ground the list is on: the panel the open row opened into. */
	.z-reader {
		background: var(--z-surface);
	}

	.z-letter {
		display: flex;
		flex-direction: column;
		padding: 0 22px 0 25px;
	}

	/*
	 * The letter is a column, not the panel's width, and it stands in the
	 * middle of the panel: on a wide screen the date stays over the text it
	 * dates, Delete stays within reach of Reply, and the room left over falls
	 * evenly on both sides instead of piling up on the right. A panel narrower
	 * than the column is simply filled.
	 */
	.z-letter > * {
		width: 100%;
		max-width: var(--z-letter-width);
		margin-inline: auto;
	}

	/*
	 * A panel with room to spare gives the letter one step more: a wider
	 * measure and the column that goes with it. One step, not a fluid width, so
	 * a line never grows past what reads well.
	 */
	@container (min-width: 800px) {
		.z-letter,
		.z-reader-state {
			--z-measure: var(--z-measure-wide);
			--z-letter-width: var(--z-letter-width-wide);
		}
	}

	/*
	 * A reply that came while the letter was open, on a desk. A row with no
	 * height at the head of the scroller, stuck 10px under its top edge, and the
	 * notice hangs from it: the letter is laid out as if it were not there, and
	 * it stays in view however far the letter is scrolled. (A phone has it in
	 * the back row, over nothing.)
	 */
	.z-letter-arrived {
		position: sticky;
		top: 10px;
		z-index: 5;
		display: flex;
		flex-shrink: 0;
		align-items: flex-start;
		justify-content: center;
		height: 0;
	}

	/*
	 * One button. The name gives way before the count or "Show" does. It floats
	 * the way a menu does: the panel's own ground, the darker edge, and the
	 * menu's shadow, which is none while nothing in the app casts one.
	 */
	.z-letter-arrived-pill {
		position: relative;
		display: flex;
		align-items: center;
		gap: 8px;
		max-width: min(100%, 26em);
		height: 28px;
		padding: 0 10px;
		border: 1px solid var(--z-float-edge);
		border-radius: 7px;
		background: var(--z-surface);
		box-shadow: var(--z-shadow-menu);
		font-size: 12.5px;
		color: var(--z-muted);
		white-space: nowrap;
		/* The back row's holder lets taps through to the row; the notice takes its own. */
		pointer-events: auto;
		transition: background-color 120ms ease;
	}

	.z-letter-arrived-pill:hover:not(:disabled) {
		background: color-mix(in oklab, var(--z-ink) 4%, var(--z-surface));
	}

	.z-letter-arrived-show {
		flex-shrink: 0;
		font-weight: 600;
		color: var(--z-ink);
	}

	.z-letter-arrived-pill:hover:not(:disabled) .z-letter-arrived-show {
		text-decoration: underline;
		text-underline-offset: 0.18em;
	}

	/* It arrives as a menu does (the keyframes are the menu's, in the shared sheet): a short rise, or only a fade with motion reduced. */
	@media (prefers-reduced-motion: no-preference) {
		.z-letter-arrived-pill {
			animation: z-menu-in 120ms var(--z-ease-out);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.z-letter-arrived-pill {
			animation: z-fade-in 80ms linear;
		}
	}

	.z-letter-head {
		padding: 16px 0 15px;
		border-bottom: 1px solid var(--z-hairline);
	}

	.z-letter-name {
		overflow: hidden;
		font-size: 20px;
		font-weight: 700;
		line-height: 28px;
		color: var(--z-ink);
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.z-letter-address {
		position: relative;
		display: flex;
		align-items: baseline;
		gap: 8px;
		max-width: 100%;
		margin-top: 1px;
		border-radius: 3px;
		font-size: 15px;
		line-height: 22px;
		color: var(--z-ink);
		text-align: left;
	}

	.z-letter-people {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 5px 14px;
		margin-top: 10px;
		padding: 10px 0 2px;
		border-top: 1px solid var(--z-hairline);
		font-size: 14px;
		line-height: 1.45;
		color: var(--z-muted);
	}

	.z-letter-subject {
		max-width: 26em;
		margin-top: 9px;
		font-size: 26px;
		font-weight: 700;
		line-height: 1.2;
		letter-spacing: -0.005em;
		overflow-wrap: anywhere;
		text-wrap: balance;
		color: var(--z-ink);
	}

	.z-letter-body {
		padding: 16px 0 26px;
	}

	/*
	 * The text. 17px Source Sans 3 (which the page's size-adjust reads at a
	 * little under 20) on a 25px line, held to the letter's measure however
	 * wide the panel is.
	 */
	.z-letter-text {
		max-width: var(--z-measure);
		font-size: 17px;
		line-height: 25px;
		color: var(--z-body);
	}

	/* A mail with a layout of its own (EmailHtmlFrame) gets the mail column, not the text measure. */
	.z-letter-text:has(:global(.z-frame-wide)) {
		max-width: var(--z-mail-width);
	}

	/* A line between seams that opens or shuts what is behind it: the earlier messages. */
	.z-letter-fold {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 16px;
		width: 100%;
		margin: -16px 0 16px;
		padding: 9px 0;
		border-bottom: 1px solid var(--z-hairline);
		font-size: 14px;
		color: var(--z-ink);
		text-align: left;
	}

	.z-letter-fold:hover > :last-child {
		color: var(--z-ink);
		text-decoration: underline;
		text-underline-offset: 0.18em;
	}

	.z-letter-history {
		margin-top: -16px;
	}

	.z-letter-history .z-letter-fold {
		margin: 0 0 16px;
	}

	/* A message in the history runs the panel's width, so its time holds the right edge the date above holds; its text keeps the measure. */
	.z-letter-earlier {
		padding: 12px 0 14px;
	}

	.z-letter-earlier + .z-letter-earlier,
	.z-letter-earlier + .z-letter-fold {
		border-top: 1px solid var(--z-hairline);
	}

	/* A line of context over the text: images held back, a send still waiting, whose mailbox this is. */
	.z-letter-note {
		display: flex;
		align-items: center;
		gap: 12px;
		max-width: var(--z-measure);
		margin-bottom: 14px;
		padding: 0 0 12px;
		border-bottom: 1px solid var(--z-hairline);
		font-size: 14px;
		line-height: 1.4;
		color: var(--z-muted);
	}

	/* A file: an outline, the clip, its name and size in the mono. */
	.z-letter-file {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 248px;
		max-width: 100%;
		min-height: 48px;
		padding: 4px 14px;
		border: 1px solid var(--z-line);
		border-radius: 5px;
		line-height: 19px;
		transition:
			border-color 120ms ease,
			background-color 120ms ease;
	}

	.z-letter-file:hover {
		border-color: var(--z-soft);
		background: color-mix(in oklab, var(--z-ink) 4%, transparent);
	}

	.z-letter-acts {
		position: sticky;
		bottom: 0;
		display: flex;
		flex-shrink: 0;
		align-items: center;
		gap: 6px;
		padding: 27px 0 24px;
		border-top: 1px solid var(--z-hairline);
		background: var(--z-surface);
	}

	.z-letter-act {
		height: 40px;
		gap: 9px;
		padding: 0 19px 0 15px;
		font-size: 15px;
		font-weight: 600;
	}

	:global(.z-letter-more) {
		height: 40px !important;
		padding: 0 12px !important;
		font-size: 15px !important;
	}

	/* No message open, a thread that failed to load: words at the head of the panel, where a letter would start. */
	.z-reader-state {
		/* The letter's column, so the words start where a letter's would. */
		width: 100%;
		max-width: calc(var(--z-letter-width) + 47px);
		margin-inline: auto;
		padding: 24px 22px 0 25px;
		font-size: 15px;
		line-height: 1.6;
		color: var(--z-muted);
	}

	.z-reader-state > :global(*) {
		max-width: 30em;
	}

	.z-reader-state-title {
		margin-bottom: 2px;
		font-size: 20px;
		font-weight: 700;
		color: var(--z-ink);
	}

	/* A narrow panel (a phone, a tablet's second pane): tighter edges, a smaller head. */
	@container (max-width: 28rem) {
		.z-letter {
			padding: 0 16px;
		}

		.z-letter-name {
			font-size: 18px;
			line-height: 26px;
		}

		/* A narrow pane on a desk: it hangs over the sender's name, so it takes less of the line and its own name is cut sooner. */
		.z-letter-arrived .z-letter-arrived-pill {
			max-width: min(100%, 17em);
		}

		.z-letter-subject {
			font-size: 22px;
		}

		.z-letter-acts {
			padding: 14px 0;
		}

		.z-letter-file {
			width: 100%;
		}
	}
</style>
