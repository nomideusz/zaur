/**
 * Client-side preferences — the shape, defaults and parser. The reactive
 * object that owns them lives in `settings.svelte.ts`; server-backed settings
 * (display name) live in `settings.remote.ts`.
 */
export type Prefs = {
	sidebarOpen: boolean;
	listWidth: number;
	/** The calendar page's list of calendars, as wide as it was dragged. On the device, like `listWidth`. */
	calendarSidebarWidth: number;
	/** Messages fetched per folder view. */
	pageSize: number;
	/** Mark a thread seen when it is opened in the reader. */
	markReadOnOpen: boolean;
	/** Show the snippet line under each subject in the list. */
	showPreview: boolean;
	/**
	 * Show each sender's identity tile in the list and on the reader's sender
	 * card. Off by default: the rail already carries the channel and the tile is
	 * the row's widest ornament, so a list without it fits more mail on a phone.
	 * The account's own tile in the top bar is chrome, not a sender, and stays.
	 */
	showAvatars: boolean;
	/** Start each folder on the Unseen filter instead of All. */
	unseenByDefault: boolean;
	/**
	 * Load a message's remote images without asking. Off by default: a remote
	 * image is how a tracking pixel tells the sender you opened the mail.
	 */
	showRemoteImages: boolean;
	/** Light, dark, or whatever the OS says. A device preference: a desk and a phone differ. */
	theme: Theme;
	/** New messages start as plain text rather than rich. Set in Settings; Aa in a compose panel turns formatting on for that draft. */
	composePlain: boolean;
	/** Let the server ask an AI (TypeSafe) to categorise mail no rule caught. Opt-in: it sends sender, subject and preview off-site. */
	aiCategories: boolean;
	/** How sure the AI must be before a label sticks; below it a message is marked Other. */
	aiConfidence: AiConfidence;
	/** Send sender, subject and list headers only — never the text. Weaker on receipts vs. transactions. */
	aiHeadersOnly: boolean;
	/** Move what the AI calls a newsletter out of the inbox into Archive. It stays unread, under its label. */
	aiArchiveNewsletters: boolean;
	/** How long a sent message waits, with an Undo, before it goes. 0 sends at once. */
	undoSendSeconds: number;
	/** The unread count on the installed app's icon. Off, new mail still notifies; the icon stays bare. */
	appBadge: boolean;
	/** Whose public holidays the calendar shows: '' for the country this browser's language names, 'none' for none. */
	holidayCountry: string;
	/** The holidays calendar's checkbox. */
	showHolidays: boolean;
	/** Calendars subscribed to by their iCalendar link (Google, iCloud, Outlook): read-only. */
	calendarFeeds: CalendarFeed[];
};

/** A calendar read from its iCalendar link through the server; `visible` is its checkbox. */
export interface CalendarFeed {
	id: string;
	name: string;
	url: string;
	color: string;
	visible: boolean;
}

export const MAX_FEEDS = 20;
const FEED_URL = /^(https|webcal):\/\/[^\s]{1,2000}$/i;
const HEX = /^#[0-9a-fA-F]{6}$/;

/** Whatever came in — local storage, the account's copy, a client — as a list of well-formed feeds. */
export function cleanFeeds(value: unknown): CalendarFeed[] {
	if (!Array.isArray(value)) return [];
	return value
		.filter(
			(feed): feed is CalendarFeed =>
				!!feed &&
				typeof feed.id === 'string' &&
				/^[\w-]{1,40}$/.test(feed.id) &&
				typeof feed.url === 'string' &&
				FEED_URL.test(feed.url)
		)
		.slice(0, MAX_FEEDS)
		.map((feed) => ({
			id: feed.id,
			name: typeof feed.name === 'string' && feed.name.trim() ? feed.name.trim().slice(0, 200) : 'Calendar',
			url: feed.url,
			color: typeof feed.color === 'string' && HEX.test(feed.color) ? feed.color : '#0891b2',
			visible: feed.visible !== false
		}));
}

export type Theme = 'system' | 'light' | 'dark';
export const THEMES: Theme[] = ['system', 'light', 'dark'];

export type AiConfidence = 'cautious' | 'balanced' | 'eager';
export const AI_CONFIDENCES: AiConfidence[] = ['cautious', 'balanced', 'eager'];
/** The Choice-confidence floor each level stands for: below it, the answer is Other. */
export const AI_CONFIDENCE_FLOOR: Record<AiConfidence, number> = { cautious: 0.7, balanced: 0.5, eager: 0.3 };

export const DEFAULT_PREFS: Prefs = {
	sidebarOpen: true,
	listWidth: 397,
	calendarSidebarWidth: 240,
	pageSize: 50,
	markReadOnOpen: true,
	showPreview: true,
	showAvatars: false,
	unseenByDefault: false,
	showRemoteImages: false,
	theme: 'system',
	composePlain: false,
	aiCategories: false,
	aiConfidence: 'balanced',
	aiHeadersOnly: false,
	aiArchiveNewsletters: false,
	undoSendSeconds: 5,
	appBadge: true,
	holidayCountry: '',
	showHolidays: true,
	calendarFeeds: []
};

