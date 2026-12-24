---
name: Zaur suite
description: Graphite Seam, the shared design system of Zaur Mail, Register and Zaur Music, shipped as @zaur/ui.
colors:
  ground: "#dfe3ea"
  canvas: "#e8ebf1"
  surface: "#f4f6fa"
  sunken: "#dadee6"
  selected: "#cdd2da"
  hover: "#eef0f5"
  ink: "#0e0f11"
  body: "#1b1c20"
  strong: "#2c2e34"
  muted: "#474a52"
  soft: "#5a5d66"
  faint: "#9a9fa9"
  hairline: "#c3c7d0"
  line: "#adb2bb"
  float-edge: "#5a5d66"
  scrim: "rgba(14, 15, 17, 0.32)"
  accent: "#313235"
  accent-fg: "#ffffff"
  accent-edge: "#17181b"
  accent-tint: "#dfe3ea"
  link: "#0e0f11"
  link-hover: "#474a52"
  danger: "#b3261e"
  correspondence-stroke: "#313235"
  correspondence-ink: "#0e0f11"
  confirmed-stroke: "#1f9d55"
  confirmed-ink: "#14532d"
  confirmed-fill: "color-mix(in oklab, #1f9d55 14%, #f4f6fa)"
  needs-stroke: "#c96a00"
  needs-ink: "#7a3f00"
  needs-fill: "color-mix(in oklab, #c96a00 16%, #f4f6fa)"
  flagged-stroke: "#db2777"
  flagged-ink: "#8f1650"
  flagged-fill: "color-mix(in oklab, #db2777 14%, #f4f6fa)"
  digest-stroke: "#7c3aed"
  digest-ink: "#4a1f9e"
  digest-fill: "color-mix(in oklab, #7c3aed 14%, #f4f6fa)"
  discard-stroke: "#d6392f"
  discard-ink: "#a3241c"
  discard-fill: "color-mix(in oklab, #d6392f 12%, #f4f6fa)"
  discard-hover: "color-mix(in oklab, #d6392f 7%, #f4f6fa)"
  dark-ground: "#121316"
  dark-canvas: "#1b1d21"
  dark-surface: "#25282d"
  dark-sunken: "#17191c"
  dark-selected: "#31353b"
  dark-hover: "#2b2e34"
  dark-ink: "#e8eaed"
  dark-body: "#d3d6db"
  dark-strong: "#bfc3ca"
  dark-muted: "#a6abb3"
  dark-soft: "#9197a0"
  dark-faint: "#5d626c"
  dark-hairline: "#32363c"
  dark-line: "#4a4f58"
  dark-float-edge: "#7b818b"
  dark-accent: "#e8eaed"
  dark-accent-fg: "#1b1d21"
  dark-accent-edge: "#ffffff"
  dark-danger: "#ee8088"
  dark-confirmed-stroke: "#7fd4a0"
  dark-needs-stroke: "#f0a53a"
  dark-flagged-stroke: "#f472b6"
  dark-digest-stroke: "#a78bfa"
  dark-discard-stroke: "#e06c75"
typography:
  headline:
    fontFamily: "'Source Sans 3', 'Source Sans Pro', Seravek, 'Gill Sans Nova', Ubuntu, Calibri, 'DejaVu Sans', sans-serif"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.005em"
  title:
    fontFamily: "'Source Sans 3', 'Source Sans Pro', Seravek, 'Gill Sans Nova', Ubuntu, Calibri, 'DejaVu Sans', sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: "28px"
  reading:
    fontFamily: "'Source Sans 3', 'Source Sans Pro', Seravek, 'Gill Sans Nova', Ubuntu, Calibri, 'DejaVu Sans', sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: "25px"
  body:
    fontFamily: "'Source Sans 3', 'Source Sans Pro', Seravek, 'Gill Sans Nova', Ubuntu, Calibri, 'DejaVu Sans', sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.01em"
  control:
    fontFamily: "'Source Sans 3', 'Source Sans Pro', Seravek, 'Gill Sans Nova', Ubuntu, Calibri, 'DejaVu Sans', sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1
  row:
    fontFamily: "'Source Sans 3', 'Source Sans Pro', Seravek, 'Gill Sans Nova', Ubuntu, Calibri, 'DejaVu Sans', sans-serif"
    fontSize: "12px"
    fontWeight: 400
  caption:
    fontFamily: "'Source Sans 3', 'Source Sans Pro', Seravek, 'Gill Sans Nova', Ubuntu, Calibri, 'DejaVu Sans', sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.4
  figure:
    fontFamily: "'Ioskeley Mono', ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, Consolas, 'DejaVu Sans Mono', monospace"
    fontSize: "12px"
    fontWeight: 400
    letterSpacing: "0em"
    fontFeature: "'tnum'"
  label:
    fontFamily: "'Ioskeley Mono', ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, Consolas, 'DejaVu Sans Mono', monospace"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.03em"
rounded:
  chip: "3px"
  menu-item: "4px"
  control: "5px"
  card: "5px"
  pop: "7px"
  panel: "0px"
  pill: "999px"
spacing:
  seam: "1px"
  nav-gap: "3px"
  control-gap: "6px"
  list-inset: "14px"
  card: "16px"
  letter-inset: "25px"
