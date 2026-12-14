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
	import { Menu } from '@ark-ui/svelte/menu';
	import { Portal } from '@ark-ui/svelte/portal';
	import NavIcon from '#lib/components/mail/NavIcon.svelte';
	import NewAction from '#lib/components/mail/NewAction.svelte';
	import { DEFAULT_PREFS } from '#lib/settings';
	import { prefs } from '#lib/settings.svelte.ts';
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

	/** On a phone the pane shown is the one with something in it. */
	const detailOpen = $derived(mode !== 'view' || selected !== null);
	$effect(() => {
		shell.foot = detailOpen ? 'surface' : undefined;
		return () => (shell.foot = undefined);
	});

	/** How many the list shows, and of how many when a search narrows it. */
	const tally = $derived(
		visible.length === all.length ? `${all.length} ${all.length === 1 ? 'contact' : 'contacts'}` : `${visible.length} of ${all.length}`
	);
</script>

<svelte:head><title>{shell.title('Contacts')}</title></svelte:head>

<!-- Where you are, in the left column: one address book, and how many are in it. -->
{#snippet side()}
	<ul class="flex flex-col gap-[3px]" role="list">
		<li>
			<a href="/contacts" class="z-nav-row" aria-current="true">
				<span class="z-nav-glyph"><NavIcon name="contacts" class="size-[19px]" /></span>
				<span class="min-w-0 flex-1 truncate">All contacts</span>
				{#if all.length > 0}<span class="z-nav-count">{all.length}</span>{/if}
			</a>
		</li>
	</ul>
{/snippet}

<!-- The list's own menu, at the far end of its first heading, where Mail's list has its filter: moving an address book in or out, as a vCard file. -->
{#snippet bookMenu()}
	<Menu.Root positioning={{ placement: 'bottom-end', gutter: 6, overflowPadding: 12 }} lazyMount unmountOnExit>
		<Menu.Trigger class="z-head-word pointer-coarse:min-h-10" aria-label="{tally}. Import or export">
			<span>{importing ? 'Importing…' : tally}</span>
			<NavIcon name="down" class="size-[11px]" />
		</Menu.Trigger>
		<Portal>
			<Menu.Positioner>
				<Menu.Content class="z-menu z-40 w-[214px]">
					<Menu.Item value="import" class="z-menu-item max-md:min-h-11" disabled={importing} onSelect={() => picker?.click()}>Import a .vcf file…</Menu.Item>
					<Menu.Item value="export" class="z-menu-item max-md:min-h-11" disabled={all.length === 0} onSelect={exportCards}>Export all as .vcf</Menu.Item>
				</Menu.Content>
			</Menu.Positioner>
		</Portal>
	</Menu.Root>
{/snippet}

<SectionShell
	title="Contacts"
	{side}
	create={() => ({ label: 'New contact', icon: 'person', disabled: !contactsState?.supported, run: startNew })}
>
	<!-- Above both panes: a phone shows one of them, and what was done is said over whichever it is. -->
	{#if notice}
		<p
			class="shrink-0 border-b border-[var(--z-hairline)] bg-[var(--z-hover)] px-[14px] py-1.5 text-[12.5px] font-medium text-[var(--z-muted)]"
			role="status"
		>
			{notice}
		</p>
	{/if}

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

	<!-- On touch every button and field in the panes is a fingertip tall, as the header's are (base.css); a phone's selects are 16px, under which iOS zooms the page on focus. -->
	<div
		class="flex min-h-0 flex-1 pointer-coarse:[&_:is(.btn-tactile,.z-segment,.z-field)]:min-h-10 pointer-coarse:[&_:is(.btn-tactile,.z-segment)]:min-w-10 max-md:[&_select]:text-base"
		style:--z-list-w={prefs.listWidth === DEFAULT_PREFS.listWidth ? undefined : `${prefs.listWidth}px`}
	>
		<!-- The list: as wide as Mail's, so the seam between list and what is open stays where it was. -->
		<div class="z-list-pane flex flex-col border-r border-[var(--z-hairline)] max-md:border-r-0 {detailOpen ? 'max-md:hidden' : ''}">
			<div class="z-pane-head">
				<label class="z-search">
					<NavIcon name="search" class="size-[15px]" />
					<input
						type="search"
						bind:value={query}
						placeholder="Search contacts"
						aria-label="Search contacts"
						class="max-md:!text-base"
						onkeydown={(event) => event.key === 'Escape' && (query = '')}
					/>
				</label>
				<NewAction site="head" class={shell.whenRailed} />
			</div>

			<div class="min-h-0 flex-1 overflow-y-auto pb-3">
				{#if resource?.error}
					<div class="z-list-state">
						<p class="z-list-state-title">Your contacts did not load</p>
						<p>The server did not answer.</p>
						<button type="button" class="btn-tactile mt-3" onclick={() => resource?.refresh()}>Try again</button>
					</div>
				{:else if !contactsState}
					<ul class="px-[14px] pt-[50px]" aria-hidden="true">
						{#each [1, 2, 3, 4, 5, 6] as n (n)}<li class="z-skeleton mb-[7px] h-[28px] rounded-[5px] bg-[var(--z-sunken)]"></li>{/each}
					</ul>
				{:else if !contactsState.supported}
					<div class="z-list-state">
						<p class="z-list-state-title">No contacts on this server</p>
						<p>This mail server does not offer contacts over JMAP. Compose still suggests people who have written to you.</p>
					</div>
				{:else if all.length === 0}
					<div class="z-list-state">
						<p class="z-list-state-title">No contacts yet</p>
						<p>Add the people you write to, or bring an address book in as a .vcf file.</p>
						<div class="mt-3 flex gap-2">
							<button type="button" class="btn-tactile" onclick={startNew}>Add the first one</button>
							<button type="button" class="btn-tactile" disabled={importing} onclick={() => picker?.click()}>Import a .vcf file…</button>
						</div>
					</div>
				{:else if visible.length === 0}
					<div class="z-list-state">
						<p class="z-list-state-title">Nobody matches “{query}”</p>
						<p>The search looks at names, addresses, numbers and organisations.</p>
					</div>
				{:else}
					{#each groups as group, at (group.letter)}
						<h2 class="z-list-heading">
							<span>{group.letter}</span>
							{#if at === 0}{@render bookMenu()}{/if}
						</h2>
						<ul role="list">
							{#each group.items as contact (contact.id)}
								{@const isSelected = contact.id === selectedId}
								<li class="z-line" data-state={isSelected ? 'open' : undefined}>
									<button type="button" class="z-line-main" onclick={() => open(contact)} aria-current={isSelected ? 'true' : undefined}>
										<span class="z-line-name w-[clamp(120px,42%,220px)] shrink-0">{contactDisplayName(contact)}</span>
										<span class="z-line-figure min-w-0 flex-1">
											{contact.emails[0]?.address ?? contact.phones[0]?.number ?? ''}{#if !contact.emails.length && !contact.phones.length}<span class="font-sans">{contact.organization}</span>{/if}
										</span>
									</button>
								</li>
							{/each}
						</ul>
					{/each}
					{#if contactsState.truncated}
						<p class="z-caption px-[14px] pt-3">Showing the first {all.length}. Search to find the rest.</p>
					{/if}
				{/if}
			</div>
		</div>

		<!-- Who is open, set as the letter is: a column in the middle of its pane, its actions over a seam at the foot. -->
		<div class="@container min-w-0 flex-1 bg-[var(--z-surface)] {detailOpen ? '' : 'max-md:hidden'}">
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
				<article class="z-column h-full overflow-y-auto select-text">
					<header class="z-column-head flex items-start gap-3">
						<button type="button" class="btn-tactile mt-[-1px] !size-[30px] shrink-0 !p-0 md:hidden" aria-label="Back to the list" onclick={close}>
							<svg class="size-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<path d="M10 4l-4 4 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						</button>
						<div class="min-w-0 flex-1">
							<h2 class="z-column-title truncate">{contactDisplayName(selected)}</h2>
							{#if selected.title || selected.organization || selected.nickname}
								<p class="z-column-sub">
									{[selected.nickname && `“${selected.nickname}”`, selected.title, selected.organization].filter(Boolean).join(' · ')}
								</p>
							{/if}
						</div>
						{#if selected.updated}
							<time class="z-mono shrink-0 pt-[6px] text-[12px] text-[var(--z-muted)]" datetime={selected.updated} title="Last changed">
								{new Date(selected.updated).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
							</time>
						{/if}
					</header>

					<div class="pt-[6px] pb-6">
						{#if selected.emails.length}
							<h3 class="z-caption mt-[14px]">Email</h3>
							<ul class="mt-1" role="list">
								<!-- By position: a card can hold the same address (or number) twice, and a key must not. -->
								{#each selected.emails as email, index (index)}
									<li class="z-fact">
										<a href="/?to={encodeURIComponent(email.address)}" class="z-mono z-link min-w-0 truncate !font-normal" title="Write to {email.address}">{email.address}</a>
										{#if email.label}<span class="shrink-0 text-[13px] text-[var(--z-soft)]">{email.label}</span>{/if}
									</li>
								{/each}
							</ul>
						{/if}

						{#if selected.phones.length}
							<h3 class="z-caption mt-[18px]">Phone</h3>
							<ul class="mt-1" role="list">
								{#each selected.phones as phone, index (index)}
									<li class="z-fact">
										<a href="tel:{phone.number.replace(/[^\d+]/g, '')}" class="z-mono z-link min-w-0 truncate !font-normal">{phone.number}</a>
										{#if phone.label}<span class="shrink-0 text-[13px] text-[var(--z-soft)]">{phone.label}</span>{/if}
									</li>
								{/each}
							</ul>
						{/if}

						{#if selected.note}
							<h3 class="z-caption mt-[18px]">Notes</h3>
							<p class="mt-2 max-w-[var(--z-measure)] text-[17px] leading-[25px] break-words whitespace-pre-wrap text-[var(--z-body)]">{selected.note}</p>
						{/if}

						{#if !selected.emails.length && !selected.phones.length && !selected.note}
							<p class="mt-[14px] text-[15px] text-[var(--z-muted)]">Nothing is written on this card yet.</p>
						{/if}
					</div>

					<div class="z-column-acts" role="group" aria-label="Contact actions">
						{#if selected.emails.length}
							<a href="/?to={encodeURIComponent(selected.emails[0]?.address ?? '')}" class="btn-tactile btn-primary z-column-act">
								<NavIcon name="compose" class="size-[17px]" />
								<span>Write</span>
							</a>
						{/if}
						<button type="button" class="{selected.emails.length ? 'z-text-btn' : 'btn-tactile btn-primary z-column-act'}" onclick={() => (mode = 'edit')}>Edit</button>
						<button type="button" class="btn-tactile btn-danger z-column-act ml-auto" disabled={saving} onclick={() => remove(selected!)}>
							<NavIcon name="trash" class="size-[17px]" />
							<span>Delete</span>
						</button>
					</div>
				</article>
			{:else}
				<div class="z-column-state max-md:hidden">
					{#if contactsState?.supported}
						<p class="z-column-state-title">No contact open</p>
						<p>Pick someone from the list, or add a new contact.</p>
					{/if}
				</div>
			{/if}
		</div>
	</div>
</SectionShell>

<style>
	/* One thing known about a person: the value in the mono, what it is for at the far end. */
	.z-fact {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 16px;
		padding: 9px 0;
		border-bottom: 1px solid var(--z-hairline);
		font-size: 15px;
		line-height: 22px;
	}
</style>