/**
 * The preferences that belong to the **account**, not to the browser.
 *
 * The other two are deliberately excluded, and syncing them would be a
 * regression rather than a feature: `listWidth` is a pixel width for one
 * screen — push a 640px list from a wide monitor to a laptop and it eats the
 * reader — and `sidebarOpen` means different things on a phone, where the
 * sidebar is an overlay drawer, than on a desktop where it is a column.
 *
 * A device-shaped preference stored per account is worse than one stored per
 * device, so these are the ones that travel.
 */
export const ACCOUNT_PREF_KEYS = [
	'pageSize',
	'markReadOnOpen',
	'showPreview',
	'showAvatars',
	'unseenByDefault',
	'showRemoteImages',
	'composePlain',
	'aiCategories',
	'aiConfidence',
	'aiHeadersOnly',
	'aiArchiveNewsletters',
	'undoSendSeconds',
	'appBadge',
	'holidayCountry',
	'showHolidays',
	'calendarFeeds'
] as const satisfies readonly (keyof Prefs)[];

export type AccountPrefs = Pick<Prefs, (typeof ACCOUNT_PREF_KEYS)[number]>;

export function accountPrefsOf(prefs: Prefs): AccountPrefs {
	return {
		pageSize: prefs.pageSize,
		markReadOnOpen: prefs.markReadOnOpen,
		showPreview: prefs.showPreview,
		showAvatars: prefs.showAvatars,
		unseenByDefault: prefs.unseenByDefault,
		showRemoteImages: prefs.showRemoteImages,
		composePlain: prefs.composePlain,
		aiCategories: prefs.aiCategories,
		aiConfidence: prefs.aiConfidence,
		aiHeadersOnly: prefs.aiHeadersOnly,
		aiArchiveNewsletters: prefs.aiArchiveNewsletters,
		undoSendSeconds: prefs.undoSendSeconds,
		appBadge: prefs.appBadge,
		holidayCountry: prefs.holidayCountry,
		showHolidays: prefs.showHolidays,
		calendarFeeds: prefs.calendarFeeds
	};
}

/**
 * The account's copy wins over this device's for every setting it holds: the
 * settings follow the account from one device to the next. What is changed
 * here is pushed up as it is changed, so the account's copy is the newer one.
 */
export function mergeAccountPrefs(local: Prefs, remote: Partial<AccountPrefs> | null): Prefs {
	if (!remote) return local;
	const merged = { ...local };
	for (const key of ACCOUNT_PREF_KEYS) {
		const value = remote[key];
		if (value === undefined) continue;
		if (typeof value !== typeof DEFAULT_PREFS[key]) continue;
		(merged as Record<string, unknown>)[key] = value;
	}
	if (!PAGE_SIZES.includes(merged.pageSize)) merged.pageSize = DEFAULT_PREFS.pageSize;
	if (!UNDO_SEND_SECONDS.includes(merged.undoSendSeconds)) merged.undoSendSeconds = DEFAULT_PREFS.undoSendSeconds;
	if (!AI_CONFIDENCES.includes(merged.aiConfidence)) merged.aiConfidence = DEFAULT_PREFS.aiConfidence;
	merged.calendarFeeds = cleanFeeds(merged.calendarFeeds);
	return merged;
}

export const LIST_MIN = 320;
/**
 * As wide as the list may be dragged. Past this the reader is squeezed against
 * the far edge on a wide screen, and the list has nothing more to show: its
 * widest layout (previews beside the subject) starts at 620px.
 */
export const LIST_MAX = 640;
export const CALENDAR_SIDEBAR_MIN = 200;
export const CALENDAR_SIDEBAR_MAX = 440;
export const PAGE_SIZES = [25, 50, 100, 200];
/** The undo windows on offer, as webmail 1.0 had them. */
export const UNDO_SEND_SECONDS = [0, 5, 10, 20];

/** Merge stored JSON over the defaults, dropping anything malformed. */
export function parsePrefs(raw: string | null): Prefs {
	if (!raw) return { ...DEFAULT_PREFS };
	let stored: unknown;
	try {
		stored = JSON.parse(raw);
	} catch {
		return { ...DEFAULT_PREFS };
	}
	if (!stored || typeof stored !== 'object') return { ...DEFAULT_PREFS };
	const next = { ...DEFAULT_PREFS };
	for (const [key, value] of Object.entries(stored as Record<string, unknown>)) {
		if (!(key in next)) continue;
		if (typeof value !== typeof next[key as keyof Prefs]) continue;
		(next as Record<string, unknown>)[key] = value;
	}
	next.listWidth = Math.min(LIST_MAX, Math.max(LIST_MIN, next.listWidth));
	next.calendarSidebarWidth = Math.min(CALENDAR_SIDEBAR_MAX, Math.max(CALENDAR_SIDEBAR_MIN, next.calendarSidebarWidth));
	if (!PAGE_SIZES.includes(next.pageSize)) next.pageSize = DEFAULT_PREFS.pageSize;
	if (!UNDO_SEND_SECONDS.includes(next.undoSendSeconds)) next.undoSendSeconds = DEFAULT_PREFS.undoSendSeconds;
	if (!THEMES.includes(next.theme)) next.theme = DEFAULT_PREFS.theme;
	if (!AI_CONFIDENCES.includes(next.aiConfidence)) next.aiConfidence = DEFAULT_PREFS.aiConfidence;
	next.calendarFeeds = cleanFeeds(next.calendarFeeds);
	return next;
}