components:
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 11px"
    height: "30px"
  button-outline-disabled:
    backgroundColor: "transparent"
    textColor: "{colors.soft}"
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-fg}"
    rounded: "{rounded.control}"
    padding: "0 11px"
    height: "30px"
  button-primary-hover:
    backgroundColor: "{colors.accent-edge}"
  button-primary-disabled:
    backgroundColor: "{colors.sunken}"
    textColor: "{colors.soft}"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.danger}"
    rounded: "{rounded.control}"
  button-danger-hover:
    backgroundColor: "{colors.discard-hover}"
  button-destroy:
    backgroundColor: "{colors.discard-fill}"
    textColor: "{colors.discard-ink}"
    rounded: "{rounded.control}"
  button-letter-action:
    rounded: "{rounded.control}"
    padding: "0 19px 0 15px"
    height: "40px"
  field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "34px"
  search-field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "32px"
  segment-active:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.ink}"
    rounded: "{rounded.chip}"
    padding: "0 11px"
    height: "26px"
  nav-row:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "0 8px 0 10px"
    height: "29px"
  nav-row-current:
    backgroundColor: "{colors.selected}"
    textColor: "{colors.ink}"
  list-row:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.row}"
    rounded: "{rounded.panel}"
    padding: "0 14px"
    height: "35px"
  list-row-open:
    backgroundColor: "{colors.surface}"
  list-row-selected:
    backgroundColor: "{colors.accent-tint}"
  attachment:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.figure}"
    rounded: "{rounded.control}"
    padding: "4px 14px"
    width: "248px"
  menu:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.pop}"
    padding: "6px"
  menu-item-highlighted:
    backgroundColor: "{colors.sunken}"
    textColor: "{colors.ink}"
    rounded: "{rounded.menu-item}"
    padding: "7px 9px"
  compose-window:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.pop}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
  chip:
    backgroundColor: "transparent"
    typography: "{typography.label}"
    rounded: "{rounded.chip}"
    padding: "1px 6px"
  keycap:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.chip}"
    padding: "0 5px"
    height: "19px"
  avatar:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    size: "30px"
---

# Design System: Zaur suite

The source of truth is `packages/ui/src/tokens.css` (tokens, both themes, fonts) and `packages/ui/src/base.css` (primitives). `apps/mail2/tests/tokens.test.ts` pins the values that are contractual.
- Mail and Music import `@zaur/ui/tokens.css` and `@zaur/ui/base.css` after `tailwindcss`.
- Register imports them by path and commits the built `public/app.css`.
- Every value below is read through a `--z-*` custom property, never hard-coded.

**Scope of this record.** Graphite Seam was built and verified on Zaur Mail first (light, dark, desktop, phone). Register (sign-up, success, admin) and Zaur Music (every page, the player bar, Now playing beside the page and as a sheet, the queue, the menus) were brought onto it and looked at rendered on 2026-12-08, in both themes at a desktop and a phone width, against local fixtures. The 2026-12-14 review used local fixtures in Chromium with both mouse input and emulated touch. It covered the Mail list and reader, the Register address picker and the Music shelves and player. Rules below that name a Mail surface (the list row, the letter) are evidenced there; Music's own parts are under Components.

## Overview

**Creative North Star: "The Graphite Seam"**

Mail is a seamed working surface. Three panels sit edge to edge, split by one-pixel seams. A conversation is one tight line. The open message is set as a letter, with no chrome around it.

There is one step of elevation and it carries all the depth. The working ground holds the sidebar and the list. One step lighter is the reading panel, the open row, and anything that floats. One step darker says where you are. Nothing casts a shadow.

Ink and graphite do the work. A hue appears only as a small mark that says what something is: waiting on you, flagged, automated, gone. The words are in a humanist sans; the things that are counted or timed are in a mono. Light is the first theme. Dark is the graphite original, and it is a token swap, not a second design.

**Key Characteristics:**
- Panels meet square at one-pixel seams; no gaps, no cards around panels, no shadows.
- One lighter step for what is open or floating, one darker step for where you are.
- The accent is graphite. Accent, links, focus and selection carry no hue.
- Six state channels, each used as a small mark, not a wash.
- Source Sans 3 for words, Ioskeley Mono for times, counts, sizes and addresses.
- One line per conversation, in fixed columns that never move.
- A destructive control is dashed red and stands apart, with empty space around it.

## Colors

A cool graphite neutral ramp carries the interface; six hues exist only to mark state.

### Primary
- **Graphite** (accent): the one filled control on a surface (New message, Send, Sign in), the focus ring, a ticked box. Its text is white (12.8:1). In dark it turns to porcelain (dark-accent) with graphite text.
- **Pressed Graphite** (accent-edge): the filled control's border, and its fill under the pointer or pressed.
- **Selection Tint** (accent-tint): a ticked message row.
- **Ink Link** (link, link-hover): a link in running text is ink, semibold and underlined. The underline says "link"; no colour does.

### Secondary
The six state channels. Each has a stroke (the mark), an ink (text on its fill) and a quiet fill for the rare notice that needs a ground. A fill is the stroke let down into the surface, so it follows the theme.
- **Correspondence** (graphite): where mail arrives or is kept. It is the ink's own grey, so Inbox, Archive and custom folders carry no hue.
- **Confirmed** (green): something done or sent; a success notice.
- **Needs you** (amber): the Important mark; a warning that waits on the person.
- **Flagged** (pink): the Flagged mark.
- **Digest** (violet): content categories (Receipts, Transactions, Newsletters, Notifications).

