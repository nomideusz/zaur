<script lang="ts">
	import { ask } from '#lib/confirm.svelte.ts';
	import { untrack } from 'svelte';
	import { messageOf } from '#lib/errors';
	import { leaveGuard } from '#lib/leave-guard';
	import { goto, snapshot } from '$app/navigation';
	import { contactDisplayName, contactMatches, groupContacts } from '@zaur/mail-core';
	import type { Contact, ContactInput } from '@zaur/mail-core';
	import SectionShell from '#lib/components/mail/SectionShell.svelte';
	import ContactEditor from '#lib/components/contacts/ContactEditor.svelte';
	import { contactKeys, readVCards, toVCards } from '#lib/components/contacts/vcard';
	import { identityStyle } from '#lib/mail/colors';
	import { whoami } from '../../session.remote';
	import { contacts as contactsRemote, saveContact, deleteContact } from '../../contacts.remote';
	import { getShell } from '#lib/shell.svelte.ts';
	import { backLayer } from '#lib/back-layer.svelte.ts';

	const who = whoami();
	const session = $derived(who.current ?? null);
	const resource = $derived(session ? contactsRemote() : undefined);
	const contactsState = $derived(resource?.current ?? null);

	// Session gone (expired/revoked mid-use) → own login page.
	$effect(() => {
		if (who.ready && !who.current) goto('/signin', { replaceState: true });
	});

	// Push: a card saved on the phone shows up here without a reload.
	const shell = getShell()!;
	$effect(() =>
		shell.onLive(({ contact }) => {
			if (contact) void resource?.refresh();
		})
	);

	let query = $state('');
	let selectedId = $state<string | null>(null);
	let mode = $state<'view' | 'edit' | 'new'>('view');
	let saving = $state(false);
	let editorError = $state<string | null>(null);
	let notice = $state<string | null>(null);

	const all = $derived(contactsState?.contacts ?? []);
	const visible = $derived(all.filter((contact) => contactMatches(contact, query)));
	const selected = $derived(all.find((contact) => contact.id === selectedId) ?? null);

	/** Letter groups, A–Z and then '#': one per letter, which the list is keyed by. */
	const groups = $derived(groupContacts(visible));

	function say(text: string, ms = 2500) {
		notice = text;
		// Only its own: a second notice inside the window keeps its full time.
		setTimeout(() => {
			if (notice === text) notice = null;
		}, ms);
	}

	/**
	 * On a phone the detail pane covers the list, so it is a history entry:
	 * Back returns to the list rather than leaving Contacts.
	 */
	const detail = backLayer('contact');

	/** A form with something typed in it asks before it is dropped. */
	let editor = $state<ReturnType<typeof ContactEditor> | null>(null);
	const mayLeave = leaveGuard(() => mode !== 'view' && (editor?.isDirty() ?? false), 'this contact');

	// Back, or the pane's own way out, took the entry away.
	$effect(() => {
		if (detail.open) return;
		untrack(() => {
			// Back on a phone has already left the entry: staying means putting it back.
			if (!mayLeave()) return void detail.show();
			selectedId = null;
			mode = 'view';
		});
	});

	// Write leaves for Mail; Back from there returns to the contact it was written from.
	snapshot({
		capture: () => (detail.open ? selectedId : null),
		restore: (id) => {
			if (!id) return;
			selectedId = id;
			void detail.show();
		}
	});

	function open(contact: Contact) {
		if (!mayLeave()) return;
		selectedId = contact.id;
		mode = 'view';
		editorError = null;
		void detail.show();
	}

	function startNew() {
		// Already writing one: "+" again is no reason to ask about it.
		if (mode === 'new' || !mayLeave()) return;
		selectedId = null;
		mode = 'new';
		editorError = null;
		void detail.show();
	}

	function close() {
		selectedId = null;
		mode = 'view';
		void detail.hide();
	}

	async function save(input: ContactInput) {
		saving = true;
		editorError = null;
		try {
			const result = await saveContact(
				mode === 'edit' && selected
					? { id: selected.id, accountId: selected.accountId, contact: input }
					: { contact: input }
			);
			await resource?.refresh();
			selectedId = result.id;
			mode = 'view';
			say('Contact saved');
		} catch (cause) {
			editorError = messageOf(cause, 'The contact could not be saved.');
		} finally {
			saving = false;
		}
	}

	async function remove(contact: Contact) {
		if (!(await ask({ title: `Delete ${contactDisplayName(contact)}?`, body: 'They come out of your contacts, on every device.', action: 'Delete contact' }))) return;
		saving = true;
		try {
			await deleteContact({ id: contact.id, accountId: contact.accountId });
			await resource?.refresh();
			if (selectedId === contact.id) close();
			say('Contact deleted');
		} catch (cause) {
			say(messageOf(cause, 'The contact could not be deleted.'));
		} finally {
			saving = false;
		}
	}

	/** The whole address book as one .vcf, built here: every card is already loaded. */
	function exportCards() {
		const url = URL.createObjectURL(new Blob([toVCards(all)], { type: 'text/vcard' }));
		Object.assign(document.createElement('a'), { href: url, download: 'contacts.vcf' }).click();
		URL.revokeObjectURL(url);
	}

	let picker = $state<HTMLInputElement | null>(null);
	let importing = $state(false);
	/**
	 * A .vcf read in the browser, one create per card. A card whose address is
	 * already here (or, with no address, whose name is) is left out, and so is
	 * its twin later in the same file.
	 */
	// ponytail: one request per card, in turn; a batch command if address books of thousands turn up.
	async function importCards(file: File) {
		importing = true;
		try {
			// Bytes, not text: `file.text()` reads everything as UTF-8, and an old export is not.
			const { cards, cutOff, badEmails } = readVCards(new Uint8Array(await file.arrayBuffer()));
			const known = new Set(all.flatMap(contactKeys));
			let added = 0;
			let skipped = 0;
			let failed = 0;
			for (const [index, card] of cards.entries()) {
				notice = `Importing ${index + 1} of ${cards.length}…`;
				const keys = contactKeys(card);
				if (keys.length === 0 || keys.some((key) => known.has(key))) {
					skipped += 1;
					continue;
				}
				try {
					await saveContact({ contact: card });
					added += 1;
					for (const key of keys) known.add(key);
				} catch {
					failed += 1;
				}
			}
			await resource?.refresh();
			say(
				[
					cards.length === 0 ? 'No contacts found in that file' : `Imported ${added} ${added === 1 ? 'contact' : 'contacts'}`,
					skipped && `${skipped} already here or empty`,
					failed && `${failed} could not be saved`,
					cutOff && 'the last card was cut off and left out',
					badEmails && `${badEmails} ${badEmails === 1 ? 'address that is not an e-mail address' : 'addresses that are not e-mail addresses'} left out`
				]
					.filter(Boolean)
					.join(' · '),
				// Three numbers take longer to read than "Contact saved".
				6000
			);
		} catch {
			say('That file could not be read');
		} finally {
			importing = false;
		}
	}

	const initials = (contact: Contact) => {
		const name = contactDisplayName(contact);
		const parts = name.split(/[\s@._-]+/).filter(Boolean);
		return parts.length >= 2
			? ((parts[0]![0] ?? '') + (parts[1]![0] ?? '')).toUpperCase()
			: name.slice(0, 2).toUpperCase();
	};
	const avatar = (contact: Contact) => identityStyle(contact.emails[0]?.address ?? contactDisplayName(contact));

	/** On a phone the pane shown is the one with something in it. */
	const detailOpen = $derived(mode !== 'view' || selected !== null);
