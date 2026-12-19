---
name: zaur.app
description: One maker's estate as a Swiss programme poster; the product names are the poster, and the real sky beside them is the first thing to play with.
colors:
  orange: "#e75926"
  orange-lit: "#d54819"
  orange-rule: "#1e0a05"
  lilac: "#b8aff3"
  ground: "#e8e4de"
  ink: "#0b0a09"
  bar-rule: "#3a3836"
  paper: "#f8f6f1"
  chip: "#f7f7f7"
  live: "#1f9d55"
  quiet: "#4a4842"
typography:
  display:
    fontFamily: "'Inter Tight', system-ui, sans-serif"
    fontSize: "4.87vw"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.03em"
  band:
    fontFamily: "'Inter Tight', system-ui, sans-serif"
    fontSize: "max(2.5rem, 5.4vw)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "'Inter Tight', system-ui, sans-serif"
    fontSize: "max(1.75rem, 3.07vw)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.03em"
  case-title:
    fontFamily: "'Inter Tight', system-ui, sans-serif"
    fontSize: "max(2rem, 3.6vw)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  wordmark:
    fontFamily: "'Inter Tight', system-ui, sans-serif"
    fontSize: "2.24vw"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.01em"
  title:
    fontFamily: "'Inter Tight', system-ui, sans-serif"
    fontSize: "max(1.5rem, 2.4vw)"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  body:
    fontFamily: "'Inter Tight', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.45
  label:
    fontFamily: "'Inter Tight', system-ui, sans-serif"
    fontSize: "max(13px, 0.95vw)"
    fontWeight: 500
    fontFeature: "'tnum'"
  caption:
    fontFamily: "'Inter Tight', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.45
rounded:
  none: "0px"
  chip: "3px"
spacing:
  rule: "2px"
  rule-heavy: "4px"
  gutter: "1.39vw"
  gutter-mobile: "1rem"
components:
  bar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.body}"
    height: "3.66vw"
  programme-row:
    backgroundColor: "{colors.orange}"
    textColor: "{colors.ink}"
    typography: "{typography.display}"
    padding: "0 1.64vw 0.35vw 1.39vw"
  programme-row-lit:
    backgroundColor: "{colors.orange-lit}"
    textColor: "{colors.paper}"
  chip:
    backgroundColor: "{colors.lilac}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.chip}"
    height: "2.2vw"
  chip-lit:
    backgroundColor: "{colors.chip}"
    textColor: "{colors.ink}"
  section-band:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.band}"
    padding: "1.6vw 1.29vw 1.1vw 1.39vw"
  live-window:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.none}"
  fold-summary:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.headline}"
    height: "3.7vw"
    padding: "0 1.29vw 0 1.39vw"
  closing-row:
    backgroundColor: "{colors.orange}"
    textColor: "{colors.ink}"
    padding: "2.4vw 1.39vw 0"
  closing-row-lit:
    backgroundColor: "{colors.orange-lit}"
    textColor: "{colors.paper}"
---

# Design System: zaur.app

## Overview

**Creative North Star: "The Product Programme"**

The page is a single Swiss concert poster in the International Typographic Style, pushed hard. The programme of the evening is the maker's products: a flat signal-orange field carries their names in giant black neo-grotesk, each with what it is set beside it like a venue. Two of them headline, Szkoły Jogi and FixTar, at about three times the size of the rest. Beside it, a flat lilac column introduces the maker, and under that stands a window on the real sky with its clock, slider and radio: the first thing to play with, on the first screen. Below the poster the page runs as a sequence of sections, each opened by a black band carrying its name at poster scale: the products as case studies with the real sites running inside them, the packages as running demos, the client sites as ruled rows, then the folded catalogs. It closes on one more orange row: the address.

The first viewport scales as one object: every measure in it is in vw (or the poster unit, below), derived from a 2512px-wide comp, so the poster keeps its proportions at any width above 900px. Below 900px the sheet stops scaling and becomes a stack. The poster answers back in two ways: a pointed-at product row lights instantly, and the sky moves when you drag its day.

