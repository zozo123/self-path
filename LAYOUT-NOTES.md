# Layout notes — SelfPath layout v2

Scope: layout only (composition, grid, rhythm, hierarchy, density, responsive behavior,
motion). The identity is unchanged: black canvas, lime `#c7ff9f`, Instrument Sans/Serif, pill
buttons, next → next → next. No features were added and copy is verbatim except the small
structural labels listed at the end. Files changed: `styles.css` (rewritten) and `src/app.js`
(view markup only; engine, data, PDF generation and print code are untouched).

## What was wrong (before, from screenshots)

Captured with headless Chrome via Playwright at 1440×900 and 390×844 before touching anything.

- **Desktop wasted ~45% of the viewport.** Every stage was a 780px centered column.
- **The floating action bar sat on top of content.** At 1440×900 it covered the Stage 6
  capability graph and the "Circumstance Designer" heading on Stage 7. It was a gradient
  overlay, not part of the layout.
- **Mobile stage bodies had zero side padding.** `.stagebody{padding:34px 0 130px}`
  overrode `.narrow`'s padding, so text ran to the screen edge.
- **The mobile header wrapped onto two lines.** "Chapters ☰" also wrapped, and the Next pill
  wrapped inside half the width.
- **The identity banner took ~520px on mobile** before any content appeared.
- **The before/after slider showed an empty green field at rest.** The "after" text sat
  under the clip, and the thumb position didn't match the wipe line.
- **The graphs were cramped.** Ecosystem labels collided, and the capability graph used 10px
  text. SVG labels with their own `fill` (the "Robotics / you enter here" hub, the chart
  labels) were repainted by a `.graph text{fill}` rule, so the hub label was invisible.
- **Tables were squeezed.** The Stage 10 roadmap (7 columns) and the Stage 3 matrix were
  crammed into 780px.

## Layout moves

**System**
- **Spacing scale:** `--s1…--s10` (4 → 128px) on a 4pt base. Section rhythm is
  `.block + .block = 96px`, chapter → first block = 64px.
- **Type scale:** hero 140 / chapter display 88 / h2 72 / h3 26 / lede 22 / body 17 /
  caption 12. Chapter titles scale with the canvas (`cqi`), not the window.
- **Container queries.** Stage components respond to the *canvas* width (`container: stage`),
  so the same component lays out correctly with or without the rail (desktop, 1280 laptop,
  tablet, phone).
- **Zero-specificity resets** (`:where(#app) p{margin:0}`), so rhythm rules always win.

**Journey shell (desktop ≥1080px)**
- **Sticky identity rail on the left:** a live "Identity forming" statement set in
  Instrument Serif, plus tags for sector, role and hours.
- **A komoot-style vertical route** below the statement: 12 waypoints, passed segments solid
  lime, the current stop with a halo, upcoming stops dashed, locked stops dimmed.
- **Back/Next docked at the bottom of the rail**, with a two-line "NEXT: <stage>" pill. It is
  part of the layout and can never cover content. The rail fits all 12 waypoints at 900px
  tall, and compacts further for ≤860px-tall screens (verified at 1280×800).
- **Canvas progress hairline** under the header; it sweeps on each chapter change.
- **Chapter opener per stage:** a giant lime Instrument Serif numeral (`04`, with `/12` under
  it), kicker, display title, lede, closed by a hairline.
- **Magazine-style "Next chapter · 05 → title" close** at the end of stages 2–12, so the
  reading flow ends on an action.

**Journey shell (≤1079px: tablet and phone)**
- **Header scrolls away; a 58px sticky strip remains** with stage name, Chapters menu and a
  2px progress bar.
- **Collapsible identity peek:** a one-line serif "Identity forming…" that expands on tap
  (replaces the 520px banner).
- **Bottom dock with thumb-reach Next:** solid, hairline top, safe-area aware. Back is a
  60px circle, Next fills the remaining width and the pill keeps two lines.
- **Chapter mark:** the duplicated kicker is hidden; the numeral becomes a left-aligned mark
  above a ~44px title.
- **Mobile header nav** switches to short labels ("System", "Data"; full names stay in
  `aria-label`), so it fits 360–390px.

**Home**
- **Full-viewport hero.** Display type up to 140px, a full-width lime route line that draws
  on load ("Today" → "In three years"), and a 12-col foot: lede on the left, CTAs on the
  right. On mobile the CTAs stack full-width in thumb reach.