</script>

<svelte:head><title>{shell.title('Contacts')}</title></svelte:head>

<SectionShell title="Contacts">
	{#snippet controls()}
		<!-- The search gives way first: next to the section tabs the bar is narrow below 1024px. -->
		<div class="relative flex min-w-0 items-center max-md:hidden">
			<svg class="pointer-events-none absolute left-2.5 size-3.5 text-[var(--z-faint)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.5" />
				<path d="M10.5 10.5L14 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
			</svg>
			<input
				type="search"
				bind:value={query}
				placeholder="Search contacts…"
				aria-label="Search contacts"
				class="z-field w-[240px] min-w-0 !pl-8 max-lg:w-[170px]"
			/>
		</div>
		<button type="button" class="btn-tactile shrink-0 gap-1.5 whitespace-nowrap" onclick={startNew} disabled={!contactsState?.supported}>
			<svg class="size-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<path d="M8 3.5v9M3.5 8h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
			</svg>
			<span class="max-md:sr-only">New contact</span>
		</button>
	{/snippet}

	<!-- Above both panes: a phone shows one of them, and what was done is said over whichever it is. -->
	{#if notice}
		<p
			class="shrink-0 border-b border-[var(--z-hairline)] bg-[var(--z-hover)] px-4 py-1.5 text-[12px] font-medium text-[var(--z-muted)]"
			role="status"
		>
			{notice}
		</p>
	{/if}

	<!-- On touch every button and field in the panes is a fingertip tall, as the header's are (base.css); a phone's selects are 16px, under which iOS zooms the page on focus. -->
	<div class="flex min-h-0 flex-1 pointer-coarse:[&_:is(.btn-tactile,.z-segment,.z-field)]:min-h-10 pointer-coarse:[&_:is(.btn-tactile,.z-segment)]:min-w-10 max-md:[&_select]:text-base">
		<!-- List -->
		<div class="flex w-[380px] shrink-0 flex-col border-r border-[var(--z-hairline)] max-md:w-full max-md:border-r-0 {detailOpen ? 'max-md:hidden' : ''}">
			<div class="flex items-center gap-2 border-b border-[var(--z-hairline)] px-4 py-2.5">
				<input
					type="search"
					bind:value={query}
					placeholder="Search contacts…"
					aria-label="Search contacts"
					class="z-field w-full md:hidden max-md:text-base"
				/>
				<span class="text-[12px] text-[var(--z-soft)] tabular-nums max-md:hidden">
					{#if contactsState}
						{visible.length === all.length ? `${all.length} contacts` : `${visible.length} of ${all.length}`}
					{/if}
				</span>
			</div>

			<div class="min-h-0 flex-1 overflow-y-auto">
				{#if resource?.error}
					<div class="p-6 text-center text-[13px] text-[var(--z-ch-discard-ink)]">
						Could not load your contacts.
						<button type="button" class="btn-tactile mt-3 !h-[28px]" onclick={() => resource?.refresh()}>Retry</button>
					</div>
				{:else if !contactsState}
					<ul class="space-y-1 p-3">
						{#each [1, 2, 3, 4, 5, 6] as n (n)}<li class="z-skeleton h-[44px] rounded-[8px] bg-[var(--z-sunken)]"></li>{/each}
					</ul>
				{:else if !contactsState.supported}
					<p class="p-6 text-[13px] leading-relaxed text-[var(--z-soft)]">
						This mail server does not offer contacts over JMAP, so there is nothing to show here.
						Compose still suggests people who have written to you.
					</p>
				{:else if all.length === 0}
					<div class="p-6 text-center">
						<p class="text-[13px] text-[var(--z-soft)]">No contacts yet.</p>
						<button type="button" class="btn-tactile mt-3" onclick={startNew}>Add the first one</button>
					</div>
				{:else if visible.length === 0}
					<p class="p-6 text-center text-[13px] text-[var(--z-soft)]">Nobody matches “{query}”.</p>
				{:else}
					{#each groups as group (group.letter)}
						<div class="z-caption sticky top-0 z-10 border-b border-[var(--z-hairline)] bg-[var(--z-canvas)] px-4 py-1.5">
							{group.letter}
						</div>
						<ul role="list">
							{#each group.items as contact (contact.id)}
								{@const isSelected = contact.id === selectedId}
								<li>
									<button
										type="button"
										class="flex w-full items-center gap-3 border-b border-[var(--z-hairline)] px-4 py-2 text-left transition-colors {isSelected ? 'bg-[var(--z-surface)]' : 'hover:bg-[color-mix(in_oklab,var(--z-ink)_4%,transparent)]'}"
										onclick={() => open(contact)}
										aria-current={isSelected ? 'true' : undefined}
									>
										<span class="z-avatar" style={avatar(contact)} aria-hidden="true">{initials(contact)}</span>
										<span class="min-w-0 flex-1">
											<span class="block truncate text-[14px] text-[var(--z-ink)] {isSelected ? 'font-semibold' : ''}">{contactDisplayName(contact)}</span>
											<span class="block truncate text-[12.5px] text-[var(--z-muted)]">
												{contact.emails[0]?.address ?? contact.phones[0]?.number ?? contact.organization}
											</span>
										</span>
									</button>
								</li>
							{/each}
						</ul>
					{/each}
					{#if contactsState.truncated}
						<p class="px-4 py-3 text-[12px] text-[var(--z-soft)]">Showing the first {all.length} — use search to find the rest.</p>
					{/if}
				{/if}
			</div>

			<!-- Moving an address book in or out, as a vCard file. -->
			{#if contactsState?.supported}
				<div class="flex shrink-0 items-center gap-2 border-t border-[var(--z-hairline)] px-4 py-2">
					<button type="button" class="btn-tactile !h-7 !px-2.5 !text-[12px]" disabled={importing} onclick={() => picker?.click()}>
						{importing ? 'Importing…' : 'Import .vcf'}
					</button>
					<button type="button" class="btn-tactile !h-7 !px-2.5 !text-[12px]" disabled={all.length === 0} onclick={exportCards}>Export</button>
					<input
						bind:this={picker}
						type="file"
						accept=".vcf,text/vcard,text/x-vcard"
						hidden
						onchange={(event) => {
							const file = event.currentTarget.files?.[0];
							event.currentTarget.value = '';
							if (file) void importCards(file);
						}}
					/>
				</div>
			{/if}
		</div>

		<!-- Detail / editor -->
		<div class="min-w-0 flex-1 bg-[var(--z-surface)] {detailOpen ? '' : 'max-md:hidden'}">
			{#if mode === 'new' || (mode === 'edit' && selected)}
				<ContactEditor
					bind:this={editor}
					contact={mode === 'edit' ? selected : null}
					{saving}
					error={editorError}
					onSave={save}
					onCancel={() => {
						editorError = null;
						if (selected) mode = 'view';
						else close();
					}}
				/>
			{:else if selected}
				<div class="flex h-full flex-col">
					<div class="flex items-center gap-2 border-b border-[var(--z-hairline)] px-6 py-3 max-md:px-3">
						<button type="button" class="btn-tactile !size-[30px] !p-0 md:hidden" aria-label="Back to the list" onclick={close}>
							<svg class="size-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<path d="M10 4l-4 4 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						</button>
						<div class="ml-auto flex items-center gap-2">
							<a href="/?to={encodeURIComponent(selected.emails[0]?.address ?? '')}" class="btn-tactile !h-[30px]" class:pointer-events-none={!selected.emails.length} class:opacity-50={!selected.emails.length}>
								Write
							</a>
							<button type="button" class="btn-tactile !h-[30px]" onclick={() => (mode = 'edit')}>Edit</button>
							<button type="button" class="btn-tactile btn-danger !h-[30px]" disabled={saving} onclick={() => remove(selected!)}>Delete</button>
						</div>
					</div>
					<div class="min-h-0 flex-1 overflow-y-auto px-8 py-6 max-md:px-4">
						<!-- A person is carried by the avatar tile; the card around it stays neutral,
						     because a surface hue means a channel, not who someone is. -->
						<div class="z-card flex items-center gap-4 p-4">
							<span class="z-avatar !size-14 !text-[18px]" style={avatar(selected)} aria-hidden="true">{initials(selected)}</span>
							<div class="min-w-0">
								<h2 class="truncate text-[18px] font-bold tracking-tight text-[var(--z-ink)]">{contactDisplayName(selected)}</h2>
								{#if selected.nickname}<p class="text-[13px] text-[var(--z-soft)]">“{selected.nickname}”</p>{/if}
								{#if selected.title || selected.organization}
									<p class="truncate text-[13px] text-[var(--z-muted)]">
										{[selected.title, selected.organization].filter(Boolean).join(' · ')}
									</p>
								{/if}
							</div>
						</div>

						{#if selected.emails.length}
							<h3 class="z-caption mt-6">Email</h3>
							<ul class="mt-2 divide-y divide-[var(--z-sunken)]">
								<!-- By position: a card can hold the same address (or number) twice, and a key must not. -->
								{#each selected.emails as email, index (index)}
									<li class="flex items-center justify-between gap-3 py-2">
										<a href="/?to={encodeURIComponent(email.address)}" class="truncate text-[13.5px] font-medium text-[var(--z-body)] hover:text-[var(--z-accent-edge)] hover:underline">{email.address}</a>
										{#if email.label}<span class="shrink-0 text-[12px] text-[var(--z-faint)]">{email.label}</span>{/if}
									</li>
								{/each}
							</ul>
						{/if}

						{#if selected.phones.length}
							<h3 class="z-caption mt-6">Phone</h3>
							<ul class="mt-2 divide-y divide-[var(--z-sunken)]">
								{#each selected.phones as phone, index (index)}
									<li class="flex items-center justify-between gap-3 py-2">
										<a href="tel:{phone.number.replace(/[^\d+]/g, '')}" class="text-[13.5px] font-medium text-[var(--z-body)] tabular-nums hover:text-[var(--z-accent-edge)] hover:underline">{phone.number}</a>
										{#if phone.label}<span class="shrink-0 text-[12px] text-[var(--z-faint)]">{phone.label}</span>{/if}
									</li>
								{/each}
							</ul>
						{/if}

						{#if selected.note}
							<h3 class="z-caption mt-6">Notes</h3>
							<p class="mt-2 text-[13px] leading-relaxed break-words whitespace-pre-wrap text-[var(--z-strong)]">{selected.note}</p>
						{/if}

						{#if selected.updated}
							<p class="mt-8 text-[12px] text-[var(--z-faint)]">
								Updated {new Date(selected.updated).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
							</p>
						{/if}
					</div>
				</div>
			{:else}
				<div class="flex h-full items-center justify-center p-8 text-center text-[13px] text-[var(--z-faint)] max-md:hidden">
					{#if contactsState?.supported}
						Pick someone from the list, or add a new contact.
					{/if}
				</div>
			{/if}
		</div>
	</div>
</SectionShell>