Amber, pink and violet are the first webmail's label colours, kept so a mark means what it always meant; the amber sits a shade deeper than it did on white, so it holds on the cool grey.
- **Discard** (red): Junk's glyph and count, an error notice, a destructive control's dashed outline.
- **Danger Ink** (danger): red text on a plain surface, for a destructive button's label or a menu's Sign out (6.0:1 on surface). The discard ink is for text on the discard fill only.

### Neutral
- **Ground** (ground): behind the app column, past its ceiling.
- **Canvas** (canvas): the working ground. The sidebar, a list, a settings body, a card's foot.
- **Surface** (surface): one step lighter. The reading panel, the open row, menus, cards, the compose window.
- **Selected** (selected): one step darker. The open folder, a pressed segment.
- **Sunken** (sunken): inset wells, skeleton bars, a menu's highlighted row, a disabled filled button.
- **Ink to Soft** (ink, body, strong, muted, soft): ink is names, headings and controls; body is the letter's text; strong and muted are labels and meta; soft is captions and placeholders.
- **Faint** (faint): rules and glyphs, never text (2.2:1).
- **Hairline** (hairline): the seam, between panels and between rows.
- **Line** (line): a control's outline.
- **Float Edge** (float-edge): the edge of whatever floats over the panels.

### Named Rules
**The Colour Is State Rule.** A hue is a small mark that says what a thing is: a 7px dot, a 14px glyph at the end of a subject, an 8px dot beside a filter's name. It is never a row's wash, a panel's tint, a button's fill or decoration.

**The Places And Filters Rule.** The sidebar names places and nothing else. What the list shows of a place is one control at the head of the list: a soft word, "All", with a small arrow, at the far end of the sticky day heading. It opens a menu: All and Unseen; Important, Flagged, Attachments; then the categories the open folder actually holds mail of; then a quiet link to Rules & categories. A filter that is on replaces the word with its name in ink at 600, underlined. In the menu the chosen item sits on the selected step at 600, like a sidebar row; a label is an 8px dot in its channel's stroke, Unseen is the list's own graphite dot, Attachments is the paperclip, and each item's count (the mono, soft) is how many messages it would show. Picking the chosen item lets go of it. A label never gets a sidebar row, a category nobody has mail in is never offered, and there is no second filter control beside this one.

**The Graphite Accent Rule.** Accent, link, focus ring and selection are graphite in light and porcelain in dark. No hue stands in for "primary" or "selected"; the token test rejects the old blues by value.

**The Soft Floor Rule.** `soft` is the lightest ink any text may use, and `faint` is never text. Soft holds 5.5:1 on canvas and 6.1:1 on surface (5.7:1 and 5.0:1 in dark). It drops to about 4.3:1 on `selected`, so text on the selected step is ink.

**The Stored Colour Exception.** A calendar's colour is the person's own data and is drawn as stored. The picker's palette leads with teal, so a first calendar, and one the server stores no colour for, is never blue; blue stays in the palette as a colour a person may choose.

## Typography

**Display Font:** none. The system has no display face; the largest type is the body face at 26px.
**Body Font:** Source Sans 3 (variable 200 to 900, roman and italic, latin and latin-ext, self-hosted), falling back to Source Sans Pro, Seravek, Gill Sans Nova, Ubuntu, Calibri, DejaVu Sans.
**Label/Mono Font:** Ioskeley Mono (self-hosted 400, 500, 600; Latin subset, code ligatures dropped), falling back to the system mono. Mail content itself (a plain-text body, code in a message) keeps the system mono, never Ioskeley.

**Character:** a humanist legibility sans sets everything that is read, tightened a touch (-0.01em) for interface sizes. A narrow mono sets what is measured. `font-size-adjust: 0.56` on the body evens out x-heights, so the webfont and its fallbacks read at one size and the swap does not jump; a nominal 12px in this face reads larger than 12px in a taller-drawn one.

### Hierarchy
- **Headline** (700, 26px, 1.2, -0.005em, balanced, max 26em): the open letter's subject. 22px in a panel narrower than 28rem.
- **Title** (700, 20px on a 28px line): the letter's sender, the title of an empty or failed panel, and a page's title in Music (Home, Albums). The wordmark is 21px/700. A record's, an artist's or a playlist's own name on its page is the Headline.
- **Reading** (400, 17px on a 25px line, body ink): the letter's text, held to `--z-measure` (30em, about 60 characters) against the left edge however wide the panel is. A message is written at the same size, line and measure (a plain-text one keeps the mono).
- **Body** (400, 14px, 1.5): navigation rows, the search field, day headings (500), reader notes. 16px in a phone drawer.
- **Control** (500, 13px; 600 on the filled button): buttons, menu items, fields. The letter's two actions are 15px/600.
- **Row** (400, 12px): a conversation line on the desk. 15px on a phone.
- **Caption** (400, 12.5px, 1.4, soft): a heading over a group, in sentence case.
- **Figure** (mono 400, 12px, tabular numerals): times, sizes, addresses. Counts are mono 500 at 13px.
- **Label** (mono 600, 11px, 0.03em, uppercase): the status chip only.

