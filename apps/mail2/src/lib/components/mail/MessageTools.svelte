<script lang="ts">
	import { Menu } from '@ark-ui/svelte/menu';
	import { Portal } from '@ark-ui/svelte/portal';
	import type { MailboxDTO } from '#lib/mail/types';
	import type { BulkAction } from '../../../routes/mail.remote';
	import { filingTargets } from '#lib/mail/folders';
	import ActionIcon from './ActionIcon.svelte';
	import NavIcon, { mailboxIcon } from './NavIcon.svelte';

	interface Props {
		mailboxes?: MailboxDTO[];
		/** Null for results across folders, which have no single source. */
		source: MailboxDTO | null;
		unread: boolean;
		starred: boolean;
		important: boolean;
		bulk?: boolean;
		disabled?: boolean;
		onAction: (action: BulkAction, mailboxId?: string) => void;
	}

	let { mailboxes = [], source, unread, starred, important, bulk = false, disabled = false, onAction }: Props = $props();

	const flagLabel = $derived(starred ? 'Remove flag' : 'Flag');
	const importantLabel = $derived(important ? 'Not important' : 'Mark important');
	const { archive, junk, spam, folders } = $derived(filingTargets(mailboxes, source, { sent: bulk }));
</script>

<div class="z-tools" data-bulk={bulk} role="group" aria-label={bulk ? 'Selection actions' : 'Organize conversation'}>
	{#if archive}
		<button class="z-tool" type="button" {disabled} aria-label="Archive" title="Archive (e)" onclick={() => onAction('move', archive.id)}>
			<ActionIcon name="archive" class="size-[18px]" />
		</button>
	{/if}
	<button class="z-tool" type="button" {disabled} aria-label={unread ? 'Mark read' : 'Mark unread'}
		title={unread ? 'Mark read (u)' : 'Mark unread (u)'} onclick={() => onAction(unread ? 'read' : 'unread')}>
		<ActionIcon name={unread ? 'mail-open' : 'mail'} class="size-[18px]" />
	</button>
	{#if !bulk}
		<button class="z-tool" type="button" {disabled} aria-label="Flag" aria-pressed={starred} title="{flagLabel} (s)"
			onclick={() => onAction(starred ? 'unstar' : 'star')}>
			<ActionIcon name={starred ? 'flag-filled' : 'flag'} class="size-[18px] {starred ? 'text-[var(--z-ch-flagged-stroke)]' : ''}" />
		</button>
		<button class="z-tool" type="button" {disabled} aria-label="Important" aria-pressed={important} title="{importantLabel} (i)"
			onclick={() => onAction(important ? 'unimportant' : 'important')}>
			{#if important}
				<NavIcon name="important" class="size-[18px] text-[var(--z-ch-needs-stroke)]" />
			{:else}
				<ActionIcon name="important" class="size-[18px]" />
			{/if}
		</button>
	{/if}
	{#if folders.length}
		<Menu.Root positioning={{ placement: bulk ? 'bottom-end' : 'top-end', gutter: 6, overflowPadding: 12 }} lazyMount unmountOnExit>
			<Menu.Trigger class="z-tool" {disabled} aria-label="Move to" title="Move to">
				<NavIcon name="folder" class="size-[18px]" />
			</Menu.Trigger>
			<Portal>
				<Menu.Positioner>
					<Menu.Content class="z-menu z-40 max-h-[var(--available-height)] w-56 overflow-y-auto overscroll-contain pointer-coarse:[&_.z-menu-item]:min-h-11">
						<div class="z-menu-caption">Move to</div>
						{#each folders as box (box.id)}
							<Menu.Item value={box.id} class="z-menu-item" onSelect={() => onAction('move', box.id)}>
								<NavIcon name={mailboxIcon(box.kind)} class="size-[15px] text-[var(--z-muted)]" />
								<span class="truncate">{box.name}</span>
							</Menu.Item>
						{/each}
					</Menu.Content>
				</Menu.Positioner>
			</Portal>
		</Menu.Root>
	{/if}
	{#if bulk}
		<Menu.Root positioning={{ placement: 'bottom-end', gutter: 6, overflowPadding: 12 }} lazyMount unmountOnExit>
			<Menu.Trigger class="z-tool" {disabled} aria-label="More actions" title="More actions">
				<svg class="size-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
					<circle cx="4" cy="10" r="1.5" /><circle cx="10" cy="10" r="1.5" /><circle cx="16" cy="10" r="1.5" />
				</svg>
			</Menu.Trigger>
			<Portal>
				<Menu.Positioner>
					<Menu.Content class="z-menu z-40 w-52 max-h-[var(--available-height)] overflow-y-auto pointer-coarse:[&_.z-menu-item]:min-h-11">
						<Menu.Item value="flag" class="z-menu-item" onSelect={() => onAction(starred ? 'unstar' : 'star')}>
							<ActionIcon name={starred ? 'flag-filled' : 'flag'} />
							{flagLabel}
						</Menu.Item>
						<Menu.Item value="important" class="z-menu-item" onSelect={() => onAction(important ? 'unimportant' : 'important')}>
							<ActionIcon name="important" />
							{importantLabel}
						</Menu.Item>
						{#if spam}
							<Menu.Item value="spam" class="z-menu-item" onSelect={() => onAction('move', spam.id)}>
								<ActionIcon name={junk ? 'not-spam' : 'spam'} />
								{junk ? 'Not spam' : 'Mark as spam'}
							</Menu.Item>
						{/if}
					</Menu.Content>
				</Menu.Positioner>
			</Portal>
		</Menu.Root>
		<span class="z-tool-divider" aria-hidden="true"></span>
		{@const permanent = source?.kind === 'trash'}
		<button
			class="z-tool z-delete"
			type="button"
			{disabled}
			aria-label={permanent ? 'Delete forever' : 'Delete'}
			title={permanent ? 'Delete forever (#)' : 'Delete (#)'}
			data-permanent={permanent || undefined}
			onclick={() => onAction('delete')}
		>
			<ActionIcon name="trash" class="size-[18px]" />
		</button>
	{:else if spam}
		<button class="z-tool" type="button" {disabled} aria-label={junk ? 'Not spam' : 'Mark as spam'}
			title={junk ? 'Not spam' : 'Mark as spam'} onclick={() => onAction('move', spam.id)}>
			<ActionIcon name={junk ? 'not-spam' : 'spam'} class="size-[18px]" />
		</button>
	{/if}
</div>

<style>
	.z-tools {
		display: flex;
		align-items: center;
		user-select: none;
	}

	.z-tools :global(.z-tool) {
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: var(--reader-target, 38px);
		height: var(--reader-target, 38px);
		border-radius: 5px;
		color: var(--z-muted);
	}

	.z-tools[data-bulk='true'] :global(.z-tool) {
		min-width: 34px;
		height: 34px;
		color: var(--z-strong);
	}

	.z-tool-divider {
		width: 1px;
		height: 18px;
		margin: 0 5px;
		background: var(--z-line);
	}

	.z-tools[data-bulk='true'] .z-delete:is([data-permanent], :hover:enabled) {
		color: var(--z-danger);
	}

	.z-tools :global(.z-tool[aria-pressed='true']) {
		color: var(--z-ink);
		font-weight: 600;
	}

	.z-tools :global(.z-tool:is(:active, [aria-expanded='true']):enabled) {
		background: var(--z-selected);
	}

	.z-tools :global(.z-tool:disabled) {
		opacity: 0.45;
	}

	@media (hover: hover) {
		.z-tools :global(.z-tool:hover:enabled) {
			background: var(--z-sunken);
			color: var(--z-ink);
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.z-tools :global(.z-tool) {
			transition: background-color 100ms ease, color 100ms ease;
		}
	}

	@media (pointer: coarse), (max-width: 767px) {
		.z-tools[data-bulk='false'] {
			flex: 1;
		}

		.z-tools[data-bulk] :global(.z-tool) {
			flex: 1;
			min-width: 44px;
			height: 44px;
		}
	}

</style>
