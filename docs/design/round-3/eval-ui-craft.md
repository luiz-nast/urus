# Round 3: UI craft evaluation (Hallmark lens)

Judge: UI craft. Method: each `index.html` opened at 1440x900 in headless Chrome (Edge refused to launch in this sandbox; same Blink engine), file:// URL, puppeteer-core. I captured every screen in both themes (86 renders: A 14, B 15, C 14 screens x 2), compared them against `.shots/before`, read each NOTES.md, and ran the keyboard layer (`?`, `Ctrl-K`, `Esc`, `g a`) on the Kanban of each. No page errors in any file. `?` and `Ctrl-K` open in all three with focus in the search input. Prototypes were not edited. Not checked: real GPU blur (headless has none), the pixel contrast ratios the teams report, sloplint.

Criteria (each 1-10): 1 hierarchy and focal point, 2 typography, 3 colour discipline (one accent per screen, mode colours), 4 depth and light, 5 light-theme quality, 6 component kit consistency, 7 delight and motion, 8 Calm Night identity kept.

## Scores

| Criterion | A: Living studio | B: Calm precision | C: Night glass |
|---|---|---|---|
| 1. Hierarchy and focal point | 8 | **9** | 8 |
| 2. Typography | 7 | 8 | **8** |
| 3. Colour discipline | 6 | **9** | 7 |
| 4. Depth and light | 6 | 6 | **10** |
| 5. Light-theme quality | **9** | 7 | 8 |
| 6. Component kit consistency | 8 | **9** | **9** |
| 7. Delight and motion | **10** | 4 | 8 |
| 8. Calm Night identity | **9** | 6 | 8 |
| **Total (80)** | **63** | **58** | **66** |

**Winner: Team C, "Night glass" (66/80).** A is 3 points behind and wins the two criteria the owner feels first (delight, identity). The graft list moves A's studio floor and motion discipline, and B's single-accent rule, into C.

## Per-team findings

### Team A: The living studio (63)
- 1 Hierarchy (8). Home answers "what needs me" in one look: Needs you / Running / Today, then the four-agent strip, then shelves. Kanban keeps a clear column order and the Needs-you column is the only apricot-outlined one. Weak point: the four desk tiles sit above every Sessions view at equal weight, and two of them (brain, scout) carry the same apricot frame as the ask below them, so three things say "me" at once.
- 2 Typography (7). Segoe scale is tidy, headings bold and short ("Good morning"). The floor is 12 px and many chips, kbd and mono one-liners sit at 11-12 px, so dense screens (Kanban, Databases) read small. No display moment.
- 3 Colour (6). Four agent hues, seven pastel book spines, mint, coral and apricot all live on one screen. Apricot is both "needs you" and the primary button's gradient, so the brief's complaint 6 ("accent means everything") is only half fixed. Mode colours are carried correctly in the editor.
- 4 Depth (6). The lamp cone and desk pool are real light, and they carry state. Surfaces are still near-flat `--s1/s2/s3` fills; the elevation ladder is defined but you cannot see rung 2 vs 3 on Home or Kanban.
- 5 Light (9). A designed twin, not an inversion: lavender-to-peach wash, pastel spines with deep emblems, cream desks, warm-outlined faces, sky turned to dusk peach. The Agents light screen is the best light screen of the nine I looked at.
- 6 Kit (8). One `av()` and one `lamp()` draw every face; the kit has a states row. Flaws: on the Kit screen the Dialog and Drawer demos are cut off at the bottom; the prototype's "Screens" pill overlaps the shelf hairline on Home and the status bar on Databases.
- 7 Delight (10). The Agents screen is a studio: window with a skyline, whiteboard of C-ids, clock, plant, desks with lamps, faces that change expression. Hop on Done, shake on Failed. A `capMotion()` budget keeps at most two faces moving, and reduced motion keeps a static halo. This is the only prototype where the owner's "lobby of agents" is a place.
- 8 Identity (9). Soft, rounded, a bit cute, warm. Calm Night reads as evolved, not replaced.

### Team B: Calm precision (58)
- 1 Hierarchy (9). Best single-focal-point discipline. Kanban fills the viewport with a true Needs-you column, a Parked list and an activity ticker, no void. Chat has exactly one filled button. Home headline is small, but the briefing card is clear.
- 2 Typography (8). Strict scale, sentence-case labels, no tracked caps, comfortable 14-15 px body. Clean, but it never takes a risk: there is no display size anywhere.
- 3 Colour (9). `firstAsk()` makes exactly one filled primary per view, decided from data; everything else is outline. Warm colour appears only where it means "your move". Best discipline of the three, and it directly answers complaint 6.
- 4 Depth (6). Canvas / surface / raised / overlay is correct on paper, but hairlines do the work and the render is flat. In dark it is nearly the "dark admin panel" the critics named.
- 5 Light (7). Crisp and readable, AA-correct accent `#a83f14`, terminal stays dark. But it is a near-white neutral page with grey hairlines: closer to a Google admin than to a Calm Night twin. Home project cards hug the left 60% in light and dark, leaving an empty right side.
- 6 Kit (9). The most complete kit: real tooltip with chord, field error states, stream controls (disabled Send, Stop, Jump to latest), popover, segmented, status dot with glyph, cost pill with meter. Kit screen scrolls, with the bottom half below the fold.
- 7 Delight (4). Faces are 20-64 px and abstract; Agents is a neat card row, not a studio; no ambient life, only a streaming cursor and the toast. Complaint 1 ("no life, no characters") is answered but not felt.
- 8 Identity (6). Tokens kept, but with indigo ink dimmed to near-black canvas and almost no apricot, rose or mint warmth, it reads as a serious tool. Not "cute", not "his".

