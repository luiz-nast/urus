# Urus round 3, Team A "The living studio": UX spec

Direction: characters and objects. The company of agents is the hero of the whole app. Agents are little people with a face, a colour, a lamp and a desk. Projects are objects on calm shelves. Calm Night stays the identity; warmth and tasteful motion come from the cast, not from decoration.

Heuristics (H#) and Laws of UX are cited where they drove a decision. Dimensions are CSS px at 1440 x 900. Copy is sentence case. There is no `docs/design.md` in this repo, so tokens are the round-2 `:root` names (`--apricot`, `--mint`, `--ink-*`, `--m-*`); anything new is listed in section 14 as a New Pattern for the UI designer to name and promote.

Sources read: `round-3/brief.md`, round-2 `index.html`/`NOTES.md`, team-c studio `NOTES.md`, and `.shots/before/*` (home, agents, kanban, card drawer, databases, editor+terminal, settings) plus `.shots/live/4a`, `4d`.

---

## 0. What the screenshots say, translated into rules

| Seen in today's build | Rule for this spec |
|---|---|
| "At their desks: Nobody is working." flat text strip | The strip becomes four desk tiles. Idle agents are always visible, never "nobody". Absence of work is a state with a face (section 2). |
| Agents are a table of molds with a letter in a blue square | Every agent has a character (shape + colour + expression). Letters in squares are gone everywhere. |
| Kanban and Agents fill 55% and leave black | Board and floor are height-filling. Home uses a two-up lower shelf row. Every empty column has an empty state with a character. |
| Raw temp paths, `$0.0000`, native selects, `Alt-H` wraps | Paths only on hover (project-relative otherwise). Costs `$0.00`, `<$0.01`. One composer pill + house popover. Kbd chips are `white-space: nowrap`. |
| Pink gradient used for nav, theme and primary | Gradient = the one primary action of a view (H1, Von Restorff). Nav and theme use neutral raised surfaces. Needs you = solid apricot, no gradient. |
| Databases: name and "connected" overlap, columns off-edge | Section 9. |

---

## 1. Cast and presence model

### 1.1 The cast

Four characters. Each is a rounded-square "head-and-shoulders" inline SVG (no photos, no network): a body colour, two eyes, a mouth, and one prop that makes the silhouette unique so colour is never the only cue (H16).

| Character | Mold | Model | Colour (dark / light) | Prop | Personality in motion |
|---|---|---|---|---|---|
| the brain | orchestrator | the session model | lilac `#c9a7ff` / `#7a55d6` | tiny antenna with a bulb, round glasses | Slow, deliberate. Antenna bulb pulses once per tool call it makes. |
| builder | `builder` | sonnet | sky `#7cc7ff` / `#1f78b8` | hard hat | Typing nod, 2 Hz tiny bob while editing. |
| reviewer | `reviewer` | opus | sage `#b5e48c` / `#4a7a1e` | square spectacles + pencil behind ear | Slow scan: eyes move left to right over a page while working. |
| scout | `scout` | haiku | rose `#ff9ec7` / `#b8346f` | long ears (listening) + small magnifier | Quick head tilts, eyes dart. |

A user-made agent (New agent) picks one of 8 faces (same body, different prop) and one of 8 colours from the same set plus 4 more; the form shows it live. Default face is chosen by tool set (writes files = hat, read-only = spectacles).

"You" is not a character. Your messages stay as bubbles with no avatar.

Sizes: 20 (inline in text), 28 (card, list row), 40 (presence strip, Home briefing), 56 (Agents desk), 96 (Agents floor hero), 120 (empty Chat).

### 1.2 Agent states and their signals

A state is expressed by five channels at once, so no single channel carries it (H16): body ring, lamp, face, motion, and a text label. The text label is mandatory everywhere a character appears at 28 px or larger.

| State | Meaning | Ring (3 px) | Lamp (above the desk / halo behind the head) | Face | Motion | Text label | Live data |
|---|---|---|---|---|---|---|---|
| Idle | On duty, nothing to do | none | off, desk lamp dim, `opacity .35` | eyes open, small smile | "Breathing": body `scale 1 to 1.02`, 4.5 s ease-in-out, with one slow blink every 7 s | "Idle" (or "Last: finished C-7, 4 min ago") | none |
| Off duty | Mold switched off for the brain (switch "Brain may use" off) | dashed, `--line` | lamp covered, desk has a cloth | eyes closed | none | "Brain can't use this one" | none |
| Starting | Run accepted, not yet streaming | pulsing, own colour | lamp warms up: glow ramps 0 to 100% in 600 ms | eyes wide | lean forward | "Starting" | none |
| Working | Streaming / running a tool | solid, own colour | lamp ON: soft glow in the agent's colour, radius 14 px, `opacity` pulse 3 s | eyes look down, mouth neutral, prop in action | the prop animation above | live one-liner in present tense ("Editing src/routes/orders.ts") | timer `2:14`, cost `$0.31`, card id link `C-3` |
| Waiting for you | Blocked on a decision: permission, plan, proposed agent, review | solid apricot `--apricot`, no glow | lamp OFF (the lamp is for work; waiting is a different warmth) | raised eyebrows, one hand up (a small "!" bubble) | bubble bobs 1 px, once every 5 s | "Waiting for you: wants to run `git rm`" (never truncated, wraps to 2 lines) | key hint chip: `y` / `n`, or "Open" |
| Done | Finished a card with proof | solid mint `--mint` for 2.4 s | lamp stays on 1 s then fades | smile, eyes closed in a grin, small sparkle | one hop (translateY -4 px, 240 ms), then settles into Idle | "Finished C-7" | cost final |
| Failed / stopped | Run errored, was stopped, or hit budget | solid coral `--err` | lamp flickers twice, then off | worried brows, small sweat drop | one head-shake (6 px, 320 ms) | "Stopped: budget of $2.00 reached" or the error in plain words | cost so far |

State priority when more than one applies: Waiting for you > Failed > Working > Starting > Done > Idle > Off duty. The brain can be Working and have an ask pending for a different agent; the ring always shows the highest priority, the label shows that one, and a second line "also running C-3" shows the other.

Lamp is the single ambient motion in the whole app (design-better H33: one thing breathes). Everything else is event-driven (hop, shake, accept). The mode pill in the Editor keeps its own heartbeat, but only in Editor and Databases, so the two never compete on a screen.

Reduced motion (H36): glow becomes a static halo at 60%, breathing and bobs are removed, hop and shake become a 150 ms opacity flash of the ring, the lamp warm-up is instant. Rings, faces and labels still change, so no information is lost.

Colour contrast: ring and halo colours are decoration; the label text carries AA (text on `--ink-2` at 4.5:1, apricot waiting label uses `--apricot` on ink which is 9:1 in dark, `#8a3a10` on cream in light).

### 1.3 Where presence appears

The same face, ring and label are reused everywhere so it is learned once (Law of Similarity).

| Place | Size | What it shows |
|---|---|---|
| Top bar project chip (project window) | 20 x up to 3 overlapping | Faces of agents not idle, with a ring each. Idle project: only the project dot. A dot count `+2`. Hover: one-line per agent. |
| Home book card | 20 x up to 3 | Faces of agents working or waiting on that project; apricot dot badge if any waits. |
| Home briefing "Running now" / "Needs you" | 40 | The agent that is running or asking. |
| Presence strip, every Sessions sub-tab except Agents | 40 | Four desk tiles. Section 5. |
| Chat messages | 28 | Author of each assistant message and tool group. |
| Chat running-agent object, plan card, permission ask | 40 | The agent concerned. |
| Kanban card | 24 | Assigned agent, ring = its state if it is on this card. |
| Card drawer header | 40 | Assigned agent with state and one-liner. |
| Agents floor | 96 | Section 7. |
| Status bar (project window) | 16 + text | "builder working C-3 2:14 $0.31", cycles through agents every 4 s only if more than one, hover pauses. |
| Toasts, palette results, `?` | 20 | Agent in the sentence. |

Window title and taskbar text: `(2) Atlas API` where `(n)` is Needs-you count. A working window prefixes `...`. This is what the OS shows for a window you are not looking at.

---

## 2. App shell (all screens)

**The one question:** "Where am I, and is anything asking for me?"

### 2.1 Regions at 1440 x 900

- Window margin 12 on all sides. App canvas = 1416 x 876 content inside the frame.
- Top bar: height 52, sits on the page background, not in a card (removes the heavy "two nested boxes" look).
- Content card: starts y 64, radius 18, `elev-1`. Height fills to the status bar.
- Status bar: height 32 at y 856 (inside margin), 13 px text, always one line, items separated by 16 px.
- Command and message line: 24 px, only in Editor and Databases (Vim lines). In all other views the status bar is 32 and nothing else appears below it, so views gain 24 px. The Editor reserves it so there is no layout shift when you press `:`.
- Messages that are not Vim commands (saved, moved, copied) are toasts, not the command line. Toasts sit bottom-center, 16 px above the status bar, max 440 wide, 4 s, hover pauses, and always say where things went: "Moved C-7 to Done. Merged into main." (Peek toast has a View button).

### 2.2 Top bar contents, left to right

1. Brand: car mark 22 px + "Urus" (16/600). Click goes Home.
2. In a project window only: Home button "Home" with kbd `Alt H` (nowrap, chip has `min-width` so it never wraps) and project chip (spine-colour dot, name, up to 3 presence faces).
3. View tabs, one segmented control, 3 items (Miller): Home window: Projects, Editor, Databases. Project window: Sessions, Editor, Databases. Active = raised surface `--ink-3` with a 2 px underline in `--text`. Not a gradient (accent means one thing).
4. Right side: a search pill 220 x 32, "Search or run a command" + `Ctrl K` chip, opens the palette. Settings gear 32 x 32 (opens Settings). Theme toggle 32 x 32 icon button (sun/moon, `aria-pressed`), replacing the two-pill Dark/Light.
5. The 3 px project-colour line at the top edge of the project window is removed. The project colour lives only in the chip dot and the book spine.

### 2.3 Status bar per view

| View | Left | Right |
|---|---|---|
| Home | "7 projects · 2 working · 3 need you" | "Today $1.74" · `?` Shortcuts |
| Sessions (Chat, Agents, Kanban) | presence line (1.3) | "Spent $0.29 of $1.00" with a 48 px meter · "Claude Code login" with shield icon · `?` |
| Editor | mode pill, breadcrumb `src / routes / orders.ts` (full path as `title` and in a hover card), dirty dot | `Ln 11, Col 1` · `UTF-8` · `LF` · `TypeScript` |
| Databases | mode pill (SQL editor is Vim too), connection name + engine chip, "5 rows · 18 ms" | `Ctrl Enter` run · `?` |
| Kit, `?`, Palette, Settings | unchanged from the view beneath | unchanged |

The status bar never shows the editor's file while in Databases (fixed).

### 2.4 Presence of the Needs you count

Needs you is the only apricot solid in the chrome. Whenever count > 0, the project chip, the top-bar Sessions tab and the status bar each show an apricot dot with the number, so the eye finds it first (Von Restorff, Selective Attention). Count includes cards in Needs you plus non-card asks.

### 2.5 Keyboard and focus order (shell)

Tab order: skip link "Skip to content" (visible on focus) > Brand > Home (project windows) > project chip > view tabs (roving, arrows move, one tab stop) > search pill > gear > theme > content > status bar items (links only).

Global keys: `Ctrl K` palette, `?` sheet (not in Vim Normal, see 12), `F1` sheet everywhere, `Alt H` Home, `g c`, `g a`, `g k` Sessions sub-tabs (not in text inputs), `Ctrl +`, `Ctrl -`, `Ctrl 0` zoom, `Esc` closes the topmost overlay and returns focus to what opened it.

States: tabs have hover, focus-visible (2 px `--focus` ring, 3:1), pressed, disabled. Gear and theme have a tooltip with the key.

One polite live region (`#live`) in the shell announces: Needs you count changes, agent state changes (one sentence each, debounced 800 ms), toasts. Nothing else is `aria-live`.

---

## 3. Home (Projects)

**The one question:** "What needs me, what is running, what did it cost, and where did I stop?" (Monday-morning briefing)

### 3.1 Layout

Content card is transparent here (no outer card, shelves sit on the page), so the page breathes.

1. Header row, y 64, height 56: H1 "Good morning" (24/600) + line "7 projects. 2 working, 3 waiting for you." (14/secondary). Right: search 280 x 36 with `/` chip, "New shelf" secondary, "New project" primary (the only gradient on screen) with `n`.
2. Briefing card, y 128, height 216, full width 1392, `elev-1`, three columns separated by 1 px lines:
   - Needs you (width 520): header with apricot count. Up to 3 rows, each 56 high: 28 face, bold project name, sentence that wraps to two lines (never truncated; the whole ask is the point), right a button "Open" (secondary) and a kbd `1`/`2`/`3`. Footer link "See all 3 on the board". Row text examples below.
   - Running now (width 520): up to 3 rows with 28 face, project, present-tense one-liner (wraps to 2 lines), timer `2:14`, cost `$0.84`, "Watch" (secondary).
   - Today (width 352): "Spent today $1.74" (24/600, tabular), "of $15.00 in budgets" hint, a 7-day sparkline (96 x 28, mint, last bar apricot if over 80% of budget), and below it "This week $9.20 · Atlas API $4.10, Billing portal $3.30, other $1.80" as three chips. Question answered in one look.
   - Empty halves keep their shape: Needs you empty shows the lamp-off desk and "Nothing waits for you. Nice." with a mint check; Running empty shows the cast asleep at their desks: "All quiet. Ask the brain for a plan in any project."
3. "The company" strip, y 352, height 56: a row of 4 faces (brain, builder, reviewer, scout) with the aggregated state ("builder working in Atlas API", "reviewer idle"). It is the home-level presence strip; same tiles as 5.2 but compact (height 56). Clicking a face opens that agent's project.
4. Shelf "Now", y 424: header row 32 (chevron, "Now" 16/600, "3 projects", "Default" chip, `...` menu). Cards row: 4 slots of 336 x 148 with 16 gap: 3 books + a ghost "New project here" slot (dashed, appears only in the default shelf). Plank: a 2 px line `--line-strong` plus a 10 px soft shadow beneath, full width. Not a bar.
5. Lower row, y 628, two shelves side by side (each 688 wide): "Side quests" (2 books) and "Someday" (2 books). Each shows header, 2 books at 336 x 148, plank. Ends at y 840. Status bar starts at 856.

Total used about 840 of 856: no void. If any shelf is collapsed (`z`), its books become a row of spines 40 x 96 with the name rotated; the space left is taken by the briefing growing to a 4th Needs you row, never left empty.

### 3.2 The book (project card, 336 x 148)

An object with personality. Left 72 px: an emblem (inline SVG, 56 px) on the spine colour. Each project has a default emblem chosen at creation and changeable via the card menu `...`:

| Project | Object | Spine |
|---|---|---|
| Atlas API | atlas / globe | apricot |
| Billing portal | receipt roll | butter |
| Data warehouse | storage crate | periwinkle |
| Dotfiles | dotted folder | rose |
| Recipe box | recipe box | mint |
| Pixel garden | plant pot | sky |
| HN digest | folded newspaper | lilac |

Body right: name (16/600), then "where I left off" one line, 13 px secondary, max 1 line with ellipsis and full text in `title` ("builder finished C-7, tests passed"), then a state row 28 high with chips, then a quiet footer "Opened 25 min ago".
State chips (one per truth, left to right, max 3 plus `+n`): "2 for you" (apricot solid, bell icon), "1 working" (own colour dot + face 20 x up to 3), "2 to review" (mint outline, check icon), "Idle" (no chip, only footer). Colour is never alone: each chip has icon and words.

Hover: book lifts `translateY -3 px`, shadow grows (150 ms ease-out), plank shadow tightens. Focus-visible: 2 px ring. Press: settles back 1 px. Selected for keyboard move (`m`): ring + "Move to..." menu.

A book that waits on you has a warm 1 px apricot border and the face with the "!" bubble in the corner. A running book has its agent's lamp glow on the spine only (not the whole card).

### 3.3 States

- Loading (first paint): 7 skeleton books with shape-matching spines (H29), briefing skeleton.
- Empty (no projects): the shelf area shows one large book outline with the brain at its desk, "Start your first project", primary "New project", secondary "Open an existing folder". Briefing is hidden (nothing to brief).
- Error (projects folder unreadable): banner in place of the briefing: "Urus can't read your projects folder. Check that it exists, then try again." Retry, "Choose folder". Never shows the path unless the user hovers "Show path".
- Light theme: books use the same emblems on pastel spines (`--spine-*` light set), planks `#d9cff3`, briefing frosted `#fefcff` 72%. Apricot chips become deep `#b8481a` text on `#ffe6d6`.

### 3.4 Copy (real)

- Needs you rows: "Atlas API: Builder wants to run `git rm -r src/routes/v0`. Allow it?" · "Billing portal: Builder wants to run `npm install nodemailer`." · "Data warehouse: The brain made a plan of 3 cards. Approve it?"
- Running: "Atlas API: builder is moving auth middleware to the new session store. Editing src/auth/session.ts" · "Billing portal: builder is writing proration for mid-cycle upgrades."
- Shelf menu: Rename shelf, Move up, Move down, Collapse, Make default, Delete shelf (confirm dialog, books move to Now).
- Book menu: Open, Open in new window, Move to..., Change object, Rename, Remove from Urus (files stay on disk).

### 3.5 New project dialog (centered, 520 wide)

Fields: Name, "It will live in `~/urus-projects/atlas-api-2`" live line (slug), source chips radio "Blank / From a git address / Existing folder", shelf select (house popover, default "Now"), object picker row (7 emblems). Primary "Create project". Duplicate name: "A project named Atlas API already exists. Pick another name." inline on blur (H26). On create: the new book slides onto the shelf (240 ms) and the window opens with the brain offering "Want me to write the brief?".

### 3.6 Keyboard and focus order

`/` search, `n` new project, `Ctrl K` palette, `h j k l` move among books (roving tabindex on the book grid, one tab stop), `Enter` open, `Shift Enter` open in new window, `m` move menu, `[` `]` previous/next shelf, `z` collapse, `R` rename shelf, `1` `2` `3` open the numbered Needs you row, `Esc` clears search.
Tab order: skip link > top bar > search > New shelf > New project > Needs you rows (Open buttons) > Running rows (Watch) > company faces > shelf header of Now > Now books (one stop) > Side quests header > its books > Someday.
Drag and drop is kept; every drag has a keyboard route (`m`) (H46). Moves show a toast with Undo: "Moved Dotfiles to Now. Undo".

---

## 4. Project window: the lobby (shared frame for Sessions)

Sessions sub-header, y 64, height 48, inside the content card: left sub-tabs Chat, Agents, Kanban (with `g c`, `g a`, `g k` as faint kbd on hover only, not permanently, to cut noise). Kanban shows the Needs you count badge. Right: spend pill "$0.29 of $1.00" (meter 48 px) and a ghost "Settings" link is gone (gear is global). Cost: always 2 decimals, below one cent `<$0.01`, and the over-budget state turns the meter apricot at 80% and coral at 100% with the words "Budget reached".

Below: presence strip (section 5) on Chat and Kanban. On Agents the floor replaces it.

---

## 5. Presence strip ("At their desks")

**The one question:** "Who is here and what are they doing right now?"

### 5.1 Layout

Height 72, full width of the content card, margin 12 around, `elev-1` surface slightly warmer than the card, radius 14. Four desk tiles in equal columns (each about 330 wide, 8 gap) in this order: the brain, builder, reviewer, scout. Optional fifth, sixth for user-made agents; beyond 5 tiles it scrolls horizontally with arrows (rare).

### 5.2 Desk tile

A tile is a mini desk: a rounded 2 px "desk line" along the bottom, a small lamp drawn on the desk to the right of the avatar (this is the lamp from 1.2).
Content: 40 face, name (14/600), state label line (13), right side timer + cost for Working (tabular), or key chips for Waiting (`y` `n`), or "Idle" muted. Waiting tile adds apricot ring and a 1-line action: "Allow once" small button (not primary), so a quick ask can be answered without leaving the screen.
Hover: tile lifts 1 px, shows tooltip with the full one-liner. Click or Enter: on Chat/Kanban opens Peek (below); on Agents focuses that desk.

### 5.3 Peek (popover below the tile, 360 wide)

Live tail: last 6 tool lines ("Read src/routes/orders.ts", "Edit src/routes/orders.ts (+12 -3)", "Ran npm test, 14 passed"), the card link, timer, cost, buttons "Stop" (secondary, coral text on hover) and "Open card". `Esc` closes. This is a Peek, not a modal: it does not trap focus beyond Esc.

### 5.4 States

- All idle: tiles in Idle (breathing). A single line under the strip is not needed; the tiles are the message. Hover on the brain: "Ask the brain for a plan: press `i`."
- Error: a failed agent's tile shows coral ring, "Stopped: budget of $2.00 reached", buttons "Raise budget" and "Dismiss".
- Light: lamp glow becomes a coloured rim (no real glow on a light surface): 2 px ring in the deep agent colour plus a 10% tinted fill.

Keyboard: the strip is one tab stop (roving), arrows move between tiles, `Enter` peeks, `s` (when a Working tile is focused) stops after a confirm toast "Stop builder? Press s again". Order in page: after sub-tabs, before the content.

---

## 6. Chat

**The one question:** "What is the team doing for me, and what do they need from me?"

### 6.1 Layout at 1440

Below strip (y 188). Left column Chats, 272 wide, with a "+" new chat (`n`) and rows 56 high: title (1 line), state badge (with the agent face 20), time. Right: conversation column. Messages max-width 720, centered in the column (H8), composer docked to the bottom with 24 padding.

Composer: one container 720 x 96. Textarea (2 lines grows to 8). Below the textarea a row: left, the config pill "Haiku · Low · Plan first" (one button, chevron) that opens a house popover with three groups (model segmented control, effort segmented control, permission mode radio list with one-line explanations); right, "Send" (primary, `Ctrl Enter`) which becomes "Stop" (secondary with square icon, `Esc`) while streaming (H49). Under the composer, one hint line (12 px): "`i` to write · `Shift Enter` new line · `Esc` leave the box". Only keys that apply now (state-aware): if an ask is pending, hint shows `y` `a` `n` instead.
The line "Replies run on: Claude Code login (personal use)" moves to the status bar (shield). The "Project folder: C:\..." line is removed.

### 6.2 Empty state (invites, H31)

Centered column, vertically centered in the free area (y 228 to 700):
- Brain character 120 px at a desk with the lamp on low, idle breathing.
- H2 "What should the team work on?" (24/600).
- One line "Describe it like you would to a colleague. The brain plans, you approve, the team builds." (14/secondary, max 52ch).
- Four starter chips (2 x 2 grid, each 340 x 64): face of who takes it + title + sub line. "Plan a feature" (brain: "Break it into cards you can approve"), "Find where something lives" (scout: "Paths and line numbers"), "Review my last change" (reviewer: "Bugs, missing tests, style"), "Fix a failing test" (builder: "Reads the failure, edits, re-runs").
- Click or `1` to `4` (when composer is empty and not focused) fills the composer with a starter sentence and focuses it, it does not send (reversible, H21).
- Below, composer. Total filled area: the empty state fills the column; no black void.

### 6.3 Active conversation: objects in the stream

Each assistant block has the author face (28) at the left gutter and the name only when the author changes.

- User message: right-aligned bubble `--ink-3`, 720 max, no avatar.
- Streaming reply: text types in with no animation other than the text itself; a 6 px mint caret blinks only while streaming; brain face is Working. A "Stop" is the primary control position in composer. Tool calls are grouped and collapsed to one line "Looked at 3 files" with chevron (progressive disclosure); expanded shows the tool name and a one-line result.
- Plan card (600 wide, `elev-2`, apricot top rule): header "Plan of 3 cards" + brain face. Each card is a row: checkbox (checked by default), id placeholder `new`, title, agent face + name, estimate "~$0.60". Footer: "Estimated total $1.90" (tabular), then the sentence "Nothing is written until you approve." and buttons "Approve 3 cards" (primary, `p`) and "Edit plan" (secondary, `e`). Unchecking updates the count live ("Approve 2 cards"); zero checked disables the primary with the hint "Select at least one card". Approving: the checked rows fly 120 ms into a mini Kanban chip in the sub-tab (badge on Kanban ticks up), toast "Plan approved. 2 cards are Ready, C-13 starts now. View on the board".
- Permission ask (inline, `elev-2`, apricot ring): agent face with the "!" bubble; title "Builder wants to run a command"; code block max 4 lines with the exact command, scrolls past that; buttons "Allow once" `y` (primary), "Always for this project" `a` (secondary), "Deny" `n` (text button), and a one-line field "Tell Claude why (optional)" appearing only after `n` or Deny is pressed (less up-front clutter). Hint under title "Always applies to this project only. You can undo it in Settings." Focus lands on "Allow once" when the ask appears only if the composer is not focused with text; otherwise it announces via live region and flashes the tile, so typing is never stolen (Flow).
- Running agent object (inline, `elev-1`): 40 face with lamp, name, live one-liner, timer, cost, buttons "Peek" and "Stop". The object ends in place when finished and is replaced by the review result in the same slot (no layout jump).
- Review result (inline): reviewer face (Done state), "Reviewed C-7: looks good, 2 small notes", a proof pill "Tests passed" (mint), notes as a 2-line list, buttons "Open card" and "Accept" (`Enter` when focused). Accept uses the same satisfying moment (section 8.4).
- Error (inline, coral rule): what / why / how to fix (H32): "Claude didn't answer. The network dropped 12 s in. Your message is kept." Buttons "Try again" (primary) and "Copy details". Rate limit: "Claude is busy. Trying again in 20 s" with countdown and "Stop". Auth: "You're signed out. Sign in again" opens Settings.

### 6.4 States summary

Empty, first load skeleton (3 message-shaped skeletons), streaming, needs you (permission, plan), stopped ("You stopped this. 2 files were already edited. Review on the board"), error, light theme. Light: composer `#fefcff`, user bubble `#ece5ff`, plan card apricot rule becomes deep `#b8481a`.

### 6.5 Keyboard and focus order

`i` focus composer (from anywhere on Chat), `Esc` leaves the composer (to the transcript), `Ctrl Enter` send, `Shift Enter` newline, `Esc` while streaming and composer not focused = Stop (needs a second `Esc` within 1 s to avoid accidents, toast hint), `y` `a` `n` answer the focused or only pending ask, `p` approve plan, `e` edit plan, `j` `k` move between ask objects, `[` `]` previous/next chat, `n` new chat (not inside the composer), `1` to `4` starters.
Tab order: sub-tabs > strip (one stop) > Chats list (one stop, arrows) > "+" > transcript objects in reading order (each ask, plan, running object is a tab stop with its buttons) > config pill > textarea > Send/Stop.

---

## 7. Agents: the studio floor

**The one question:** "Who can work, who is working, and what are they like?"

### 7.1 Layout

Replaces the strip, so presence is not duplicated.
- Floor card, y 120, height 372, full width 1392 (inside content card margin 12 → 1368), `elev-1`, with a gentle floor texture (a wood-tone gradient in the night palette, a 6 px baseboard line). A wall at the top 96 px with a window that shows the project colour as sky and the time of day (dark: night, light: dawn). Decor stays at 10% contrast and is not interactive.
- Five desk positions in one row: the brain's larger desk (width 360, with a whiteboard behind showing "C-3 C-4 C-13" as tiny cards) then builder, reviewer, scout (width 264 each), then a ghost "Room for more" desk (width 180, dashed, plant) that opens New agent. Sum 360 + 3 x 264 + 180 + gaps 4 x 12 = 1380, trimmed to 1368 by narrowing mold desks to 260.
- Each desk: character 96 px (the hero), nameplate "builder" (16/600), role line "Writes and edits code for one card" (13, 2 lines max), model chip, state label, and the live line + timer + cost + card id link for Working. Under the desk, a row of 3 tools chips (Read, Grep, Edit, `+3`).
- Moulds list, y 508: header "Moulds" + hint "Saved as files in .claude/agents. The brain can use the ones that are switched on." (the path text stays: it is a concept, not a user path) + "New agent" (secondary here, the page has no primary action). 4 rows 64 high: face 28, name, one-line description, model chip, tool chips, switch "Brain may use", edit icon. Rows align with the desks above (same order). Reaches y 800; ends inside the card. Total about 740 of 792: no void.
- Brain proposed a new agent: the desk row gets an extra ghost desk labelled "Proposed by the brain" (apricot ring, the face in a dotted outline, "Needs you") and a row above the moulds: card with the role description, "Add agent" (primary on this screen) and "Not now". It also appears in Kanban Needs you.

### 7.2 Desk states

All seven states from 1.2 appear at 96 px. Idle desks breathe; Working has the lamp glowing and the desk papers shift (2 px) with the typing; Waiting has a "!" bubble; Off duty has the cloth over the lamp and a switch-off note. Clicking a desk selects it and shows its Peek on the right as a 360 drawer-less popover (same as 5.3). Selecting scrolls the matching mould row into view and highlights it.

### 7.3 New agent (right drawer 480)

Fields: Name (a-z and dashes, validated on blur; "Use letters, numbers and dashes, like code-reviewer"), Description (what it does, one line), Model segmented control (haiku, sonnet, opus with a one-line "cheapest / balanced / strongest"), Tools chip checkboxes (Read, Grep, Glob, Edit, Write, Bash), Face and Colour pickers, "Brain may use" switch default on. Right side of the drawer: live preview of the desk (96 face + nameplate) and below it the file preview `.claude/agents/code-reviewer.md` in mono, collapsed by default. Primary "Create agent". Errors: duplicate name, no tools selected ("Pick at least one tool, or the agent can only talk"). Esc closes, focus returns to "New agent".

### 7.4 Empty and error

- Empty molds (never happens with 3 defaults, but after deleting): floor shows only the brain; moulds list shows "No agents yet. The brain can still work alone. Add one to split the work." with New agent.
- Error loading `.claude/agents`: floor stays, moulds list replaced by "Urus couldn't read the agents folder." and Retry.
- Light: floor uses `#efe7ff` with a peach baseboard and the lamp as a coloured rim.

### 7.5 Keyboard and focus order

`g a` here, `h l` or arrows move between desks, `Enter` peek, `e` edit mold, `Space` toggles Brain may use on the focused row, `n` new agent. Tab order: sub-tabs > desks (one stop, arrows) > New agent > mould rows (each: name link, switch, edit).

---

## 8. Kanban

**The one question:** "What is done, what is stuck, and what needs me?"

### 8.1 Layout

Below strip (y 188). Board height = fills to y 840 (about 652). Columns: Inbox, Ready, Doing, Needs you, Review, Done, in that order (the order of the pipeline), with Blocked and Failed in a docked "Parked" lane. Column header 44 (name, count, one action: Ready has "Run" `r`; Inbox has "+" `n`). Gap 10.
Widths in a 1368 area: Inbox 196, Ready 216, Doing 232, Needs you 268 (warm: apricot 1 px border and a 6% apricot tint, so it is the loudest column, Von Restorff), Review 232, Done 196 (total 1340 + 5 x 10 gaps = 1390, scale to fit by flex 0.9 / 1 / 1.1 / 1.25 / 1.1 / 0.9).
Parked lane: docked at the bottom, height 52 collapsed ("Parked 4: 2 blocked, 2 failed" with colour chips and a chevron), expanding up over the bottom of the board to 220 with the cards in two sub-columns Blocked and Failed, each card shows the reason in a coral/butter left rule and a "Try again" or "Unblock" button. Collapsed lane keeps columns at 600 high; expanded they scroll.

### 8.2 Card (min 92, grows)

Top line: id `C-7` (mono 12), origin ("from the brain" / "by you", 12 secondary). Title (14/600, max 3 lines). Then the agent row: face 24 (ring = state on this card), name, one-liner (Doing: live present tense; Review: "Finished, proof attached"). Bottom: proof pill ("Tests passed" mint with check, "No proof yet" neutral with x, "Tests failed" coral with x) and cost `$1.12` right, tabular. Doing cards also show timer `2:14`. Waiting-card (in Needs you): the whole card carries an apricot left rule 3 px.
Drag: only Inbox to Ready (humans); all other moves are Urus's. Keyboard route: `]` and `[` move the focused card (H46). Hover lifts 1 px.

Needs you column also holds non-card asks as the same card shape but a different head: bell icon + kind label "Plan approval", "Proposed agent", "Permission". Each has the asking face, the one-sentence ask (wraps, never truncated) and its direct action buttons: Plan: "Approve 3 cards" / "Open plan"; Proposed agent: "Add agent" / "Not now"; Permission: "Allow once" `y` / "Deny" `n`. Sorted oldest first (a queue, so older asks are not buried).

### 8.3 States

- Empty column (each has a character and a line): Inbox "Nothing queued. Press `n` to add a card." (scout asleep); Ready "No cards ready. Move one from Inbox with `]`." ; Doing "Everyone's idle. Press `r` to start the Ready cards." (builder at desk, lamp off); Needs you "Nothing waits for you." (mint check, lamp off, quiet, a small win); Review "Nothing to review yet." (reviewer idle); Done "Nothing done yet."
- Doing live: the card's agent has lamp glow; the Doing column header shows `1 working`.
- Error: the whole board failing to load: "The board didn't load. Your cards are safe on disk." Retry.
- Failed card in Parked: reason in plain words ("Tests failed twice: logger.test.ts, 2 failures. Try again or edit the card.") plus "Try again" and "Open card".
- Light: columns `#f3eeff`, Needs you column tinted `#ffe6d6` with `#b8481a` rule.

### 8.4 Accept and Send back (satisfying)

Accept is in the drawer and on the Review card (`a` when focused). On press: button shows a check drawing over 200 ms (stroke-dashoffset), the agent's face goes Done (hop, sparkle), the card scales down 6% and flies to the Done column in 320 ms ease-in-out, Done count ticks up, toast "Accepted C-7. Merged into main." with "Undo" for 8 s (reversible, H21). Under reduced motion: instant move, toast only.
Send back opens an inline text area in the drawer: "What should change?" (required, 1 line min), primary "Send back to builder". The card returns to Ready with the note; toast "Sent C-7 back to builder. It's in Ready."

### 8.5 Keyboard and focus order

`h j k l` or arrows move between cards across columns (grid with roving tabindex, one stop), `Enter` opens the drawer, `]` `[` move Inbox/Ready, `r` run Ready, `n` new card / jump to the first Needs you item when focused on the board and Needs you count > 0 (note: `n` creates a card in Inbox when Inbox is focused, otherwise jumps to Needs you; the status of this is announced), `y` `a` `n` on a focused permission ask, `p` on a plan ask, `p` on Parked toggles the lane. Tab order: sub-tabs > strip > Run (Ready) > board (one stop) > Parked lane header > its cards.

---

## 9. Card drawer

**The one question:** "Is this card actually done, and what proof is there?"

Right drawer, 520 wide, over the board with a 40% scrim (board stays visible, dimmed), full height of the content card (y 64 to 840), `elev-3`, slides in 240 ms ease-out. Focus moves to the drawer title; `Esc` or the close button closes and returns focus to the card.

Regions top to bottom:
1. Header (96): id `C-7` + state chip ("Review") + proof pill; title (20/600, 2 lines); row: agent face 40 with state, model chip, cost `$1.12`, timer if running.
2. Body (scrolls, sticky sub-headers): Goal (paragraph, max 65ch); Done when (checklist, each checkable by you, with mint check when the agent's evidence satisfies it); What the agent says (a quote block with the face, plain paragraph); Evidence (a terminal-style block: "npm test -- logger", 8 lines, "Show all 24 lines"); Files (rows `src/middleware/request-id.ts +34 -2` with a mini bar; click opens the diff view; full path on hover); Diff in short (2 sentences generated: "Adds a request id middleware and passes it into the logger. 3 tests added."); Timeline (vertical: Created by the brain 10:02, Ready 10:03, builder started 10:04, Finished 10:19, reviewer 10:21: each with a face 20 and time).
3. Footer (72, sticky, `elev-3` top rule): "Accept" (primary, the only gradient) `a`, "Send back" (secondary) `s`, right: "Budget $2.00 per run, spent $1.12" as a meter. In Doing: "Stop" and "Peek" replace Accept. In Failed: "Try again" primary. In Needs you (permission): the ask replaces the footer.

States: loading (skeleton blocks), no proof ("No proof yet. The agent didn't attach a test run. You can still accept, or send back to ask for one." with Accept secondary, Send back primary: the primary flips to the safer path, Cognitive Bias used honestly), error loading evidence, light twin (drawer `#fefcff`, scrim `rgba(42,36,67,.35)`).

Keyboard: `a` accept, `s` send back, `j` `k` next/previous card without closing (drawer content swaps; announced "C-8 of 12"), `Esc` closes. Focus order: close > Goal > checklist boxes > Evidence "Show all" > Files > Timeline > Accept > Send back.

---

## 10. Databases (the showpiece)

**The one question:** "What's in my data, and what did my query return?"

Direction in action: connections are small cabinet objects, the scout offers to write queries, and the grid is the cleanest surface in the app.

### 10.1 Layout at 1440

Content card y 64 to 824 (the 24 px command line sits below, y 832 to 856, status bar at the bottom). Three columns:
- Connections + Schema, 280 wide, one card. Top: "Connections" header with "New" (secondary). Connection cards 248 x 72: 40 emblem (cabinet; Dk badge replaced by engine mark), name (14/600, 1 line, ellipsis), engine chip DuckDB below it on its own line, and a status dot at the right with words only on hover/focus + `aria-label` ("Connected"). Name and status never share a line (fixes the overlap). Below: Schema tree fills the rest: "Tables (3)" with search, rows 32: table icon, name, kind chip ("view"), expand chevron; columns as 28 rows with type chip right-aligned. Height fills to the card bottom; the tree scrolls.
- Main, 1088 wide. SQL editor card: height 132 default, 3 visible lines with soft wrap, line numbers, drag handle to resize 96 to 320. The SQL is wrapped, never clipped (`white-space: pre-wrap`). Below it a toolbar 44: "Run" (primary, `Ctrl Enter`), "Explain" (secondary), a history chip "Last 5", and at the right "Demo warehouse · DuckDB".
- Result grid card fills the rest (about 440). Header row 40 sticky (name, type chip, sort arrow, `aria-sort`). Rows 36. Footer 40: "5 rows · 18 ms · Export" where Export is a menu (CSV, JSON, Copy as markdown).

### 10.2 Result grid: every column fits

Grid is `table-layout: fixed` with fractional minimums inside 1088 minus 16 padding: `#` 40, country 112, orders 96 (right-aligned tabular), revenue 128 (right-aligned tabular), by_status (nested) `minmax(260px, 1fr)`, histogram 168. Total fixed 544 + 1fr 260+ leaves room; a horizontal scroll appears only if more than 8 columns, with a visible shadow on the clipped edge and a "3 more columns" pill. Types shown as tiny chips under the name only on wide headers; on narrow, the type is a `title`.

Nested cells are compact expandable chips, never raw JSON:
- struct/map: `{US: 3, BR: 2, +1}` (shows first 2 entries, "+n"), mono 12, `--ink-3` pill, 24 high.
- list: `[5 items]`, plus a hint of the first value on hover.
- Click or `Enter` opens a popover tree (300 x up to 280) with indented keys and values, copy value button, `Esc` closes. Arrow keys move the grid cells.
- Histogram: an inline sparkline 8 to 16 bars, 24 high, 4 px bars with 2 px gaps, mint, the max bar apricot, `role="img"` with `aria-label="Distribution: lowest 12, highest 340"`.
- Null is shown as a faint "null", not blank.

### 10.3 Scout touch (the character moment, calm)

Empty editor shows the scout face 40 next to the line "Ask scout to find a table or write a query" with a chip "Describe what you want". It is optional and never in the way. While a query runs the Run button becomes "Running" with a 3-dot lamp pulse and the scout face in the status bar flashes Working only if the scout is actually doing the query. Otherwise no character.

### 10.4 States

- No connections: left shows the cabinet with the lid open, "Connect a database. DuckDB files, Postgres and SQLite." with "New connection" (primary), and the main area shows a faint sample grid with "Your results show up here."
- Connecting: status dot pulses, "Connecting..." under the engine chip.
- Running: skeleton rows (5), Run disabled.
- Done: grid, footer.
- Empty result: "No rows came back. 0 rows in 14 ms. Check your WHERE clause."
- Error: red rule at the editor with the message in plain words and the position "Line 2, column 18: no column named `total_usd`", a squiggle under the token, a "Did you mean `total`?" chip when available; the grid keeps the previous result, dimmed, labelled "Previous result".
- Connection lost: coral dot, "Connection lost. Reconnect" (primary).
- Light: grid white-frosted `#fefcff`, sparkline deep mint `#0b7c5c`, nested chips `#ece5ff`.

### 10.5 Keyboard and focus order

`Ctrl Enter` run, `Ctrl J` n/a here, `Alt Up/Down` previous/next history, `g c` n/a here (those are Sessions), `Tab` cycles regions: connections > schema tree > SQL editor > Run > grid > Export. In the grid: arrows move cell by cell, `Enter` expand nested, `Shift Enter` copy cell, `s` sort by column, `Esc` return to the editor. Mode pill and cursor line follow Vim (Insert mint, etc.), only inside the SQL editor.

---

## 11. Editor and terminal

**The one question:** "Where is that thing, and what happens when I run it?" Kept: best screen. Changes are small and Vim-forward.

- Layout unchanged: left rail 48 (tree/search/term icons), sidebar 232 with Tree and Netrw segmented switch, editor card with tabs (dirty dot, hover turns into x), terminal right 440 with a splitter you can drag or move with `Ctrl W <` and `>`.
- Mode colour discipline: the mode colour appears only on (1) the status mode pill, (2) the cursor and its current-line wash (11%) with a 3 px bar, (3) the visual selection outline, (4) a 1 px hairline on the editor frame (the old outer glow is removed). It is never used for the terminal splitter, buttons or hover. The terminal's vertical mint line (seen in the screenshot) becomes `--line`.
- `~` filler: after the last line of the buffer, lines display `~` in `--text-3` at 40% (24 px rhythm) down to the bottom of the editor, as Vim does. A buffer that is short therefore fills the card; this also removes the void in the editor card.
- which-key hint: after a leader or prefix key (`g`, `z`, `Space`, `Ctrl W`, `"`) pressed in Normal mode and idle for 350 ms, a panel rises from the status bar: 3 columns, 32 rows each, `kbd` + description (e.g. `g d` "Go to definition", `g c` "Go to Chat" if in project window). Width 560, height auto up to 220, `elev-2`, the mode colour only on the title bar of the panel ("g, go to"). It is `role="status"`-free (not live) and disappears on the next key or `Esc`.
- Mode pill: label, glyph shaped as the cursor, click opens the mode menu. The status bar also shows the pending command, e.g. `2d` (partial command) and the register `"a` if set, so Vim feels present.
- Breadcrumb in status bar: `src / routes / orders.ts`; full path only on hover.
- Picker `Ctrl O` unchanged (fuzzy, live preview), restyled with elevation 3 and project-relative paths.
- Terminal: title "Terminal · PowerShell", "Run selection" `Ctrl J`, close. Prompt shows the project-relative cwd, not the temp path.

States: empty ("Nothing open. Go to file `Ctrl O` or Browse folder."), unsaved (dirty dot, `E37` on `:q`), terminal exited ("Process exited with code 1. Restart" ), light twin with the plum terminal kept.

Keyboard: as round 2 (`i a v V h j k l w b 0 $ gg G x dd yy p u :`), `-` netrw, `Ctrl O`, `Ctrl J`, `Ctrl W` splits and focus, `Esc`. `?` is Vim search backward here, so the help sheet is `F1` or `:help` or `Ctrl K` then "Shortcuts".

---

## 12. Keyboard layer: `?` sheet and `Ctrl K` palette

Both read the same command list (`commands[]`: id, title, keys, scope, run), so what is shown, searched and executed cannot drift.

### 12.1 `?` sheet

Modal dialog 920 x 600, centered, `elev-3`. Header: "Shortcuts" + a filter field "Filter" and a scope switch (chip radio) "Here / Everywhere / All". Default "Here": groups for the current context come first with the current context expanded: e.g. on Kanban, groups "Kanban", "Sessions", "Everywhere". 3 columns of groups, rows 32: description left, `kbd` chips right (multi-key like `g` `k` as two chips). Footer: "Press `Ctrl K` to run a command instead" and "Esc to close". In Vim views, `?` is Vim search, so it opens with `F1` or `:help`.
States: filter with no match: "No shortcut matches 'xyz'". Light twin. Focus: filter field first, then the groups (not tab stops, plain text; arrow keys scroll). Esc returns focus.

### 12.2 `Ctrl K` palette

Dialog 640 wide, top 15% (y about 130), `elev-3`. Input 52 high with a search icon. Results list rows 44: icon or agent face, title, right `kbd` of the shortcut, and a scope chip when the command is not in the current view ("Home"). Sections: "Go to" (Home, Projects names, Chat, Agents, Kanban, Editor, Databases), "Do" (New project, New card, New agent, Run Ready cards, Toggle theme), "Open" (files in the current project), "Ask" (anything else becomes "Ask the brain: ..." as the last row, Enter sends it to the brain's chat). Empty query: shows 6 recents then the sections. Arrow keys move, `Enter` runs, `Tab` completes, `Ctrl Enter` runs in a new window if applicable. Each row has an `aria-selected` state and the list is a `listbox`.
States: no results shows only the Ask row. Esc closes and returns focus. Palette open also traps Tab.

---

## 13. Settings dialog (gear)

Dialog 640 wide, `elev-3`, title "Settings". Left column 160 with sections (Claude, Budgets, Other apps, Appearance): vertical tabs. Content on the right. Three tabs are needed now; Appearance holds theme and zoom (the theme toggle is also in the top bar).
- Claude: "How Claude signs in" as a chip radio of two cards: "Claude Code login" ("Uses the account you signed in with in a terminal. Urus never reads or stores that login.") and "API key" ("Stored encrypted on this computer and given only to Claude."). API key field `type="password"`, `autocomplete="off"`, a "Show" toggle, paste allowed, helper "Starts with sk-ant-". Button "Test sign-in" with result line "Signed in as a Claude Code user".
- Budgets: "Budget per chat" number field with `$` prefix, `inputmode="decimal"`, "A chat stops when it has spent this much. This is the default for every project." plus a "Per agent run" field ("A run stops at $2.00").
- Other apps (MCP): switch "Let other apps use Urus" (default off). When on: Port (number, default 7788, "Port 7788 is in use. Try 7789" error), a read-only command box with ready-to-paste text `claude mcp add urus --transport http http://127.0.0.1:7788/mcp --header "Authorization: Bearer ****"` with "Copy" (toast "Copied. Paste it in a terminal."), a masked token with "Show" and "New token" (confirm: "Old token stops working. Continue?"), and "Last used: 3 min ago by Claude Code" or "Never used".
- Footer: "Cancel" and "Save" (primary). Dirty state shows a dot on "Save". Esc with unsaved changes asks "Discard changes?" in the footer, inline.
States: loading, test failed (coral: "That key was rejected. Check that you copied all of it."), light twin.
Focus order: tabs > first field of the section > footer.

---

## 14. Kit screen and tokens

### 14.1 Kit (one screen, grid of 3 columns, each item labelled with its states)

Popover select (house control), segmented control, switch, chip radio, tooltip, toast (with "where it went"), dialog, drawer, kbd chip, avatar (all 4 characters x 7 states), status dot, cost pill, empty state, desk tile, book, proof pill. Each control row shows: default, hover, focus-visible, pressed, disabled, loading where relevant (H18).

### 14.2 Accent discipline

- Gradient apricot-to-rose: exactly one primary action per view. Never nav, never theme, never a badge.
- Apricot solid: needs you (waiting). Nothing else is apricot-solid; warm is for "this is yours to decide".
- Mint: success, proof, connected. Coral: errors and failed. Mode colours: only in Vim contexts.
- Agent colours: only on characters (and their lamp). Never on buttons or text.

### 14.3 Elevation ladder (replaces one flat glass)

| Level | Use | Dark | Light |
|---|---|---|---|
| 0 | page | `#0a0b1a` with a faint radial of `#151833` | `#ece5ff` |
| 1 | cards, strip, board columns | `#151833` + 1 px `#2a2f5c` + shadow `0 1px 2px #0006` | `#fefcff`/72% + `#ddd4f7` + `0 1px 2px #2a244314` |
| 2 | inline objects (plan, ask), popovers, tooltips | `#1c2043` + `0 8px 24px #0008` | `#fff` + `0 8px 24px #2a244326` |
| 3 | dialog, drawer, palette | `#222752` + `0 24px 64px #000a` with a 40% scrim | `#fff` + `0 24px 64px #2a244340`, scrim `rgba(42,36,67,.35)` |

### 14.4 New Patterns (flag for the UI designer to name and promote)

`--agent-brain/-builder/-reviewer/-scout` (dark and light pairs from 1.1), `--lamp` (glow = agent colour at 35%), `--spine-*` (7 project colours, dark and light), `--elev-1..3`, `--focus` ring (2 px, the periwinkle in dark, `#6d4ee6` in light), `--ring-wait` = apricot, `--ring-ok` = mint, `--ring-err` = coral. Motion tokens: `--t-micro 120ms`, `--t-std 240ms`, `--t-large 320ms`, easings out `cubic-bezier(0,0,.2,1)`, in `cubic-bezier(.4,0,1,1)`, in-out `cubic-bezier(.4,0,.2,1)`.

---

## 15. Cross-cutting rules

- Paths: never raw. Project-relative with `/` shown as ` / ` in breadcrumbs; the absolute path only in `title` and a hover card with "Copy path".
- Money: `$0.31`, `<$0.01`, `$1.74`. Tabular figures everywhere (H12).
- Native `<select>` is banned; use the house popover select (listbox, type to search, Esc, arrows).
- Targets at least 24 x 24 (H39), kbd chips are informative, not clickable, so they are exempt.
- Contrast: every text token pair at 4.5:1 and UI parts at 3:1 in both themes; the apricot "waiting" label and the coral error label use text tokens specifically darkened in light.
- Motion budget: only the lamp is ambient. Event motion is 120 to 320 ms, transform and opacity only, with `prefers-reduced-motion` overrides described in 1.2.
- Live region: one polite region; messages are short sentences; no repeated announcements for timers.
- Peak-End: the peak is Accept (8.4) and the end is Needs you reaching zero ("Nothing waits for you. Nice." with the cast relaxing, a one-time 600 ms mint sweep across the briefing). These two get the real design time.

---

## 16. Screens in the prototype and what the UI designer must not guess

Screens switcher: Home, Chat empty, Chat active, Kanban, Agents, Card drawer, Databases, Editor + terminal, `?` sheet, `Ctrl K` palette, Settings, Kit, plus Dark/Light. The switcher is dev chrome and must not look like product UI.

Open questions for the owner (assumptions made in this spec):
1. Permission mode names beyond "Plan first" are assumed ("Ask before changes", "Edit freely"). Map to the real options.
2. The leader key for the which-key panel is `Space`; if the editor has none, `g`, `z` and `Ctrl W` suffice.
3. MCP port 7788 and the `claude mcp add` line are placeholders: take them from the real server.
4. The brain's character is shown in the strip as an agent; if the owner prefers it be "the company", the brain's tile becomes a wider "Brain" tile with the same states.
