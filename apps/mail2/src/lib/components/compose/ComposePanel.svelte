<script module lang="ts">
	// Said once per outage: offline, every sheet opened would say it again.
	let editorFailTold = false;
	// The formatting row, as the last panel left it: someone who formats keeps it open.
	let formatRemembered = false;
	if (typeof window !== 'undefined') window.addEventListener('online', () => (editorFailTold = false));
</script>

<script lang="ts">
	import { ask } from '#lib/confirm.svelte.ts';
	import { owesAttachment, formatAttachmentSize } from '#lib/compose/attachments';
	import { AUTO_H, EDGE, PANEL_TOP, autoHeight, clamp, clampPanel, computeStep, fitPanel, focusRect } from '#lib/compose/layout';
	import { hasDraftContent } from '#lib/compose/draft-save';
	import { backLayer } from '#lib/back-layer.svelte.ts';
	import { filterContacts, highlightedSuggestion, makeRecipient, parseRecipients } from '#lib/compose/recipients';
	import { compose } from '#lib/compose/store.svelte.ts';
	import { initials } from '#lib/mail/rows';
	import RichBody from './RichBody.svelte';
	import RichToolbar from './RichToolbar.svelte';
	import ActionIcon from '#lib/components/mail/ActionIcon.svelte';
	import Tooltip from '#lib/components/ui/Tooltip.svelte';
	import { Popover } from '@ark-ui/svelte/popover';
	import { Menu } from '@ark-ui/svelte/menu';
	import { Portal } from '@ark-ui/svelte/portal';
	import { flushSync, onMount, tick, untrack } from 'svelte';
	import {
		buildSchedulePresets,
		customSendTimeMin,
		formatScheduleTime,
		isSendAtValid
	} from '#lib/compose/schedule';
	import { viewport } from '#lib/viewport.svelte.ts';
	import { prefs } from '#lib/settings.svelte.ts';
	import { fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { Draft, Recipient, RecipientField } from '#lib/compose/types';

	interface Props {
		draft: Draft;
		rootW: number;
		rootH: number;
	}

	let { draft, rootW, rootH }: Props = $props();

	let panelEl = $state<HTMLDivElement | null>(null);
	let headerEl = $state<HTMLElement | null>(null);
	let fileInputEl = $state<HTMLInputElement | null>(null);
	let fromColumn = $state<HTMLDivElement | null>(null);
	let attachButton = $state<HTMLButtonElement | null>(null);

	const fieldId = (field: RecipientField) => `compose-${field}-${draft.id}`;
	const listboxId = (field: RecipientField) => `compose-suggestions-${field}-${draft.id}`;
	const subjectId = $derived(`compose-subject-${draft.id}`);
	const bodyId = $derived(`compose-body-${draft.id}`);
	const toolsId = $derived(`compose-tools-${draft.id}`);
	/**
	 * Aa is the one formatting control. It opens the row of tools above the
	 * bar; the keys (⌘B, ⌘I, ⌘K) work with it closed. On a plain-text draft it
	 * turns formatting on, which is what opening the tools means there. Closing
	 * it only puts the tools away, except for someone who writes in plain text
	 * by choice (Settings): for them it goes back to plain text, asking first
	 * if there is formatting to lose.
	 */
	let formatOpen = $state(formatRemembered);
	const formatting = $derived(formatOpen && !draft.plain);
	async function toggleFormat() {
		if (draft.plain) {
			compose.setPlain(draft.id, false);
			formatOpen = formatRemembered = true;
			return;
		}
		if (formatOpen && prefs.composePlain) {
			await togglePlain();
			if (!draft.plain) return; // kept the formatting, so the tools stay
		}
		formatOpen = formatRemembered = !formatOpen;
	}

	/**
	 * The per-field key names. To, Cc and Bcc are one field three times over, so
	 * everything below reads the one it is drawing rather than existing thrice.
	 */
	const INPUT = { to: 'toInput', cc: 'ccInput', bcc: 'bccInput' } as const;
	const OPEN = { to: 'toOpen', cc: 'ccOpen', bcc: 'bccOpen' } as const;
	const HI = { to: 'toHi', cc: 'ccHi', bcc: 'bccHi' } as const;

	const inputOf = (field: RecipientField) => draft[INPUT[field]];
	const openOf = (field: RecipientField) => draft[OPEN[field]];
	const hiOf = (field: RecipientField) => draft[HI[field]];
	/** Nobody already on the draft is worth suggesting again, whichever row they are on. */
	const suggestionsFor = (field: RecipientField) =>
		filterContacts(compose.contacts, inputOf(field), [...draft.to, ...draft.cc, ...draft.bcc]);
	const focusField = (field: RecipientField) => document.getElementById(fieldId(field))?.focus();

	const maximized = $derived(draft.stage === 'maximized');
	/**
	 * A phone has no window manager either: the panel drops its geometry and
	 * fills the shell. Drag, resize and maximize go with it. Send stays in the
	 * action bar, bottom right, where the thumb is: the shell lifts with the
	 * keyboard (`#lib/keyboard`), so that bar sits right on top of it.
	 * A shell too short to float a panel in (a phone in landscape, a squat
	 * desktop window) gets the sheet as well.
	 */
	const sheet = $derived(viewport.phone || rootH < 520);
	const filled = $derived(maximized || sheet);
	/**
	 * Focus: the window grows, stands in the middle of the screen and the app
	 * behind it goes under a veil. What is written then stands on the reader's
	 * column. (The stage is still called `maximized`: drafts kept on a device say so.)
	 */
	const focus = $derived(maximized && !sheet);
	/** A message that speaks of an attachment and carries none: the paperclip says so, and Send asks. */
	const owes = $derived(owesAttachment(draft));
	/**
	 * Where the panel is drawn. The draft keeps the rect the user gave it; the
	 * shell may have shrunk since (a resized window), so it is fitted on the way
	 * out — slid back inside, and cut down only when the shell is smaller than
	 * the panel, where the field column scrolls instead.
	 */
	/** The key on Send is the one this keyboard has. */
	const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
	// The opening height is read from the shell once, as the window opens.
	let openH = $state(untrack(() => (rootH ? autoHeight(rootH) : 0)));
	$effect(() => {
		if (!openH && rootH) openH = autoHeight(rootH);
	});
	const rect = $derived.by(() => {
		if (maximized) return focusRect(rootW, rootH);
		const stored = {
			x: draft.x,
			y: draft.y,
			w: draft.w,
			h: draft.auto ? openH || AUTO_H : draft.h
		};
		// Not measured yet (the page is mounting): nothing to fit against.
		return rootW && rootH ? fitPanel(stored, rootW, rootH) : stored;
	});
	const height = $derived(rect.h);
	const step = $derived(computeStep(draft));
	const title = $derived(draft.subject.trim() || 'New message');
	/** What a sheet's bar says, where the subject already has a field of its own. */
	const sheetTitle = $derived(
		{
			new: 'New message',
			reply: 'Reply',
			replyAll: 'Reply all',
			forward: 'Forward',
			draft: 'Draft'
		}[draft.kind]
	);
	/**
	 * On a sheet, writing the message folds From, To, Cc and Bcc into one line:
	 * with the keyboard up, three open address rows left the text a sliver.
	 * Focus decides it — the message folds them, any address field unfolds
	 * them, and Subject leaves them as they are.
	 */
	let writing = $state(false);
	const folded = $derived(sheet && writing);
	const foldedRows = $derived(
		(['to', 'cc', 'bcc'] as const)
			.map((field) => ({
				label: { to: 'To', cc: 'Cc', bcc: 'Bcc' }[field],
				names: draft[field].map((person) => person.name || person.email).join(', ')
			}))
			.filter((row) => row.names)
	);

	/**
	 * A phone on its side with the keyboard up leaves the sheet some 150px: its
	 * bar and the action bar alone are 124. While the message has the focus there,
	 * the sheet is its bar (with Send) and the message; the rest returns with the
	 * height, when the keyboard goes. A small upright phone (some 270px over its
	 * keyboard) loses the address rows only: the action bar still fits there.
	 */
	let inBody = $state(false);
	const cramped = $derived(sheet && inBody && rootH < 300);
	const noBar = $derived(cramped && rootH < 240);

	function onFieldsFocus(event: FocusEvent) {
		const target = event.target as HTMLElement;
		inBody = !!target.closest(`#${CSS.escape(bodyId)}`);
		if (target.id !== subjectId) writing = inBody;
	}

	/** Synchronous, so the To field is focused inside the tap and the keyboard stays up. */
	function unfold() {
		flushSync(() => (writing = false));
		focusField('to');
	}

	/**
	 * A sheet's message box never flexes to nothing: squeezed (keyboard up,
	 * address rows open, files attached) the column scrolls, and the caret
	 * brings the box into view.
	 */
	const bodyFloor = $derived(sheet ? 'min-h-[84px]' : filled ? 'min-h-0' : 'min-h-[120px]');
	/** Schedule picker state — transient UI, so local state rather than the draft record. */
	let scheduleOpen = $state(false);
	let customSendTime = $state('');
	const schedulePresets = $derived.by(() => {
		void scheduleOpen; // recompute relative times each time the picker opens
		return buildSchedulePresets();
	});
	const customMin = $derived.by(() => {
		void scheduleOpen;
		return customSendTimeMin();
	});
	const sendAtDate = $derived(draft.sendAt ? new Date(draft.sendAt) : null);
	const scheduleLabel = $derived(sendAtDate ? formatScheduleTime(sendAtDate) : 'Schedule');
	/** Overlays portal to <body>, so stack them just above their own panel. */
	const overlayZ = $derived(draft.z + 1);
	/** The From row's value, as a letter writes a sender: name, then the address. */
	const fromLabel = $derived.by(() => {
		const identity = compose.identities.find((candidate) => candidate.email === draft.from);
		return identity?.name ? `${identity.name} <${identity.email}>` : (identity?.email ?? draft.from);
	});

	function pickSendAt(date: Date) {
		if (!isSendAtValid(date)) {
			compose.pushToast({ text: 'Pick a time at least a minute from now', tone: 'error' });
			return;
		}
		compose.setSendAt(draft.id, date.toISOString());
		scheduleOpen = false;
	}

	function pickCustomSendAt() {
		if (!customSendTime) return;
		pickSendAt(new Date(customSendTime));
	}

	/**
	 * Autosave state in the tabbed-studio's "Draft: …" vocabulary. The time is
	 * 24-hour like the list's, and a sheet leaves it out: at 320px it squeezed
	 * the bar's title to "N…".
	 */
	const saveLabel = $derived(
		draft.draftSaving
			? 'Saving…'
			: !draft.draftSavedAt
				? null
				: sheet
					? 'Saved'
					: `Saved ${new Date(draft.draftSavedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
	);

	/**
	 * On a phone the sheet is a whole screen, so it is a history entry: Back puts
	 * the draft in the dock instead of leaving Mail from under it. Never
	 * discarded — only a draft with nothing in it is simply closed. The dock chip
	 * needs no entry of its own; reopening it makes this one again.
	 */
	const layer = backLayer(`compose-${untrack(() => draft.id)}`);
	let entered = false;
	$effect(() => {
		if (layer.open) entered = true;
		else if (entered) {
			untrack(() =>
				hasDraftContent(draft) || draft.jmapDraftId ? compose.minimize(draft.id) : compose.close(draft.id)
			);
		}
	});
	onMount(() => {
		void layer.show();
		return () => {
			entered = false;
			void layer.hide();
		};
	});

	// Focus is requested once per draft (and again when send-without-recipients
	// nudges back to To); the panel consumes it after focusing. A frame late: a menu
	// that opened the panel (Reply all, Forward) hands focus back to its trigger as
	// it closes, in a microtask after this effect.
	$effect(() => {
		const target = draft.focusTarget;
		if (!target) return;
		compose.consumeFocus(draft.id);
		if (target !== 'body') writing = false;
		const id = target === 'subject' ? subjectId : target === 'body' ? bodyId : fieldId(target);
		requestAnimationFrame(() => {
			const field = document.getElementById(id);
			field?.focus();
			// The first rich editor of a visit is still loading and cannot take focus yet
			// (it takes the caret itself once it has). Until then the panel holds it: left
			// on the list row or the Reply button, the first words of a reply ran as shortcuts.
			if (document.activeElement !== field && !panelEl?.contains(document.activeElement)) {
				panelEl?.focus({ preventScroll: true });
			}
		});
	});

	// --- window management ---

	let drag: {
		pointerId: number;
		startX: number;
		startY: number;
		originX: number;
		originY: number;
	} | null = null;

	function startDrag(event: PointerEvent) {
		if (event.button !== 0 || sheet) return;
		compose.raise(draft.id);
		if (draft.stage === 'maximized') compose.toggleMaximize(draft.id);
		drag = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			// From where it is drawn: a fitted panel is not where the draft says.
			originX: rect.x,
			originY: rect.y
		};
		compose.setGesture(draft.id, true);
		headerEl?.setPointerCapture(event.pointerId);
	}

	function moveDrag(event: PointerEvent) {
		if (!drag || event.pointerId !== drag.pointerId) return;
		// Clamp against the live size, not the stored one (spec).
		const liveW = panelEl?.offsetWidth ?? rect.w;
		const liveH = panelEl?.offsetHeight ?? height;
		const x = clamp(
			drag.originX + (event.clientX - drag.startX),
			EDGE,
			Math.max(EDGE, rootW - liveW - EDGE)
		);
		const y = clamp(
			drag.originY + (event.clientY - drag.startY),
			PANEL_TOP,
			Math.max(PANEL_TOP, rootH - liveH - EDGE)
		);
		compose.move(draft.id, x, y);
	}

	function endDrag(event: PointerEvent) {
		if (!drag || event.pointerId !== drag.pointerId) return;
		drag = null;
		compose.setGesture(draft.id, false);
		try {
			headerEl?.releasePointerCapture(event.pointerId);
		} catch {
			// pointer capture was already released
		}
	}

	// --- resize ---

	type ResizeAxis = 'e' | 's' | 'se';
	let resize: {
		axis: ResizeAxis;
		pointerId: number;
		startX: number;
		startY: number;
		origin: { x: number; y: number; w: number; h: number };
	} | null = null;

	function startResize(event: PointerEvent, axis: ResizeAxis) {
		if (event.button !== 0 || sheet || draft.stage !== 'default') return;
		event.preventDefault();
		event.stopPropagation();
		compose.raise(draft.id);
		resize = {
			axis,
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			origin: { x: rect.x, y: rect.y, w: rect.w, h: height }
		};
		compose.setGesture(draft.id, true);
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}

	function moveResize(event: PointerEvent) {
		if (!resize || event.pointerId !== resize.pointerId) return;
		const next = { ...resize.origin };
		if (resize.axis !== 's') next.w = resize.origin.w + (event.clientX - resize.startX);
		if (resize.axis !== 'e') next.h = resize.origin.h + (event.clientY - resize.startY);
		compose.setRect(draft.id, clampPanel(next, rootW, rootH));
	}

	function endResize(event: PointerEvent) {
		if (!resize || event.pointerId !== resize.pointerId) return;
		resize = null;
		compose.setGesture(draft.id, false);
	}

	// --- address fields ---

	/** The highlight was moved by hand, so the row under it is a choice and not only the first match. */
	let steered = false;

	function onRecipientInput(event: Event, field: RecipientField) {
		steered = false;
		compose.setRecipientInput(draft.id, field, (event.currentTarget as HTMLInputElement).value);
	}

	function onRecipientKeydown(event: KeyboardEvent, field: RecipientField) {
		const items = suggestionsFor(field);
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (!openOf(field)) {
				compose.setRecipientOpen(draft.id, field, true);
				return;
			}
			const count = Math.max(items.length, 1);
			const delta = event.key === 'ArrowDown' ? 1 : -1;
			steered = true;
			compose.setRecipientHighlight(draft.id, field, (hiOf(field) + delta + count) % count);
			return;
		}
		// Send (the page's key): it commits what is typed here itself, in the one press.
		if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) return;
		if (event.key === 'Enter' || event.key === ',' || event.key === ';' || event.key === 'Tab') {
			// Only what can be seen is committed: the row highlighted in an open
			// list, or a typed address. With neither the key keeps its own job —
			// Tab and Shift+Tab move on, Enter does nothing.
			let highlighted = highlightedSuggestion(openOf(field), items, hiOf(field));
			const text = inputOf(field);
			// A whole address typed by hand is who the mail is for. The first row of
			// the list only contains it (`ann@corp.com` finds joann@corp.com): it
			// takes over when it is that same address, or was picked with the arrows.
			const typed = highlighted && !steered ? makeRecipient(text) : null;
			if (typed && typed.email.toLowerCase() !== highlighted?.email.toLowerCase()) highlighted = null;
			if (!highlighted && parseRecipients(text).length === 0) {
				// Inside a quoted name the comma is a letter: "Doe, Jane" <j@x.io>.
				const quoting = text.split('"').length % 2 === 0;
				if ((event.key === ',' || event.key === ';') && !quoting) event.preventDefault();
				return;
			}
			event.preventDefault();
			compose.addRecipient(draft.id, field, text, highlighted);
			refocusAfterCommit(field);
			return;
		}
		if (event.key === 'Escape') {
			if (openOf(field)) {
				// Closes the suggestion list only — must not minimize the panel.
				event.preventDefault();
				event.stopPropagation();
				compose.setRecipientOpen(draft.id, field, false);
			}
			return;
		}
		if (event.key === 'Backspace') {
			compose.backspaceRemoveRecipient(draft.id, field);
		}
	}

	/**
	 * Tab stays in the panel: past the last button it comes round to the title
	 * bar's (nothing else reached them going forward), not out onto the page
	 * underneath, where the next key would be a shortcut. The panel walks it
	 * itself, in the order a message is written: To, Subject, the message, then
	 * Send. Discard and the rest of the bar come after Send.
	 */
	function wrapTab(event: KeyboardEvent) {
		if (event.key !== 'Tab' || event.defaultPrevented || !panelEl) return;
		const stops = [
			...panelEl.querySelectorAll<HTMLElement>('button, input, select, textarea, trix-editor, [tabindex]')
		].filter((el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && el.getClientRects().length > 0);
		const body = panelEl.querySelector<HTMLElement>(`#${CSS.escape(bodyId)}`);
		// The rich editor is a stop the query misses.
		if (body && !stops.includes(body)) {
			const after = stops.findIndex((el) => body.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
			stops.splice(after < 0 ? stops.length : after, 0, body);
		}
		const subject = stops.findIndex((el) => el.id === subjectId);
		if (!sheet && subject >= 0 && body) {
			// The subject is drawn in the bar, above the addresses, and still comes after
			// them: To, Cc, Subject, message.
			const [field] = stops.splice(subject, 1);
			stops.splice(stops.indexOf(body), 0, field);
			// Cc, Bcc and the buttons that take a row away are not on the way from To
			// to the subject: a subject typed after Tab pressed Cc at its first space.
			// They come before the address rows, which is where Shift+Tab finds them.
			const late = stops.filter((el) => 'tabLate' in el.dataset);
			if (late.length > 0) {
				const rest = stops.filter((el) => !late.includes(el));
				const from = rest.findIndex((el) => 'composeFrom' in el.dataset);
				rest.splice(from + 1, 0, ...late);
				stops.splice(0, stops.length, ...rest);
			}
		}
		// What is written is next sent: Send follows the message, before Discard and the tools.
		const send = stops.find((el) => 'composeSend' in el.dataset);
		if (send && body) {
			stops.splice(stops.indexOf(send), 1);
			stops.splice(stops.indexOf(body) + 1, 0, send);
		}
		const active = document.activeElement as HTMLElement;
		const at = stops.indexOf(body?.contains(active) ? body : active);
		if (at < 0) return;
		event.preventDefault();
		stops[(at + (event.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
	}

	/**
	 * A pasted list becomes chips at once, however it is separated. One line of
	 * input would run its lines together, and left as text the whole list was one
	 * recipient. A single address pastes as text, to be finished or confirmed.
	 */
	function onRecipientPaste(event: ClipboardEvent, field: RecipientField) {
		const text = event.clipboardData?.getData('text/plain') ?? '';
		if (parseRecipients(text).length < 2 && !/[\n\r]/.test(text.trim())) return;
		event.preventDefault();
		compose.addRecipient(draft.id, field, `${inputOf(field)} ${text}`, null);
	}

	/** The address row being typed in. Text left in any other is not an address (leaving a row commits those). */
	let typingIn = $state<RecipientField | null>(null);
	const strayText = (field: RecipientField) =>
		inputOf(field).trim().length > 0 && (typingIn !== field || !!draft.sendError);

	// Picking a recipient must move focus after the input's own focus
	// restore, hence the double rAF plus a fresh DOM query (spec). Focus stays
	// in the field: the next thing typed is as likely a second address as a
	// subject, and Tab moves on.
	function refocusAfterCommit(field: RecipientField) {
		requestAnimationFrame(() => requestAnimationFrame(() => focusField(field)));
	}

	/**
	 * Cc and Bcc: the button pressed is gone with the change, and focus with it
	 * — to <body>, where the address typed next ran the list's shortcuts. The
	 * new field takes it, synchronously, so a phone's keyboard stays up.
	 */
	function showFields(fields: ('cc' | 'bcc')[]) {
		flushSync(() => fields.forEach((field) => compose.showRecipientField(draft.id, field, true)));
		focusField(fields[0]!);
	}

	/**
	 * A ✕ that takes its own row away would drop focus on <body> the same way.
	 * It stays in the panel — on the panel itself rather than a field, so
	 * removing something does not raise a phone's keyboard.
	 */
	function removing(remove: () => void) {
		flushSync(remove);
		if (!panelEl?.contains(document.activeElement)) panelEl?.focus({ preventScroll: true });
	}

	/** Anything outside the panels, clicked or focused, takes the keyboard back: see `compose.keysIn`. */
	function releaseKeys(event: Event) {
		if (!(event.target as Element | null)?.closest?.('[role="dialog"]')) compose.keysIn = null;
	}

	// --- editing a chip ---

	/**
	 * A chip hands its text back rather than only offering to be deleted: one
	 * wrong letter in the fourth of four addresses used to mean retyping it.
	 */
	let editing = $state<{ field: RecipientField; email: string } | null>(null);
	let editText = $state('');
	let editBad = $state(false);

	function startEdit(event: MouseEvent, field: RecipientField, person: Recipient) {
		event.stopPropagation();
		editing = { field, email: person.email };
		editBad = false;
		// `Name <address>` round-trips through `makeRecipient`, so correcting the
		// address keeps the name that came with it — quoted, or a name with a
		// comma in it ("Doe, Jane") would come back as two entries.
		const name = person.name.trim().replaceAll('"', '');
		editText = name ? `${/[,;<>@]/.test(name) ? `"${name}"` : name} <${person.email}>` : person.email;
	}

	/**
	 * Text that is no address is not a deletion (only emptying the chip is):
	 * Enter keeps it open and marked, leaving it puts the chip back as it was.
	 */
	function commitEdit(leaving = false) {
		if (!editing) return;
		if (editText.trim() && parseRecipients(editText).length === 0) {
			if (leaving) editing = null;
			else editBad = true;
			return;
		}
		const { field, email } = editing;
		editing = null;
		compose.editRecipient(draft.id, field, email, editText);
	}

	function onEditKeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' || event.key === 'Tab') {
			const field = editing?.field;
			// Send (the page's key) takes the correction with it.
			const send = event.key === 'Enter' && (event.metaKey || event.ctrlKey);
			if (!send) event.preventDefault();
			commitEdit();
			// Still open: not an address, so nothing moves on and nothing is sent.
			if (editing) event.preventDefault();
			else if (field && !send) focusField(field);
		} else if (event.key === 'Escape') {
			// Abandons the edit only — must not minimize the panel.
			event.preventDefault();
			event.stopPropagation();
			editing = null;
		}
	}

	/** An edit starts with the whole address selected: most of them are replacements. */
	function takeEdit(node: HTMLInputElement) {
		node.focus();
		// After the binding has put the text in: selecting before it selected nothing.
		void tick().then(() => node.select());
	}

	function onSubjectKeydown(event: KeyboardEvent) {
		// Not Send (the page's key).
		if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
			event.preventDefault();
			// The message marks itself opened as it takes focus, and reads that it had not been.
			document.getElementById(bodyId)?.focus();
		}
	}

	/**
	 * Going plain keeps the words and nothing else, and there is no way back:
	 * when the message has more than words in it, ask first.
	 */
	/**
	 * Discard still has its Undo, but that is a line at the foot of the screen
	 * for a few seconds: easy to miss after a slip onto the red button. A draft
	 * with anything written in it asks first; an empty one just goes.
	 */
	async function discard() {
		if (hasDraftContent(draft)) {
			const sure = await ask({ title: 'Discard this draft?', body: 'What you wrote and attached is removed.', action: 'Discard' });
			if (!sure) return;
		}
		compose.discard(draft.id);
	}

	/**
	 * Ctrl+K works with the formatting row closed, and the link box lives in that
	 * row: it opens with it, and the address field takes the caret it could not
	 * take while hidden.
	 */
	async function showLinkBox() {
		if (formatOpen) return;
		formatOpen = formatRemembered = true;
		await tick();
		document.getElementById(toolsId)?.querySelector<HTMLInputElement>('input[name="href"]')?.focus();
	}

	async function togglePlain() {
		const more = /<(?!\/?(?:div|br|blockquote)\b)[a-z]/i.test(draft.bodyHtml);
		if (!draft.plain && more) {
			const sure = await ask({ title: 'Switch to plain text?', body: 'The formatting and any pictures in the message will be removed.', action: 'Switch to plain text' });
			if (!sure) return;
		}
		compose.setPlain(draft.id, !draft.plain);
	}

	/**
	 * A file taken away by keyboard hands the focus on: to the file that took its
	 * place, the one before it, or the paperclip when it was the last.
	 */
	function removeAttachment(id: string) {
		const buttons = () => [...(panelEl?.querySelectorAll<HTMLElement>('[data-attachment-remove]') ?? [])];
		const before = buttons();
		const at = before.findIndex((button) => button.dataset.attachmentRemove === id);
		const held = before[at] === document.activeElement;
		removing(() => compose.removeAttachment(draft.id, id));
		if (!held) return;
		const after = buttons();
		(after[Math.min(at, after.length - 1)] ?? attachButton)?.focus();
	}

	function removeChip(event: MouseEvent, field: RecipientField, email: string) {
		event.stopPropagation();
		removing(() => compose.removeRecipient(draft.id, field, email));
		// At a desk the next thing typed is the address that replaces it.
		if (!sheet) focusField(field);
	}

</script>

<svelte:window onpointerdown={releaseKeys} onfocusin={releaseKeys} />


<!-- Primary, and recessed until there is a recipient — in any of the three rows; the key sits inside it on a desk. -->
{#snippet sendButton(compact: boolean)}
	<button
		type="button"
		class="btn-tactile btn-primary shrink-0 whitespace-nowrap {compact ? '!h-11 !px-4 !text-[14px] !font-semibold' : '!h-[30px] !px-3.5'}"
		disabled={draft.sending || draft.to.length + draft.cc.length + draft.bcc.length === 0}
		data-compose-send
		onclick={() => void compose.sendDraft(draft.id)}
	>
		{draft.sendAt ? 'Schedule send' : draft.sending ? 'Sending…' : 'Send'}
		{#if !compact}
			<kbd class="z-kbd z-kbd-inverse !h-[18px]" aria-hidden="true">{mac ? '⌘↵' : 'Ctrl ↵'}</kbd>
		{/if}
	</button>
{/snippet}


<!--
	One address row, for whichever of the three it is drawing. `label` names
	it at the start of the row, as From is named.
-->
{#snippet addressRow(field: RecipientField, label: string)}
	{@const list = draft[field]}
	{@const items = suggestionsFor(field)}
	<div class="relative flex min-h-[28px] shrink-0 items-start gap-2.5 border-b border-[var(--z-hairline)] py-2 has-[input:focus]:border-[var(--z-accent)] max-md:min-h-8 max-md:py-2.5">
		<!-- The row's name, always there: a row of chips with no word beside it could be To or Cc. -->
		<label for={fieldId(field)} class="flex h-[26px] w-[34px] shrink-0 items-center text-sm text-[var(--z-soft)] max-md:h-8">{label}</label>

		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<div
			class="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-[6px]"
			onclick={() => focusField(field)}
		>
			<!-- No key: a recipient has no id, and an address that came in twice would be a duplicate one. -->
			{#each list as person, index (index)}
				{#if editing?.field === field && editing.email === person.email}
					<!-- The chip, opened. It keeps the chip's shape so the row does not
					     jump, and grows with what is typed into it. -->
					<input
						use:takeEdit
						bind:value={editText}
						onkeydown={onEditKeydown}
						oninput={() => (editBad = false)}
						onblur={() => commitEdit(true)}
						aria-invalid={editBad}
						size={Math.max(editText.length + 1, 12)}
						aria-label="Edit {person.name || person.email}"
						autocomplete="off"
						autocapitalize="none"
						autocorrect="off"
						spellcheck="false"
						enterkeyhint="done"
						class="h-[26px] max-w-full min-w-0 rounded-[3px] border bg-[var(--z-canvas)] px-2 text-[13px] font-medium focus:outline-none max-md:text-base"
						style:border-color={editBad ? 'var(--z-danger)' : 'var(--z-accent)'}
						style:color={editBad ? 'var(--z-danger)' : 'var(--z-ink)'}
					/>
				{:else}
					{@const revealEmail =
						person.name.trim().length > 0 && person.name.trim() !== person.email.trim()}
					<!--
						A recipient is a small graphite part of the field: no person's
						colour, as nowhere in the suite (a hue says what state a thing is
						in, never who it is). Hovering the name reveals the address in
						the app's tooltip, the only one; clicking it opens the chip for editing.
					-->
					<Tooltip disabled={!revealEmail} zIndex={overlayZ}>
						{#snippet trigger({ props })}
							<span
								{...props}
								class="flex h-[26px] items-center gap-1 rounded-[3px] border border-[var(--z-line)] bg-[var(--z-canvas)] px-0.5 text-[13px] font-medium text-[var(--z-ink)]"
							>
								<button
									type="button"
									class="max-w-[240px] truncate rounded-[2px] px-1.5 transition-colors hover:bg-[var(--z-selected)]"
									aria-label="Edit {person.name || person.email}"
									onpointerdown={(event) => event.stopPropagation()}
									onclick={(event) => startEdit(event, field, person)}
								>
									{person.name || person.email}
								</button>
								<button
									type="button"
									class="relative flex size-[18px] shrink-0 items-center justify-center rounded-[2px] text-[var(--z-muted)] transition-colors hover:bg-[var(--z-selected)] hover:text-[var(--z-ink)] pointer-coarse:after:absolute pointer-coarse:after:-inset-y-[7px] pointer-coarse:after:-right-1.5 pointer-coarse:after:-left-2"
									aria-label="Remove {person.name || person.email}"
									onpointerdown={(event) => event.stopPropagation()}
									onclick={(event) => removeChip(event, field, person.email)}
								>
									<svg class="size-2.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
										<path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
									</svg>
								</button>
							</span>
						{/snippet}
						<div class="flex min-w-0 items-center gap-2">
							<span
								class="flex size-[22px] shrink-0 items-center justify-center rounded-[5px] border border-[var(--z-line)] text-[11px] font-bold text-[var(--z-strong)]"
								aria-hidden="true"
							>
								{initials(person.name, person.email)}
							</span>
							<span class="min-w-0">
								<span class="block truncate text-[13px] font-semibold text-[var(--z-body)]">{person.name}</span>
								<span class="block truncate text-xs text-[var(--z-soft)]">{person.email}</span>
							</span>
						</div>
					</Tooltip>
				{/if}
			{/each}
			<!--
				Names and addresses share the field, so this stays a text keyboard:
				the email one has no comfortable space, and autocorrect would rewrite
				an address. Done commits the chip.
			-->
			<input
				id={fieldId(field)}
				type="text"
				value={inputOf(field)}
				oninput={(event) => onRecipientInput(event, field)}
				onkeydown={(event) => onRecipientKeydown(event, field)}
				onpaste={(event) => onRecipientPaste(event, field)}
				onfocus={() => (typingIn = field)}
				onblur={() => {
					typingIn = null;
					compose.commitPendingRecipient(draft.id, field);
				}}
				aria-invalid={strayText(field) || undefined}
				role="combobox"
				aria-expanded={openOf(field)}
				aria-autocomplete="list"
				aria-controls={listboxId(field)}
				aria-label={label}
				autocomplete="off"
				autocapitalize="none"
				autocorrect="off"
				spellcheck="false"
				enterkeyhint="done"
				class="h-[26px] min-w-[120px] flex-1 basis-[120px] border-0 bg-transparent max-[359px]:min-w-[72px] max-[359px]:basis-[72px] text-sm text-[var(--z-ink)] placeholder:text-[var(--z-soft)] focus:outline-none aria-invalid:text-[var(--z-danger)] max-md:text-base"
			/>

			{#if openOf(field)}
				<!--
					The box hangs over the Subject row. With nobody to suggest it must not
					take the click meant for Subject: a typed address needs no box at a desk
					(Enter, Tab and leaving the field all add it), and "No matching
					contacts" lets the pointer through — the field then loses focus, which
					closes it.
				-->
				{@const typed = items.length === 0 && parseRecipients(inputOf(field)).length > 0}
				<div
					id={listboxId(field)}
					role="listbox"
					aria-label="Contact suggestions"
					class="absolute top-[calc(100%+4px)] left-[44px] z-5 max-h-[214px] w-[min(360px,calc(100%-44px))] overflow-y-auto rounded-[7px] border border-[var(--z-float-edge)] bg-[var(--z-surface)] p-1.5 {typed
						? 'pointer-fine:hidden'
						: items.length === 0
							? 'pointer-events-none'
							: ''}"
				>
					{#each items as suggestion, index (suggestion.email)}
						<button
							type="button"
							role="option"
							aria-selected={index === hiOf(field)}
							class="flex w-full items-center gap-2.5 rounded-[4px] border px-[9px] py-1.5 text-left transition-colors {index ===
							hiOf(field)
								? 'border-transparent bg-[var(--z-sunken)]' : 'border-transparent'}"
							onmousedown={(event) => event.preventDefault()}
							onclick={() => {
								compose.addRecipient(draft.id, field, inputOf(field), suggestion);
								refocusAfterCommit(field);
							}}
						>
							<span
								class="flex size-[26px] shrink-0 items-center justify-center rounded-[5px] border border-[var(--z-line)] text-[11px] font-bold text-[var(--z-strong)] max-md:text-[12px]"
							>
								{initials(suggestion.name, suggestion.email)}
							</span>
							<span class="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--z-body)]">
								{suggestion.name || suggestion.email}
							</span>
							<span class="min-w-0 truncate text-xs text-[var(--z-soft)] max-md:hidden">{suggestion.email}</span>
							{#if suggestion.meta}
								<span class="shrink-0 text-[11px] text-[var(--z-soft)] max-md:hidden">{suggestion.meta}</span>
							{/if}
							{#if index === hiOf(field)}
								<kbd class="z-kbd" aria-hidden="true">↵</kbd>
							{/if}
						</button>
					{/each}
					{#if items.length === 0}
						{#if typed}
							<!-- An address nobody in the list has: Done adds it, and so does this row — the only way a touch screen can be told about. -->
							<button
								type="button"
								role="option"
								aria-selected="true"
								class="w-full truncate rounded-[8px] px-2.5 py-1.5 text-left text-[13px] text-[var(--z-soft)] pointer-coarse:py-2.5"
								onmousedown={(event) => event.preventDefault()}
								onclick={() => {
									compose.addRecipient(draft.id, field, inputOf(field), null);
									refocusAfterCommit(field);
								}}
							>
								Add {inputOf(field).trim()}
							</button>
						{:else}
							<p class="px-2.5 py-1.5 text-[13px] text-[var(--z-soft)]">No matching contacts</p>
						{/if}
					{:else}
						<div
							class="mt-1 flex items-center justify-end gap-3 border-t border-[var(--z-hairline)] px-2 pt-1.5 text-[11px] text-[var(--z-soft)] max-md:hidden"
						>
							<span class="flex items-center gap-1"><kbd class="z-kbd" aria-hidden="true">↑↓</kbd> navigate</span>
							<span class="flex items-center gap-1"><kbd class="z-kbd" aria-hidden="true">↵</kbd> add</span>
							<span class="flex items-center gap-1"><kbd class="z-kbd" aria-hidden="true">esc</kbd> dismiss</span>
						</div>
					{/if}
				</div>
			{/if}
		</div>

		{#if field === 'to'}
			<!--
				Cc and Bcc used to live inside the chip row, so the first recipient
				pushed them onto a line of their own. They hold the row's right edge
				now: the chips wrap under themselves and these stay where they were.

				A phone gets one chevron instead of two words, and it opens both.
				Two labelled buttons cost ~100px of a 390px screen — width the names
				need more, and each row carries its own ✕ for whichever you did not
				want.
			-->
			{#if !draft.ccShown || !draft.bccShown}
				<div class="flex h-[26px] shrink-0 items-center gap-1 max-md:h-8">
					<button
						type="button"
						class="btn-tactile relative !size-8 !rounded-[5px] !p-0 before:absolute before:-inset-[5px] before:content-[''] md:hidden"
						aria-label="Show Cc and Bcc"
						title="Cc and Bcc"
						onclick={() => showFields(draft.ccShown ? ['bcc'] : ['cc', 'bcc'])}
					>
						<svg class="size-4 text-[var(--z-strong)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
						</svg>
					</button>
					{#if !draft.ccShown}
						<button
							type="button"
							class="btn-tactile !h-[22px] !rounded-[4px] !px-2 !text-[11px] max-md:hidden"
							data-tab-late
							onclick={() => showFields(['cc'])}
						>
							Cc
						</button>
					{/if}
					{#if !draft.bccShown}
						<button
							type="button"
							class="btn-tactile !h-[22px] !rounded-[4px] !px-2 !text-[11px] max-md:hidden"
							data-tab-late
							onclick={() => showFields(['bcc'])}
						>
							Bcc
						</button>
					{/if}
				</div>
			{/if}
		{:else}
			<span class="flex h-[26px] shrink-0 items-center max-md:h-8">
				<button
					type="button"
					class="relative flex size-[22px] items-center justify-center rounded-[4px] text-[var(--z-muted)] transition-colors hover:bg-[var(--z-sunken)] hover:text-[var(--z-ink)] max-md:size-8 max-md:rounded-[8px] max-md:before:absolute max-md:before:-inset-1 max-md:before:content-['']"
					aria-label="Remove {label}"
					data-tab-late
					onclick={() => removing(() => compose.showRecipientField(draft.id, field as 'cc' | 'bcc', false))}
				>
					<svg class="size-3 max-md:size-[15px]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
					</svg>
				</button>
			</span>
		{/if}
	</div>
{/snippet}

<!--
	The attachment strip. A window pins it above the action bar, up to three rows
	of chips before it scrolls. A sheet has it scroll with the message instead:
	pinned, one file and the keyboard left the message no height at all.
-->
{#snippet attachmentStrip()}
	{#if draft.attachments.length > 0}
		<!-- Up to three rows of chips before it scrolls. -->
		<div
			class="flex shrink-0 flex-wrap content-start gap-2 pt-3 pb-3 {sheet
				? '-mx-4 px-4'
				: 'max-h-[130px] overflow-y-auto [scrollbar-width:thin]'} {focus
				? 'px-[max(16px,calc((100%_-_var(--z-letter-width))/2))]'
				: sheet
					? ''
					: 'px-4'}"
		>
			{#each draft.attachments as attachment (attachment.id)}
				{@const failed = attachment.status === 'error'}
				<!--
					The reader's file, at the size of a row: an outline, the clip, the name and size
					in the mono. Uploading replaces the size with a progress rule; a failure turns
					the chip into the discard channel and offers Retry: the file is kept until it lands.
				-->
				<span
					class="flex h-[30px] max-w-full shrink-0 items-center gap-2 rounded-[5px] border pr-1 pl-2 {failed
						? 'border-[var(--z-ch-discard-stroke)] bg-[var(--z-ch-discard-fill)]'
						: 'border-[var(--z-line)]'}"
				>
					<ActionIcon name="clip" class="size-[15px] shrink-0 {failed ? 'text-[var(--z-ch-discard-ink)]' : 'text-[var(--z-muted)]'}" />
					<span class="z-mono max-w-[180px] min-w-0 truncate text-[12px] {failed ? 'text-[var(--z-ch-discard-ink)]' : 'text-[var(--z-ink)]'}">
						{attachment.name}
					</span>
					{#if attachment.status === 'uploading'}
						<span class="z-upload-rule inline-flex h-[5px] w-7 overflow-hidden rounded-full bg-[var(--z-hairline)]" aria-label="Uploading" role="progressbar">
							<span class="block h-full w-3/5 bg-[var(--z-accent)]"></span>
						</span>
					{:else if failed}
						<span class="z-mono shrink-0 text-[12px] text-[var(--z-ch-discard-ink)]">Failed · {formatAttachmentSize(attachment.size)}</span>
						<button
							type="button"
							class="btn-tactile !h-[22px] !rounded-[3px] !border-[var(--z-ch-discard-line)] !px-2 !text-[12px] !font-semibold !text-[var(--z-ch-discard-ink)]"
							onclick={() => compose.retryAttachment(draft.id, attachment.id)}
						>
							Retry
						</button>
					{:else}
						<span class="z-mono shrink-0 text-[12px] text-[var(--z-muted)]">{formatAttachmentSize(attachment.size)}</span>
					{/if}
					<button
						type="button"
						class="z-icon-btn !size-[22px] !rounded-[3px] {failed ? 'hover:!bg-[color-mix(in_oklab,var(--z-surface)_70%,transparent)]' : ''}"
						aria-label="Remove {attachment.name}"
						data-attachment-remove={attachment.id}
						onclick={() => removeAttachment(attachment.id)}
					>
						<svg class="size-2.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
						</svg>
					</button>
				</span>
			{/each}
		</div>
	{/if}
{/snippet}

{#if focus}
	<!-- The veil: the app is still there, and nothing of it can be read. A press on it leaves Focus. -->
	<div
		class="absolute inset-0 bg-[var(--z-veil)] backdrop-blur-[3px]"
		style:z-index={draft.z}
		aria-hidden="true"
		transition:fade={{ duration: prefersReducedMotion.current ? 0 : 180 }}
		onclick={() => compose.toggleMaximize(draft.id)}
	></div>
{/if}
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	bind:this={panelEl}
	role="dialog"
	tabindex="-1"
	aria-modal={focus || undefined}
	data-formatting={formatting || undefined}
	aria-label="Compose: {title}"
	class="absolute flex flex-col overflow-hidden bg-[var(--z-surface)] {sheet
		? 'inset-0'
		: 'rounded-[7px] border border-[var(--z-float-edge)]'} {draft.gesture
		? 'transition-none'
		: 'transition-[left,top,width,height] duration-[180ms] motion-reduce:transition-none'}"
	style:left={sheet ? undefined : `${rect.x}px`}
	style:top={sheet ? undefined : `${rect.y}px`}
	style:width={sheet ? undefined : `${rect.w}px`}
	style:height={sheet ? undefined : `${height}px`}
	style:z-index="{draft.z}"
	onpointerdown={() => compose.raise(draft.id)}
	onfocusin={() => (compose.keysIn = draft.id)}
	onkeydown={wrapTab}
>
	<!-- Header / drag handle -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		bind:this={headerEl}
		class="flex shrink-0 touch-none items-center border-b border-[var(--z-hairline)] select-none {sheet
			? 'h-[60px] gap-2 bg-[var(--z-surface)] px-2.5'
			: `h-[44px] cursor-grab gap-2.5 bg-[var(--z-hover)] pr-2.5 active:cursor-grabbing ${focus ? 'pl-[max(14px,calc((100%_-_var(--z-letter-width))/2_-_2px))]' : 'pl-3.5'}`}"
		onpointerdown={startDrag}
		onpointermove={moveDrag}
		onpointerup={endDrag}
		onpointercancel={endDrag}
		ondblclick={() => compose.toggleMaximize(draft.id)}
	>
		{#if sheet}
			<!--
				A sheet is one screen, so it gets the reader's rule: the way out alone
				at the left edge, and targets sized for a thumb. Send is in the action
				bar over the keyboard, unless the sheet is too cramped for that bar. The bar says what kind of message this is
				rather than repeating a truncated subject — that is a field two rows
				down, and the only thing the window header has to tell panels apart.
			-->
			<button
				type="button"
				class="btn-tactile !size-11 !p-0"
				aria-label="Close draft"
				onpointerdown={(event) => event.stopPropagation()}
				onclick={() => compose.close(draft.id)}
			>
				<svg class="size-[17px] text-[var(--z-strong)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
				</svg>
			</button>
			<span class="min-w-0 flex-1 truncate pl-1 text-[15px] font-bold text-[var(--z-ink)]">{sheetTitle}</span>
			{#if saveLabel}
				<span class="z-mono shrink-0 text-[12px] text-[var(--z-soft)]">{saveLabel}</span>
			{/if}
			<button
				type="button"
				class="btn-tactile !size-11 !p-0"
				aria-label="Minimize"
				onpointerdown={(event) => event.stopPropagation()}
				onclick={() => compose.minimize(draft.id)}
			>
				<svg class="size-[17px] text-[var(--z-strong)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="M3.5 8h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
				</svg>
			</button>
			{#if noBar}{@render sendButton(true)}{/if}
		{:else}
				<!--
					The subject is the window's title, written where it is read. The field
					is as wide as its words (the hidden twin sizes it), so the rest of the
					bar still drags the window.
				-->
				<!-- svelte-ignore a11y_no_static_element_interactions -->
				<span
					class="-ml-1.5 inline-grid min-w-0 shrink items-center text-[13px] font-semibold"
					onpointerdown={(event) => event.stopPropagation()}
					ondblclick={(event) => event.stopPropagation()}
				>
					<span class="invisible col-start-1 row-start-1 overflow-hidden px-1.5 whitespace-pre" aria-hidden="true">{draft.subject || 'Subject'}</span>
					<input
						id={subjectId}
						type="text"
						value={draft.subject}
						placeholder="Subject"
						aria-label="Subject"
						size="1"
						autocomplete="off"
						enterkeyhint="next"
						oninput={(event) =>
							compose.patch(draft.id, {
								subject: (event.currentTarget as HTMLInputElement).value,
								sendError: null
							})}
						onkeydown={onSubjectKeydown}
						class="col-start-1 row-start-1 w-full min-w-0 rounded-[4px] border-0 bg-transparent px-1.5 font-[inherit] text-[var(--z-ink)] placeholder:font-normal placeholder:text-[var(--z-soft)] h-7 text-ellipsis hover:bg-[var(--z-hairline)] focus:bg-[var(--z-surface)] focus:outline-1 focus:-outline-offset-1 focus:outline-[var(--z-accent)]"
					/>
				</span>
				<!-- Never less than this: with a long subject it is what is left of the bar to drag the window by. -->
				<span class="min-w-12 flex-1" aria-hidden="true"></span>
			{#if saveLabel}
				<span class="z-mono shrink-0 text-[12px] text-[var(--z-soft)]">{saveLabel}</span>
			{/if}

			<div class="flex items-center gap-1">
				<button
					type="button"
					class="z-icon-btn hover:!bg-[var(--z-hairline)]"
					aria-label="Minimize"
					title="Keep at the bottom of the screen"
					onpointerdown={(event) => event.stopPropagation()}
					onclick={() => compose.minimize(draft.id)}
				>
					<svg class="size-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path d="M3.5 8h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
					</svg>
				</button>
				<!-- Focus, where a window has Maximize: bigger alone was a bigger box over the same busy page. -->
				<button
					type="button"
					class="z-icon-btn hover:!bg-[var(--z-hairline)]"
					aria-label={maximized ? 'Leave focus' : 'Focus'}
					title={maximized ? 'Leave focus (Esc)' : 'Focus: only this message'}
					aria-pressed={maximized}
					onpointerdown={(event) => event.stopPropagation()}
					onclick={() => compose.toggleMaximize(draft.id)}
				>
					<svg class="size-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
						{#if maximized}
							<path d="M6 3.5V5a1 1 0 0 1-1 1H3.5M12.5 6H11a1 1 0 0 1-1-1V3.5M10 12.5V11a1 1 0 0 1 1-1h1.5M3.5 10H5a1 1 0 0 1 1 1v1.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
						{:else}
							<path d="M3.5 6V4.5a1 1 0 0 1 1-1H6M10 3.5h1.5a1 1 0 0 1 1 1V6M12.5 10v1.5a1 1 0 0 1-1 1H10M6 12.5H4.5a1 1 0 0 1-1-1V10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
						{/if}
					</svg>
				</button>
				<button
					type="button"
					class="z-icon-btn hover:!bg-[var(--z-hairline)]"
					aria-label="Close draft"
					title="Save to Drafts and close"
					onpointerdown={(event) => event.stopPropagation()}
					onclick={() => compose.close(draft.id)}
				>
					<svg class="size-3" viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path d="M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
					</svg>
				</button>
			</div>
		{/if}
	</div>

	<!-- Fields. In Focus they stand on the reader's column, in the middle of the window: what is written stands where it will be read. -->
	<div class="flex min-h-0 flex-1 flex-col overflow-y-auto {focus ? 'px-[max(16px,calc((100%_-_var(--z-letter-width))/2))]' : 'px-4'}" onfocusin={onFieldsFocus}>
		<!--
			To, Cc and Bcc are one row drawn three times. Each is a chip list with
			completion over the same address book, so a wrong address in Cc is
			caught where a wrong address in To always was — the two used to be bare
			comma-separated inputs that were only parsed at send. Each row names
			itself at its start, as From does.
		-->
		<!-- Only an account with aliases has a choice to make, so only then is there a row. -->
		{#if cramped}
			<!-- Only the message: see `cramped`. -->
		{:else if folded}
			<button
				type="button"
				class="flex h-[54px] shrink-0 items-center gap-2.5 border-b border-[var(--z-hairline)] text-left text-base"
				aria-label="Edit recipients"
				onclick={unfold}
			>
				<span class="min-w-0 flex-1 truncate text-[var(--z-ink)]">
					{#each foldedRows as row, index (row.label)}
						{#if index > 0}<span class="mx-1.5 text-[var(--z-faint)]">·</span>{/if}
						<span class="text-[var(--z-soft)]">{row.label}</span> {row.names}
					{:else}
						<span class="text-[var(--z-soft)]">To</span>
					{/each}
				</span>
				<svg class="size-4 shrink-0 text-[var(--z-strong)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
				</svg>
			</button>
		{:else if compose.identities.length > 1}
			<!-- The app's own menu, not a <select>: the browser draws an open select in its own face and colours. -->
			<div class="flex h-[45px] shrink-0 items-center gap-2.5 border-b border-[var(--z-hairline)] max-md:h-[54px]">
				<span class="w-[34px] shrink-0 text-sm text-[var(--z-soft)]" id="compose-from-{draft.id}">From</span>
				<!-- The menu hangs from the row's value column, as an address row's suggestions do: same edge, same width. -->
				<div bind:this={fromColumn} class="flex h-full min-w-0 flex-1 items-center">
				<Menu.Root
					positioning={{ placement: 'bottom-start', gutter: 4, overflowPadding: 12, getAnchorRect: () => fromColumn?.getBoundingClientRect() ?? null }}
					lazyMount
					unmountOnExit
				>
					<!-- The arrow stands beside the value it opens, not at the far end of the row. -->
					<Menu.Trigger
						class="flex h-full max-w-full min-w-0 cursor-pointer items-center gap-1.5 text-left text-sm text-[var(--z-ink)] max-md:text-base"
						aria-labelledby="compose-from-{draft.id} compose-from-value-{draft.id}"
						data-compose-from
					>
						<span class="min-w-0 truncate" id="compose-from-value-{draft.id}">{fromLabel}</span>
						<svg class="pointer-events-none size-4 shrink-0 text-[var(--z-strong)]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
						</svg>
					</Menu.Trigger>
					<Portal>
						<Menu.Positioner style={`z-index: ${overlayZ}`}>
							<!-- One width for the panel's lists: this one and the address rows' suggestions. -->
							<Menu.Content class="z-menu w-[min(360px,var(--reference-width))]">
								{#each compose.identities as identity (identity.email)}
									{@const picked = identity.email === draft.from}
									<Menu.Item
										value={identity.email}
										class="z-menu-item flex items-baseline gap-2 {viewport.phone ? 'min-h-11 !items-center' : ''} {picked ? '!bg-[var(--z-selected)] !font-semibold !text-[var(--z-ink)]' : ''}"
										aria-current={picked ? 'true' : undefined}
										onSelect={() => compose.setFrom(draft.id, identity.email)}
									>
										{#if identity.name}<span class="shrink-0">{identity.name}</span>{/if}
										<span class="min-w-0 truncate {identity.name ? 'font-normal text-[var(--z-muted)]' : ''}">{identity.email}</span>
									</Menu.Item>
								{/each}
							</Menu.Content>
						</Menu.Positioner>
					</Portal>
				</Menu.Root>
				</div>
			</div>
		{/if}
		{#if !folded}
			{@render addressRow('to', 'To')}
			{#if draft.ccShown}{@render addressRow('cc', 'Cc')}{/if}
			{#if draft.bccShown}{@render addressRow('bcc', 'Bcc')}{/if}
		{/if}

		<!-- A window writes its subject in its title bar; a sheet has no such bar and keeps the row. -->
		{#if sheet}
		<!-- Subject -->
		<div class="{cramped ? 'hidden' : 'flex'} h-[45px] shrink-0 items-center gap-2.5 border-b border-[var(--z-hairline)] has-[input:focus]:border-[var(--z-accent)] max-md:h-[54px]">
			<input
				id={subjectId}
				type="text"
				value={draft.subject}
				placeholder="Subject"
				aria-label="Subject"
				autocomplete="off"
				enterkeyhint="next"
				oninput={(event) =>
					compose.patch(draft.id, {
						subject: (event.currentTarget as HTMLInputElement).value,
						sendError: null
					})}
				onkeydown={onSubjectKeydown}
				class="h-7 min-w-0 flex-1 border-0 bg-transparent text-sm text-[var(--z-ink)] placeholder:text-[var(--z-soft)] focus:outline-none max-md:text-base"
			/>
		</div>
		{/if}

		<!-- Message -->
		<!-- Maximized: the message box flexes to fill the pane instead of a fixed step. -->
		{#if draft.plain}
			<textarea
				id={bodyId}
				value={draft.body}
				oninput={(event) =>
					compose.patch(draft.id, { body: event.currentTarget.value, bodyOpened: true, sendError: null })}
				onfocus={(event) => {
					// The first time in, the caret stands at the top: above the signature and
					// the quote, where the rich editor puts it. A click still lands where it is made.
					if (!draft.bodyOpened) {
						event.currentTarget.setSelectionRange(0, 0);
						event.currentTarget.scrollTop = 0;
					}
					compose.patch(draft.id, { bodyOpened: true });
				}}
				class="font-(family-name:--font-mail-mono) -mr-4 resize-none border-0 bg-transparent pt-[14px] pr-4 pb-4 text-[14px] leading-[1.7] text-[var(--z-body)] focus:outline-none max-md:text-base {bodyFloor} flex-1"
				style:scrollbar-width="thin"
				aria-label="Message"
				autocomplete="off"
				autocapitalize="sentences"
				enterkeyhint="enter"
			></textarea>
		{:else}
			<!-- A swapped signature (a new From) reseeds the editor from the text. -->
			{#key draft.signature}
			<RichBody
				id={bodyId}
				toolbar={toolsId}
				html={draft.bodyHtml}
				text={draft.body}
				onchange={(body, bodyHtml) => compose.patch(draft.id, { body, bodyHtml, bodyOpened: true, sendError: null })}
				onfocus={() => compose.patch(draft.id, { bodyOpened: true })}
				ondialog={showLinkBox}
				onfiles={(files) => compose.attachFiles(draft.id, files)}
				onimage={(file) => compose.uploadInlineImage(draft.id, file)}
				onfail={() => {
					// The editor is a lazy chunk: offline, or gone after a deploy. The words are kept.
					compose.patch(draft.id, { plain: true, bodyHtml: '' });
					if (!editorFailTold) compose.pushToast({ text: "Couldn't load the editor — writing in plain text", tone: 'warning' });
					editorFailTold = true;
				}}
				class="-mr-4 pt-[14px] pr-4 pb-4 text-[17px] leading-[25px] text-[var(--z-body)] {bodyFloor} flex-1 [&>*]:max-w-[var(--z-measure)]"
			/>
			{/key}
		{/if}

		{#if draft.sendError}
			<p class="pb-2 text-xs font-medium text-[var(--z-danger)]">{draft.sendError}</p>
		{/if}
		{#if sheet}{@render attachmentStrip()}{/if}
	</div>

	{#if !sheet}{@render attachmentStrip()}{/if}

	<!-- Formatting has a row of its own, between the message and its actions, open while Aa is on.
	     It wraps when the window is narrow and stands six to a row on a phone: it never scrolls.
	     The toolbar is always in the document, shown or not: the editor looks it up as it connects. -->
	<div
		class="relative shrink-0 border-t border-[var(--z-hairline)] {!formatting || noBar ? 'hidden' : ''} {viewport.phone
			? 'px-2 py-1'
			: focus
				? 'px-[max(8px,calc((100%_-_var(--z-letter-width))/2_-_8px))] py-[5px]'
				: 'py-[5px] pr-3 pl-2'}"
	>
		<RichToolbar id={toolsId} off={!formatting} large={viewport.phone} />
	</div>

	<!-- Action bar. On a phone every control is a 44px target and the bar grows to hold them. -->
	<div
		class="relative {noBar ? 'hidden' : 'flex'} shrink-0 items-center border-t border-[var(--z-hairline)] {viewport.phone
			? 'h-16 gap-1 px-2'
			: focus
				? 'h-[53px] gap-2 px-[max(16px,calc((100%_-_var(--z-letter-width))/2))]'
				: 'h-[53px] gap-2 pr-3 pl-4'}"
	>
		<!-- Destructive first, alone at the start: as far from Send as the bar goes. Discard has an Undo. -->
		<button
			type="button"
			class="btn-tactile btn-danger shrink-0 !p-0 {viewport.phone ? '!size-11' : '!size-[30px]'}"
			aria-label="Discard draft"
			title="Discard draft"
			onclick={discard}
		>
			<ActionIcon name="trash" class="size-[18px]" />
		</button>
		<span class="{viewport.phone ? 'h-6' : 'h-5'} w-px shrink-0 bg-[var(--z-hairline)]" aria-hidden="true"></span>
		<button
			bind:this={attachButton}
			type="button"
			class="btn-tactile relative shrink-0 !p-0 {viewport.phone ? '!size-11' : '!size-[30px]'}"
			aria-label={owes ? 'Attach a file: the message mentions an attachment and has none' : 'Attach a file'}
			title={owes ? 'The message mentions an attachment and has none' : 'Attach a file'}
			onclick={() => fileInputEl?.click()}
		>
			<ActionIcon name="clip" class="size-[18px] text-[var(--z-strong)]" />
			<!-- The waiting-on-you mark: you wrote of an attachment and there is none yet. -->
			{#if owes}
				<span class="absolute -top-[3px] -right-[3px] size-[7px] rounded-full bg-[var(--z-ch-needs-solid)] ring-2 ring-[var(--z-surface)]" aria-hidden="true"></span>
			{/if}
		</button>
		<input
			bind:this={fileInputEl}
			type="file"
			multiple
			class="hidden"
			tabindex={-1}
			aria-hidden="true"
			onchange={(event) => {
				const files = event.currentTarget.files;
				if (files && files.length > 0) compose.attachFiles(draft.id, Array.from(files));
				event.currentTarget.value = '';
			}}
		/>
		<Popover.Root
					open={scheduleOpen}
					onOpenChange={(details) => (scheduleOpen = details.open)}
					positioning={{ placement: 'top-start', gutter: 8 }}
					lazyMount
					unmountOnExit
				>
					<Popover.Trigger
						class="btn-tactile shrink-0 {viewport.phone ? '!h-11 !min-w-11 !px-2.5 !text-[14px]' : '!h-[30px] !px-2.5 !text-[12px]'}"
						aria-label="Schedule send"
						title="Schedule send"
					>
						<!-- A time is set: the mark is the amber dot, as on the paperclip. A hue is a mark, never a fill. -->
						<span class="relative flex">
							<svg class="size-[18px]" viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<rect x="2" y="3" width="12" height="11" rx="2" stroke="currentColor" stroke-width="1.4" />
								<path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
							</svg>
							{#if draft.sendAt}
								<span class="absolute -top-[3px] -right-[3px] size-[7px] rounded-full bg-[var(--z-ch-needs-solid)] ring-2 ring-[var(--z-surface)]" aria-hidden="true"></span>
							{/if}
						</span>
						<!-- The word eats the formatting row on a phone; the time stays once one is set. -->
						<span class="{viewport.phone && !draft.sendAt ? 'sr-only' : ''} {draft.sendAt ? 'z-mono !text-[12px]' : ''}">{scheduleLabel}</span>
					</Popover.Trigger>
					<Portal>
						<Popover.Positioner style={`z-index: ${overlayZ}`}>
							<Popover.Content
								class="z-menu w-[260px]"
								aria-label="Schedule send"
							>
								{#if draft.sendAt}
									<button
										type="button"
										class="z-menu-item flex w-full items-center justify-between gap-2 {viewport.phone ? 'min-h-11' : ''}"
										onclick={() => {
											compose.setSendAt(draft.id, null);
											scheduleOpen = false;
										}}
									>
										<span>Send immediately</span>
										<span class="text-xs text-[var(--z-soft)]">clear</span>
									</button>
									<div class="my-1.5 border-t border-[var(--z-hairline)]"></div>
								{/if}
								{#each schedulePresets as preset (preset.label)}
									<button
										type="button"
										class="z-menu-item flex w-full items-center justify-between gap-2 {viewport.phone ? 'min-h-11' : ''}"
										onclick={() => pickSendAt(preset.date)}
									>
										<span>{preset.label}</span>
										<span class="z-mono text-xs text-[var(--z-soft)]">
											{formatScheduleTime(preset.date)}
										</span>
									</button>
								{/each}
								<div class="my-1.5 border-t border-[var(--z-hairline)]"></div>
								<div class="flex flex-col gap-1.5 px-1.5 pt-1 pb-1">
									<label class="text-xs text-[var(--z-soft)]" for="compose-schedule-{draft.id}">
										Pick date &amp; time
									</label>
									<input
										id="compose-schedule-{draft.id}"
										type="datetime-local"
										class="z-field z-mono {viewport.phone ? '!h-11 !text-base' : '!text-[12.5px]'}"
										min={customMin}
										value={customSendTime}
										oninput={(event) =>
											(customSendTime = (event.currentTarget as HTMLInputElement).value)}
									/>
									<button
										type="button"
										class="btn-tactile {viewport.phone ? '!h-11 !text-[14px]' : '!h-8 !text-[12.5px]'}"
										disabled={!customSendTime}
										onclick={pickCustomSendAt}
									>
										Schedule
									</button>
								</div>
							</Popover.Content>
						</Popover.Positioner>
					</Portal>
				</Popover.Root>
		<span class="{viewport.phone ? 'h-6' : 'h-5'} w-px shrink-0 bg-[var(--z-hairline)]" aria-hidden="true"></span>
		<button
			type="button"
			class="z-icon-btn shrink-0 text-[13px] font-semibold {viewport.phone ? '!size-11 text-[15px]' : ''} {formatting ? '!bg-[var(--z-sunken)] !text-[var(--z-ink)]' : ''}"
			aria-expanded={formatting}
			aria-controls={toolsId}
			aria-label="Formatting"
			title={formatting ? (prefs.composePlain ? 'Back to plain text' : 'Hide formatting') : draft.plain ? 'Use formatting: this message is plain text' : 'Formatting'}
			onclick={toggleFormat}
		>
			<span aria-hidden="true">Aa</span>
		</button>
		<!-- Primary last, at the far edge from Discard: a slip between the two used to throw a message away. -->
		<span class="min-w-0 flex-1" aria-hidden="true"></span>
		{@render sendButton(viewport.phone)}
	</div>

	{#if !filled}
		<!-- Resize: right edge, bottom edge, corner -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="absolute top-[44px] right-0 bottom-3 w-1.5 cursor-ew-resize"
			onpointerdown={(event) => startResize(event, 'e')}
			onpointermove={moveResize}
			onpointerup={endResize}
			onpointercancel={endResize}
		></div>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="absolute right-3 bottom-0 left-3 h-1.5 cursor-ns-resize"
			onpointerdown={(event) => startResize(event, 's')}
			onpointermove={moveResize}
			onpointerup={endResize}
			onpointercancel={endResize}
		></div>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="absolute right-0 bottom-0 size-3 cursor-nwse-resize"
			role="presentation"
			onpointerdown={(event) => startResize(event, 'se')}
			onpointermove={moveResize}
			onpointerup={endResize}
			onpointercancel={endResize}
		>
			<svg class="absolute right-[3px] bottom-[3px]" width="7" height="7" viewBox="0 0 7 7" fill="none" aria-hidden="true">
				<path d="M6.5 0.5L0.5 6.5M6.5 4L4 6.5" stroke="var(--z-faint)" stroke-width="1.5" stroke-linecap="round" />
			</svg>
		</div>
	{/if}
</div>