### Team C: Night glass (66, winner)
- 1 Hierarchy (8). Home has a real headline ("Monday morning.", 40 px) with the one-sentence briefing under it, then Needs you / Running / Cost. In chat the plan card is the brightest glass, so the decision is the brightest thing. Weakness: in the Kanban the Needs-you column cards each carry a large ringed orb, so three equal blobs compete, and Inbox/Ready/Doing columns end in a tall empty glass (about 40% void).
- 2 Typography (8). The only prototype with a display size and a narrative sentence on Home. Money is always two decimals. Small kbd/meter text at 11 px.
- 3 Colour (7). The accent grammar is written down and mostly kept (gradient = the one primary, apricot = needs you, mint = working, butter = to review). Cost: three background washes plus halos, rings and a top gradient line mean a lot of glow per screen; the Home "Open request" pill is peach-gradient while the shelf badges are also peach.
- 4 Depth (10). Real elevation ladder (g1/g2/g3), a 1 px gradient light rim, blur 18/12/28, coloured shadows in light. Layers are legible on every screen: panel, card, float. This is the "Apple" part of the brief and nobody else is close.
- 5 Light (8). "Dawn glass": lavender / peach / mint wash, frosted white panels, coloured soft shadows, cream ink on state fills. Pretty and cohesive. Flaw: in light the brand mark top-left is near-invisible, and a duplicate sun glyph appears in the toolbar next to the theme toggle.
- 6 Kit (9). The Kit fits one screen at 1440x900 and shows elevation, button states incl. focus ring variants, banner, skeleton, cost meter with warn and over states, six presence states, tooltip with chord.
- 7 Delight (8). The orb (halo, accessory, badge, orbiting arc while working) is a lovely single object; which-key panel in the editor is a real Vim moment; Databases as an instrument (lit SQL band, profile gauges, big histogram, `{ok: 3,950, late: 140 +1}` chips) is the best Databases screen. But the room is not a place: Agents is orbs on cards.
- 8 Identity (8). Ink-indigo kept exactly and pushed to cinematic. It is richer than the soft, cute calm of the original, so it reads "night room" more than "cosy". One automated check (`scrollWidth`) reported overflow on one screen in C that I did not trace.

## Graft list onto C (from A and B)

1. A: **the studio floor on Agents.** Move A's Agents scene (window, whiteboard of C-ids, clock, plant, desk with lamp, expression per state) into C's Agents screen, drawn with C's glass and its orb palette as the characters. This fixes C's weakest delight screen.
2. A: **the motion budget.** Take `capMotion()` (at most two animated faces on screen), the one-shot hop on Done and shake on Failed, and the static halo under `prefers-reduced-motion`. C's orbit runs on every working orb and will multiply on the Kanban.
3. A: **the light twin's warmth.** Keep C's glass, but borrow A's pastel project spines with deep emblems and warm-outlined faces for C's light theme, and fix C's faint logo and doubled sun icon.
4. A: **project cards that carry an emblem.** A's book with its own emblem and colour spine gives Home a face; C's shelf cards are text-only with a coloured left edge.
5. B: **one filled primary per view, decided by data** (`firstAsk()`), so C's gradient is guaranteed unique. C's rule is currently by convention only.
6. B: **kit extras.** Real tooltip with chord, field error states, stream controls (disabled Send, Stop, Jump to latest), status dot with glyph above 32 px.
7. B: **fill the Kanban's lower half on purpose.** Parked list with the reason, column footers ("Oldest first. One answer clears one.") and the activity ticker replace C's empty glass bottoms and the small Blocked/Failed pills.
8. B: **Databases lower half.** Saved queries, files in this project and a query-history table, to sit beside C's profile gauges.
9. A: **ER summary and "Ask scout" on Databases** (the "How the tables connect" mini diagram), a cheap, charming use of the lower-left void in C's schema column.

## Fixes C must make regardless
- Make the Needs-you column's orbs smaller or flat, and keep the plan card as the one bright thing.
- Trace and fix the page overflow reported in C.
- Do not let blur carry the layout: the team's own note says headless ran without GPU, so verify on a real Electron window before the shelf and column glass are final.
- Confirm light-theme contrast of the brand mark, the amber chips on the wash, and the faint "Quiet" pills.

## Implementation risk
C costs the most CSS (six `backdrop-filter`s, 22 gradients, ten keyframes) and fake blur on Windows is real GPU work, so the first Electron test should be Kanban with seven open cards. A is the cheapest to build for what it shows; B is closest to the code today.
