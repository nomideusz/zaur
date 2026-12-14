import { getContext, setContext, type Snippet } from 'svelte';
import type { ChangedTypes } from '#lib/mail/live';
import { backLayer } from '#lib/back-layer.svelte.ts';
import { viewport } from '#lib/viewport.svelte.ts';
import { appName } from '#lib/brand';
import { prefs } from '#lib/settings.svelte.ts';
import type { NavIconName } from '#lib/components/mail/NavIcon.svelte';

/**
 * A section's one New action (New message, New contact, New event, Upload).
 * The shell draws it, in the same place and the same shape in every section;
 * the section says what it is and what it does.
 */
export interface CreateAction {
	label: string;
	icon: NavIconName;
	/** The key that does the same, for the tooltip. */
	key?: string;
	disabled?: boolean;
	/** Set when the action opens something it also shuts (Calendar's quick add). */
	pressed?: boolean;
	run: () => void;
}

/**
 * The shell's header belongs to the `(app)` layout, so the mark, the section
 * tabs and the account tile mount once and stay put while the sections change
 * under them. What a section adds to the bar is its own, so it hands the
 * layout a snippet: snippets close over the page's state, which is how Mail's
 * search field lives in the layout's header and still belongs to Mail.
 */
export class Shell {
	/** The current section's part of the header. */
	bar = $state.raw<Snippet>();
	/**
	 * The current section's places, for the left column: Calendar's calendars,
	 * Files' folders, Settings' pages. Mail draws its own sidebar (it is a
	 * drawer too) and leaves this empty.
	 */
	side = $state.raw<Snippet>();
	/** The current section's New action, read each time it is drawn so `disabled` follows the page. */
	create = $state.raw<() => CreateAction | undefined>();
	sideOwner: Snippet | undefined;
	/**
	 * A wide screen with the sidebar open has the left column; a tablet, a
	 * phone, and a desk with the sidebar shut (`[`) have the header instead.
	 * Classes, not a flag: the server does not know the window's width.
	 */
	get whenRailed(): string {
		return prefs.sidebarOpen ? 'max-lg:hidden' : 'hidden';
	}
	get whenUnrailed(): string {
		return prefs.sidebarOpen ? 'lg:hidden' : '';
	}
	/** Classes for the whole header: Mail steps it out on a phone reading a thread. */
	barClass = $state('');
	/**
	 * What meets a phone's bottom edge: the ground that runs on under the home
	 * indicator, or Mail's selection tools, which notices stand above. Unset,
	 * the section's own ground (the layout knows it).
	 */
	foot = $state<'canvas' | 'surface' | 'tools'>();
	/** A phone's drawer in a sibling section: its places, the sections, the account. (Mail draws its own.) */
	drawer = backLayer('drawer', () => viewport.phone);
	/** The app column, for whoever positions floating things against it. */
	frame = $state<HTMLElement | null>(null);
	/** Unread in the inbox, kept by the layout so every section's tab can say it. */
	unread = $state(0);
	/** A section's tab title: a pinned tab says how much is waiting in the inbox, whichever section it is on. */
	title(name: string): string {
		return `${this.unread > 0 ? `(${this.unread}) ` : ''}${name} · ${appName}`;
	}
	/**
	 * Who holds the bar — deliberately not state. An effect's teardown reads
	 * state as it was before the change that ran it, so a section leaving would
	 * still see itself in `bar` and wipe the one its successor just set.
	 */
	owner: Snippet | undefined;
	/**
	 * Mail's lists, to be asked again after a send or a draft save. Compose's
	 * transport is the layout's (the outbox sends from every section); the
	 * lists are Mail's, and only while it is the section on show.
	 */
	mailChanged: ((anyList: boolean) => void) | undefined;
	/**
	 * Push. The stream is the layout's — one, whichever section is open, so the
	 * inbox count keeps moving in all of them — and a section hears what changed
	 * for as long as it is mounted: `$effect(() => shell.onLive(…))`.
	 */
	#live = new Set<(changed: ChangedTypes) => void>();
	onLive(listener: (changed: ChangedTypes) => void): () => void {
		this.#live.add(listener);
		return () => void this.#live.delete(listener);
	}
	tellLive(changed: ChangedTypes): void {
		for (const listener of this.#live) listener(changed);
	}
}

// A string, not a Symbol: Vite's HMR can hold two instances of this module at
// once, and each would mint its own Symbol, so the layout and the page would
// miss each other's context until the dev server restarted.
const KEY = 'zaur:shell';

export function provideShell(): Shell {
	return setContext(KEY, new Shell());
}

/** Undefined outside the `(app)` layout. */
export function getShell(): Shell | undefined {
	return getContext<Shell | undefined>(KEY);
}

/**
 * Put `bar` in the shell's header for as long as the caller is mounted. The
 * next section claims the bar before or after this one lets go, so letting go
 * only clears what is still ours.
 */
export function useShellBar(shell: Shell, bar: Snippet, barClass: () => string = () => ''): void {
	// Two effects: a changing class must not drop and re-claim the bar, which
	// would rebuild Mail's search field under the person typing in it.
	$effect.pre(() => {
		shell.owner = bar;
		shell.bar = bar;
		return () => {
			if (shell.owner !== bar) return;
			shell.owner = undefined;
			shell.bar = undefined;
			shell.barClass = '';
		};
	});
	$effect.pre(() => {
		if (shell.owner === bar) shell.barClass = barClass();
	});
}

/**
 * Put a section's places in the left column, and its New action in the
 * shell's slot, for as long as the caller is mounted. Let go of the way the
 * bar is: only what is still ours.
 */
export function useShellSide(shell: Shell, side: Snippet | undefined, create?: () => CreateAction | undefined): void {
	const token = side ?? (() => {}) as unknown as Snippet;
	$effect.pre(() => {
		shell.sideOwner = token;
		shell.side = side;
		shell.create = create;
		return () => {
			if (shell.sideOwner !== token) return;
			shell.sideOwner = undefined;
			shell.side = undefined;
			shell.create = undefined;
		};
	});
}
