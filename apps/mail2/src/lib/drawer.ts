/**
 * A drawer is modal: focus goes in with it and back to what opened it after,
 * and the panes beside it under the scrim are out of reach of Tab and screen
 * readers. Attach to the drawer; its siblings marked `data-drawer` (the scrim)
 * stay live.
 */
export function modalDrawer(drawer: HTMLElement) {
	const opener = document.activeElement as HTMLElement | null;
	const panes = [...(drawer.parentElement?.children ?? [])].filter(
		(el): el is HTMLElement => el instanceof HTMLElement && el.dataset.drawer === undefined
	);
	for (const pane of panes) pane.inert = true;
	// Where you are, or else the first thing on show.
	const first = [...drawer.querySelectorAll<HTMLElement>('button, a')];
	(first.find((el) => el.ariaCurrent === 'true') ?? first.find((el) => el.offsetParent))?.focus({ preventScroll: true });
	return () => {
		for (const pane of panes) pane.inert = false;
		if (opener?.isConnected) opener.focus({ preventScroll: true });
	};
}