- **Cinematic before/after frame**, 21:9 at full content width.
  - "Today" (grey on graph paper) sits on the left; "In three years" (lime glow) on the right.
  - A dashed wandering path becomes a confident lime route exactly at the wipe line.
  - The divider and knob follow the pointer. The whole frame is the drag target (transparent
    RTL range), so "higher value = more future" keeps its old meaning.
  - On mobile it becomes a vertical "rising tide" wipe, with the range as a thumb-reach
    slider at the bottom of the frame.
  - The wipe position is a CSS variable (`--v`).
  - It plays a single one-time intro sweep when the frame scrolls into view, and any pointer,
    key or input cancels it.
- **Editorial marquee band:** sectors in giant sans, with the 12 stage names counter-scrolling
  in serif italic.
- **Phases as a horizontal waypoint route** (vertical on mobile).
- **Achievement-engine spread:** headline, lede and a giant serif `37.8×` on the left; the
  four laws as numbered tiles on the right.
- **Differentiation spread:** the headline spans the full width, and the comparison table
  becomes offset "versus" rows (conventional = muted strike, SelfPath = bold).
- **Full-bleed lime finale** with the tagline and the closing CTA.

**Stages: tables become designed rows; graphs get room**
- **Stage 1:** the question at display size, a 14-tick question progress bar, and a giant
  question numeral. Single-choice options become full-width list rows on mobile. The hours
  question uses a 200px numeral and a custom track with fill and scale.
- **Stage 2:** an editorial index of 15 rows (numeral, name, tagline, labelled barrier and
  access dot meters, rotating + disclosure). Matches get a lime edge.
- **Stage 3:**
  - Podium of three cards with giant rank numerals.
  - The matrix becomes aligned grid rows. On mobile they pack to two lines: name + Choose,
    then bar + barrier + access.
  - Experiments become editorial columns.
- **Stage 4:**
  - Ecosystem graph re-laid at 1160×760: larger type, labels anchored away from the hub,
    middle leaves pushed out so neighbours don't collide.
  - Framed, with the tap inspector as a caption bar. Group nodes are keyboard-focusable.
  - On mobile it is a pannable map that opens centred on the hub.
  - Papers and unsolved problems sit in numbered lists; the entity table becomes a ledger
    with pill "who" lists.
- **Stage 5:** 2-col identity cards with serif numerals. The identity statement becomes a
  large serif pull-quote.
- **Stage 6:**
  - The six inversion questions form a 3×2 numbered grid.
  - The capability graph is re-laid at 1100px with 184px nodes and layer names.
    Same-layer prerequisites now draw a vertical connector instead of a diagonal through the
    node. It has a legend.
  - The checklist becomes three-column rows where the whole row toggles.
- **Stage 7:**
  - The circumstance chain is an HTML 6-step route (3×2 on tablet, vertical on phone).
  - Designer rows read capability → circumstance → evidence → commit.
  - "The achievement engine" sub-chapter has a 1000×340 compounding chart with an area fill,
    four law tiles, and three keystone cards with definition lists.
  - The commitment form is a 2-column grid.
- **Stage 8:** a segmented route control (2×2 on mobile), repo rows, spec sheets with lead
  cards, and an ecosystem ledger.
- **Stage 9:** layers as sections: a large `L3` numeral and name on the left, capability
  cards on the right; mastery is shown in lime.
- **Stage 10:** the 7-column table is gone. Four horizons sit on a vertical lime route; each
  milestone is a card with a deadline pill and a 5-up fact grid ("If it fails" in amber).
  The weekly schedule is a proportional hours bar plus a ledger.
- **Stage 11:** severity-coded risk cards in 2 columns (an orphan spans full width); high
  severity is amber.
- **Stage 12:** the title at display size, with a spread of summary tiles, the PDF actions
  and an Issuu-style paper cover mock of the document. The commitment is set as a
  signature block; sources run in 2 columns.
- **Operating system:**
  - A bento grid. Identity votes is the hero tile, with giant streak/vote numerals and
    full-row vote toggles.
  - A week-shape bar; the log form sits on one line; the evidence log is a timeline.
- **Data view:** editorial split with display title and actions on the left, the "How
  recommendations work" card on the right. The delete button contrast is fixed (was
  `#b00020` on black).

**Motion**
- **Chapter transitions:** the numeral blurs/rotates in, the title rises from a bottom mask,
  the lede and blocks stagger in, and a lime streak sweeps the progress hairline.
- **Only new screens animate.** A re-render of the same screen (chip, checkbox, tab, pick)
  skips entrance motion *and keeps scroll position*; previously every chip click jumped to
  the top.
- **`prefers-reduced-motion`:** all animation and transition durations collapse to final
  state, the marquee stops, the path is pre-drawn, and the intro sweep is skipped. Verified:
  everything is at opacity 1 within 120ms and the slider rests at 50.