Everything shown is real. Windows run the live site for the flagships (a capture underneath until it loads); every smaller project shows a capture. The two headliners also show their back office: real screens of a local copy filled with invented people, schools and orders, never a customer's data, and labelled so. Packages show themselves running (below), never as a table of thumbnails; the calendar's `<day-calendar>` widget loads when the machine nears view, its auto theme probing the page (`--accent` on `:root` names Signal Orange for it). Version numbers are read from npm, not typed. The search-traffic readout comes from Google Search Console and disappears when the source is unavailable; it covers Szkoły Jogi alone, and the server fetches no other site's figures. The system refuses the SaaS hero and the wired node graph, and keeps the portfolio's case studies honest by filling them with running sites instead of mock-ups.

**The Once Rule.** A thing is stated once. Each package appears in one place, where it runs, with its head, its install line and its "Used in" names; no list of packages stands anywhere else. Facts behind a product or a site wait in its fold; a headliner's stand open, because its readers have a minute. A reader in a hurry gets names, one line each and something to play with; a reader who stays can open everything.

**Key Characteristics:**
- Three flat fields (orange programme, lilac column and media, warm-grey ground) plus ink bands, separated by ink rules; no fourth field colour.
- One family, Inter Tight, self-hosted at 500 / 700 / 800.
- Type is the image: product names at poster scale, descenders crossing the rules below them; section names at the same scale on ink.
- No shadows, gradients or rounding, except the 3px corner on chips and small controls, and the round live dot.
- Instant hover swaps; the authored motion is the fold's short height reveal, the booking signal stepping through the machine's cell heads, and the darkroom's picture sharpening shape by shape (plus a status dot blinking while something loads). Reduced motion lands each on its end state.
- Live data or nothing: versions, traffic and windows come from live sources.

## Colors

A signal-orange and lilac poster on warm grey, held together by near-black ink.

### Primary
- **Signal Orange** (orange): the programme field and closing row. Also used for bar links on hover, section counts and the current month in growth charts.
- **Burnt Orange** (orange-lit): the lit programme row and the hovered closing row, always paired with Paper text.
- **Ember Rule** (orange-rule): the 2px rules between rows on orange; near-black with an orange cast so it reads as ink on orange without going dead grey.

### Secondary
- **Programme Lilac** (lilac): the intro column beside the programme and the media column of the darkroom and the demos.

### Neutral
- **Ink** (ink): text, frames, rules, the top bar, section bands, focus outline, selection background. Also the `theme-color`.
- **Warm Ground** (ground): page background, case bodies, site rows and folds. Fold summary hover is ground with 6% ink.
- **Paper** (paper): text on ink, the lit row name, the inset rule under a lit row, window toolbars and backing.
- **Chip White** (chip): fill of a hovered chip, and of a package head reached by its anchor.
- **Bar Rule** (bar-rule): the dividers between tabs inside the black bar.
- **Quiet** (quiet): secondary text on the ground (spec labels, "Used in" lines, chart months) and a live window's not-yet-live status dot.
- **Live Green** (live): a live window's status dot, once the site has loaded. A signal, never a fill.

### Named Rules
**The Three Fields Rule.** Orange is the programme, lilac is what sits beside or under it (the intro, the windows), warm grey is the reading ground. Ink bands open sections. A new surface takes one of these; it does not invent a fourth field colour.

