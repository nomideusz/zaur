/**
 * Calendar ↔ Meet helpers, shared by webmail and mail2. Meeting links are
 * stored in the event `location` field as a join URL (`/meet/{group}`) on
 * whichever app made them; either app joins the same LiveKit room from it.
 */

/** Room names: one path segment, no slashes or `.` / `..`. */
export const MEET_GROUP_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;

/** Up to where a link runs in text: past spaces, quotes, brackets and Outlook's `<…>`. */
const LINK_TAIL = String.raw`[^\s<>"'()\[\]{}]+`;
/** Where a link may start: the text's start, or after a space, a bracket or punctuation; not inside another link. */
const LINK_START = String.raw`(?<=^|[\s<>"'(\[{,;:])`;

/**
 * Other apps' join links, as their invitations write them into the location
 * or the description. Matched by host and path, so a company's home page or
 * a Zoom webinar landing page is not taken for a call.
 */
const PROVIDERS: ReadonlyArray<readonly [string, RegExp]> = [
	['Zoom', new RegExp(LINK_START + String.raw`https://(?:[\w-]+\.)*zoom(?:gov)?\.us/(?:j|my|w|s|wc/join)/${LINK_TAIL}`, 'i')],
	['Microsoft Teams', new RegExp(LINK_START + String.raw`https://teams\.(?:microsoft|live)\.com/(?:l/meetup-join|meet)/${LINK_TAIL}`, 'i')],
	['Google Meet', new RegExp(LINK_START + String.raw`https://meet\.google\.com/[a-z]{3,4}-[a-z]{4}-[a-z]{3}(?:\?${LINK_TAIL})?`, 'i')],
	['Webex', new RegExp(LINK_START + String.raw`https://[\w-]+\.webex\.com/(?:meet/|join/|[\w-]+/j\.php\?)${LINK_TAIL}`, 'i')],
	['Jitsi Meet', new RegExp(LINK_START + String.raw`https://(?:meet\.jit\.si|8x8\.vc)/${LINK_TAIL}`, 'i')],
	['Whereby', new RegExp(LINK_START + String.raw`https://(?:[\w-]+\.)?whereby\.com/${LINK_TAIL}`, 'i')]
];

/** Other apps' links taken out of text, so their `/meet/…` paths are not taken for our rooms. */
function withoutOtherApps(text: string): string {
	return PROVIDERS.reduce((rest, [, pattern]) => rest.replace(new RegExp(pattern.source, 'gi'), ' '), text);
}

/**
 * True only for real WebKit/Safari. Every Chromium and Firefox-on-iOS UA also
 * carries the "Safari" token, so the exclusions do the actual work.
 * Used to uncap getDisplayMedia constraints — see MeetRoom.svelte.
 */
export function isSafariUserAgent(ua: string): boolean {
	return /safari/i.test(ua) && !/chrome|chromium|android|crios|fxios|edg|opr/i.test(ua);
}

/** Old Galene rooms used `https://meet.zaur.app/group/{id}/`. */
const LEGACY_MEET_HOSTS = new Set(['meet.zaur.app']);

export function normalizeMeetBaseUrl(raw: string | null | undefined): string {
	const trimmed = raw?.trim() ?? '';
	if (!trimmed) return '';
	try {
		const url = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
		if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
		url.hash = '';
		url.search = '';
		url.pathname = url.pathname.replace(/\/+$/, '') || '';
		return url.toString().replace(/\/$/, '');
	} catch {
		return '';
	}
}

export function isMeetGroupId(value: string): boolean {
	return MEET_GROUP_RE.test(value);
}

export function meetingJoinPath(group: string): string {
	return `/meet/${group}`;
}

function groupFromPath(pathname: string, prefix: 'meet' | 'group'): string | null {
	const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
	if (parts.length !== 2 || parts[0] !== prefix) return null;
	return isMeetGroupId(parts[1]) ? parts[1] : null;
}

function groupFromUrl(value: string): string | null {
	try {
		const url = new URL(value);
		const meetGroup = groupFromPath(url.pathname, 'meet');
		if (meetGroup) return meetGroup;
		if (!LEGACY_MEET_HOSTS.has(url.host)) return null;
		return groupFromPath(url.pathname, 'group');
	} catch {
		return null;
	}
}

/** True when `value` is a webmail `/meet/{group}` link or a legacy Galene group URL. */
export function isMeetingUrl(value: string | null | undefined): boolean {
	return extractMeetingGroup(value) !== null;
}

