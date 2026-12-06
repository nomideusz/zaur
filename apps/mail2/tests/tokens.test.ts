import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../../packages/ui/src/tokens.css', import.meta.url), 'utf8');

// The design system ("Graphite Seam": seamed panels, one step of elevation,
// colour only for state) is contractual: a light palette with the graphite
// original as its dark ramp, one graphite accent, six channels, fixed
// geometry. These tests guard against accidental edits that would silently
// change the look.
test('tokens: the surfaces and ink ramp are present', () => {
	assert.match(css, /--z-ground: #dfe3ea/); // behind the app column
	assert.match(css, /--z-canvas: #e8ebf1/); // the working ground: sidebar, lists
	assert.match(css, /--z-surface: #f4f6fa/); // one step lighter: the reading panel, the open row
	assert.match(css, /--z-selected: #cdd2da/); // one step darker: where you are
	assert.match(css, /--z-ink: #0e0f11/); // headings, unread
	assert.match(css, /--z-body: #1b1c20/); // reader copy
	assert.match(css, /--z-soft: #5a5d66/); // the lightest text may be
	assert.match(css, /--z-faint: #9a9fa9/); // rules and glyphs only
	assert.match(css, /--z-line: #adb2bb/); // a control's outline
	assert.match(css, /--z-hairline: #c3c7d0/); // the seam
});

test('tokens: the accent is graphite, never a hue', () => {
	assert.match(css, /--z-accent: #313235/);
	assert.match(css, /--z-accent-fg: #ffffff/);
	assert.match(css, /--z-accent-soft: var\(--z-selected\)/);
	assert.match(css, /--z-accent-edge: #17181b/);
	// Blue buttons and highlights read as Gmail: correspondence is the ink's own grey.
	assert.match(css, /--z-ch-correspondence-solid: #313235/);
	assert.doesNotMatch(css, /#2563eb|#1d4ed8|#dbeafe/);
});

test('tokens: six channels, each with fill, stroke, solid and ink', () => {
	for (const channel of ['correspondence', 'confirmed', 'needs', 'flagged', 'digest', 'discard']) {
		for (const part of ['stroke', 'solid', 'ink']) {
			assert.match(css, new RegExp(`--z-ch-${channel}-${part}: #[0-9a-f]{6}`), `${channel}.${part}`);
		}
		// A fill is its stroke let down into the surface it sits on, so it follows the theme.
		assert.match(css, new RegExp(`--z-ch-${channel}-fill: (color-mix\\(in oklab, #[0-9a-f]{6} \\d+%, var\\(--z-surface\\)\\)|var\\(--z-accent-tint\\))`), `${channel}.fill`);
	}
	assert.match(css, /--z-ch-needs-stroke: #c96a00/);
	assert.match(css, /--z-ch-discard-stroke: #d6392f/);
});

test('tokens: the dark ramp is written down, behind an explicit theme attribute', () => {
	assert.match(css, /:root\[data-theme='dark'\] \{[^}]*--z-ground: #121316/);
	assert.match(css, /:root\[data-theme='dark'\] \{[^}]*--z-canvas: #1b1d21/);
	assert.match(css, /:root\[data-theme='dark'\] \{[^}]*--z-ink: #e8eaed/);
});

test('tokens: geometry (list width, measure, drawer) is pinned', () => {
	assert.match(css, /--z-list-width: 397px/);
	assert.match(css, /--z-measure: 30em/);
	assert.match(css, /--z-sidebar-width: 203px/);
	assert.match(css, /--z-drawer-width: 280px/);
});

test('tokens: Source Sans 3 for the interface, Ioskeley for its figures — never for mail', () => {
	assert.match(css, /--font-sans: 'Source Sans 3', 'Source Sans Pro', Seravek, /);
	assert.match(css, /--font-mail-mono: ui-monospace, /);
	assert.match(css, /--font-mono: 'Ioskeley Mono', var\(--font-mail-mono\);/);
	const faces = css.match(/font-family: '[^']+';/g) ?? [];
	assert.deepEqual([...new Set(faces)], ["font-family: 'Source Sans 3';", "font-family: 'Ioskeley Mono';"]);
});

test('tokens: the mark has no inks of its own — it wears the functional one', () => {
	// Rose leading into teal on a white tile read as Gmail. The mark is a button
	// among buttons now (ZaurMark.svelte), drawn in --z-strong like its neighbours.
	assert.doesNotMatch(css, /--z-mark-/);
});

test('tokens: four elevations, no more', () => {
	assert.match(css, /--z-shadow-tactile:/);
	assert.match(css, /--z-shadow-raised:/);
	assert.match(css, /--z-shadow-menu:/);
	assert.match(css, /--z-shadow-panel:/);
});

test('tokens: Tailwind theme bridge exposes the palette as utilities', () => {
	assert.match(css, /@theme inline/);
	assert.match(css, /--color-accent: var\(--z-accent\)/);
	assert.match(css, /--color-canvas: var\(--z-canvas\)/);
	assert.match(css, /--color-ink: var\(--z-ink\)/);
	assert.match(css, /--radius-control: 5px/);
	assert.match(css, /--radius-panel: 0px/); // panels meet at seams, square
});

// --- shared primitives -----------------------------------------------------

const base = readFileSync(new URL('../../../packages/ui/src/base.css', import.meta.url), 'utf8');

test('base: the primitives every surface draws from exist once', () => {
	for (const cls of [
		'.btn-tactile',
		'.btn-primary',
		'.btn-danger',
		'.z-icon-btn',
		'.z-group',
		'.z-segment',
		'.z-check',
		'.hobday-checkbox',
		'.z-field',
		'.z-kbd',
		'.z-avatar',
		'.z-chip',
		'.z-count',
		'.z-railed',
		'.z-hue-wash',
		'.z-card',
		'.z-card-head',
		'.z-card-body',
		'.z-card-foot',
		'.z-menu',
		'.z-caption'
	]) {
		const definitions = base.split(`\n\t${cls} {`).length - 1;
		assert.equal(definitions, 1, `${cls} defined exactly once`);
	}
});

test('base: captions are soft sentence case, never faint or caps', () => {
	for (const cls of ['.z-caption {', '.z-menu-caption {']) {
		const caption = base.slice(base.indexOf(cls), base.indexOf('}', base.indexOf(cls)));
		assert.match(caption, /color: var\(--z-soft\)/, cls);
		assert.doesNotMatch(caption, /uppercase/, cls);
	}
});

// --- shell layout ---------------------------------------------------------

const shell = base.slice(base.indexOf('.z-shell'));

// The phone shell is a single pane: the page hands whichever of the list and the
// reader is not on screen a `max-md:hidden`, and a stray extra column would put
// them side by side at 190px each. The sidebar only rejoins the grid at 1024,
// below which it is an overlay drawer — a column there would squeeze the reader
// to nothing on a tablet.
test('shell: the grid collapses to one pane, then two, then three', () => {
	assert.match(shell, /\.z-shell \{[^}]*grid-template-columns: minmax\(0, 1fr\);/);
	assert.match(
		shell,
		/@media \(min-width: 768px\) \{\s*\.z-shell \{\s*grid-template-columns: min\(var\(--z-list-w, clamp\(var\(--z-list-width\), 33vw, 520px\)\), 50%\) 1px minmax\(0, 1fr\);/
	);
	assert.match(
		shell,
		/@media \(min-width: 1024px\) \{\s*\.z-shell\[data-sidebar='open'\] \{\s*grid-template-columns:\s*var\(--z-sidebar-width\)/
	);
});

// Without a row template the one row is as tall as the tallest pane: a long
// sidebar pushed the list's last rows and the status line off the window.
test('shell: one row, the height of the slot', () => {
	assert.match(shell, /\.z-shell \{[^}]*grid-template-rows: minmax\(0, 1fr\);/);
});