**The Ink Divides Rule.** Fields meet at an ink rule (2px, or 4px between the poster's major fields and to close a section), never at a soft edge or tonal step. Hairlines inside a spec list are ink at 25%.

## Typography

**Display Font:** Inter Tight (with system-ui, sans-serif)
**Body Font:** Inter Tight
**Label Font:** Inter Tight with tabular numerals

**Character:** One tight neo-grotesk does everything, from poster-scale product names to window toolbars. Hierarchy is carried by size and weight alone.

### Hierarchy
- **Headliner** (800, min(11.2vw, 72% of its row), -0.03em): the two lead names in the programme, standing on the rule with their descenders crossing it. The second row's top line hangs lower, so a descender never meets it.
- **Display** (700, min(3.3vw, 72% of its row), line-height 1, -0.03em): the other product names. Nudged down so descenders cross the row rule below. 8.4vw on mobile.
- **Band** (800, max(2.5rem, 5.4vw), -0.04em): section names on their ink band, nudged down 0.1em, the count after a middle dot in Signal Orange.
- **Case title** (800, max(2rem, 3.6vw), -0.035em): the host or name heading a case study.
- **Headline** (800, max(1.75rem, 3.07vw), line-height 1, -0.03em): fold summaries ("Railway templates · 178").
- **Title** (800, max(1.5rem, 2.2vw), -0.035em; 1.375rem on mobile): site row names; package names in the table run 700 at max(1.25rem, 1.8vw).
- **Wordmark** (800, 2.24vw, -0.01em): the name in the bar, above 900px only.
- **Body** (500, 1rem / 1.45): descriptions, capped at 52–66ch; a case's lead line runs at max(1rem, 1.1vw), section ledes at max(1.125rem, 1.45vw).
- **Label** (500, max(13px, 0.95 poster units), tabular numerals): chips, versions, tabs (1.2vw), programme "kind" (1.53vw).
- **Caption** (500, 0.8125–0.875rem): the small text below the poster: meta lines, spec lists, window toolbars, figure captions, chart values, install lines. 0.8125rem for chart figures, 0.9375rem for spec lists and the footer, 0.875rem for the rest.

### Named Rules
**The Type Is The Image Rule.** The poster's picture is its type. Product names stay at display scale in the programme and section names at band scale; never shrink them to make room for decoration.

**The Tabular Versions Rule.** Every version number uses tabular numerals and sits flush right in its row or chip.

**The Caption Floor Rule.** Small text never goes below 0.8125rem (13px on the poster); anything smaller is cut, not shrunk.

## Layout

Desktop opens on one vw-scaled sheet built from a 2512px comp. A sticky black bar (3.66vw tall) runs across the top: the name in the first 28vw, three tabs in page order (Products, Packages, Clients) in fixed tracks, the address at the right. The poster below is a two-column grid: the programme at 63.42vw, the intro column filling the rest. The programme fills the screen under the bar: the two headliners take 58% of it, the other rows share the rest, and the poster unit `--u` (1vw, defined page-wide) shrinks with them on short screens so the names and the column still fit. The bar's name is the only one on the sheet: the intro's heading is visually hidden above 900px and the column opens on the role. It stacks role and portrait, the pitch (first person: the maker's own line about the human heart inside the products, then counts read from the page's own data, never typed; it does not mention AI) and links (GitHub, LinkedIn; no CV, no availability banner), then the sky fills the rest of the column, flush to its edges.

Below the poster every section is full width. A case study is a two-track grid (media 1.35fr, body 1fr on ground) with a 1.39vw gutter. Products come straight after the poster, then Packages, then Clients, then every fold in one block (Skills, Work in progress, Side projects, and last the Railway templates, marginal work that has no tab and no place in the intro). Smaller work runs as ruled rows: capture (10vw), name and one line, a fold flush right. Tables (the catalogs) are multi-track grids with flush-right actions. On desktop a case body rides sticky beside a taller window, so anything full width under a case (the back office) stands outside its grid, or the text would slide over it. Section gutters are 1.39vw; content inside uses rem.

At 900px and below the sheet becomes a stack: the bar is one row of three equal tabs, and search (the name and address live in the intro, and the intro's links end on the language menu), the name, role, pitch and links come first, then the programme, then the sky, so the products sit on a phone's first screen and the sky is the next thing a thumb reaches; the programme goes full width with 13vw rows, every grid collapses to one `minmax(0, 1fr)` track, and side gutters become 1rem. A skip link leads to the content.

The stack adapts by width class, not by scaling:
- **Phones (600px and below):** a programme row sets its address at the top left and its kind at the top right, and gives the name the full width beneath them, still on the rule, so a long name never meets either (rows max(4.25rem, 18vw)). Site rows float a 7.5rem capture with the text running round it, the fold under them. A tab label too wide for its tab hyphenates or breaks rather than overlapping its neighbour.
- **Tablets (601–900px):** site rows run as two columns, the capture in the first (a quarter of the row) and text and fold in the second.
- **The bar above 900px** keeps the comp's vw tracks but never lets one shrink below its content, and its text never drops below 13px, so it neither overflows by the scrollbar's width nor squeezes the tabs on small laptops.
- **Standalone actions** (Open and Source, Deploy on Railway) are at least 24px tall for a mouse.
- **Touch (`pointer: coarse`):** links that stand alone as actions (intro links, Open and Source, a package's Docs and Source, Deploy on Railway, footer and language links), a fold's summary, the install line and the demos' sliders grow to 44px. A programme row's address grows its target 0.5rem each way, without growing its type. Links inside running text stay as they are.
- **Large screens:** the root size grows above 1600px (`clamp(100%, 0.5vw + 0.5rem, 150%)`: 16px up to 1600, about 21px at 2560, 24px at most), so the rem-set reading text keeps pace with the vw-scaled poster.

Anchors land just under the bar: 3.25rem scroll padding at 900px and below, max(4rem, 3.66vw + 0.75rem) above.

## Elevation & Depth

Flat. There is no shadow, blur or gradient anywhere. Depth comes from field colour and ink rules: a 4px rule closes the poster, divides programme from intro and closes each section; 2px rules do everything else. The lit programme row draws a 2px Paper rule along its bottom edge using an inset box-shadow; that is a rule drawn on the row, not elevation.

### Named Rules
**The Flat Sheet Rule.** Nothing lifts off the poster. State is shown by colour swaps (orange-lit, chip white), never by shadow or movement.

## Shapes

Square everything: fields, bands, windows, cards and the fold toggle are sharp-cornered, outlined in 2px ink where they need an edge. Two exceptions are part of the world: small outlined things (chips, the install line, the window's Desktop/Mobile switch and Done button) have a 3px corner, and the live status dot is a circle. The fold toggle is a square 2px ink box with a drawn SVG plus that becomes a minus when open.

## Components

### Navigation (top bar)
- **Style:** sticky black bar, Paper text, tabs separated by 2px Bar Rule dividers. Tabs name the sections they jump to; a fold reached by its tab opens. After the address sits the page's own search, with its `/` key.
- **States:** links turn Signal Orange on hover; focus ring turns orange and sits inside the link (-3px offset).
- **Mobile:** one row of three equal tabs, and search; the name, address and language links live in the intro. Above 900px the bar ends on the language menu (LocaleSwitcher, square, ink on ink).

### Programme Row (signature)
- **Style:** full-width orange row, 2px Ember Rule between rows. A headliner sets what it is and its address on one line across the top, and its name beneath them across the sheet. The other rows run name, what it is, address on one line. The address is bold and underlined with an arrow ("kino.net.pl ↗"). The row jumps to the case study; the address opens the product itself, so every product is one click from the first view.
- **No previews:** pointing at a name lights its row and nothing else. Screenshots on hover were tried in December 2026 and taken out: the names are the picture.
- **Lit (hover or focus):** background Burnt Orange, name, kind and address in Paper, 2px Paper rule along the bottom. Instant swap, no transition; the swap is also the focus indicator. A hovered address fills Ink with Paper text.

### Chips
- **Style:** 2px ink outline, 3px corner, transparent, package name and version separated by 1em; sized in poster units (2.2 high, 0.55 padding), 2.25rem high on mobile.
- **Use:** in the templates fold, one chip per group (name and count, narrowed with the search) links to the group's heading. Never under a product: The Once Rule. A product's Details fold counts the packages it runs ("9 / 10"), linking to the section.
- **Lit / hover:** fill turns Chip White.

### Section Band
- **Style:** an open section starts on a full-width Ink band: name in Paper at band scale, nudged down 0.1em; the count after a middle dot in Signal Orange. Folds keep the Warm Ground summary, so ink means open and ground means folded.

### Case Study
- **Style:** media (a live window with an optional caption, or a capture), body on ground: case title, a meta line, the lead, Szkoły Jogi's search charts, "What I built" as a square-bulleted list, bold action links, then a Details fold (open and unfolded for a headliner) holding the spec list with Quiet labels and 25% ink hairlines. At 900px and below the title, meta line and lead come above the media, so no window shows before its name.

### Back Office (`.panels`)
- **Use:** under the two headliners only. A Programme Lilac block, full width: "The panel behind it" at case-title scale with "Real screens, invented people and orders." flush right, then one large screen in the programme's own track (63.42vw) and two small ones stacked beside it, divided by 2px rules. Each has a 2px ink frame, a name in 700 and one or two lines on what the screen decides. A client's screens carry the name alone, and never how the client's business runs (the maker's call, December 2026). A screen opens full size.
- **Pictures:** taken from a local copy with no production data or keys. The large one is 6:5 at 1920 wide, the small ones 16:10 at 1440, shot closer up so their text reads. Never show a feature that is switched off in production.
- **At 900px and below:** one column; under 600px the large screen drops its sidebar to a square crop.

### Live Window
- **Style:** 2px ink frame, a Paper toolbar (host, Desktop / Mobile switch, Open ↗), then a 16:10 screen (4:5 under 600px). Desktop renders the site at 1280 wide scaled to fit; Mobile at a real 390 wide, centred on lilac. A capture shows until the site loads; meanwhile a Quiet status dot before the host blinks (two steps, no easing; still under reduced motion) and a corner label reads "Loading the live site…". Loaded, the dot turns Live Green. The site is framed only when the window comes within half a screen of view, so windows never race each other.
- **Use:** the cover button hands the site the pointer ("Click" or, without hover, "Tap" to use it here); while it is in use an ink Done button, set between the host and the width switch so nothing slides under the pointer, gives the page its scroll back, and a mouse leaving the whole window does too (the toolbar counts as inside). An inactive site is inert, out of the tab order, and if it focuses itself as it loads the page takes the keyboard back. Focus moves to Done on hand-off and back to the cover after. The width switch is labelled with the site's name. Never sticky.
- **Touch:** toolbar controls are at least 2.25rem high.

### Site Row
- **Style:** a 2px-framed picture, then title and a short description, then a Details fold flush right in its own column, holding the spec list. One ruled row each. The picture opens the site, as the name does; where only its owner can sign in (Stats), it opens itself at 1920 wide instead, with the zoom cursor and the orange edge the panel screens have.

- **Products:** the picture is the site itself, running at 1280 wide scaled into a column of 22vw (14rem at least), to look at and not to use: no toolbar, no hand-off, the whole picture links out. The capture shows until the site has drawn, and stays for good on phones, with data saving on, and for a site that refuses framing (Jobs). The sites start one at a time, as their rows come near.

### Details Fold
- **Style:** a native `<details>`: "Details" in 700 with a small square plus and minus (1.5rem), opened instantly. Under a case it sits on a 2px rule, its label left and the toggle at the far right; in a row both stand flush right.

### Packages Section
Each package once, where it runs. Under the lede: the darkroom, the booking machine, then "Running on this page", the three whose demo is the page itself. A package's `#pkg-<id>` anchor lands in its own cell. Every cell has the same head (name to npm, Docs and Source, the version flush right) and ends in its install line and its "Used in" names, each name linking to that product or site on this page (Radio Bartek links out). Stats stay out: no download or search charts here. Everything marked as a call really ran in the visitor's tab. Whatever a demo fills in after load (a date, a weight, its tape, its files) has its space from the first paint, as do Szkoły Jogi's search charts, so the page never jumps as a visitor scrolls past.

At 900px and below the section folds what is secondary, by CSS alone so the first paint never jumps: svelte-scheduler, svelte-payments and svelte-notify shut to their head and one line (the total, the payment status, the email's subject), svelte-media to its head. The cell heads still light as the booking passes. A square plus and minus opens each; a link to a package opens its part. The calendar and the QR ticket stay open, as the booking's two ends. Above 900px nothing folds.

### Booking Machine (`BookingMachine.svelte`, `booking.svelte.ts`)
- **Style:** one sample booking through five ruled cells, in columns that read as it runs: svelte-calendar (paper) over the tape, then svelte-scheduler over svelte-payments (ground), then svelte-notify over svelte-qr (lilac). Each cell opens on a head: package name linking to npm, version flush right, 2px ink rule.
- **One screen:** above 1180px the whole machine fits the window under the bar, because a chain seen in pieces is no chain: its height is the window's, between 36rem and 54rem, and only a long language or a shorter window makes it taller. The calendar, the email and the tape take what the columns leave. Between 901 and 1180px the email and the ticket drop to a row under the first two columns.
- **The signal:** the booking passes through by turning each head Signal Orange in turn, an instant swap about 420ms apart. It runs once when the machine comes into view, so nobody meets it empty. Light, never a drawn line.
- **Behaviour:** clicking any calendar event (an imported `.ics` included) books it; guests rerun the chain; dragging the booked class updates the email and ticket without rebooking; Pay and Refund go through `executeKeyedOperation`, so a second press comes back a duplicate, marked by a Signal Orange result line. A refund switches the email to the cancellation. It always says it is sample data.
- **Calendar:** above a phone it stays the planner, forced to desktop however narrow its column. The sample shows five days from today and only the evening hours that fit, so the booked class (the next Vinyasa, at most four days off) stands in view with no scrolling, and class names fit whole; the view pills show only where the column has 900px. An import returns the full week and day. A click books; importing or subscribing to a calendar, and downloading one, wait behind an "Import .ics" fold under the grid, with the page's square plus and minus, which opens by itself to report a result.
- **Tape:** the ink log (`Tape.svelte`) of each real call and its return value, newest first, scrolling inside the row. Orange marks only a stopped replay. Also used in the darkroom.
- **Scratch QR (`ScratchQr.svelte`):** the ticket's real code (Ink on Paper, 2px frame), L/M/Q/H switch. Above 1180px the code stands beside its switch with the words under both, sized by the window's height, and the email scrolls inside what the column leaves, shown small as a whole page. A pointer scratches it in lilac; the meter counts modules touched beside where a test decoder gave out (L 8%, M 11%, Q 17%, H 21%, measured with jsQR). Never claim the standard's 7–30% against modules: that counts codewords. It never says whether the code still reads; the visitor's phone does.

### Ticket View (`TicketView.svelte`, `ticket.ts`)
- **Style:** the phone's reward for scanning: a full-screen Signal Orange sheet with the class name at poster scale, ruled facts, add-to-calendar links. Labelled a sample. The booking lives only in the address (`#ticket=`), validated on read. "Open the ticket here" reaches it without a second device.

### Darkroom (`Darkroom.svelte`, `fit.worker.ts`)
- **Style:** the case grid: picture on lilac, readings on ground. The default picture is a cat in a sink, the maker's own photo, its fit prebuilt (`cat.webp?shapes=100&geometrize`), replaying slowly then in a rush. Pointing at the picture opens a square loupe on the photo beneath, framed in 2px ink, the same size from any direction; a button shows the whole photo for a keyboard. Captures never appear here.
- **Bring your own:** drop, paste or choose a photo, kept in the tab. `validateImageFile` checks it, `fitShapes` runs in a worker loaded on first need, presets refit. The weight in kB is the one large number. The svelte-media list shows the package's sizes, qualities and keys, encoded by the browser and saved by clicking; the copy says the server does this with sharp, because `processAndStore` cannot run here.

### Sky (`Sky.svelte`)
- The sky fills the intro column. Radio and Sky share one stream and one world. The compact Radio Bartek skin uses the demo’s system type, translucent surfaces and an accent taken from the sky. Radio shows the sleeve, song, volume and the track’s path over the hills. The station name links to the full player for requests. Sky keeps a small play control beside the 24-hour tour, time slider and weather previews.
- When the listener starts playback, the local audio analyser drives the light curtains, sparks and Zaur’s jumps. Reduced motion keeps the sprite still and disables the music effects. iOS keeps native audio playback.
- **Behaviour:** loads after first paint (the column's lilac stands in the window until then), pauses off-screen, and the now-playing line stops polling with it. It opens over Kraków, whose weather the station's DJ talks about. The title is a menu (a small chevron; the system's own list, so no picker of ours): the visitor's location first, then ten places picked for how much their skies differ. The location is asked for only on that choice, rounded to about 10 km, sent to the weather service alone and never stored; a refusal says so in one line and the sky stays where it was.

### Running On This Page
- **Style:** a heading at case-title scale over three ruled cells (one column at 900px and below): zaur-world, svelte-search, svelte-i18n. Head, description, one ink button that shows the package at work (back up to the sky, open the palette, flip the page to its message keys), install line, "Used in". A cell reached by its anchor fills its head Chip White.

### Search Palette (`Palette.svelte`)
- **Style:** a native `<dialog>` from the bar, `/` or Ctrl+K: 4px ink frame on ground, ink at 55% behind. Shows each matching step of `src/lib/find.ts` (Polish-locale folding, then exact, edit distance and trigrams): the folded query, trigrams as 3px-corner chips filled Ink where the top result shares them, then up to eight ruled results (kind · name with why it matched · score), the current one Signal Orange. Four Try buttons when empty. A result inside a fold opens it. The Template Finder runs on the same matching. At 900px and below the bar shows it as a drawn icon.

### Install Line
- **Style (`Install.svelte`):** the command and a bold "Copy" button in one 2px outline in the text's colour (Ink, Paper on the sky's board) with a 3px corner, split by a 2px rule; 0.875rem. The command still selects in one click where the clipboard is refused. The button reads "Copied" for two seconds, announced politely. Used for `npm i …` and the skill's `npx skills add …`.

### Fold (catalog disclosure)
- **Style:** native `<details>` on Warm Ground, headline-size summary with count, square plus/minus toggle at the right, 2px ink rule below; when open, a 2px rule also closes the summary.
- **Hover:** ground with 6% ink.
- **Motion:** height reveal of 220ms cubic-bezier(0.2, 0, 0, 1) via `::details-content` where supported; instant elsewhere and under reduced motion. A URL hash naming a fold, or anything inside one (a template row, a group), opens it and lands on the target.

### Catalog Row
- **Style:** 2px ink top rule, name in 800 at 1.125rem (a template's name links to its own row, `#tpl-<repo>`), description up to 62ch, actions flush right. A template row names its actions: "Deploy on Railway" and "Source". A row reached by its anchor fills Chip White.

### Template Finder
- **Style:** under the templates lede (the guarantees, then the referral disclosed in one Quiet line): a bold label and a native search box (2px ink outline, 3px corner, Paper fill, 2.25rem), then the group chips. Typing narrows the rows by name, blurb and repo, through svelte-search's matching, so a typo still finds its template; a group with no match goes, and with nothing left one ruled line says what matched nothing.

### Backstage (`.backstage`)
- **Use:** in the templates fold, between the lede and the finder: the private tool behind the templates. On the ground, between two 2px rules: the name at Title scale, what it does, then what it is made of, on three equal tracks; under them three 16:10 screens in one row, framed like the back office's, each with a name and one line. One row keeps the finder within a screen; a screen opens full size. At 900px and below it is one column.
- **Pictures:** 1440x900, from a local build answered by generated data only.

### Closing Row
- **Style:** the page ends on one more Signal Orange row: one short first-person line in 700 ("I'm open to frontend work. Write to me."), then the address at max(2.5rem, 8.4vw), 700, Ember Rule below, Burnt Orange with Paper text on hover; the small footer links sit under it on the same orange, the five languages among them as plain links in their own names (the current one bold, not underlined).

## Do's and Don'ts

### Do:
- **Do** keep every first-viewport measure in vw or poster units above 900px so the poster scales as one sheet; switch to rem and a stack at 900px and below.
- **Do** separate fields with ink rules: 4px between the poster's major fields and to close a section, 2px everywhere else.
- **Do** show the real thing: live site windows with a capture underneath, npm versions read live, the Search Console readout hidden when unavailable.
- **Do** state each thing once, and keep a product's or site's secondary facts in its fold.
- **Do** put something to play with on the first screen, and swap state instantly.
- **Do** open every section on an ink band and add long catalogs inside a fold.
- **Do** name an action by what it does ("Deploy on Railway", "Open kino.net.pl", "On npm").
- **Do** use `minmax(0, 1fr)` for any track that holds windows or long words, so phones never pan sideways.

### Don't:
- **Don't** add shadows, gradients or blur; the only inset box-shadow allowed draws the lit row's Paper rule.
- **Don't** round corners beyond 3px, and only on small outlined things (the live dot's circle is the one other exception).
- **Don't** list the packages anywhere but the demos they run in: no kit on the poster, no chips under products, no index.
- **Don't** show a picture when a programme row is pointed at.
- **Don't** put numbers before product names, or type a usage figure that does not come from a live source.
- **Don't** introduce a second typeface or a fourth field colour.
- **Don't** set text below the caption floor (0.8125rem, 13px on the poster).