### Named Rules
**The Words And Figures Rule.** If it is read, it is in the sans. If it is counted, timed, sized or typed as an address, it is in the mono with tabular numerals. Mono is never a costume for "technical".

**The Regular Unread Rule.** Unread is a graphite dot alone. The sender and subject stay regular weight; bold in a list means nothing.

**The Sentence Case Rule.** Captions and group headings are soft sentence case, never uppercase and never `faint`. The token test pins this.

## Layout

- **The shell** is one CSS grid (`.z-shell`), one row exactly as tall as its slot; each pane scrolls inside.
  - Phone (below 768px): a single pane, either the list or the letter.
  - Tablet (768px and up): list, a 1px seam column, reader. The sidebar is an overlay drawer (280px).
  - Desktop (1024px and up): the sidebar joins as a 203px column.
- **Every section has the same frame.** Mail, Contacts, Calendar, Files and Settings are each a left column and a working area, and on a desktop none has a header bar over them. The left column holds the section's places (folders, the address book, calendars, file folders, settings pages) above the section links and the account. The working area starts with a pane head (`z-pane-head`): the search field for a list, the dates and the Day/Week switch for the calendar. With the sidebar hidden (`[`), on a tablet and on a phone the header returns and carries the title, the section's New action and the section links; the places then open from it.
- **The list's width** defaults to a third of the window, between 397px and 520px. The person can drag the seam; the list never takes more than half of what the sidebar leaves, so the letter is always the wider pane.
- **The list row** has a 35px pitch and fixed columns: 44px time, 16px dot, sender at `clamp(96px, 33%, 176px)`, then the subject. Marks stand at the end of the subject's own column. The attachment clip is visible at every width. At 620px and above a row can also show the first words of the message. Touch tablets use a 44px row.
- **On a phone** the row is 58px and two lines: sender over subject, the time at the far end, marks at the end of the second line. Nothing is docked along the bottom: the list and the letter run to the edge. The drawer behind the bar's first button (300px) holds the section's places, the sections and the account, and the bar's filter button opens the same menu the list head has. Controls under a thumb are 44px; on any coarse pointer icon buttons grow to 40px and keycaps disappear.
- **The letter** is inset 25px left and 22px right (16px in a narrow panel). Its head, its text, its files and its actions are separated by seams. The actions stick to the bottom of the panel.
- **Spacing** is tight inside a group and opened by a seam between groups: sidebar rows are 29px with 3px between them, groups are split by a seam with 13px above and 9px below, lists inset 14px, cards pad 16px.
- **Z-order** comes from a named scale (`--z-splitter` 5 through `--z-panel` 70), never ad-hoc numbers.

### Named Rules
**The Fixed Column Rule.** The time, the dot, the sender and the subject start at the same place in every row and every folder. A state restyles a row and never moves a field; a mark shortens one subject and moves none.

**The Wider Letter Rule.** The reading panel is always the widest pane. The list is capped at half of what the sidebar leaves.

**The Letter Column Rule.** The open letter is a column of at most `--z-letter-width` (640px) standing in the middle of its panel: its head, its seams and its actions all end at the column's edges. On a wide screen the date stays over the text, Delete stays near Reply, and the extra width falls evenly on both sides, so the text is read in the middle and never beside an empty right half. A panel narrower than the column is filled. A panel of 800px or more gives the letter one step more, never a fluid width: the measure goes from 30em to 33em (`--z-measure-wide`, about 66 characters) and the column to 700px (`--z-letter-width-wide`). The list beside it can be dragged from 320px to 640px and no wider, so the reader is never squeezed against the far edge; double-clicking the divider returns the list to its default. The words shown when no message is open start on the same left edge.

**The One Frame Rule.** A section never builds its own second column or title bar. Its places go in the left column, its search or date controls in the pane head, its open item in the letter's column (`z-column`), and what is left of the window goes to the work: the calendar grid runs from the sidebar's seam to the window's edge.

## Elevation & Depth

There are no shadows. Every `--z-shadow-*` token is `none`; the names remain only so older call sites resolve. Depth is one tonal step in each direction and a line.

- **Lighter (surface on canvas):** what is open. The reading panel, the open row, a card.
- **Darker (selected on canvas):** where you are. The open folder, a pressed segment.
- **Floating:** a menu, the compose window, a dialog, a toast, a docked draft. Each is the surface step with a 1px `float-edge` line and a 7px radius. A toast's tone is a 7px dot before its words (a plain notice has none), never a rail. A dialog also dims the page with the scrim. Focus in the compose window uses the veil instead: a dialog interrupts and darkens, Focus clears the desk and stays in the page's own colour.

### Named Rules
**The Seam Rule.** Panels are divided by a one-pixel hairline, never by a shadow, a gap or a frame. Rows are divided by the same hairline, inset to the text so an open row's lighter ground can run edge to edge with no seam drawn against it.

**The One Step Rule.** One step lighter means open or floating; one step darker means current. A third tone for emphasis means the thing is in the wrong layer.

**The Float Edge Rule.** What floats is told apart by a darker line, not a cast shadow. A 1px ring drawn round a focused field is a line too.

## Shapes

