# Urus round 3, Team B "Calm precision": UX spec

Author role: UX lead. Reader: the UI designer who builds `index.html`. Everything here is a decision, not a suggestion. Where a value is not given, use the nearest token from section 1. Viewport is 1440 x 900 everywhere. Dark is the default and the reference; light is specified as a designed twin in 1.6.

Heuristics (H#) and laws are cited from the design-better catalogue. Brief critic points are cited as [C1]..[C8] (the eight numbered findings in `brief.md`).

---

## 0. What I looked at, and what it taught

- Before shots: Home is two flat lists plus pink "plank" bars; every project window repeats a text strip "Nobody is working"; Kanban fills 55% of height; Agents is a settings table; Databases has overlapping connection name/status and a grid that runs off the edge; Editor is good but Vim is only a pill; raw temp paths sit in the bottom-left of every screen; native selects in Chat.
- Live shots: the needs-you strip truncates its sentences ("Editin..."), a permission ask is already a good object (title, payload, Allow once / Always / Deny with chips) but sits alone in a void; the drawer shows the same ask a second and third time (Kanban column, drawer, chat) with no relation between them.
- Round 2 / team-c: the lamp idea (avatar glows only while working, apricot ring while waiting) is right and is kept, simplified. The shelf-as-wood-plank is dropped (it reads as a progress bar). The "At their desks" strip is kept in concept but becomes the Crew bar (2.3).

Laws that dominate this spec: Von Restorff (one accent), Hick (palette, popovers instead of long forms), Miller (5 nav items, 6 Kanban columns, 7 chips max), Selective Attention (needs-you lives in the goal path, never in an ad-like region), Zeigarnik (checklists, "2 of 3 done"), Peak-End (Accept moment, empty-to-first-chat moment), Jakob (Ctrl-K, `?`, Esc), Fitts (primary action is big and at the end of the reading path), Doherty (every press answers in under 100 ms; every agent state change has a visual in the same frame).

---

## 1. Direction and system (shared by all screens)

### 1.1 Direction in one line
Apple-calm restraint, Google clarity: one accent per screen, a strict type hierarchy, a four-step elevation ladder, hairlines instead of boxes, dense but airy, presence that is quiet and exact, and a keyboard layer that is part of the look (chords are always visible, never hidden in a tooltip).

### 1.2 The accent rule (fixes [C6])
There is exactly one accent per screen and it has one meaning.

| Where | Accent | Meaning |
|---|---|---|
| Home, Sessions (Chat, Kanban, Agents, drawer), Settings, dialogs | Apricot `#ffb987` (light: `#b8481a`) | "This is what needs you or is the next thing to do." Used for: the single primary button on the view, the Needs-you count, the waiting ring, the needs-you left rule. Nothing else is apricot. |
| Editor and any Vim-focused surface (SQL editor when focused) | The current mode colour | "Where the cursor is." Used for: cursor, current-line bar, dock mode pill, which-key title. Nothing else. |

Consequences, all mandatory:
- Navigation (top tabs, sub-tabs) is NOT a filled pill. Active = primary text colour + 2 px underline in `--text` (not accent). Inactive = `--text-2`.
- Theme toggle is a 2-state icon segmented control, quiet, never accent-filled. Gear is an icon button.
- The apricot-to-rose gradient is deleted from the UI. It survives only inside the brand mark (the car icon).
- Mint is "working / ok" (status dot, tests passed, switch on). It is a state colour, not an accent: it only ever appears as a 6-8 px dot, a thin outline, or a glyph, never as a filled button.
- Rose / coral is "failed / destructive" (dot, glyph, Deny text). Never a fill except the confirm button inside a destructive dialog.
- Periwinkle is "Normal mode" inside the editor and "selected row / focus context" elsewhere is done with `--raised` + hairline, not colour.

### 1.3 Elevation ladder (fixes [C6] depth)
Four steps. A thing is lifted by lightness and a 1 px hairline, never by blur alone. Only step 4 uses (fake) translucency.

| Step | Token | Dark | Light | Used for |
|---|---|---|---|---|
| 1 canvas | `--canvas` | `#0a0b1a` | `#ece8f8` | App background, empty areas |
| 2 surface | `--surface` | `#0f1229` | `#f6f3fd` | Panels: schema tree, chat column, Kanban columns, sidebars, status dock |
| 3 raised | `--raised` | `#171b3b` | `#ffffff` | Cards, desks, composer, result grid header, hovered rows, inputs |
| 4 overlay | `--overlay` | `rgba(30,35,82,.88)` + `backdrop-filter: blur(18px)` | `rgba(255,255,255,.92)` + blur | Popovers, palette, `?` sheet, dialogs, drawer, toasts, tooltips |

- Hairlines: `--hair` dark `rgba(167,172,214,.14)`, light `rgba(42,36,67,.12)`; `--hair-strong` dark `.28`, light `.24` (inputs and focus-adjacent edges, must hit 3:1 against the surface it borders, H15; adjust alpha upward until it does).
- Shadow: step 3 none (hairline only). Step 4: `0 24px 64px rgba(3,4,16,.55)` dark, `0 20px 56px rgba(42,36,67,.18)` light, plus a 1 px `--hair-strong` ring.
- Rule: no card inside a card. Inside a raised object, separate with a hairline or space, never another raised box.
- Scrim behind dialogs and the drawer: `rgba(5,6,16,.5)` dark, `rgba(36,31,61,.28)` light. Palette and `?` sheet get the same scrim.

### 1.4 Type hierarchy (strict, 5 levels)
System fonts only: "Segoe UI Variable", "Segoe UI", system-ui; code "Cascadia Code", Consolas. All numerals use `font-variant-numeric: tabular-nums` (H12).

| Level | Size / line / weight | Colour | Used for |
|---|---|---|---|
| Title | 20 / 28 / 600 | `--text` | One per screen or drawer. "Good morning", card title in drawer. |
| Heading | 14 / 20 / 600 | `--text` | Section names ("Needs you", "Schema"), card titles, names. |
| Body | 14 / 20 / 400 | `--text` | Messages, one-liners, form text. |
| Dense | 13 / 18 / 400 | `--text-2` | Table cells, tree rows, Kanban card meta, dock. |
| Caption | 12 / 16 / 500 | `--text-2` / `--text-3` | Counts, timestamps, chip text, kbd. |
Section labels are sentence case, Heading level, never uppercase (Hallmark floor). Code: 13 / 24 in Editor, 13 / 20 in chat payloads and SQL.

Text colours: dark `--text #eceeff`, `--text-2 #a7acd6`, `--text-3 #8a90c0` (AA on surface and raised, H14); light `#241f3d`, `#4d4770`, `#5f5982`.

### 1.5 Shape, spacing, motion
- Radii: 6 (kbd, chip, dot containers), 10 (controls: button, input, segmented), 14 (cards, desks, popovers), 20 (dialog, drawer corner, palette).
- Spacing scale 4 / 8 / 12 / 16 / 24 / 32. Panel padding 16, page gutter 24, section gap 24, in-card gap 8.
- Control heights: 28 (dense: chips, kbd rows, grid rows 32), 32 (buttons, inputs, tabs), 40 (composer, primary in dialogs). Hit targets never below 24 x 24 (H39); icon buttons 32 x 32.
- Motion: 120 ms (hover, press), 200 ms ease-out (popover, drawer slide 16 px + fade), 300 ms (dialog, palette scale .98 to 1 + fade). Only `transform` and `opacity` (H35). The only ambient motion in the whole app: the working avatar's arc and the mode pill's cursor blink. `prefers-reduced-motion`: arc becomes a static three-quarter ring plus the text "working"; slide becomes a 100 ms fade; nothing else is lost (H36).
- Focus ring: 2 px `--focus` (dark `#dfe5ff`, light `#241f3d`) with 2 px offset in canvas colour; 3:1 against both neighbours; never removed (H38). Inside the editor, focus is the mode-coloured cursor, not a ring.
- One polite live region (`aria-live="polite"`, in the app shell). It announces: agent state changes ("builder is waiting for you on C-3"), toast text, Vim mode changes, sort/filter results. Nothing else is live.

### 1.6 Light theme is a twin, not an inversion
Same ladder, same hairline logic, designed values. Canvas is a warm lavender wash (`#ece8f8`), surface is `#f6f3fd`, raised is pure white (white is the lift, so cards need only a hairline), overlay is white at 92% with a soft violet shadow. The accent deepens to `#b8481a` and button text is cream `#fffaf3` (AA). Mode colours use the round-2 deep set (Normal `#6d4ee6`, Insert `#0b7c5c`, Visual `#b8481a`, Visual line `#c42a7c`, Command `#1f6fc0`) with cream ink. Agent avatars keep hue but drop to the deeper variants (1.7). Terminal and code panels stay dark plum in light (`#2b2446`), the one deliberate dark island, so syntax colours keep their meaning. Status dot colours deepen: working `#0b7c5c`, waiting `#b8481a`, failed `#c42a65`. The scrim is lighter. The blur on overlays stays; there is no gradient wash behind the app (the round-2 pastel blobs are removed, they read as decoration).

Light-theme check on every screen: raised cards must be visible against surface by hairline alone; if a screenshot loses the card edge at 100% zoom, raise `--hair` alpha by .04.

### 1.7 The crew (characters)
Four characters. Identity = face + hue + shape, so identity never depends on colour alone (H16).

| Who | Role | Model chip | Dark hue | Light hue | Shape | Face |
|---|---|---|---|---|---|---|
| builder | writes code for one card | sonnet | `#8ec5ff` | `#2f6fb8` | circle | two dot eyes, flat smile, small visor line across the brow |
| reviewer | reads the diff, writes notes | opus | `#d4a8ff` | `#7a3fc4` | rounded square (r 40%) | two dot eyes behind round glasses |
| scout | finds things | haiku | `#f2d48c` | `#946200` | circle with a small antenna dot | wide eyes, small round mouth |
| brain | orchestrator (plans, proposes) | uses the chat's model | `#aab6ff` | `#4a54d6` | hexagon-ish squircle | closed-line eyes, tiny spark above |

Face rendering: inline SVG, 2 colours (hue fill at 100%, ink `--on-hue` for features). Sizes: 20 (inside cards and rows), 32 (Crew bar, chat messages), 48 (desks), 72 (drawer header and empty states). Eyes are the state display (2.2): they are the one detail that changes. The brain is a character with a seat at every project; it is not a settings entry.

---

## 2. Presence model

### 2.1 Where presence appears (everywhere, same object)
| Surface | Form | Size |
|---|---|---|
| Home, project card | Stack of up to 3 avatars 20 px (overlap 6), only agents that are not idle, plus count | 20 |
| Home, briefing "Running" list | Avatar 20 + one-liner + timer + cost | 20 |
| Project window, Crew bar | Four avatars with names; working ones expand to show one-liner | 32 |
| Chat, running agent object | Avatar 32 + one-liner + timer + cost + Peek / Stop | 32 |
| Chat, message author | Avatar 24 next to brain / Claude replies | 24 |
| Kanban card | Avatar 20 + one-liner | 20 |
| Needs-you queue item | Avatar 20 with the waiting ring | 20 |
| Agents, desk | Avatar 48 on a desk | 48 |
| Card drawer header | Avatar 32 + name + state | 32 |
| Top bar, project chip | A single 8 px dot (the worst state across the project, see 2.4) | 8 |
| Dock (status bar) | Left segment in Sessions: "builder working 02:14" text, no avatar | text |

### 2.2 States, signals, and what each means
Every state has four signals so it survives colour-blindness, reduced motion and a glance: (a) dot colour, (b) glyph inside the dot, (c) avatar treatment, (d) words. The status dot is 10 px, sits at the avatar's bottom-right with a 2 px ring in the parent surface colour.

| State | Dot | Glyph | Avatar treatment | Words (one-liner slot) | Timer / cost | Announced |
|---|---|---|---|---|---|---|
| Idle | hollow, `--text-3` outline | none | 100% shape, hue at 55% saturation, eyes open, blinks every 5 to 8 s | "Off duty" + last thing: "Finished C-7, 14:02" (only on the desk and the drawer; in strips just the name) | none | no |
| Working | solid mint `#74e6c0` (light `#0b7c5c`), slow 2.4 s opacity breathing 70 to 100% | spinner arc 270 degrees, rotating, 1 turn per 1.6 s | A 2 px arc in the hue rotates around the avatar; eyes look down-left (at the desk) | live one-liner, present tense, max one line: "Editing src/middleware/session.ts" | `02:14`, `$0.84` both tabular, ticking | on start ("builder started C-3") and on end |
| Waiting for you | solid apricot | exclamation | Static full 2 px apricot ring (no motion), eyes glance up at the user; the desk lamp icon is lit | what it needs, as a sentence: "Wants to run: npm install nodemailer" | timer shows how long it has waited: "waiting 4 min"; cost frozen | on entering this state, assertive wording in the polite region: "builder is waiting for you on C-3" |
| Done | mint outline | check | Hue at 100%, tiny sparkle at the eyes for 1.2 s once, then it returns to idle rendering after 20 s or when the card moves out of Review | "Finished C-7. Tests passed." | final time and cost, no ticking | on entry |
| Failed or blocked | coral solid | cross | Avatar at 100%, eyes as "x" pair is NOT used (too cartoon); instead a coral 2 px ring segment at the bottom and the words | "Stopped: budget reached" / "Blocked by C-3" / "Tests failed, 2 of 14" | final | on entry |

Rules:
1. State change is applied in the same frame as the data (Doherty); no fade over 120 ms.
2. Only working has motion. Waiting must never pulse (calm, no nagging). Its signal is the apricot, which is the only warm colour on the screen except the one primary button.
3. The one-liner is never truncated to hide the verb. Strip: allowed 1 line with ellipsis in the middle of the file path, never at the verb; full text is the avatar's tooltip (and in the polite region). Desk and drawer: wraps to 2 lines.
4. Cost format everywhere: `$0.84` (two decimals). Under one cent: `<$0.01`. The tooltip and the drawer timeline show four decimals (`$0.0042`) [C3]. Budget: `$0.84 of $5`, shown as text plus a 48 x 3 px hairline meter, meter turns apricot at 80% and coral at 100%, with the words "Near the limit" / "Limit reached".
5. Timer format `mm:ss`, switching to `h:mm:ss` at one hour.

### 2.3 The Crew bar (the presence strip, on every Sessions sub-tab)
Height 56, `--surface`, hairline below, at the top of the content area of Chat, Kanban, Agents (replaces "At their desks"). Left to right:
1. Four crew cells in a row, order brain, builder, reviewer, scout. Each cell: avatar 32 + name (Heading 13/600) and, only if not idle, the one-liner under the name (Dense 12). Idle cell width 96 (avatar + name). Working or waiting cell grows to up to 300; the row distributes remaining width to non-idle cells first. Cells are buttons: click or Enter focuses that agent's current thing (open its card drawer, or jump to its chat). 28 px min height, 56 px real.
2. Spacer.
3. Needs-you button, only when count > 0: "2 need you" + `g n` kbd, outlined in apricot hairline (this is the single primary-weight element on the bar). When 0, nothing renders (not "Nothing waits for you" text).
4. Spend: "$2.24 of $25 today" Dense, with the 48 x 3 meter. Click opens the budget popover (set per chat, per day).
5. Sign-in state is NOT here. It moves to the Settings dialog and, only when not signed in, a one-line banner below the Crew bar: "Not signed in. Sign in or add an API key" with a primary "Open settings" (replaces the old shield chip).

All idle: the bar still shows four calm avatars with the text on the right "All quiet. Ask the brain for a plan." (Body, `--text-2`), which keeps the lobby alive without announcing emptiness [C1].

### 2.4 Project-level aggregate (for chips and cards)
Worst-state-wins order: waiting > failed > working > review > idle. Project chip dot and the Home card state line use it.

---

## 3. App shell

### 3.1 Regions (1440 x 900)
```
y 0-44    Top bar (surface)
y 44-868  Content (824)
y 868-900 Dock (surface, 32)
```
No 3 px coloured line on any edge (removed, [C3]). The project colour appears only as the 8 px dot inside the project chip and on Home cards.

Top bar, 44 px, hairline below, left to right (all items 32 px tall):
- Brand mark 20 (car icon) + "Urus" Heading; click = go Home.
- View tabs, text tabs with underline, 5 max (Miller). On Home: Projects, Editor, Databases (3 items). In a project window: Sessions, Editor, Databases (3). Each tab shows its chord on focus/hover and in the `?` sheet: `Alt-1`, `Alt-2`, `Alt-3` (new, additive).
- Project chip (project windows only): 8 px colour dot + "Atlas API" + state dot (2.4) + `Alt-H` kbd on a single line, never wraps (`white-space: nowrap`, kbd is 20 px tall, inline) [C3]. Click opens a popover "Switch project" (recent 5, `Home` item). Chip is the one place the project path is reachable: hover tooltip (after 500 ms) shows the full path `C:\Users\...\atlas-api` and "Copy path". Nowhere else.
- Center: nothing. (Space is the calm.)
- Right: search-ish button "Search or run" with `Ctrl-K` kbd (opens the palette), gear button (opens Settings, tooltip "Settings"), theme segmented (sun / moon icons, `t`). Right group is 3 controls, all quiet.

Dock, 32 px, one row, three zones; this is both the status bar and the message line [C3]:
- Left zone (context, changes per view, 3.2).
- Centre zone (message line): by default shows "Press ? for keys" in `--text-3`. Messages ("Sent 3 lines to the terminal", "Saved orders.ts") replace it for 6 s; errors stay until Esc. In the Editor, pressing `:` turns this zone into the command input (`:` prompt, mode-coloured caret, completion list above as an overlay).
- Right zone: contextual chord hints, max 4, each `kbd + verb`, changing with focus (3.2).

### 3.2 Dock per view
| View | Left zone | Right zone chords |
|---|---|---|
| Home | "7 projects · 3 need you" | `/` search, `n` new project, `?` keys, `Ctrl-K` run |
| Sessions, Chat | Composer pill state: "Sonnet · Normal effort · Plan first" (plain text, not the pill) | `i` write, `Ctrl-Enter` send, `Esc` leave, `y a n` answer |
| Sessions, Kanban | "6 cards open · 2 in review" | `j k` move, `Enter` open, `]` ready, `g n` needs you |
| Sessions, Agents | "3 agents · 1 working" | `Enter` edit, `n` new agent, `Space` toggle brain |
| Editor | Mode pill (name + glyph, mode colour) then `src / routes / orders.ts` breadcrumb in Dense, then dirty dot + "Unsaved" | `Ctrl-O` open, `Ctrl-J` run, `-` folder, `:` command; also `11:1` position |
| Databases | Connection dot + "Demo warehouse" + "demo_warehouse"; when SQL editor focused the mode pill takes the first slot | `Ctrl-Enter` run, `Ctrl-O` tables, `Esc` back |
| Overlay open | "Esc to close" replaces the right zone chords | |

The dock never shows a file in Databases or Sessions [C3]. File paths in the dock are always breadcrumbs with spaced slashes (`src / routes / orders.ts`, with the project root shown as "Atlas API", 1 to 4 segments, middle segments collapsed with "…"); full path only on hover.

### 3.3 Focus order (global)
Skip link (hidden until focus) "Skip to content" > brand > view tabs > project chip > Search or run > gear > theme > content region (per screen) > dock chords (not focusable, informational). Landmarks: `header`, `nav`, `main`, `footer` (dock). `F6` cycles regions: top bar > content > dock-message (focusable only in editor command mode).

### 3.4 Global keyboard (works in every view unless a text field or Vim insert owns the key)
`?` help sheet; `Ctrl-K` palette; `Esc` close top overlay, return focus to opener; `Alt-H` home; `g c / g a / g k` chat / agents / kanban (Sessions); `g n` jump to the next thing that needs you (any screen in a project window); `/` search within the current list; `Ctrl-+ / Ctrl-- / Ctrl-0` zoom; `Shift-Y / Shift-P` (kept: yank to terminal / paste from terminal, as today); `t` theme (Home, Kanban, Agents only, not in editors); `Alt-1/2/3` view tabs. `g` is a leader with a 1.2 s window; after pressing `g`, the dock centre shows "g … c chat · a agents · k kanban · n needs you · p home" (mini which-key) so chords are learned by doing.

---

## 4. Home (Projects)

**The one question:** "What needs me, what is running, what did it cost, and where do I go next?"

### 4.1 Layout
- Page gutter 32 left and right, content width 1376. Vertical rhythm 24.
- **Header row** (y 56-112, 56 px): Title "Good morning." (20/28) with Caption under it "Thursday 3 December · 7 projects". Right side, vertically centered: search field 280 x 32 ("Search projects", `/` kbd inside), "New shelf" quiet button, "New project" primary button (apricot fill) with `n` kbd inside. Only one filled thing on the page, and it is this button until something needs you (then the briefing's first row action carries the same fill, and New project downgrades to a quiet button: the single-accent rule is dynamic. When needs-you > 0, the primary on the view is "Review N asks" in the briefing and New project is quiet).
- **Briefing band** (y 124-364, 240 px, `--surface` with hairline top and bottom, full bleed within gutters, radius 14). Three columns separated by 1 px vertical hairlines, no boxes:
  1. **Needs you** (width 640). Heading "Needs you" + count in apricot Caption. Up to 4 rows, each 52 px, a full sentence on up to 2 lines, never truncated: line 1 = project (Heading 13) + what: "Drop the legacy /v0 routes wants to run git rm -r src/routes/v0"; line 2 = agent avatar 20 + "builder, waiting 4 min" Caption. Right: actions as chips: `Allow once` (`y`), `Open` (`Enter`). Left edge of the row has a 2 px apricot rule. Beyond 4 rows: "and 3 more" link (`g n` goes to the first).
  2. **Running** (width 440). Heading "Running" + count. Rows 52 px: avatar 20 (working ring) + "Atlas API · Move auth middleware to the new session store" wrapping to 2 lines + under it "builder · 02:14 · $0.84". Row action `Watch` (opens the project at Kanban with the card drawer). Empty: "Nothing is running. Open a project and ask the brain for a plan." with quiet "Open Atlas API".
  3. **This week** (width 296, remaining). Heading "This week". Big number Title-size 28/36 600 "$8.40" with Caption "of $25 budget" and a 100% width 4 px meter; below, a 7-bar sparkline (one bar per day, 100 x 28, today highlighted in `--text`, other bars `--text-3`); below, three Dense lines: "14 cards done", "2 in review", "$1.12 today". Answers the cost question in one look.
- **Shelves** (y 376-868, remaining 492 px). Each shelf: header row 28 (Heading "Now", Caption "3 projects", "Default" chip only on the default shelf, a `…` icon button 32 right, collapse chevron left; `z` collapses), then a grid of project cards, 4 per row (card width 332, gap 16), a hairline under the shelf header (not a plank). The three shelves fit: Now (3 cards, one row 136), Side quests (2), Someday (2) = 3 x (28 + 12 + 136) + 2 x 24 = 576, which exceeds 492; so cards are 120 tall, header 28, gap 8, shelf gap 20: 3 x (28 + 8 + 120) + 2 x 20 = 508; trim briefing to 232 and header row to 48. Final numbers are measured in the prototype; the rule is that the three shelves end within 16 px of the dock without scroll in the default dataset, and scroll vertically (page-level, shelves region only) if there are more. No empty band (no void over 15%).
- No raw path anywhere on this screen [C3].

### 4.2 Project card (332 x 120, `--raised`, radius 14, hairline)
- Row 1 (20 px): 8 px project colour dot, name (Heading 14), right: avatar stack (non-idle agents, 20 px) and `…` menu appears on hover or focus.
- Row 2 (20 px): **state line**, sentence case, one of (worst wins, 2.4):
  - "2 need you" with a bell glyph, text in apricot, card gets a 2 px apricot left rule.
  - "builder is working · $0.84" with mint dot (live).
  - "2 to review" with check glyph, `--text-2`.
  - "Quiet since Tuesday", `--text-3`.
- Rows 3-4 (36 px, Dense, `--text-2`, max 2 lines): **last thing that happened**: "C-7 finished: Add request ids to every log line" or "You approved a plan of 3 cards, 2 days ago".
- Footer (16 px, Caption): "$3.20 this week" left, "opened 25 min ago" right.
- Hover: raised +1 step lightness (`--raised-hover`), no lift, no transform. Focus ring on the card. Enter or click opens the project window. Needs-you cards deep-link: Enter opens at the first ask (Chat or Kanban drawer).
- Menu (`…` or `m`): Open, Move to shelf > (submenu with shelves), Rename, Show in file explorer, Remove from Urus. Remove is a dialog (7.6) with "Your files stay on disk." and Undo toast.

### 4.3 States
- **Empty (first run, no projects):** the briefing is replaced by a centered object (72 px brain avatar, Title "Start your first project", Body "Give it a name and a folder. The brain writes the first plan with you.", primary "New project" `n`, quiet "Open an existing folder"). Shelves region shows ghost shelf header "Now" with a dashed card "Your first project lands here". Fills the viewport by centering vertically at 40%.
- **Working:** as specced. Running column has live timers.
- **Needs you:** as specced; this is the loudest state, but still one accent.
- **All quiet:** Needs you column shows a single sentence "Nothing needs you." with a check glyph; the column keeps its width (no layout shift), and Running and This week carry the page.
- **Error (projects folder unreadable):** inline banner under the header row: "Can't read your projects folder. Check that the folder exists, then try again." actions "Choose folder", "Retry". The shelves show skeleton cards (static, no shimmer).
- **Loading:** skeleton cards in the card's exact size.
- **Search:** `/` focuses the field; non-matching cards drop out, shelf headers with no matches hide, a result line replaces the Caption: "2 of 7 projects". Esc clears and returns focus to the field's opener.
- **Light:** page canvas `#ece8f8`, briefing band is `--surface`, cards are white raised with hairline. Apricot rules deepen to `#b8481a`.

### 4.4 New project and shelf menu
- **New project** is a dialog (overlay step 4, 520 wide): Title "New project". Field "Name" (autofocus). Live line below in Dense: "Will be saved in your projects folder as atlas-api" (never the full temp path; "Show location" link reveals the full path in a tooltip). Segmented control "Start with": Blank, From a git address, Existing folder. Chip radio "Shelf": Now (default), Side quests, Someday. Duplicate name: inline error "You already have a project called Atlas API. Pick another name." Primary "Create project" (`Ctrl-Enter`), quiet "Cancel" (`Esc`). On create: toast "Created Billing portal on Now. The brain is writing a first plan." [toast says where things went], and the new project window opens.
- **Shelf menu** (`…` on the shelf header, popover 220): Rename shelf (`R`), Make default, Move up, Move down, Collapse, Delete shelf (disabled with reason if it has projects: "Move its 3 projects first"). Never a native menu.
- Move by keyboard: focus card, `m` opens the Move popover; `[` and `]` move to previous or next shelf with an Undo toast: "Moved Dotfiles to Now. Undo".

### 4.5 Keyboard and focus order (Home)
Focus order: header search > New shelf > New project > briefing rows (each row: the primary action, then Open) > "and N more" > shelf headers (chevron, `…`) > cards (row-major). Arrow keys or `h j k l` move between cards (2-D roving tabindex, one tab stop for the whole grid). `Enter` open; `/` search; `n` new project; `m` move; `[` `]` shelves; `z` collapse; `R` rename shelf; `y` on a focused needs-you row allows once; `g n` opens the first ask. `?` shows these first.

### 4.6 Presence on Home
Briefing rows and project cards, as in 2.1. Needs-you row avatars carry the waiting ring.

### 4.7 How the direction shows
Hairlines divide the briefing into three columns instead of three boxes; type does the hierarchy (one 28 px number, everything else 13 to 14); the one accent is the needs-you rule and the single filled button; the shelves have no planks. Dense but airy: the briefing is 232 px and answers three questions without scrolling.

---

## 5. Project window: Sessions (the lobby)

Shared frame for Chat, Kanban, Agents: top bar (3.1), **Sub-tab row** (y 44-84, 40 px): text tabs "Chat", "Agents", "Kanban" (underline style, count badge only where actionable: Kanban shows "2" apricot Caption when Needs you > 0), and, right-aligned, nothing (spend moved into the Crew bar). Then the **Crew bar** (2.3, y 84-140). Content region y 140-868 (728 px). Dock below.

Order of sub-tabs: Chat, Agents, Kanban (as today; chord order `g c`, `g a`, `g k`).

### 5.1 Chat, empty

**Question:** "What do I want to ask Claude to do in this project?"

Layout (content 728 px tall):
- Left column **Chats**, 264 wide, `--surface`, hairline right. Header 40: "Chats", `+` icon button (`Ctrl-N`, tooltip "New chat, Ctrl-N"). List rows 56: title (Heading 13, 1 line ellipsis), under it state chip + "5 min ago". The first (current) row is "New chat" with Idle. Below the list (flex remaining): nothing but a Caption at bottom "Chats are stored in this project." No void: the list region is `--surface`, which reads as a column, not as emptiness.
- Main column, 1176 wide. Centre block, vertically centred at 42% of the content height, 560 wide:
  - Brain avatar 72 (idle, blinking, desk lamp icon dim).
  - Title "What should we do in Atlas API?"
  - Body `--text-2` (max 2 lines): "Claude works inside this folder and starts in plan mode, so nothing changes until you approve."
  - **Starter chips** (chip row, wrapping, 4 chips, 32 px, Hick: 4 max): "Plan a feature", "Find where something lives" (routes to scout), "Review my last change" (routes to reviewer), "Explain this codebase". Click fills the composer (not sends) and focuses it; each has digits `1`-`4` as kbd when the composer is empty and not focused.
- **Composer** (anchored at the bottom of the main column, margin 24, width 720 centred, raised, radius 20, height 96 growing to 240): textarea (placeholder "Ask Claude. Plan first, it asks before it changes anything."), bottom row 40: left, the **composer pill** (see 5.1.1), right, primary "Send" with `Ctrl-Enter` kbd. Below the composer, a hint line 24 px: `i` to type, `Shift-Enter` new line, `Esc` leave the box (Caption with kbd). "Replies run on..." line is deleted [C3]; sign-in lives in Settings.
- Empty is not empty: Crew bar above, starter block centred, composer at the bottom. The remaining whitespace is symmetric and intentional (< 15% as dead area).

#### 5.1.1 Composer pill (replaces three native selects) [C3]
One pill button, 32 px, quiet raised-on-raised with hairline: `Sonnet · Normal · Plan first` with a chevron and `Ctrl-.` kbd (opens the popover). Popover (overlay, 360 wide, radius 14) with three groups, each a labelled radio list, one tab stop per group, arrows move, Enter chooses without closing, Esc closes returning focus to the pill:
1. Model: Haiku (fast, cheapest), Sonnet (balanced), Opus (deepest). Each row: name, one Dense line, a cost hint "about $", with the current one checked.
2. Effort: Low, Normal, High (segmented, 3 buttons).
3. Permissions: Plan first (nothing changes until you approve) [default], Ask each time, Accept edits, Allow all. The last gets a coral glyph and the helper "Claude can change files and run commands without asking."
Changing any value updates the pill text immediately and the dock left zone. Chips `H`/`S`/`O` are not used; words only.

### 5.2 Chat, active

**Question:** "What is Claude doing right now, and what does it need from me?"

Layout (main column 1176; message column max-width 720, centred; left rail 264 as above with live chat rows):
- Chats rail: each row has a state chip (Working with mint dot, Needs you with apricot dot, Idle). Needs-you chat rows have the 2 px apricot left rule.
- Message stream (scrolls, anchored to the bottom while streaming, with a "Jump to latest" quiet pill if the user scrolled up):
  1. User message: right-aligned bubble 560 max, `--raised`, radius 14 (Body).
  2. Brain reply: avatar 24 + name "brain" Caption, then streaming text (Body), with a 2 px caret block in `--text` at the end while streaming (blinks 1 s; static when reduced motion).
  3. **Tool lines** (collapsed): one line each, Dense, `ToolSearch`, `Read src/routes/orders.ts` with a 14 px glyph and a state word: running / done / denied. Click or Enter expands the payload. Not accent coloured.
  4. **Plan card** (raised, radius 14, 720 wide, hairline): header "Plan, 3 cards" (Heading) + Caption "Estimated about $1.20, about 8 min" right-aligned. Body: three rows, each a checkbox (checked by default), card title (Body), agent chip (avatar 20 + "builder"), per-card estimate Caption. Under the rows, hairline, then the line "Nothing is written until you approve." (Dense, `--text-2`, with a lock glyph). Footer actions: primary **Approve 3 cards** (`p`, kbd inside; the count changes with the checkboxes; at 0 the button disables and says "Pick at least one card"), quiet "Edit plan", quiet "Not now". Whole card has the apricot left rule while waiting. After approval the card collapses to one line: "Approved 3 cards. They are in Ready." with link "Open Kanban" (`g k`).
  5. **Permission ask** (inline, raised, apricot left rule, 720 wide): header row: avatar 24 (waiting ring) + "builder wants to run a command" (Heading) + Caption "C-3 · waiting 12 s". Payload block (code, `--surface` inset, 13/20 mono, max 5 lines then "Show all" toggle; long command wraps, never horizontal scroll). Action row (all 32 px): primary **Allow once** `y`; quiet **Always for this project** `a`; quiet **Deny** `n` (coral text); optional field "Tell Claude why (optional)" 240 wide, only shown after pressing `n` or Tab-ing into it. Key rule: `y`, `a`, `n` act on the oldest pending ask of the visible chat when no text field has focus; `n` never denies while the composer is focused (the chips are visible so it is discoverable, H20). When the ask is answered the card collapses to "Allowed once · builder · Bash" in a tool line, so history stays readable.
  6. **Running agent object** (raised, 720 wide, radius 14): row 1 avatar 32 (working arc) + "builder · C-3 Rate limit per API key" (Heading); row 2 live one-liner "Editing src/middleware/rateLimit.ts" (Body, with the verb first); row 3 Caption `02:14 · $0.84 of $5` + the 48 x 3 meter; right side actions: **Peek** (quiet, opens the card drawer on the Timeline), **Stop** (quiet, coral text, `Ctrl-.` is taken: use `Esc Esc`? No: Stop is `s` when the object is focused and `Ctrl-Shift-.`? To keep it simple: Stop is a button, focus-reachable, with the global chord `Ctrl-C` only inside the composer when streaming; the dock shows it). When stopped: object becomes "Stopped by you at 02:14. $0.84 spent. Nothing was committed." with "Resume" and "Open card".
  7. **Review result** (raised, radius 14): reviewer avatar 32 (done) + "reviewer finished C-7" + pill "Tests passed 14 of 14" (mint glyph + text) + 2-line summary of the notes + actions: primary **Accept** (`Ctrl-Enter`), quiet **Send back** (`r`), quiet "Open card". Accept sets the card to Done with a toast "C-7 accepted and merged. It's in Done." with Undo, and the avatar shows its done sparkle.
- **Streaming control** (H49): while a reply streams the composer's Send button becomes **Stop** (filled primary swaps to a quiet coral-outline button, because stopping is the primary action now), label "Stop", `Esc` kbd; Esc stops when the composer is focused. Stopping aborts the run; the message ends with "Stopped. What you saw is kept." The streaming reply is selectable and copyable; each finished message has hover actions Copy and Retry (H50).
- Composer at bottom as in 5.1, but the pill reads the live settings, and a small meter right of the hint line: "$0.84 of $5 this chat".

States:
- **Working:** as above; Crew bar shows brain or builder with one-liner.
- **Needs you:** permission ask or plan card at the end of the stream, Crew bar waiting ring, tab badge "1" on Kanban if cards, Chats row marked, dock chords `y a n` highlight. The toast on arrival (if the chat is not visible): "builder is waiting on C-3. Go there" with action `g n`.
- **Error:** inline message card with coral glyph. Four categories (H50): "No connection. Check your network, then Retry." / "Rate limit reached. Try again in 40 s." (auto-countdown) / "Claude declined this request. Rephrase it or choose another model." / "Claude hit an error. Retry, or open the log." Each with Retry primary-weight (only one on screen).
- **Budget reached:** "This chat reached its $5 limit." with "Raise limit" (opens the budget popover) and "Stay stopped".
- **Light theme:** user bubble `--raised` white with hairline; code blocks stay dark plum.

Keyboard and focus order (Chat): top bar > sub-tabs > Crew bar cells > Needs-you button > Chats rail (new chat, rows) > message stream (cards in order; the focused ask/plan is the first stop when entering with `g n`) > composer textarea > composer pill > Send/Stop. `i` focuses the composer from anywhere in the main column; `Esc` leaves the textarea to the stream; `y a n p` as above; `Ctrl-Enter` sends (kept); `Ctrl-N` new chat; `Ctrl-.` composer pill; `j k` move between objects in the stream when it has focus; `Enter` expands a tool line.

How the direction shows: the stream is one column, 720 wide; objects are raised once, hairline-edged; the only warm thing is the thing that needs you; the pill replaces three controls with one; chords are on the buttons themselves.

---

## 6. Kanban

**The one question:** "What is stuck, what is waiting for me, and what is the next thing to unblock?"

### 6.1 Layout (content 728 px tall)
- **Board** (y 140-780, 640 px, full height minus the Parked lane), padding 16. Six columns in this order: Inbox, Ready, Doing, Needs you, Review, Done. No column boxes; each column is a `--surface` strip with hairline vertical separators. Widths (flex ratios, total content width 1408): Inbox 1, Ready 1, Doing 1.1, **Needs you 1.5**, Review 1.1, Done 1. Cards fill the column width minus 16 padding.
- **Column header** 36 px: Heading name, count (Caption, tabular), and on Ready a quiet "Run" (`r`) button that starts ready cards (brain picks them up). Needs you column header has the bell glyph and, when > 0, an apricot count.
- **Cards** (raised, radius 12, hairline, padding 12, gap 8, 36 px hit margin for Fitts):
  - Row 1: `C-3` (Caption mono) + origin "from the brain" / "by you" (Caption) + right: state glyph.
  - Row 2: title (Heading 13, 2 lines max).
  - Row 3: agent avatar 20 + one-liner (Dense, 1 line, tooltip full) or "Any worker" (quiet) for unassigned.
  - Row 4 (Caption): proof pill ("Tests passed", mint glyph; "No proof yet", hollow glyph; "Tests failed", coral glyph) left, cost `$1.12` right, tabular.
  - Doing cards show the live timer and the working arc on the avatar.
- **Needs-you queue** is a vertical list of **asks**, not only cards; each ask is a typed card (raised, 2 px apricot left rule, 12 radius):
  - Permission: shield glyph, "builder wants to run a command" + project C-id, payload excerpt (2 lines mono), actions `Allow once y`, `Always a`, `Deny n`.
  - Plan approval: list glyph, "A plan of 3 cards waits for approval", "about $1.20", actions `Approve 3 cards p`, `Open plan`.
  - Proposed agent: ghost avatar (dashed outline, the proposed colour) + "The brain suggests a new agent: docs-writer (haiku)", actions `Add agent`, `Not now`.
  - Card ask (blocked, needs a decision): "C-6 needs a decision: use Redis or Postgres for the bucket?" with a reply field.
  Each ask is a single tab stop; its actions are in the tab order after it.
- **Parked lane** (y 780-868, 88 px, hairline top, `--surface`): left label Heading "Parked" + count; then horizontally scrolling chips: each chip 28 px tall `C-8 Fix flaky invoice export test · Blocked by C-7` (glyph: lock for Blocked, cross for Failed, coral for Failed only). `p` expands the lane upward to a 280 px drawer-like overlay listing Blocked and Failed in two columns with reasons, retry (`R`) and "Unblock". Empty: "Nothing parked." Caption.
- No void: the board uses all 640 px; columns scroll internally (hairline scrollbars) when long; with few cards, empty columns show a 1-line ghost ("Drop an idea here, or press n") only in Inbox, other empty columns show nothing but their header (the column strip itself is the structure), and the Done column carries a quiet "Done this week: 14" footer pinned to the column bottom (Caption), so low columns are anchored.

### 6.2 States
- **Empty board (new project):** the board is replaced by the brain avatar 72 centred, Title "Nothing on the board yet", Body "Ask the brain for a plan in Chat, or add a card yourself.", primary "Ask the brain" (`g c`), quiet "Add a card" (`n`). The six column headers remain as faint skeleton strips at the top so the structure is learnable.
- **Working:** Doing cards with arc, timers, ticking costs; Crew bar expanded cells.
- **Needs you:** column widens (already 1.5), queue first; Crew bar Needs-you button; tab badge.
- **Failed/Blocked:** parked lane chip, coral glyph; card drawer explains.
- **Error (can't read the board):** banner "Can't read the board file. Your cards are safe. Retry or open the project folder." with Retry.
- **Light:** columns are `--surface` strips on lavender canvas; cards white with hairline; asks keep the apricot rule (`#b8481a`).

### 6.3 Keyboard and focus order
Focus order: Crew bar > column headers (Run) > roving grid of cards (one tab stop; arrows `h j k l` or arrow keys move between columns and cards, `Home`/`End` first/last in column) > Needs-you asks (own roving group, `Tab` jumps to it with `g n`) > Parked lane chips > Add card. Keys: `Enter` open drawer; `]` Inbox to Ready; `[` Ready to Inbox (humans only move these two, Urus owns the others); `n` add card (Inbox) when no ask is focused; `y a n p` on a focused ask; `r` Run; `/` filter by text (field appears in column area top, chips for agent filters); `g n` next ask; drag between Inbox and Ready works too, with the keyboard alternative above (H46).

How the direction shows: no column boxes, hairlines; cards are the only raised objects; the Needs-you column is wider but not louder (same surface, apricot rule only); proof pills use glyph plus text.

---

## 7. Card drawer

**The one question:** "Is this card good enough to accept, and if not, what do I tell the agent?"

### 7.1 Layout
Right-docked overlay (step 4), 520 wide, full content height (y 44-868, 824), slides in 16 px with 200 ms ease-out; scrim over the rest, which stays visible (Kanban dimmed to 50%). Modal: focus trap, Esc closes and returns focus to the card that opened it, `Tab` stays inside.
- **Header** (72 px): row 1: `C-7` mono + state chip (Review / Needs you / Doing, with dot + glyph) + close `×` (32 px, `Esc` tooltip). Row 2: Title (20/28) wrapping to 2 lines.
- **Agent row** (48 px): avatar 32 with state + name "reviewer" + model chip + right: timer and cost `$0.42` (hover tooltip: four decimals).
- **Scrollable body** (hairline-separated sections, section label = Heading, sections never boxed):
  1. **Goal**: Body, 3 lines max, "Show more".
  2. **Done when** (checklist): rows with a read-only checkbox + text + evidence link ("Tests passed") when satisfied; summary Caption right of heading "2 of 3 met" (Zeigarnik). Unmet items have a hollow circle and Caption "No proof yet".
  3. **What the agent says**: quote block (left hairline 2 px in agent hue, Body, italics not used), 4 lines then "Show more".
  4. **Evidence**: proof pill row + a collapsible log excerpt (mono 12, 8 lines, "Open full log"); wraps, never clipped.
  5. **Files and changes**: "3 files · +42 −7" Dense; list of files as breadcrumb text (`src / middleware / rateLimit.ts`, full path on hover) with +/- counts right-aligned, tabular; row click opens it in the Editor (`Enter`).
  6. **Timeline**: vertical hairline with 8 px dots, entries Dense "14:02 builder started", "14:09 builder asked to run Bash, you allowed once", "14:13 tests passed", "14:14 sent to review". Costs with four decimals here.
  7. **Cost**: single row "Spent $0.42 · budget $0.50 per run" with the meter.
- **Sticky footer** (64 px, raised, hairline top): for Review: primary **Accept and merge** (`Ctrl-Enter`), quiet **Send back** (`r`, opens an inline note field above the footer: "What should change?" with autofocus, then "Send back" confirms, `Ctrl-Enter`, Esc cancels). For Doing: quiet **Stop** (coral text). For a needs-you permission: the same ask object as in chat, at the top of the body, and footer is empty (one place to decide, not three; the Kanban column and chat both link here). For Failed/Blocked: primary **Retry** or **Unblock**, quiet "Send back to Inbox".
- Accept moment (Peak-End): the footer is replaced for 1.2 s by "Merged into main. C-7 is in Done." with a check and the agent's done sparkle, then the drawer closes and focus lands on the next card in Review (or Review header if none). Toast: "C-7 accepted. Undo".

### 7.2 States
- **Needs you:** the ask object (permission/plan/decision) pinned at the top of the body, apricot rule.
- **Working:** the agent row shows live one-liner and ticking timer; footer Stop; body Timeline appends live (polite region announces major events only).
- **Review:** above.
- **Error (can't load details):** "Couldn't load this card's details. Retry." in the body, Retry.
- **Light:** drawer white overlay with hairline, shadow soft violet.

Keyboard and focus order: close button > agent row (focusable only if it links) > ask actions (if any) > body sections (headings are `h3`, content is reachable in order; expandable "Show more" are buttons) > file rows > footer actions. `Ctrl-Enter` accept, `r` send back, `y a n` for an ask, `j k` next/previous card in the same column while the drawer is open (drawer content swaps; announced in the live region), `Esc` close.

How the direction shows: one column, hairline sections, one primary at the bottom, type hierarchy does everything.

---

## 8. Agents (the studio floor)

**The one question:** "Who can work, who is working, and how do I change how they work?"

### 8.1 Layout (content 728 px tall)
- **Page header row** (56 px, gutter 24): Title "The studio" + Caption "3 agents · 1 working" left; right: primary-weight button "New agent" (`n`) (apricot fill; only primary here).
- **Studio floor** (height 280, `--surface` band with hairline top/bottom, full bleed). Desks laid out left to right, 4 desks (brain, builder, reviewer, scout) + a dashed "Free desk" at the end (Caption "More desks when parallel writers arrive" only if single-writer limit applies; otherwise "Add an agent"). Desk (raised, radius 14, 244 x 232, gap 16, hairline):
  - Top: avatar 48 (state) at left, lamp glyph at right (lit = apricot for waiting, mint-tinted outline for working, dim for idle); the "desk" is a hairline ellipse shadow under the avatar, 1 px, drawn in the parent band (a floor line), so the metaphor is drawn with a line, not clip art.
  - Name (Heading) + model chip ("sonnet") on one line; role Dense 2 lines "Writes and edits code for one card, runs the tests."
  - **Status block** (fixed 72 px so desks don't change height): by state (2.2): working = one-liner 2 lines + `02:14 · $0.84` + card link "C-3 Rate limit per API key"; waiting = what it wants + "waiting 4 min" + button `Open` (apricot hairline); idle = "Off duty. Last: finished C-7 at 14:02, $0.42"; done = "Finished C-7. Tests passed."
  - Hover/focus: actions appear `Open card` / `Chat` / `Edit`. Desk is one tab stop.
  - The brain's desk is slightly wider (300) and has an extra Dense line "Plans, proposes agents, picks up Ready cards."
- **Proposed agent** (when the brain proposes one): a ghost desk at the end, dashed hairline, ghost avatar in the proposed hue, text "The brain suggests docs-writer (haiku)" and actions `Add agent` (`Enter`), `Not now`. Also mirrored in Kanban Needs you.
- **Mold list** (y 140+56+280 = 476 to 868, 392 px): Heading "Molds" + Caption "Saved as files in .claude/agents. The brain may use the ones that are switched on."; a table with hairline row dividers (no boxes), row 56, columns: avatar 32 + name (Heading) + role (Dense) | model chip | tools (up to 5 chips then "+2") | "Brain may use" switch (house switch, label to the left, `Space` toggles) | edit icon button 32. Rows: builder, reviewer, scout (3 rows = 168). Under the table, an inline **New agent** area collapsed as a single quiet row "Add an agent" that opens the form; so the floor never goes empty. The remaining space under 3 rows (about 200 px) holds "Brain's notes": a quiet Dense feed of 2 or 3 lines such as "builder has run 4 cards this week, 100% passed" and "reviewer asked for changes on 1 card", each with the avatar 20. This is real signal (activity), not filler, and keeps the lower half alive [C2].
- **Edit / New agent** opens a drawer (right, 480, same pattern as 7): Fields: Name (kebab, validated), Role (textarea, 2 lines), Model (house popover: Haiku, Sonnet, Opus), Tools (chip checkboxes: Read, Grep, Glob, Edit, Write, Bash; Bash chip carries a "can run commands" hint), "Brain may use" switch, live preview of `.claude/agents/<name>.md` (code block, read-only). Footer: primary "Save agent" (`Ctrl-Enter`), quiet "Cancel". Delete: "Remove agent" quiet coral inside the drawer, dialog confirm, toast with Undo.

### 8.2 States
- **Empty (no agents beyond brain):** floor shows the brain desk and three dashed ghost desks "Add builder", "Add reviewer", "Add scout" (one click creates the standard mold). Mold list: the single sentence "No agents yet. Start from a ready-made mold." with those three as chip buttons.
- **Working:** desk lamp and arc, one-liner ticks.
- **Needs you:** desk waiting ring + `Open`.
- **Error:** can't read `.claude/agents`: banner "Couldn't read your agent files. Check the .claude/agents folder, then retry." Desks render from last known state with a "stale" Caption.
- **Light:** floor band `--surface`, desks white.

Keyboard and focus order: Crew bar > New agent > desks (roving, `h l` / arrows, Enter opens its drawer or card) > Molds table rows (roving `j k`, `Space` toggles brain-may-use on the focused row, `Enter` edit) > Add an agent > Brain's notes (links). `n` new agent.

How the direction shows: no cartoon, a drawn floor line and a lamp glyph; hairline table instead of a card per row; presence legibly the same object as everywhere.

---

## 9. Databases (the showpiece)

**The one question:** "What is in this data, and what does my query say about it?"

### 9.1 Layout (content 824 px tall: y 44-868; no sub-tab row here)
Three regions with hairline separators, no gutters between boxes (they are one surface).
- **Connections** (240 wide, `--surface`): header 40 "Connections" + `+` icon button (`n`). Connection row 64 (raised when selected, hairline): line 1 = name "Demo warehouse" (Heading 14, 1 line ellipsis); line 2 (separate line, never overlapping, [C5]) = status dot + "Connected" + engine chip "DuckDB" (Caption). Row actions on hover: Disconnect, Edit. Below the list: a Caption "1 connection". Remaining height: "Add a connection" quiet row; bottom of region stays `--surface`.
- **Schema tree** (264 wide, `--surface`): header 40 "Schema" + alias chip "demo_warehouse" (mono Caption). A filter field 28 ("Filter tables", `/`). Tree rows 28: chevron + table glyph + name; badges right: row count "5k" (Caption tabular) or "view". Expanded `orders`: columns as rows with name left, **type chip** right (`BIGINT`, `VARCHAR`, `DOUBLE`, `MAP(VARCHAR, UBIGINT)` abbreviated to `MAP` with the full type in the tooltip), key glyph on keys. Click a table inserts `select * from orders limit 100` (focused SQL); double-click runs it.
- **Workspace** (940 wide, `--canvas`):
  - **SQL editor** (raised, radius 14, height 168 default; auto-grows to 280; resizable by a hairline handle; hairline border; mode-coloured cursor and current-line bar when focused): soft-wraps at word boundaries (no horizontal scroll, [C5]); logical-line numbers in gutter; the wrapped continuation lines are indented 2 columns and have no number. Syntax colours as round 2. Mode pill shows in the dock while focused.
  - **Run bar** (40 px, no box): primary **Run** with `Ctrl-Enter` kbd; quiet "Explain"; caption right "Demo warehouse · demo_warehouse". (One primary on the view.) Run while running becomes "Stop".
  - **Result grid** (flex remaining, raised header 36, rows 32, hairline row dividers, tabular numerals): every column is sized to fit; fixed-layout table, widths: `#` 40, `country` 120, `orders` 100 right-aligned, `revenue` 132 right-aligned, `by_status` 244, `tags` 144, `trend` 140 = 920 within 940 (gutter 10 + scroll). Column headers: name (Heading 13) + type chip (Caption), sort arrow; sort by click or Enter, `aria-sort`; resize handle hairline. If the sum exceeds the viewport, the grid scrolls horizontally with a pinned `#` and first column, and a right-edge fade hint; with the default query nothing scrolls.
  - **Nested cells** are compact expandable chips (never raw JSON, [C5]): MAP / STRUCT show `{US: 3, BR: 2, +1}` (first two entries, remainder as `+N`); LIST shows `[5 items]`; chip is a button (24 px, radius 6, `--raised-hover`, mono 12, `aria-expanded`). Enter or click expands an overlay popover anchored to the cell (360 wide, max 320 tall, scrolling): a key-value (or index-value) table with the value colours of the syntax tokens, `Copy value`, and `Esc` closes and returns focus to the chip. Nested within nested: a further chip, max 2 levels; deeper levels show a mono JSON string.
  - **Histogram cell** = inline sparkline (140 x 20): 12 bars, 8 px wide, 2 px gap, bar colour `--text-3` with the max bar `--text`, no axis; the cell has `aria-label` "Distribution: 12 buckets, peak at 40 to 50" and the tooltip shows bucket range and count for the hovered bar. Replaces the 4 px tick [C5].
  - **Footer** (36 px, hairline top, `--surface`): "5 rows · 18 ms" (Dense, tabular) left; right: `Export` quiet button with menu (Copy as CSV, Save as CSV, Save as Parquet, Save as JSON, Copy as markdown) `Ctrl-Shift-E`. The old "Click a column header to sort" hint is deleted (it lives in the `?` sheet and as a column tooltip).
- Fill check: grid area is 824 - 168 - 40 - 36 - gaps = about 560 px tall; 5 rows is 36 + 160 = 196. The remainder is not left black: below the last row, the grid continues as ruled empty rows in a very faint hairline (zebra of the surface step, `--surface` 40% alpha) down to the footer, and the Caption "5 of 5 rows" sits centred under the last row. This is the standard "paper" treatment (a sheet, not a void); acceptable because the data area is visibly a table. A second "Query history" panel (collapsed 32 px bar at the bottom of the workspace, `Ctrl-H`) lists the last 5 queries with timestamps; expanded 160 px, it takes space from the grid. Default collapsed.

### 9.2 States
- **Empty (no connections):** the whole workspace becomes a centred object: Title "Connect your first database", Body "Urus opens DuckDB files, Postgres, SQLite and CSVs. Nothing leaves your computer.", primary "Add a connection" (`n`), quiet "Open a sample (Demo warehouse)". Connections column shows "No connections yet." Schema column "Connect to see tables."
- **Working:** Run shows a spinner and "Running… 0.4 s" ticking, grid shows 6 skeleton rows (static), Stop is primary weight; cancel with `Esc`.
- **Error:** inline card under the editor, coral glyph: "Syntax error near "grup" at line 2. Did you mean group?" with "Jump to error" (moves the cursor) and the error range underlined in coral squiggle (+ glyph in gutter, not colour alone). Connection error: "Can't reach Demo warehouse. Check the file path, then Retry."
- **No rows:** "No rows came back. Your query ran fine and matched nothing." with "Remove the WHERE clause?" suggestion only if a WHERE exists.
- **Needs you:** none (databases never block).
- **Light:** editor and grid on white raised; code colours from round-2 light syntax set; connection dots deepen.

### 9.3 Keyboard and focus order
Focus order: Connections (new, rows) > Schema filter > schema tree (roving) > SQL editor (Vim: Esc leaves, `Tab` in insert mode inserts spaces as in the editor; use `Ctrl-.`? No: leaving the editor is Esc then `Ctrl-W j` to the grid; also `F6` cycles editor, grid, schema, connections) > Run > Explain > Result grid (roving cell grid: arrows, `Enter` expands a nested chip, `s` sort by column, `Ctrl-C` copies cell, `Shift-Space` selects row) > Export. Keys: `Ctrl-Enter` run, `Ctrl-O` jump to a table (opens the palette filtered to tables), `n` new connection (when focus is in connections), `/` filter schema, `Ctrl-H` history, `Ctrl-Shift-E` export.

How the direction shows: one continuous surface with hairlines; type chips and chips-for-nested are the only decoration; numerals aligned; the one primary is Run; the accent in the editor is the mode colour.

---

## 10. Editor (with terminal)

**The one question:** "Where am I, what mode am I in, and what do I do next?"

### 10.1 Layout (content 824 px tall)
- **Rail + sidebar** (224 wide total: 40 rail + 184 panel, `--surface`): rail icons (tree, search, terminal, 32 px, active = `--raised`, not accent); sidebar header segmented control Tree | Netrw (`-` switches to Netrw, the control reflects the active tab); tree rows 28 with file glyph tinted by type (kept), selected row `--raised`, folder header uses the project name; the dismissible tip card ("Tip. Press - in any buffer to open its folder as a netrw listing.") stays, bottom of the sidebar, raised with a close button; once dismissed it is replaced by a one-line "Press ? for Vim keys" Caption so the bottom never reads as void.
- **Editor card** (flex, 776 with terminal open at 440): tab strip 36 (tabs 32 tall; dirty dot = 6 px `--text-2` (not mode colour); close `×` on hover/focus; `+` tab opens the picker), then the buffer.
  - Gutter 48, line numbers `--text-3`, current line number `--text` + the mode-colour 3 px bar on the left edge of the current line only.
  - **Mode discipline** [C8]: the mode colour appears ONLY in (1) the cursor, (2) the 3 px bar and 8% wash of the current line, (3) the selection outline (Visual, Visual line), (4) the dock mode pill, (5) the which-key title and command line caret. It is NOT used for the editor frame glow, the terminal border, the tab strip, scrollbars or the focus ring (the editor has no ring, the cursor is the focus). The round-2 outer glow is removed. This is what makes the heartbeat readable.
  - **Filler lines:** below the last line, rows continue to the bottom of the viewport with a `~` in `--text-3` at the gutter edge (real Vim), one per line, at 24 px rhythm. This fills the former void and teaches Vim.
  - **Which-key hint:** pressing Space (leader) or `g` or `z` or `Ctrl-W` shows a hint overlay at the bottom of the editor card (overlay step 4, full card width, 3 columns, height auto up to 176): title "Space" in the mode colour, then entries `f` find file, `t` terminal, `e` explorer, `w` write, `b` buffers, `p` projects, `?` help. It appears after 300 ms of waiting (not when typing fast), disappears on the next key or Esc. Announced via the polite region as "Leader menu".
  - Scroll: thin hairline scrollbar.
- **Splitter** (6 px hit target, 1 px visible hairline `--hair-strong`; focus: 2 px focus ring; arrows resize 16 px, `Home` resets 440, `Shift`+arrows 64 px).
- **Terminal** (440, `--term` plum/ink `#0c0e20` in dark, `#2b2446` in light): header 36: terminal glyph, "Terminal" Heading, shell name Caption "PowerShell", right: `Run selection` quiet with `Ctrl-J` kbd (disabled with tooltip "Select lines in Visual mode first"), close `×`. Terminal body mono 13/20. The prompt shows `PS ~/atlas-api>` abbreviated (cwd as a tilde-rooted project path, never the raw temp path) [C3]; real cwd in the title tooltip.
- **Dock** (3.2) with the mode pill (28 px tall, radius 14, mode fill with `--on-mode` ink, glyph reshaped as the cursor) + breadcrumb + "Unsaved" dirty indicator, right zone chords and `11:1`.
- **Picker** (`Ctrl-O`): palette-style dialog (see 12): same component, scope "Files"; shows a live preview pane right (360) with the file's first 12 lines, matches highlighted in `--text` underline (not colour), result rows show breadcrumb path (`src / routes / orders.ts`) not a raw path. It is the same overlay as `Ctrl-K` with a different prefix; `Ctrl-O` opens in Files mode, `Ctrl-K` then `>` command mode, `@` symbols, `#` text.

### 10.2 States
- **Normal / Insert / Visual / Visual line / Command**: mode pill text and glyph change; cursor block / bar / underline / wide block; mode colour per the brief (`#93a6ff`, `#74e6c0`, `#ffb987`, `#ff91b4`, `#ffdb8a`); on every change the label rolls over in 120 ms and the live region says "Insert mode".
- **Empty ("Nothing open"):** all tabs closed: centred object: Title "Nothing open", Body "Open a file to start.", actions "Go to file" (`Ctrl-O`, primary), "Browse folder" (`-`), with `~` filler lines faint behind.
- **Terminal working:** header shows a mint dot while a command is running; "Running" Caption.
- **Terminal closed:** buffer takes full width; the rail terminal icon carries a `Ctrl-J` tooltip.
- **Error:** `:q` with unsaved gives `E37: No write since last change (add ! to override)` in the message zone, coral text, persistent until Esc. Failed save: toast "Couldn't save orders.ts. The file is read-only." with "Save as…".
- **Light:** editor card `#fcfaff` raised on lavender; terminal stays plum; mode colours deepen with cream ink.
- **Needs you:** if an agent is waiting while you edit, the top bar project chip shows the apricot state dot and the dock left zone adds a segment "builder waiting · g n". Never a modal.

### 10.3 Keyboard and focus order
Focus order: rail > sidebar segmented > tree/netrw rows > tab strip (roving; `Ctrl-Tab` / `gt` / `gT` cycle tabs) > buffer (Vim owns keys; `Esc` returns to Normal; `Tab` in Insert inserts spaces; to leave the buffer by keyboard, `Ctrl-W h/l` to sidebar/terminal, or `F6`) > splitter > terminal header buttons > terminal. Kept: `Ctrl-O` picker, `Ctrl-J` run selection / toggle terminal, `-` netrw, `:` command, `Alt-H` home, `i a o` insert, `v V` visual, `Shift-Y` / `Shift-P`, `:help` opens the `?` sheet on the Editor group. Leader: `Space`. New: `Space f` file, `Space t` terminal, `Space ?` sheet.

How the direction shows: one accent (the mode), used for only what Vim says matters; filler `~` lines instead of a void; hairline splitter; elevation by lightness not glow; chords visible in the dock.

---

## 11. Keyboard layer: `?` sheet and `Ctrl-K` palette (one command list)

### 11.1 The shared command registry
A single list drives the `?` sheet, the palette, the dock hints, and tooltips. Each command: `id`, label (sentence case), group, `where` (a list of contexts in which it is available: `global`, `home`, `sessions`, `chat`, `kanban`, `agents`, `editor`, `databases`, `drawer`, `ask`), keys (display chord(s)), keyword aliases, `run`, and `enabled(ctx)` with a `disabledReason` string. Example rows:

| Label | Keys | Where |
|---|---|---|
| Open palette | `Ctrl-K` | global |
| Show keyboard help | `?` | global |
| Go home | `Alt-H` | project windows |
| Go to chat / agents / Kanban | `g c` / `g a` / `g k` | sessions |
| Go to what needs you | `g n` | project windows |
| Search projects | `/` | home |
| New project | `n` | home |
| Move project to shelf | `m` | home (card focused) |
| New chat | `Ctrl-N` | sessions |
| Write to Claude | `i` | chat |
| Send message | `Ctrl-Enter` | chat |
| Allow once / Always for this project / Deny | `y` / `a` / `n` | ask |
| Approve plan | `p` | chat plan card |
| Stop the run | `Esc` (composer) or Stop button | chat streaming |
| Open card | `Enter` | kanban |
| Move card to Ready / back to Inbox | `]` / `[` | kanban |
| Accept and merge | `Ctrl-Enter` | drawer (review) |
| Send back | `r` | drawer (review) |
| New agent | `n` | agents |
| Switch brain on or off for an agent | `Space` | agents (row) |
| Open file | `Ctrl-O` | editor |
| Toggle terminal / Run selection in terminal | `Ctrl-J` | editor |
| Open folder as list (netrw) | `-` | editor |
| Command line | `:` | editor |
| Run query | `Ctrl-Enter` | databases |
| Export results | `Ctrl-Shift-E` | databases |
| Zoom in / out / reset | `Ctrl-+` / `Ctrl--` / `Ctrl-0` | global |
| Switch theme | `t` | non-editor |
| Open settings | `Ctrl-,` | global |
| Copy MCP command | no chord | settings (palette only) |

Palette-only commands (no chord): Copy MCP command, New MCP token, Sign in with Claude, Show project path, Remove project, Open project folder.

### 11.2 `?` sheet
- Opens with `?` (when no text field has focus) or from the palette; `Esc` or `?` again closes and returns focus to the previous focus.
- Overlay dialog 960 x 640 centred, overlay step, `role="dialog"` with `aria-label="Keyboard shortcuts"`.
- Header 56: Title "Keyboard" + search field "Find a shortcut" (autofocus, filters live across groups) + a context chip showing where you are ("Chat in Atlas API").
- Body: 3 columns of groups; the **current context's group is first and is expanded and labelled "Here"** with a 2 px `--text` left rule (not accent). Remaining groups follow: Everywhere, Home, Chat and asks, Kanban and drawer, Agents, Editor and Vim, Databases. Each row: label (Body) left, chord(s) right as kbd chips; sequences ("g c") are two chips with a thin "then" gap, no plus signs. 36 rows visible without scroll at 1440 x 900 (group order brings the most-used to the top: serial position).
- Footer 40: left Caption "Chords with g wait 1.2 s", right "Open the palette" `Ctrl-K`.
- Empty search: "No shortcut matches "xyz". Try the palette to find commands by name." with a link that opens the palette with the same query.

### 11.3 `Ctrl-K` palette
- Overlay 640 wide, top at 18% of the viewport (162 px), radius 20, input 56 (Title-size 20 text), the query prefixes: none (everything), `>` commands only, `@` project and files in the project, `#` text search, `/` projects. A single mode chip shows the current scope ("Everything").
- Results list max 8 rows visible (56 each at 40, 8 x 40 = 320 height), grouped: Here (commands for this context first), Go to (screens and projects), Files, Commands elsewhere (shown disabled with the reason: "Open a project first"). Each row: glyph 16, label with matched characters underlined (not colour only), group Caption, chord right as kbd. Active row: `--raised-hover` and 2 px `--text` left rule; `↑ ↓` move, `Enter` run, `Tab` completes the highlighted label, `Ctrl-Enter` "run in background" is not specified (out of scope).
- Footer 32: "↑↓ move · Enter run · Esc close · ? shortcuts".
- Empty (no query): shows "Recent" (last 5 commands) then "Here". No-result: "Nothing matches "xyz". Try fewer words." Error from a command: the palette closes and a toast reports it.
- Focus: input autofocused; Tab cycles input and rows with a focus trap; Esc closes, returns focus to the opener. Reduced motion: appear instantly.
- Light: white overlay with soft shadow, row hover lavender.

---

## 12. Settings dialog (gear)

**The one question:** "Is Claude signed in, how much can it spend, and what else may connect to Urus?"

### 12.1 Layout
Dialog, 640 wide, max 760 tall, overlay step radius 20, opens centered at 300 ms, focus lands on the first segmented control, Esc closes and returns focus to the gear. Header 56: Title "Settings" + close `×`. Body scrolls inside the dialog (header and footer fixed). Footer 64: "Saved automatically" Caption left (autosave; no Save/Cancel pair, Jakob + Tesler) and primary-weight "Done" button right (`Esc`/`Ctrl-Enter`).

Three sections separated by hairlines (Heading 14 + Dense `--text-2` helper under):
1. **Claude sign-in.** Segmented control (house): "Claude Code login" | "API key". Under it, a state line with dot: "Signed in with Claude Code login (personal use)" (mint dot) / "Not signed in" (coral dot, glyph). Claude Code login panel: "Uses the account you signed in with in a terminal. Urus never reads or stores it." + quiet "How to sign in" (reveals "Run `claude` in a terminal, then `/login`." with a Copy chip). API key panel: password-style field "API key" with show/hide toggle, `autocomplete="off"`, paste allowed (H42), placeholder `sk-ant-…`, Dense "Stored encrypted on this computer and given only to Claude." Validate on blur: "That key looks too short." / "Key saved. Checked just now."
2. **Budgets.** Two number fields: "Per chat" ($5) and "Per day, all projects" ($25), `inputmode="decimal"`, `$` prefix, steppers; helper: "A chat stops when it has spent this much." Below, "Warn me at" chip radio (50%, 80%, 100%). Live read-only line "Spent today $2.24" with the 48 x 3 meter.
3. **Other apps (MCP).**
   - Row: switch "Let other apps see and act on what you edit" (house switch, label left, helper Dense "Claude Code and other apps can read your open projects through a local server. It only listens on this computer.").
   - When on: row "Port" number field 120 (`min 1024`, `max 65535`, validated on blur: "Pick a port between 1024 and 65535.", conflict error "Port 7421 is in use. Pick another.") + status dot "Listening on 127.0.0.1" (mint).
   - **Command block** (raised inset, radius 10, mono 12/18, wraps, 3 lines, `Copy` button inside top right with `Ctrl-Shift-C` kbd): `claude mcp add --transport http urus http://127.0.0.1:{port}/mcp --header "Authorization: Bearer {token}"`. The token is masked as `••••••••••` in the display and the real value is copied; "Reveal" toggles. Copy gives the toast "Copied the command. Paste it in a terminal." and the button label changes to "Copied" for 2 s.
   - Row: "Token" Dense "Created 3 Dec, last used 14:12 by Claude Code" + quiet **New token** (confirm popover: "Old token stops working at once. Apps using it must be reconnected." with "Create new token" primary-weight and Cancel).
   - Off state: the port, command, token rows are replaced by a Dense sentence: "Switch this on to get a command you can paste into Claude Code."

### 12.2 States
- **Signed out:** section 1 expanded, state line coral; header gets the apricot banner? No (one accent): the state dot is coral, the primary stays "Done".
- **Error (MCP start fails):** inline under the switch: "Couldn't start the local server. Port 7421 may be in use. Choose another port." with the field focused.
- **Loading:** the token and command rows show skeleton lines.
- **Light:** white overlay; command block `--surface`.
- Focus order: close > segmented > API key field (if shown) > show/hide > per-chat budget > per-day budget > warn chips > MCP switch > port > Copy > Reveal > New token > Done.

---

## 13. Kit screen (house controls)

**The one question:** "What are the parts, and do they all behave the same?"

Layout: a two-column sheet on `--canvas`, 24 gutter, each component in a hairline-separated row: left Heading name + Dense usage line, right the live component with its states in a row (default, hover, focus, active, disabled, error where applicable). Dark and light preview toggles per row are unnecessary (global switch applies). 13 components:

1. **Popover select** (house, replaces `<select>`): trigger button 32 (label + chevron), popover overlay 280, rows 32, check on current, type-ahead, Arrow/Enter/Esc, `aria-haspopup="listbox"`.
2. **Segmented control**: 2 to 4 options, 32 tall, selected = `--raised` + hairline-strong + `--text` (not accent); arrows move; used for Tree/Netrw, theme, sign-in, "Start with".
3. **Switch**: 36 x 20 track, thumb 16; on = mint track (state colour) + check glyph in the thumb, off = hairline track + dash; label always left; `Space`. (Mint is the "on/ok" colour, consistent with 1.2.)
4. **Chip radio**: 28 tall, radius 14, selected = hairline-strong + `--raised` + check glyph; roving focus; used for shelf and warn-at.
5. **Tooltip**: overlay Dense, 500 ms delay, includes a chord kbd, `role="tooltip"`, never the only place for critical info (H45).
6. **Toast** (bottom-centre above the dock, overlay, 360 wide, 4 s, hover pauses, one at a time, queue max 3): text says where things went ("Moved Dotfiles to Now"), action "Undo" (keyboard `Ctrl-Z` while visible), close. Error toasts stay until dismissed. Mirrored to the polite region.
7. **Dialog**: 520 default, overlay, focus trap, Title + Body + footer with one primary-weight button (destructive confirm: coral-outlined button labelled with the verb, "Remove project", never "OK").
8. **Drawer**: 480 to 520, as in 7.
9. **Kbd chip**: 20 tall (24 in dock), radius 6, mono 12, 1 px hairline-strong, `--raised`; sequences render as separate chips; modifier words spelled `Ctrl`, `Alt`, `Shift` (never symbols), never wraps (`white-space: nowrap`).
10. **Avatar**: the four faces in sizes 20/24/32/48/72 × states (idle, working, waiting, done, failed) in a grid, plus "ghost" (proposed).
11. **Status dot**: 10 px dot + glyph set (idle, working, waiting, done, failed), plus a 6 px dirty dot.
12. **Cost pill**: `$0.84` in Dense tabular with a tiny coin glyph, and "of $5" with the 48 x 3 meter in three states (ok, 80%, limit).
13. **Empty state**: 72 px avatar or glyph, Title, Body (max 2 lines), one primary, one quiet link; shown in three variants (list, board, data).
Also on Kit: **proof pill**, **model chip** (sonnet / opus / haiku), **tool chip**, **nested-cell chip** (`{US: 3, +1}`, `[5 items]`), **sparkline**, **skeleton**.

Rules shown at the bottom: "One filled button per view", "Chords are always visible", "No native selects".

Keyboard: each demo is focusable; the Kit screen is documentation, not part of the navigation (reachable via the Screens switcher and the palette "Open kit").

---

## 14. Dark and light, per screen (summary)

| Screen | Dark | Light |
|---|---|---|
| Home | canvas `#0a0b1a`, briefing on surface, cards raised | lavender canvas, white cards, hairline only, apricot deepened |
| Chat | stream on canvas, objects raised | stream on lavender, objects white |
| Kanban | strips on surface, cards raised | strips lavender-tinted, cards white |
| Agents | floor band surface, desks raised | floor band white-tinted `#f6f3fd`, desks white |
| Drawer | overlay `rgba(30,35,82,.88)` | white 92% overlay |
| Databases | grid raised | grid white |
| Editor | code card `#0f1229`-based, terminal ink | code card `#fcfaff`, terminal plum |
| `?` / palette / settings | overlay | white overlay |
Contrast: every pair checked at AA (4.5 for text, 3 for UI) in both themes with a script before delivery; any failure is fixed in the token, not per screen.

---

## 15. Accessibility, motion, performance floor (applies to everything)

- Every interactive element has default, hover, focus-visible, active, disabled states (H18); async ones also loading.
- Esc closes the top-most overlay and returns focus to the opener, every time (drawer, palette, `?`, dialogs, popovers, nested chip popover).
- Modals trap Tab; non-modal popovers close on outside click and Esc.
- Landmarks and roles: `tablist`, `tab`, `listbox`, `dialog`, `grid` for the result grid, `tree` for schema, `status` only inside the one live region.
- `prefers-reduced-motion`: see 1.5.
- Skeletons are static (no shimmer), matched to final dimensions (H29).
- No hover-only critical information (H45): the chord and verb are visible on the controls.
- Targets: 24 minimum, 32 typical, 56 for Crew bar cells, 40 for Primary in dialogs (H39).
- Text spacing tolerance: containers use `min-height`, not fixed heights, for text (H10).

---

## 16. How Team B's direction shows up (checklist for review)

1. Exactly one filled/apricot control per screen at any moment, and it always means "your move".
2. Four-step elevation ladder, and nothing is boxed inside a box; hairlines separate everything else.
3. Five type levels, nothing else; numerals tabular.
4. Presence is a single object (avatar + dot + one-liner + timer + cost) reused in 11 places.
5. Chords are on screen (dock, buttons, palette, `?`), and `Ctrl-K` and `?` share one list.
6. No raw path, no native select, no 4-decimal cost on any surface; the path appears on hover on the project chip only.
7. No dead lower half: Home (shelves), Chat (centred invite plus composer), Agents (floor, molds, notes), Kanban (board plus Parked), Databases (paper grid), Editor (`~` lines).

## 17. Tokens that are New Patterns (not in the shipped styles)
- `--canvas / --surface / --raised / --overlay` ladder, `--raised-hover`, `--hair`, `--hair-strong`, `--focus`, `--term`.
- `--agent-builder / -reviewer / -scout / -brain` (dark and light pairs, 1.7).
- `--state-working / -waiting / -failed` (dark and light, 2.2).
- Accent split: `--accent` (apricot, needs-you and primary) separate from `--mode` (editor only). The gradient is retired from controls.
- Radii 6 / 10 / 14 / 20 and the spacing scale 4-32.

## 18. Open decisions for the UI designer (not blockers)
- Face details at 20 px: the visor, glasses and antenna may be dropped at 20 px if illegible; the hue and shape must remain.
- Floor line drawing on Agents: a 1 px hairline ellipse; if it reads as decoration, remove it.
- Measure the Home vertical fit with the real dataset and adjust card height by up to 8 px, never by removing the state line or the last-thing line.
- Stop affordance chord for an agent object is deliberately a button only; if a chord is wanted, propose one in the palette first.
