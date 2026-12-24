import type { Draft } from './types';

export const PANEL_DEFAULT_W = 760;
export const PANEL_MIN_W = 420;
export const PANEL_MAX_W = 960;
export const PANEL_MIN_H = 240;
export const PANEL_MAX_H = 1000;
export const EDGE = 8;
const CASCADE = [0, 1, -1, 2, -2];
const CASCADE_STEP = 26;
const OPEN_MARGIN = 32;
const LETTER_GAP = 24;
const BESIDE_MIN_W = 480;
/** Shell chrome a floating panel must not sit under: top bar and status line. */
const TOP_CHROME = 52;
/** The highest a floating panel sits: clear of the top bar, which it used to be parked over. */
export const PANEL_TOP = TOP_CHROME + EDGE;
const MARGIN = 12;

/** Resume at the first missing field, including for drafts addressed only via Cc or Bcc. */
export function draftFocus(draft: Pick<Draft, 'to' | 'cc' | 'bcc' | 'subject'>) {
	if (!draft.to.length && !draft.cc.length && !draft.bcc.length) return 'to';
	return draft.subject.trim() ? 'body' : 'subject';
}

/**
 * The panel's height until it is resized by hand: bar and border 46, To 43,
 * Subject 54, message 331, actions 53. It does not change as rows are added (a
 * recipient, Cc, attachments, the formatting row): a window that grew under
 * the pointer moved everything below it. The message box takes what is left.
 */
export const AUTO_H = 46 + 43 + 54 + 331 + 53;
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
 * Start in the middle, independent of how compose was invoked. When replying,
 * use the space up to the actual text column, leaving both letters readable.
 * Only subsequent windows are offset, so the first one gets the best spot.
 */
export function openingPosition(
	rootW: number,
	rootH: number,
	openCount: number,
	letterLeft?: number
) {
	const index = openCount % CASCADE.length;
	const offset = CASCADE[index];
	const right = Math.floor(letterLeft ?? 0) - LETTER_GAP;
	const beside = right - OPEN_MARGIN >= BESIDE_MIN_W;
	const w = clamp(beside ? right - OPEN_MARGIN : rootW - 2 * OPEN_MARGIN, PANEL_MIN_W, PANEL_DEFAULT_W);
	const h = autoHeight(rootH);
	const x = beside ? right - w : (rootW - w) / 2;
	// On short screens every panel can have the same y. Space them horizontally
	// within the available margin, keeping replies on the left of the original.
	const step = Math.min(CASCADE_STEP, (x - EDGE) / (beside ? CASCADE.length - 1 : 2));
	const shift = (beside ? -index : offset) * step;
	const fitted = fitPanel(
		{ x: Math.round(x + shift), y: Math.round((rootH - h) / 2) + offset * CASCADE_STEP, w, h },
		rootW,
		rootH
	);
	return { x: fitted.x, y: fitted.y, w: fitted.w };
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