Corners are small and there are three sizes of them:
- **0px** where panels meet at seams.
- **5px** for controls: buttons, fields, navigation rows, cards, the attachment box. Small parts inside them are 3px (checkbox, chip, count, keycap, segment) or 4px (menu rows, icon buttons).
- **7px** for what floats: menus, the compose window, dialogs, toasts.

A full round is kept for the unread dot, the current-section pill of a phone's tab row in Music, and an artist's picture there. That last one is a content shape, not a control: a person's picture is round and a record's cover is square, so the shape says which is which. A cover takes the control corner (5px; 3px at a row's size) and no shadow or edge. Borders are 1px throughout. Icons are line glyphs on a 16-unit grid with a 1.35 stroke, round caps and joins, drawn in `currentColor`; a state mark on a message row (Important, Flagged) is a solid glyph in its channel's stroke; in the filter menu a label is an 8px dot of the same stroke. A person is their initials in an outline, never a coloured tile.

## Components

Controls are outlines on whatever ground they stand on. One control per surface is filled.

### Buttons
- **Shape:** 5px radius, 1px border, no shadow. 30px tall by default; toolbars use 28px, settings 32 to 34px, phones 44px. The call site sets the height.
- **Outlined (`btn-tactile`):** transparent ground, line border, ink text at 13px/500. Hover lays a 5% ink tint and darkens the border to soft; pressed is 9%. Disabled takes a hairline border and soft text. The class keeps its old name; nothing about it is raised.
- **Primary (`btn-primary`):** filled graphite with a pressed-graphite border, white 600 text. Hover and pressed take the pressed graphite. Disabled sits on sunken with soft text.
- **Danger (`btn-danger`):** danger-ink text inside a dashed discard-stroke outline, with the discard hover tint under the pointer. It is placed apart from the other actions.
- **Destroy (`btn-destroy`):** the same dashed outline on the discard fill with discard ink at 600. The one commit in a confirmation that cannot be undone.
- **Text button (`z-text-btn`):** a word that acts inside a row that is already its group: 28px, no outline, a 7% ink tint on hover.
- **Icon button (`z-icon-btn`):** 26px, borderless, 4px radius, a muted glyph that turns to ink on a sunken hover. Sits in a bordered `z-group`.
- **Segmented control (`z-segment`):** 26px members at 12px/600 in a `z-group` frame. The current member sits on the selected step in ink.
- **Press feedback.** Buttons compress slightly for 65ms and release over 150ms. Reduced motion keeps the colour change alone.
- **Focus:** a 2px graphite outline at a 2px offset on every control.

### The section frame
- **New action (`z-new`):** each section's one filled graphite control, wearing the section's own glyph: a pencil for a message, a person for a contact, a plus for an event, an upload arrow for a file. It is the glyph alone, 32px square (`z-new-icon`), with the name and its key in the tooltip, and it stands at the head of the pane it adds to: at the right of the list's search field, or of the calendar's head. It is the same control in every section and stands in the same place in each; the left column holds places only. On a phone it is the filled 44px glyph at the end of the top bar.
- **Pane head (`z-pane-head`):** 45px, 13px above, 14px inset. A list's head is a search field (`z-search`, 32px, a line outline with a muted glyph) that takes the row.
- **List heading (`z-list-heading`):** 14px/500, sticky, with a quiet word (`z-head-word`, soft 13px) at its far end for a count or a secondary action such as New folder.
- **Line (`z-line`):** the message row's pitch for everything that is not a message: 35px, 12px text, seams inset to the text, the open line one step lighter with no seam against it. Figures (dates, sizes, addresses) are mono in muted (`z-line-figure`). Actions on a line are text buttons at its end. 48px and 15px on a phone.
- **Column (`z-column`):** the letter's column for any open item: a contact, an editor, a settings page. A head (`z-column-head`) with a 20px/700 title and a 15px muted line under it, the body, and actions that stick to the bottom (`z-column-acts`): the one filled action first, words after it, the dashed destructive one apart at the far end.
- **States (`z-list-state`, `z-column-state`):** an empty list, a failed load and "nothing open" are a 15px/700 title and one muted sentence, starting on the same left edge as the content they stand in for. No illustration, no centred block.

### Navigation
- **Wordmark (`z-wordmark`):** the mark and the product name at 21px/700, in a 62px head.
- **Row (`z-nav-row`):** 29px (44px in a phone drawer), a 19px line glyph in strong, the name at 14px, the count at the far end in the mono. Hover is a 5% ink tint.
- **A calendar's row** is a navigation row whose glyph is its switch: a 16px checkbox in the calendar's colour. Its settings (`⋯`) appear on hover and are always shown on touch.
- **Where you are:** the open folder sits on the selected step at 600. The current section (Mail, Contacts) is bold with no ground.
- **Marks:** a folder's glyph is graphite. Junk's glyph and count are red. The Zaur bird uses two tones per app. Mail uses blue (`#2867cd`, `#64b1fa`), Music violet (`#8154cf`, `#bb98fd`) and Register teal (`#038475`, `#4bcfb1`). The upper wing, eye and beak use the lighter tone. The wordmark text and standalone navigation glyphs stay neutral. [Logo studies](docs/brand/studies/README.md) are archived separately.
- **Seam (`z-seam`):** the 1px hairline between groups: folders, shared mailboxes, sections.
- **Account row:** the signed-in address at the sidebar's foot, in the mono at 12px, muted.
- **Sections in a phone's drawer:** one row at its foot, a 19px glyph over a 12px label in muted, 54px tall; the current section is bold in ink with no ground, as in the left column.
- **Phone tab row (Music):** an 18px glyph over a 12px/600 label; the current section's glyph sits in a 48 by 28px pill on the selected step.

### Message row
The signature component. One line per conversation: mono time in strong, the unread dot, the sender, the subject, then the marks.
- **Rest:** on canvas, a hairline above it inset 14px to the text.
- **Open:** the surface step edge to edge, with no hairline drawn against it.
- **Ticked** rows use the selection tint. The checkbox takes the time’s place on hover or after Select. A 450ms hold on a touch screen selects the first conversation. Scrolling cancels the hold. Once selecting, the whole row toggles and clearing the last tick restores browsing.
- **Selection** keeps the count, Select all and Delete together. The arrow beside Select all offers read, unread, flagged, important and attachment groups from the loaded list. Shift-click or Shift+X extends a range. On a desktop with the sidebar open, the actions take the space of search and the first date. On a phone they are the one thing that stands on the bottom edge, and only while something is ticked.
- **Loading** uses the actual row grid, including two lines on a phone. Only the missing content pulses, and it stays still with reduced motion. Opening a conversation has no skeleton: the sender, date, subject and actions are there at once, and the body fades in over 120ms, whole and at its final height. Only after a third of a second does a short darker stretch move along the seam under the head.
- **Keyboard cursor:** a 1px ink outline inset by 1px, drawn whether or not the row holds DOM focus. It is a ring, not a fill, because fills are what open and ticked rows wear.
- **Hover:** a 4% ink tint, desk only.
- **Day heading:** sticky, 14px/500 in strong on canvas, with more room above (15px) than below (7px). The filter stays in place as one date replaces another.
- **Empty and failed states:** words at the head of the list where rows would start: a 16px/700 title and 14px muted text, no illustration.

### The letter
The open message, with nothing around it.
- **Head:** the sender at 20px/700, the address under it at 15px (it opens the full recipients), the date at the top right in the mono, then the subject as the headline.
- **Text:** 17px on a 25px line in body ink at the 30em measure. The sandboxed mail frame repeats this typography so HTML mail reads the same. Links are ink, underlined. A quote is a 2px rule on the left with muted text.
- **HTML mail:** a mail with a layout of its own (a fixed-width wrapper, or content wider than the measure such as a table) gets the mail column, 640px (`--z-mail-width`), instead of the text measure; everything else keeps the measure. In dark there are three cases, decided by the sanitizer. A mail that paints no background anywhere is correspondence: it stands on the dark page in the dark palette, and only text too dark to read there (under about 3:1) loses its colour. A mail designed dark stands on the page as it is. A mail designed for a light page keeps one: a card in the light theme's surface (`#f4f6fa`, 5px radius), flush to its edges when the mail draws its own margins. Its colours are never adapted. On the dark page, a see-through picture that is dark where it is not (a black logo, a diagram's lines) gets a light plate behind it, as does a picture from another server, whose pixels cannot be read. A mail wider than its column scrolls sideways on a thin bar in the control-outline colour. Style blocks are not kept: a mail is shown by its inline styles alone.
- **Attachment:** an outlined box (248px, 48px min, 5px radius) with the clip, and its name and size in the mono.
- **Notes and folds:** a line of 14px context between seams (images held back, earlier messages), never a card.
- **Actions** follow the same order for one conversation and a selection. Archive, Read or Unread, Flag, Important, Move and Spam sit at the foot of the reader, with Delete set apart at the end. The reader uses muted icons with accessible names and tooltips. Bulk selection keeps the labels. The flag and importance marks fill with their row colours when set. In Junk, Not spam returns mail to the inbox.
- **Reply, Reply all and Forward** are three arrows at the start of the reader footer. The letter scrolls independently so the footer never covers the text.
- **Reading focus** uses the Compose focus button beside the date on desktop. The conversation keeps its footer and opens at the same size as a focused draft, over the same veil. Leave focus stays in the top right while the letter scrolls. Esc or a press on the veil also returns to the inbox.
- **On a phone the letter has no footer.** Its one bar (52px) is Back at the left and Archive, Delete and ⋯ at the right; everything else is in the menu, in words. The bar slides away over 200ms as you read down and returns when you scroll up, and shows its seam only over text. Reply, Reply all and Forward are 44px outlined buttons after the letter's end. The Flagged and Important marks stand beside the date. Touch targets are at least 44px square.