/** Extract the room id from location text, or null. */
export function extractMeetingGroup(value: string | null | undefined): string | null {
	// Teams and Webex have `/meet/…` links too, and those are not our rooms.
	const candidate = withoutOtherApps(value ?? '').trim();
	if (!candidate) return null;
	const direct = groupFromUrl(candidate);
	if (direct) return direct;

	const meetMatch = candidate.match(/\/meet\/([A-Za-z0-9][A-Za-z0-9._-]{0,62})(?=[/?#\s]|$)/i);
	if (meetMatch && isMeetGroupId(meetMatch[1])) return meetMatch[1];

	const galeneMatch = candidate.match(
		/https?:\/\/meet\.zaur\.app\/group\/([A-Za-z0-9._-]+)/i
	);
	return galeneMatch && isMeetGroupId(galeneMatch[1]) ? galeneMatch[1] : null;
}

/**
 * Stalwart's booking pages and polls put a call in the event's location as
 * `{server}/video/{token}`, a signed base64url token that redirects to the
 * room (Zaur Meet's `/meet/{room}` when that is the provider) while the call
 * is on. The room itself is not in the event, so the link is joined as it is.
 */
const VIDEO_LINK_RE = /(?<=^|[\s<>"'(\[{,;:])https?:\/\/[^\s/?#]+\/video\/[A-Za-z0-9_-]{32,}(?![A-Za-z0-9_-])/i;

/** The `/video/{token}` link in location text, or null. */
export function extractVideoLink(value: string | null | undefined): string | null {
	const match = value?.match(VIDEO_LINK_RE);
	if (!match) return null;
	try {
		return new URL(match[0]).toString();
	} catch {
		return null;
	}
}

/**
 * Where Join goes for a call of this server's in the location: `/meet/{room}`
 * for a Meet link, the link itself for a Stalwart `/video/` one, null when it
 * holds none. The editor's Video call switch reads this, as it only makes
 * and clears calls of ours; `findEventCall` also knows other apps' links.
 */
export function meetingJoinHref(value: string | null | undefined): string | null {
	const group = extractMeetingGroup(value);
	return group ? meetingJoinPath(group) : extractVideoLink(value);
}

export interface EventCall {
	/** Where Join goes. */
	href: string;
	/** What the card shows: the location when the call is in it, else the link. */
	text: string;
	/** The other app's name; null for a call of this server's (Meet, a `/video/` link) or an unknown one. */
	provider: string | null;
	/** The location is the call, so it is not shown again as the place. */
	inLocation: boolean;
}

function webLink(value: string): string | null {
	try {
		const url = new URL(value.replace(/[.,;:!?]+$/, ''));
		return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
	} catch {
		return null;
	}
}

function callIn(text: string | null | undefined): Omit<EventCall, 'text' | 'inLocation'> | null {
	const ours = meetingJoinHref(text);
	if (ours) return { href: ours, provider: null };
	for (const [provider, pattern] of PROVIDERS) {
		const match = text?.match(pattern);
		const href = match && webLink(match[0]);
		if (href) return { href, provider };
	}
	return null;
}

/**
 * The call an event holds, for its Join button: one in the location first, as
 * Mail writes it and Zoom or Teams invitations often do; then the event's
 * conference link (iCalendar CONFERENCE: a Stalwart poll's, or Google's), any
 * web link there; then one in the description, where Teams and Google put
 * theirs. Null when it has none.
 */
export function findEventCall(event: {
	location?: string | null;
	conference?: string | null;
	description?: string | null;
}): EventCall | null {
	const placed = callIn(event.location);
	if (placed) return { ...placed, text: event.location!.trim(), inLocation: true };
	const conference = event.conference?.trim();
	if (conference) {
		const known = callIn(conference);
		const href = known?.href ?? webLink(conference);
		if (href) return { href, provider: known?.provider ?? null, text: conference, inLocation: false };
	}
	const described = callIn(event.description);
	if (described) return { ...described, text: described.href, inLocation: false };
	return null;
}

function roomSlug(): string {
	const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
	const bytes = new Uint8Array(12);
	crypto.getRandomValues(bytes);
	return `zaur-${Array.from(bytes, (b) => alphabet[b % 36]).join('')}`;
}

/** Absolute join URL stored in the calendar location (ICS-safe). */
export function createMeetingUrl(origin: string): string {
	const base = normalizeMeetBaseUrl(origin);
	if (!base) throw new Error('Meeting origin is not configured');
	return `${base}${meetingJoinPath(roomSlug())}`;
}
