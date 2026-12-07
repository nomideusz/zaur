<script lang="ts">
	import { untrack } from 'svelte';
	import type { Contact, ContactInput } from '@zaur/mail-core';

	/**
	 * Create or edit one contact. The form is the `ContactInput` shape and
	 * nothing more — what it does not show (addresses, photos) is left alone
	 * on the server because saves go out as patches.
	 */
	let {
		contact = null,
		saving = false,
		error = null,
		onSave,
		onCancel
	}: {
		contact?: Contact | null;
		saving?: boolean;
		error?: string | null;
		onSave: (input: ContactInput) => void;
		onCancel: () => void;
	} = $props();

	const blank = (): ContactInput => ({
		given: '',
		surname: '',
		nickname: '',
		organization: '',
		title: '',
		emails: [{ address: '', label: '' }],
		phones: [{ number: '', label: '' }],
		note: ''
	});

	function seed(source: Contact | null): ContactInput {
		if (!source) return blank();
		return {
			given: source.given || (source.surname ? '' : source.name),
			surname: source.surname,
			nickname: source.nickname,
			organization: source.organization,
			title: source.title,
			emails: source.emails.length
				? source.emails.map((email) => ({ address: email.address, label: email.label }))
				: [{ address: '', label: '' }],
			phones: source.phones.length
				? source.phones.map((phone) => ({ number: phone.number, label: phone.label }))
				: [{ number: '', label: '' }],
			note: source.note
		};
	}

	let draft = $state<ContactInput>(blank());
	/** The form as it was opened, to tell a touched one from an untouched one. */
	let opened = '';
	// A different contact arriving means a different form, not a patched one —
	// the same one refreshed (a push from the phone) must not wipe what was typed.
	$effect(() => {
		contact?.id;
		untrack(() => {
			draft = seed(contact);
			opened = JSON.stringify(draft);
		});
	});

	/** Whether closing the form now would lose something. */
	export function isDirty(): boolean {
		return JSON.stringify(draft) !== opened;
	}

	const canSave = $derived(
		Boolean(
			draft.given.trim() ||
				draft.surname.trim() ||
				draft.organization.trim() ||
				draft.emails.some((email) => email.address.includes('@'))
		)
	);

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!canSave || saving) return;
		onSave({
			...draft,
			emails: draft.emails.filter((email) => email.address.trim()),
			phones: draft.phones.filter((phone) => phone.number.trim())
		});
	}

	const field = 'z-field w-full max-md:text-base';
	const label = 'block text-[12px] text-[var(--z-soft)]';
</script>

<!-- The card being written, on the column the card is read on: its name at the head, Save over a seam at the foot. -->
<form onsubmit={submit} class="z-column h-full overflow-y-auto">
	<header class="z-column-head">
		<h2 class="z-column-title">{contact ? 'Edit contact' : 'New contact'}</h2>
	</header>

	<div class="py-5">
		<div class="flex max-w-[var(--z-measure)] flex-col gap-4">
			{#if error}
				<p class="z-railed z-alert z-tone-discard" role="alert">{error}</p>
			{/if}

			<div class="grid grid-cols-2 gap-3 max-md:grid-cols-1">
				<label>
					<span class={label}>First name</span>
					<!-- A new contact starts at its name; one being edited is left where it was opened. -->
					<input
						class="{field} mt-1"
						bind:value={draft.given}
						autocomplete="off"
						{@attach (input) => {
							if (!untrack(() => contact)) input.focus();
						}}
					/>
				</label>
				<label>
					<span class={label}>Last name</span>
					<input class="{field} mt-1" bind:value={draft.surname} autocomplete="off" />
				</label>
				<label>
					<span class={label}>Nickname</span>
					<input class="{field} mt-1" bind:value={draft.nickname} autocomplete="off" />
				</label>
				<label>
					<span class={label}>Organisation</span>
					<input class="{field} mt-1" bind:value={draft.organization} autocomplete="off" />
				</label>
				<label class="col-span-2 max-md:col-span-1">
					<span class={label}>Job title</span>
					<input class="{field} mt-1" bind:value={draft.title} autocomplete="off" />
				</label>
			</div>

			<fieldset>
				<legend class="z-caption">Email</legend>
				<div class="mt-2 flex flex-col gap-2">
					{#each draft.emails as email, index (index)}
						<!-- At 320px an address beside its label shows "…example.com": there it takes the row. -->
						<div class="flex items-center gap-2 max-[359px]:flex-wrap">
							<input class="{field} min-w-0 flex-1 max-[359px]:basis-full" type="email" placeholder="name@example.com" bind:value={email.address} />
							<input class="z-field w-[110px] max-md:text-base max-[359px]:flex-1" placeholder="work" list="contact-labels" bind:value={email.label} aria-label="Label" />
							<button type="button" class="btn-tactile !size-[30px] !p-0 text-[var(--z-soft)]" aria-label="Remove address" onclick={() => draft.emails.splice(index, 1)} disabled={draft.emails.length === 1 && !email.address}>
								<svg class="size-3" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
							</button>
						</div>
					{/each}
					<button type="button" class="btn-tactile self-start !h-[28px] text-[12px]" onclick={() => draft.emails.push({ address: '', label: '' })}>Add address</button>
				</div>
			</fieldset>

			<fieldset>
				<legend class="z-caption">Phone</legend>
				<div class="mt-2 flex flex-col gap-2">
					{#each draft.phones as phone, index (index)}
						<div class="flex items-center gap-2">
							<input class="{field} min-w-0 flex-1" type="tel" placeholder="+48 …" bind:value={phone.number} />
							<input class="z-field w-[110px] max-md:text-base" placeholder="mobile" list="contact-labels" bind:value={phone.label} aria-label="Label" />
							<button type="button" class="btn-tactile !size-[30px] !p-0 text-[var(--z-soft)]" aria-label="Remove number" onclick={() => draft.phones.splice(index, 1)} disabled={draft.phones.length === 1 && !phone.number}>
								<svg class="size-3" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
							</button>
						</div>
					{/each}
					<button type="button" class="btn-tactile self-start !h-[28px] text-[12px]" onclick={() => draft.phones.push({ number: '', label: '' })}>Add number</button>
				</div>
			</fieldset>

			<label>
				<span class={label}>Notes</span>
				<textarea class="z-field mt-1 !h-auto w-full py-1.5 max-md:text-base" rows="4" bind:value={draft.note}></textarea>
			</label>

			<datalist id="contact-labels">
				<option value="work"></option>
				<option value="home"></option>
				<option value="mobile"></option>
				<option value="other"></option>
			</datalist>
		</div>
	</div>

	<div class="z-column-acts">
		<button type="submit" class="btn-tactile btn-primary z-column-act !pl-[19px]" disabled={!canSave || saving}>
			{saving ? 'Saving…' : 'Save'}
		</button>
		<button type="button" class="z-text-btn" onclick={onCancel} disabled={saving}>Cancel</button>
	</div>
</form>