### Inputs / Fields
- **Style (`z-field`):** 34px, 5px radius, a line border on a transparent ground, 13px text, soft placeholder.
- **Focus:** the border turns graphite and gains a 1px graphite ring.
- **Error:** the discard stroke, hover tint and ink. **Disabled:** hairline border, soft text.
- **Search:** the same recipe at 32px with a 14px input, at the head of the list. Mail shows the / shortcut in the empty field and returns focus to the input after Clear.
- **Field row (`z-field-row`):** a 40px field with a 15px soft icon that darkens to ink on focus. Touch screens use a 44px field. The input is 16px on a phone so iOS does not zoom.
- **Checkbox (`z-check`, `hobday-checkbox`):** 18px, 3px radius, a soft outline. Ticked, it fills graphite with a white tick.

### Menus and floating layers
- **Menu (`z-menu`):** the surface step, a float-edge line, 7px radius, 6px padding. Items are 13px/500 in strong with a 4px radius; the highlighted one sits on sunken in ink. It rises 3px over 120ms.
- **Compose window:** the surface step with a float-edge line and 7px radius; a full-screen sheet on a phone. Its fields are rows split by hairlines. Send is the filled control at the right of its foot; Discard is the dashed red icon alone at the left, behind a short seam. Formatting waits behind Aa and opens as a row of its own between the message and the foot: one line in a window (it wraps if the window is narrow), six 44px-high controls to a row on a phone. It never scrolls. A window writes its subject in its title bar, in a field as wide as its words, so the rest of the bar still drags the window (48px of it at the least, however long the subject); Tab still runs To, Cc, Bcc, Subject, message, then Send, before Discard and the tools; the buttons that add or take away Cc and Bcc are not on that path (Shift+Tab from To finds them). The signature is a block of its own from its "-- " line, and is not spell-checked. The field a caret is in shows it on its own line: an address row's hairline turns graphite, the subject takes a 1px graphite ring; the message shows the caret alone. A phone's sheet keeps a Subject row. Where a window would have Maximize it has Focus: the window grows to 800px wide and nearly the shell's height, stands in the middle, and the app goes under the veil (`--z-veil`: the ground's own colour at 84% over a 3px blur, so the page is still there and cannot be read). In Focus everything stands on the reader's 640px column. Esc, or a press on the veil, leaves it. A message that speaks of an attachment and has none puts the waiting-on-you dot on the paperclip, and Send asks first; it asks the same way about an empty subject, one question for both. A set send time is the same dot on the calendar glyph with the time in the mono beside it: Schedule is an outline control like its neighbours, never an amber fill. Each address row names itself at its start (From, To, Cc, Bcc) in the soft ink, the same ink as the Subject placeholder. A recipient is a graphite chip: canvas fill, a control-outline line, 3px radius, no person's colour. The window opens at a height read once from the shell (527px at the least, 720px on a tall screen) and keeps it as rows are added; the message box takes what is left. A reply opens beside the letter it answers, its right edge a gap short of the letter's column and narrowed to fit, where the shell has that room. Discarding a draft with anything written in it asks first, and still offers Undo. Close is not a discard and does not wear its red: it says "Saved to Drafts" and offers Open. From, when there is more than one sender, opens the app's own menu rather than a browser select, whose open list the browser draws in its own face and colours. Its arrow stands beside the value. That menu and an address row's suggestions hang from the same edge, the start of the value column, at one width: 360px, or the column's width where that is less. Aa is the only formatting control. Plain text is a setting (new messages start as), not a second switch: on a plain-text draft Aa turns formatting on for that message, and for someone who writes in plain text by choice, closing Aa goes back to it. The link box stands above the formatting row, from the row's own start, and opens the row when ⌘K is pressed with it closed; it takes a web or email address and says so under the field, in the danger ink, when given anything else. Unlink is offered only when the box opens on a link. A web address typed or pasted into the message becomes a link by itself, outside a code block. A notice never lands on the action bar: in Focus it stands above the window's foot (and above the formatting row while that is open), on a phone's sheet under the sheet's head. A docked draft is titled by its subject, or else by its first written words in the muted ink, so two drafts without a subject are still told apart. An attached file is the reader's file at a row's height: a 5px outline, the clip, the name and size in the mono, no type badge; the same file picked twice is attached once.
- **Confirmation dialog:** a native modal `<dialog>`, 400px wide, with the same edge and radius over the scrim. A destructive question starts on Cancel and commits with Destroy.

