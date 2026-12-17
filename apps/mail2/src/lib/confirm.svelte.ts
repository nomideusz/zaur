/**
 * The one way Mail asks before it does something it cannot take back: a
 * delete for good, a revoke, a sign-out, a switch that drops formatting.
 * Also before a written draft is discarded: that one has an Undo, but one
 * that is easy to miss.
 * `ask` opens the shared `ConfirmDialog` (mounted once, in the root layout)
 * and resolves true when the person takes the action, false on Cancel,
 * Escape or a click outside.
 *
 * Not for leaving unsaved work (`leave-guard`): `beforeNavigate` has to
 * cancel synchronously, so that one keeps the browser's own `confirm`.
 */
export interface Confirmation {
	/** The question, ending in "?": "Delete “Receipts”?" */
	title: string;
	/** What follows from it, when the title alone does not say. */
	body?: string;
	/** The button's verb, naming what happens: "Delete forever", not "OK". */
	action: string;
	/** `danger` (the default) takes the discard channel and starts on Cancel. */
	tone?: 'danger' | 'neutral';
	/** A second way forward, between Cancel and the action: "Keep both" beside "Replace". See `choose`. */
	alternative?: string;
}

type Answer = boolean | 'alternative';
type Open = Confirmation & { settle: (answer: Answer) => void };

export const confirmation = $state<{ open: Open | null }>({ open: null });

function put(request: Confirmation): Promise<Answer> {
	// A second question replaces the first, which counts as a Cancel.
	confirmation.open?.settle(false);
	return new Promise((resolve) => {
		confirmation.open = {
			...request,
			settle: (answer) => {
				confirmation.open = null;
				resolve(answer);
			}
		};
	});
}

export async function ask(request: Confirmation): Promise<boolean> {
	return (await put({ ...request, alternative: undefined })) === true;
}

/** A question with two ways forward: `action`, `alternative`, or `cancel` for Cancel, Escape or a click outside. */
export async function choose(request: Confirmation & { alternative: string }): Promise<'action' | 'alternative' | 'cancel'> {
	const answer = await put(request);
	return answer === true ? 'action' : answer === 'alternative' ? 'alternative' : 'cancel';
}
