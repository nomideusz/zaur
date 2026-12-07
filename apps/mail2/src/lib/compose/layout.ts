import type { Draft } from './types';

export const PANEL_DEFAULT_W = 760;
export const PANEL_MIN_W = 420;
export const PANEL_MAX_W = 960;
export const PANEL_MIN_H = 240;
export const PANEL_MAX_H = 1000;
export const EDGE = 8;
/** Height a draft settles at once it has a recipient and a subject. */
export const PANEL_TYPICAL_H = 530;
const CASCADE = 26;
const GAP = 14;
/** Shell chrome a floating panel must not sit under: top bar and status line. */
const TOP_CHROME = 52;
/** The highest a floating panel sits: clear of the top bar, which it used to be parked over. */
export const PANEL_TOP = TOP_CHROME + EDGE;
const MARGIN = 12;
/** How far an opening panel leans from the shell centre toward its button. */
const CENTRE_PULL = 0.34;

export interface AnchorRect {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** 0 = no recipient yet, 1 = no subject, 2 = ready to write. */
export function computeStep(draft: Pick<Draft, 'to' | 'subject'>): 0 | 1 | 2 {
	if (draft.to.length === 0) return 0;
	if (draft.subject.trim().length === 0) return 1;
	return 2;
}

/**
 * The panel's height until it is resized by hand: bar 45, To 44, Subject 45,
 * 340 for the message, actions 53. It does not change as rows are added (a
 * recipient, Cc, attachments, the formatting row): a window that grew under
 * the pointer moved everything below it. The message box takes what is left.
 */
export const AUTO_H = 45 + 44 + 45 + 340 + 53;
const AUTO_MAX_H = 720;
/** Air left above and below a window that takes its height from the shell. */
const AUTO_AIR = 72;

/**
 * The height a window opens at: as much of a tall shell as leaves air around
 * it, never less than `AUTO_H`, never more than 720. On a 900px screen that is
 * twice the message box of the fixed 527, which Cc, Bcc and a second row of
 * addresses cut to seven lines. Read once as the window opens: after that it
 * is as fixed as before.
 */
export function autoHeight(rootH: number): number {
	return clamp(rootH - PANEL_TOP - EDGE - AUTO_AIR, AUTO_H, AUTO_MAX_H);
}

/** The narrowest a reply is made to stand beside the letter rather than over it. */
const BESIDE_MIN_W = 560;

/**
 * A reply stands beside the letter it answers, not over it: its right edge a
 * gap short of the letter's column, narrowed if that is what it takes. Where
 * the shell has no such room, it opens where any message does.
 */
export function besideLetter(
	position: { x: number; y: number },
	letterLeft: number
): { x: number; y: number; w?: number } {
	const room = letterLeft - GAP - EDGE;
	if (room < BESIDE_MIN_W) return position;
	const w = Math.min(PANEL_DEFAULT_W, Math.floor(room));
	return { x: Math.round(letterLeft - GAP - w), y: position.y, w };
}

/**
 * Focus: the window in the middle of the whole shell, as tall as the shell
 * allows and wide enough for the reader's column with air beside it. The app
 * is under a veil then, so there is no top bar or status line to stay clear of.
 * Pixel-computed so the transition can animate (percent math freezes it).
 */
const FOCUS_W = 800;
const FOCUS_EDGE = 32;
export function focusRect(rootW: number, rootH: number) {
	const w = Math.min(FOCUS_W, Math.max(360, rootW - MARGIN * 2));
	// A short shell has no room for the wide edge.
	const edge = rootH > 520 ? FOCUS_EDGE : MARGIN;
	const h = Math.min(PANEL_MAX_H, Math.max(260, rootH - edge * 2));
	return {
		x: Math.max(MARGIN, Math.round((rootW - w) / 2)),
		y: Math.max(edge, Math.round((rootH - h) / 2)),
		w,
		h
	};
}

/**
 * Opening position: the panel belongs near the middle of the shell — that is
 * where it is comfortable to write — but it should still read as coming from
 * the button that opened it. So take the strictly button-anchored spot, take
 * the centred spot, and sit a third of the way from centre toward the button.
 */
export function openingPosition(
	button: AnchorRect,
	rootW: number,
	rootH: number,
	openCount: number,
	width = PANEL_DEFAULT_W,
	height = PANEL_TYPICAL_H
) {
	// Anchored spot: squarely under the button, centred on it. Sitting *beside*
	// the button reads backwards once it has to flip — a top-right button would
	// throw the panel left.
	const anchoredX = (button.left + button.right) / 2 - width / 2;
	const anchoredY = button.bottom + GAP;

	const centreX = (rootW - width) / 2;
	const centreY = (rootH - height) / 2;
	// Cascade is symmetric about the centre, so a stack of panels spreads
	// through the middle instead of marching off into a corner.
	const offset = (openCount % 5) * CASCADE - CASCADE * 2;

	const x = centreX + (anchoredX - centreX) * CENTRE_PULL + offset;
	const y = centreY + (anchoredY - centreY) * CENTRE_PULL + offset;
	// Never over the top bar: on a short shell the cascade used to lift the first panel onto it.
	const top = TOP_CHROME + MARGIN;
	return {
		x: Math.round(clamp(x, EDGE, Math.max(EDGE, rootW - width - EDGE))),
		y: Math.round(clamp(y, top, Math.max(top, rootH - height - EDGE)))
	};
}

export function clamp(
	value: number,
	min: number,
	max: number
): number {
	return Math.min(max, Math.max(min, value));
}

/**
 * Where a panel is drawn in the shell as it is now. The stored rect is what the
 * user chose in a window that may since have shrunk: slide it back inside, and
 * shrink it only when the shell is smaller than the panel.
 */
export function fitPanel(
	rect: { x: number; y: number; w: number; h: number },
	rootW: number,
	rootH: number
) {
	const w = Math.min(rect.w, Math.max(PANEL_MIN_W, rootW - EDGE * 2));
	const h = Math.min(rect.h, Math.max(PANEL_MIN_H, rootH - PANEL_TOP - EDGE));
	return {
		x: clamp(rect.x, EDGE, Math.max(EDGE, rootW - w - EDGE)),
		y: clamp(rect.y, PANEL_TOP, Math.max(PANEL_TOP, rootH - h - EDGE)),
		w,
		h
	};
}

/** Clamp a panel rect against the shell container during drag/resize. */
export function clampPanel(
	rect: { x: number; y: number; w: number; h: number },
	rootW: number,
	rootH: number
) {
	const maxW = Math.min(PANEL_MAX_W, rootW - rect.x - EDGE);
	const maxH = Math.min(PANEL_MAX_H, rootH - rect.y - EDGE);
	const w = clamp(rect.w, PANEL_MIN_W, Math.max(PANEL_MIN_W, maxW));
	const h = clamp(rect.h, PANEL_MIN_H, Math.max(PANEL_MIN_H, maxH));
	return {
		x: clamp(rect.x, EDGE, Math.max(EDGE, rootW - w - EDGE)),
		y: clamp(rect.y, 12, Math.max(12, rootH - h - EDGE)),
		w,
		h
	};
}