### Cards / Containers
- **Card (`z-card`):** 5px radius, a hairline frame on the surface step, no shadow. A 44px head, a body with 16px padding under a hairline, and a foot band on canvas.
- **Signed-out card (`z-auth-card`):** 7px radius and a line border on the surface step, with nothing along its top edge and no shadow. Used by Mail's sign-in and Register. Its head is the mark, the wordmark and an outline Beta chip (never an amber fill: amber means something is waiting on you). Zaur's bird keeps its colours there; a deployment without the bird shows the sidebar's envelope in the ink. Mail's offline page is the same card with the tokens written in by hand.

### Registration
The address field stays put as results arrive. A single status line reports availability. Each available address is a button with the full address in mono and its status in sentence case. A chosen address replaces the picker with the address and a Change button above the next fields. Change returns focus to the name.

### Notices
- **Alert (`z-alert` with a `z-tone-<channel>`):** 5px radius, the channel's stroke as border all the way round, its fill as ground, its ink for text, 12.5px, even padding. No bar down one side. An empty alert hides itself. Errors are discard, success is confirmed, a wait is needs.
- **Note (`z-note`):** a hairline-framed line of muted 12.5px text for standing context with no channel meaning.

### Small parts
- **Status chip (`z-chip`):** the label style in a 3px outline, for a status word such as Offline. It does not appear in a message row. With a `z-tone-<channel>` it takes the channel's stroke and ink and stays an outline (Register admin's status line).
- **Count (`z-count`), keycap (`z-kbd`):** mono 10px/600 in a 19px, 3px-radius outline. Keycaps hide on touch devices.
- **Avatar (`z-avatar`):** 30px, 5px radius, initials at 11px/700 in a line outline. It takes no tone.