**Accessibility**
- **Focus:** lime `:focus-visible` rings everywhere; the before/after knob shows a ring when
  its hidden range has keyboard focus. Arrow keys follow the visual direction (verified:
  ArrowLeft moves the line left).
- **Semantics:** labels are now associated with inputs (`for=`). Designed rows keep table
  semantics (`role=table/row/cell/columnheader`). Tabs use `aria-pressed`, the current
  stage uses `aria-current="step"`, the nav uses `aria-current="page"`.
- **Graph nodes:** ecosystem group nodes are reachable with Tab and Enter/Space (verified).
  Leaf nodes get a transparent 20px hit halo, so a tap between dot and label still lands;
  before, only the 5px dot and the glyphs were clickable.
- **Readability:** body text stays `#d4d4ce` / `#a3a3a3` on near-black, with no small text
  below `#8d8d8d`. All mobile inputs are ≥16px.

## What I verified (and how)

- **Before screenshots:** 60 captures (every stage, home, OS, data, at desktop and mobile)
  before changes.
- **Four rounds of after screenshots,** each reviewed. Issues found and fixed during
  iteration:
  - Invisible SVG labels (pre-existing fill override).
  - "/12" colliding with the numeral.
  - Container breakpoints firing at desktop width.
  - The rail clipping waypoints 10–12 at 900px tall.
  - A broken differentiation headline.
  - A dangling "→" in the OS loop headline (`text-wrap:balance`).
  - A duplicated identity on Stage 12.
  - A high-specificity reset swallowing paragraph rhythm.
  - Hidden meter labels.
  - Mobile header overflowing 390px.
  - "In three years" touching the mobile wipe line.
  - A 3-line-per-row mobile matrix.
- **Extra viewports:** 1280×800 laptop and 820×1180 tablet.
- **Overflow:** an automated check over every element on every screen, desktop and mobile.
  Final result: no document- or element-level horizontal overflow (graph scrollers and
  marquee excluded by design).
- **`npm test`:** 8/8 pass.
- **`tests/e2e.py`:** passes in full (home, back-nav without data loss, all 12 stage markers,
  commitment, votes, OS log, persistence, mobile, PDF document). I ran a copy whose only
  change is the Chrome path, because the repo hardcodes `/home/hatch/...`; the test file in
  the repo is unchanged.
- **Hooks:** every `data-*` attribute name in `HEAD` is still present, none added or
  removed, and all required visible strings are present.
- **PDF:**
  - The 513 elements of the print area have identical computed print styles, old vs new.
  - Both PDFs are 25 pages, with identical text apart from the footer below.
  - Page 1 looks the same at a glance; I did not do a pixel diff.
  - One difference: under headless `page.pdf()` the original drops the fixed "SelfPath ·
    date" page footer whenever the page is scrolled at print time (0/25 pages). The new
    build keeps it at any scroll position (25/25). Bisecting the stylesheet did not isolate
    a single rule, so I can't name the cause; it is not a regression. To keep the PDF
    unchanged, the pre-v2 global `h1/h2/h3/table/th/td` rules the PDF inherited are kept
    verbatim, scoped to `#print-area`, and the `@media print` block is byte-identical.

## Honest limitations

- **One browser engine.** Only headless Chrome on Linux. Nothing was run on Safari, Firefox,
  or a physical phone.
- **Modern CSS.** The layout uses container queries, `:has()` (knob focus ring only),
  `text-wrap`, `dvh/svh` and `overflow: clip`. Older browsers will fall back to plainer
  wrapping; without container queries the stage grids would not collapse on narrow screens.
- **Mobile full-page captures** tile/repeat in headless Chrome, so mobile review used
  viewport frames taken while scrolling (what a phone user actually sees, dock included).
  Chapter kickers sometimes look faded in desktop full-page captures; the viewport captures
  taken just before them are correct, so I treat it as a capture artifact.
- **Mobile graphs pan rather than reflow.** On phones the ecosystem and capability graphs are
  pannable maps (contained horizontal scroll) instead of re-laid portrait graphs; the
  ledger/checklist below each carries the same information in reflowed form.
- **The rail scrolls on very short screens.** The route scrolls internally (scrollbar hidden)
  below ~760px viewport height.
- **Screenshots aren't in the patch.** They live outside the repo (`/home/user/sp-shots/`) to
  keep it binary-free.

**New structural microcopy** (everything else verbatim):
- the rail empty state "Your identity statement forms here, one answer at a time."
- "Swipe to pan the map ↔" (mobile only)
- the capability-graph legend
- "Next chapter · NN"
- question/stage counters and "N capabilities / N milestones"
- the paper-cover mock, which reuses existing strings