### Zaur Music
Music is the same frame with a different middle: the left column, a page on the canvas, and what is playing on the surface step.
- **Left column:** Mail's own: 203px on the canvas behind a hairline, the wordmark at its head (the bird in its colours, "Zaur Music"), then `z-nav-row`s with 19px glyphs. Your playlists are a second group under a seam and a caption, without glyphs. The foot is the account's address in the mono and Sign out. The row for where you are sits on the selected step; with one of your own playlists open, that row is selected and Playlists above it is only bold. A phone has the tab row instead.
- **Page:** the Title at its head, level with the wordmark, with the page's actions at the far end (one filled: Shuffle all, Play). A group on a page has the list heading (14px/500, strong) and, at its far end, a soft word for what else it shows ("See all", "Show all 12"). Album and artist shelves scroll by swipe or by whole tiles using the heading arrows. The arrows appear only when content overflows and dim at either end. An order (Albums) is the segmented control.
- **Song row:** the row (`z-line`): 35px, seams inset to the words, hover a 4% ink tint. An album's rows start with the track number in the mono; elsewhere a 24px cover, the title, then artist and album in a column of their own, and the time in the mono at the far end. Narrow (under 620px of list), a covered row is two lines beside a 36 to 40px cover. The playing row is the open row: the surface step, no seam against it, the title bold. The heart and the menu dots are faint glyphs until the row is under the pointer; a favourite's heart is the flagged pink, the one hue on the page that is not a cover.
- **Tile:** a square cover over a 13px/600 name and a 12px muted line. An artist's tile is the same with a round picture. An album tile's play button is a small filled graphite square in the cover's corner, shown on hover.
- **Entity head (album, artist, playlist):** the cover or picture, the name as the Headline, one caption line that starts with what it is ("Album · 2015 · 9 songs · 3:14"), then the actions. No label above the name.
- **Player bar:** the surface step under a hairline, along the bottom. The song at the left, the transport over the seek bar in the middle, volume and the queue at the right. Play is the bar's one filled control, a 5px graphite square; a toggle that is on (shuffle, repeat, the queue) is pressed, on the selected step. While a song loads the play glyph breathes. Position and volume use 3px tracks, growing to 5px during interaction. Hovering over the seek bar previews the time. Dragging shows the destination before release. A phone's bar is the song, Play and Next, with a 2px graphite line for progress along its top.
- **Now playing:** beside the page on a wide screen (320px on the surface step behind a hairline), a full sheet on a phone, a floating panel (float-edge, 7px) in between. It is plain: the cover is the only colour, and nothing takes a tint from it. The song's title is 16px/700 in the side panel and 20px/700 in the sheet. The queue under it is rows on the same line, two lines beside a 32px cover, under an "Up next" list heading with Clear as a text button.
- **Menus and cards (`Sheet`):** a native dialog on the surface step with the float-edge line and 7px radius; a song's menu hangs from its dots on a wide screen and rises from the bottom on a phone, square at the bottom edge.
- **Status line:** Music's toast: the surface step, the float-edge line, 7px, 13px/500 in the ink, above the dock. It has no tone and so no dot.
- **Empty and failed:** a sentence where the rows would start, under the page's Title when the whole page failed. No picture and nothing centred.
- **Lyrics:** 16px/600 lines; the one being sung in the ink, those to come muted, those gone soft and regular.

## Do's and Don'ts

### Do:
- **Do** read every colour, radius and width through `--z-*` tokens from `@zaur/ui`, so dark stays a token swap.
- **Do** divide panels and rows with the one-pixel hairline, and let an open row's lighter ground run edge to edge.
- **Do** keep one filled graphite control per surface; every other control is an outline or a word.
- **Do** give a destructive control the dashed red outline and stand it apart from the other actions with empty space.
- **Do** mark state with one small glyph or dot in the channel's stroke.
- **Do** set times, counts, sizes and addresses in the mono with tabular numerals.
- **Do** hold reading and writing text to the 30em measure against the left edge.
- **Do** tell a floating layer apart with the surface step and the float-edge line.
- **Do** name actions by their verb: "Delete forever", "Empty Junk", "Stop sharing".

### Don't:
- **Don't** cast a shadow from anything, or add a third tonal step for emphasis.
- **Don't** put a hue on the accent, a link, the focus ring or selection.
- **Don't** wash a row or a panel in a channel colour, or use a channel hue as decoration.
- **Don't** tint a panel from a picture in it (a cover's colour behind Now playing). The picture is the colour.
- **Don't** draw a bar down one side of a notice or along the top of a card. A notice is its channel's outline; a card is its line.
- **Don't** bold a sender or subject to mean unread; the dot says it.
- **Don't** let a state move a field in a row.
- **Don't** set text in `faint`, or soft text on the selected step.
- **Don't** set captions or group headings in uppercase.
- **Don't** round a panel's corners or frame a panel as a card.
- **Don't** make a control a circle or a pill. A play button is a 5px square like any other filled control.
- **Don't** put a destructive control next to the primary one.
- **Don't** set mail content in Ioskeley Mono; a message keeps the system mono.
- **Don't** let an app fork the tokens. A change belongs in `packages/ui` for every app at once.
