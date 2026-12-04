# Urus round 3, Team C "Night glass": UX spec

Author role: UX lead (design-better; Laws of UX cited by name, heuristics as H#). The UI designer builds from this without guessing. Where I say "token", the value is a proposal the UI designer may tune, but the role it plays is fixed. All sizes are for 1440 x 900 (the viewport; Electron window content area).

Sources read: brief.md, `.shots/before/*` (home, chat, agents, card, databases), `.shots/live/*` (permission ask, drawer), round-2 NOTES (shell, editor, DB), projects/team-c NOTES (studio, lamp, shelf).

---

## 0. Direction and the rules that make it hold

**Cinematic depth.** The product is a night room. Things that matter float on glass above it, and light only ever means state.

### 0.1 Five rules (every screen obeys all five)

1. **Light means state, never decoration.** The only glows in the app are: mode colour (editor), agent halo (presence), needs-you amber, error rose, focus ring. A panel never glows because it is pretty. (Von Restorff: the few glows get noticed.)
2. **Accent grammar (fixes critic #6).** One colour per job, no sharing:
   - Apricot-to-rose gradient fill = **the one primary action of the view** (Approve, Send, Run, Accept, New project). Max one per view region (H1).
   - Apricot solid (no gradient) = **needs you** (ring, badge, row edge).
   - Periwinkle = navigation selected + focus + Normal mode. Selected nav is a glass pill with a periwinkle rim and text, not a filled gradient.
   - Mint = working / live / success / Insert.
   - Rose = error, failed, destructive (and Visual line, only inside the editor).
   - Butter = Command mode and "to review" (waiting on you later, not now).
   - Theme toggle, settings, Home, tabs: neutral glass icon buttons. Never accent.
3. **Elevation ladder** (four levels, each = fill + blur + rim + shadow; Common Region):
   | Level | Used for | Fill (dark) | Blur | Rim (1px inner top highlight) | Shadow |
   |---|---|---|---|---|---|
   | L0 Night | window backdrop: ink `#0a0b1a` plus 3 soft washes (periwinkle top-left, rose bottom-right, mint low-centre, 8-14% alpha, 600-900px radial) | opaque | n/a | n/a | n/a |
   | L1 Panel | main surfaces: sidebars, columns, grid, chat area | ink `#151833` at 62% | 18px | white 8% | none |
   | L2 Card | cards, rows, composer, chips containers | `#1c2043` at 72% | 12px | white 12% | 0 4px 14px black 28% |
   | L3 Float | popover, palette, dialog, drawer, toast, which-key | `#232857` at 86% | 28px | white 18% plus 1px outer 6% | 0 24px 60px black 55% |
   Rim is a 1px gradient (bright top-left fading to transparent bottom-right), the "real light" cue. Backdrop-filter is CSS only; every glass has an opaque-ish fallback fill so contrast is computed against the worst case (the fill at 100%), not the blur.
4. **Presence is the same object everywhere** (section 1). Learn it once.
5. **Nothing technical in the chrome.** No raw paths, no 4-decimal money, no native selects, no key name wrapping (`Alt-H` is one chip, `white-space: nowrap`). Full paths exist only in a tooltip on hover or focus, and in the "Copy path" action.

### 0.2 Token changes (what is new versus Calm Night; names, then values)
Kept: ink scale, mode colours (exact), text `#eceeff / #a7acd6 / #8a90c0`, error `#ff7a8a`, radii family, system fonts.
New or changed:
- `--glass-1/2/3` fills above; `--rim` gradient; `--shadow-1/2/3`; `--wash-a/b/c` backdrop washes.
- `--halo-working: #74e6c0`, `--halo-wait: #ffb987`, `--halo-error: #ff7a8a`, `--halo-review: #ffdb8a`, `--halo-idle: transparent`.
- Agent identity hues (avatar fill; ink face `#14163a` on all): brain `#c9a7ff` (lilac), builder `#7cc8ff` (sky), reviewer `#a8f0a0` (leaf), scout `#8ce6ee` (aqua). Rose, apricot, butter and mint are state hues, so they are never identity hues. Rule: **identity hue only ever fills the avatar disc and the 2px name underline; state is carried by halo, badge and text, never by identity hue.** Contrast of ink `#14163a` on these: lilac 8.7, sky 9.6, all >= 8 (computed).
- `--accent-grad: linear-gradient(135deg, #ffb987, #ff91b4)` reserved for primary fills only.
- `--focus: #93a6ff` ring 2px + 2px offset, plus outer glow 0 0 0 5px periwinkle 25%.
- Type: add 11px tabular for kbd and meters, 40px for the Home headline. Keep 12/13/14/16/20. Money always `$0.84` (2 dp) or `<$0.01`; never 4 dp.
- Radii: 10 (chips, inputs), 14 (cards), 20 (panels, dialogs), full (orbs, pills).

### 0.3 Light twin ("Dawn glass", designed, not inverted)
Light is the same room at 7 a.m.: lavender-peach-mint wash on L0, glass becomes frosted white, **glow becomes soft coloured shadow** (a light halo does not read on pale ground).
- L0: `#ece5ff` with washes lavender `#e4d9ff` TL, peach `#ffe6d6` BR, mint `#d9f6e8` low-centre.
- L1 `#fefcff` 55%, L2 `#fefcff` 78%, L3 `#ffffff` 92%; blur same; rim is white 80% top plus 1px `#ddd4f7` line (rim must be visible on pale: use the line); shadows are lavender-tinted `rgba(60,40,140,.14 / .18 / .24)`, never black.
- Text `#2a2443 / #4d4770 / #5f5982` (12.0, 8.4, 6.4 on page/card).
- State hues are the deep round-2 values (cream ink `#fffaf3` on fills): mint `#0b7c5c` (5.1 on `#fefcff`), apricot `#b8481a` (5.2), rose `#c42a7c` (5.2), periwinkle `#6d4ee6` (5.3), butter-as-blue `#1f6fc0` (5.0). Modes use these in light.
- Halos: replaced by a 3px outer ring of the state colour at 35% plus a soft coloured drop shadow, never a bloom.
- Avatar hues in light: same hues at 100% with ink `#2a2443` (all >= 7:1).
- Primary gradient in light: `#ffb987 -> #ff91b4` with ink `#2a2443` text (8.8 on apricot end). Same recipe, same position.
- Every state is told by shape plus text as well (H16), so the pale halos only add.
- Verification rule for the UI designer: run a contrast script on every (text, worst-case fill) pair in both themes. Glass is tested at its opaque fill.

---

## 1. Presence model (agents as luminous presences)

### 1.1 The cast
| Presence | Role line (copy) | Model | Identity hue | Face accessory (SVG, 2 colours) |
|---|---|---|---|---|
| the brain | "Plans the work and runs the board" | (project model, e.g. opus) | lilac `#c9a7ff` | thin ring above head ("thinking halo") |
| builder | "Writes code for one card and attaches proof" | sonnet | sky `#7cc8ff` | visor / hard-hat brim |
| reviewer | "Reads a finished diff and writes notes" | opus | leaf `#a8f0a0` | round glasses |
| scout | "Finds where things live" | haiku | aqua `#8ce6ee` | antenna |
Custom agents get a hue from a 6-hue ring and a default face (no accessory); the New agent form previews it.
Name is lowercase as the file is (`builder`), shown in 14/600. The model chip is 11px (`sonnet`).

### 1.2 The avatar object (`Presence`), three sizes
- **Orb 24** (inline in cards, rows, toasts), **Orb 40** (rail, composer, asks), **Orb 88** (studio floor, empty state hero 120).
- Anatomy: disc (identity hue, soft top-left highlight, 1px rim) with a simple face (two eyes, mouth, accessory); **halo** ring around it; **badge** (bottom-right, 40% of disc) for state icon.
- Face is the redundant non-colour signal (H16): each state has a distinct expression (below).

### 1.3 States, signals, copy (single table, used everywhere)
| State | Halo (dark) | Face | Badge | Motion | Words (sentence case) | When |
|---|---|---|---|---|---|---|
| Idle | none, disc at 70% brightness | eyes closed, tiny "z" | none | none | "Free" (floor), "Idle" (chat list) | no card, no run |
| Working | mint ring 2px plus 12px bloom, an arc 90deg orbiting the disc (3.2s linear) | eyes down, focused, dots mouth | none (the arc is the badge) | arc orbit + bloom breathes 4s | live one-liner + timer + cost: "Editing orders.ts - 2:14 - $0.31" | run is active |
| Needs you | solid apricot ring 3px, no bloom, one 600 ms pulse on arrival then still | eyes up, small raised hand | apricot `!`-in-bell disc | one pulse, then none | "Waiting for you: wants to run npm install" | permission, plan, proposed agent, card ask |
| Review ready | butter ring 2px | smile, eyes open | butter check | none | "Done, ready to review - $1.12" | card in Review and agent finished |
| Done | none, disc normal | smile | mint check (fades to none after 20 s, becomes Idle) | one 400 ms glint | "Finished C-7 - $1.12" | transient |
| Failed | rose ring 2px dashed | eyes as "x" slightly wry | rose cross | none | "Stopped: out of budget" / "Stopped: you stopped it" / "Failed: tests did not pass" | error or stop |
- **Only one ambient animation exists in the product: the working orbit.** `prefers-reduced-motion`: arc stops and becomes a static 25% arc segment, bloom stops breathing; pulse becomes a 1s static brighter ring. State stays readable (face, badge, text).
- Never more than one thing pulses: needs-you pulses once, then holds.
- Needs-you outranks everything: in any list or strip, order is Needs you, Working, Review, Idle.
- Tooltip/aria-label on every orb: "builder, working on C-3, 2 minutes, 31 cents" (screen readers get the same sentence as the one-liner). One polite live region announces state changes: "builder needs you: wants to run npm install" (debounced, max 1 per 2 s).

### 1.4 Where presence appears (all the same component)
1. **Lobby rail** (Project window, every Sessions sub-tab, 80px tall; see 4.1).
2. **Studio floor** (Agents, big).
3. **Chat**: next to each live object (running agent object, permission ask, plan card), Orb 40; and in the chat list as Orb 24 with state ring.
4. **Kanban card**: Orb 24 bottom-left, halo scaled down; Needs-you asks carry Orb 40.
5. **Card drawer** header: Orb 40 plus one-liner.
6. **Home**: briefing rows (Orb 24), project cards (stack of up to 3 Orb 24 overlapped -8px, plus "+2").
7. **Top bar project chip**: a 6px state dot (apricot if needs you, mint if working, none otherwise) plus count.
8. **Status bar** (project views): "builder working, 2 need you" with dots.
9. **Toasts**: Orb 24 of the agent when the toast is about one.
10. **Palette / ? sheet**: agents appear as targets ("Peek builder").

### 1.5 Desk (floor) object
A desk is a **glass shelf-lit alcove**: L2 card 248 x 232, dark floor gradient, a thin lit edge on top (the "desk lamp": a 2px line across the card top whose colour = halo colour, mint when working, apricot when waiting, none when idle). The lamp line is the glanceable "who is on" signal across the room (Law of Similarity: same everywhere).

---

## 2. App shell

**The one question:** "Where am I, and what needs me?" (Selective Attention: needs-you count is the only warm thing in the chrome.)

### 2.1 Regions at 1440 x 900
```
y 0-52     Top bar (L1, full width, no bottom border; 1px rim only)
y 52-850   Content (12px side gutters; panels L1 radius 20)
y 850-878  Status bar (28px, L0 transparent, text on night)
y 878-900  Message line (22px, mono 13; the ":" command line)
```
- **Top bar left to right:** brand mark (Urus car glyph 28 + wordmark "Urus" 16/600) | **Home** button (house icon, label "Home", kbd chip `Alt-H`, nowrap) shown only in project windows | **project chip** (project colour dot 8px, name "Atlas API", state dot+count, chevron opens "Switch project" popover; no path) | **view tabs** segmented: Home window: Projects, Editor, Databases (3). Project window: Sessions, Editor, Databases (3). Selected = L2 glass with periwinkle text and a 2px periwinkle underline-glow; unselected neutral (47: nav <= 5) | flex spacer | **search/palette trigger** (a 220px fake input "Search or run a command", kbd `Ctrl-K`) | **Help** `?` icon button | **Settings** gear icon button (opens dialog, section 9) | **theme** icon segmented (moon/sun, 2 x 32px, selected = L2 with rim; **neutral**, not accent).
- **Project colour edge:** removed (critic: stray 3px line). The project colour appears only in the chip dot and project cards.
- Window drag area is the empty top bar; the project chip never loses its name at narrow widths (truncates from the right with tooltip).
- **Status bar changes per view (left, centre, right):**
  | View | Left | Centre | Right |
  |---|---|---|---|
  | Home | "7 projects" | "2 agents working - 3 need you" (dots) | "Today $4.82 of $20" - sync "Saved" |
  | Chat | mode-less: "Atlas API / Chat" | "Opus - High - Plan first" (click opens composer popover) | "Session $0.42 of $5.00" |
  | Kanban | "Atlas API / Board" | "12 cards - 3 doing - 1 needs you" | "Run $0.50 per card" |
  | Agents | "Atlas API / Agents" | "1 of 3 working" | "Parallel writers: coming with worktrees" |
  | Databases | **database context only** (never the editor file): "Demo warehouse (DuckDB) - connected" | "Ln 1, Col 1 - SQL" | "5 rows - 18 ms" and Vim mode pill when SQL box focused |
  | Editor | **mode pill** (see 6) then file crumb "src / routes / orders.ts" (the crumb is a relative path as three clickable segments; hover shows full path) | "Ln 12, Col 8 - 2 changes - UTF-8" | hint chips for current mode (`i` insert, `v` visual, `:` command, `Ctrl-O` open). |
- **Message line (22px):** idle "Press : for commands" (tertiary text); in Editor it is the real command line. Elsewhere it shows the last result for 6 s ("Moved Billing portal to Side quests - Undo"), errors persist until dismissed. It is aria-live=off; the single polite region is a visually hidden element (see 10).
- **Crumbs, never paths.** Projects folder, project folder, temp dirs: never printed. A project's folder shows in the project chip popover as "Folder: ~/urus-projects/atlas-api" with Copy path and Reveal. Tooltip carries the full path.

### 2.2 States
- Empty: Home without projects shows empty state (section 3.5), top bar unchanged.
- Working: any presence working shows a 2px mint hairline at the very top of the top bar, only while some agent in the *current window* works (otherwise no line).
- Needs you: project chip dot apricot, count "2"; the Home/palette show the same count.
- Error: failed sign-in or MCP down shows a rose dot on the gear with tooltip "Claude isn't signed in. Open settings".
- Light: see 0.3.

### 2.3 Keyboard / focus order
Tab order: Home, project chip, view tabs (roving tabindex, arrows move, Enter selects), palette trigger, Help, Settings, theme, then content. `Alt-H` Home; `Ctrl-K` palette; `?` sheet; `g s / g e / g d` switch project tabs; `g p / g e / g d` Home tabs. Esc closes any overlay and returns focus to the control that opened it (H37).

---

## 3. Home (Projects)

**The one question:** "What needs me, what is running, what did it cost?" (Monday-morning briefing.)

### 3.1 Layout
```
Top bar 52
Headline row  y 64-128   : left greeting; right tools (search, New shelf secondary, New project primary)
Briefing      y 136-368  : L2 glass hero, 1416 x 232, radius 20
Shelf Now     y 388-596  : header 36 + 3 cards + "New project" ghost card, cards 332 x 156, gap 16
Shelves 2+3   y 616-824  : two half-width shelves (688 each): Side quests (2 cards), Someday (2 cards); cards 336 x 156
Status/msg    y 850-900
```
Gutter 12 outside; content inset 32 inside panels. Total used ~824/850: about 3% slack, no void.

**Headline:** H1 40/700 "Good morning." line two 16/400 secondary: "3 things need you, 2 agents are working, and you spent $4.82 since Friday." Greeting follows clock (morning, afternoon, evening); day-aware ("Monday morning" before 11:00 on Mondays: "Monday morning. Here is where things stand."). Numbers are links (click "3 things" scrolls focus to the Needs you list).
**Tools:** search field 280 (kbd `/`), "New shelf" secondary, **"New project" primary** (kbd `n`, gradient). Theme toggle is in the top bar, no longer here.

### 3.2 Briefing hero (three columns, divided by 1px rims; 580 / 520 / 316)
1. **Needs you (580):** title with count badge "3" (apricot). Up to 3 rows, each: Orb 40 (waiting) + two-line text that **wraps, never truncates** (up to 3 lines, row grows; the hero height grows to 232 max then the list scrolls): line 1 bold project and card "Atlas API - Drop the legacy /v0 routes"; line 2 secondary "builder wants to run `git rm -r src/routes/v0`"; right: primary-weight small button "Open" (secondary style), and for plain permission asks the inline `Allow once` is NOT offered on Home (decisions need context; Law of Cognitive Load: one verb here, "Review"). Row label per type: "Permission", "Plan to approve", "Agent proposed", "Review". Footer link "See all on boards". Empty: "Nothing is waiting for you." with a small calm moon.
2. **Running (520):** title with count and mint dot. Rows: Orb 24 (working, arc), project + "builder - Moving auth middleware to the new session store", timer "2:14", cost "$0.84", "Watch" button (opens project window on the card, drawer open). Subtle live one-liner crossfades only when text changes. Empty: "No agents running. Ask the brain for a plan in any project."
3. **Cost (316):** headline "$4.82" 40/700 with label "since Friday"; under it a 7-bar sparkline (daily spend, mint bars, today's bar apricot-outlined, each bar a button with tooltip "Tue $0.91"); below two budget lines: "Today $1.40 of $5 per project cap" as thin meter (meter turns butter at 80%, rose at 100%, with text "Over budget"); "Most spent: Atlas API $2.10". Click opens Settings > Budgets.

### 3.3 Shelves and project cards
- **Shelf header** (replaces the heavy plank): chevron (collapse), name "Now" 16/600, count "3 projects", "Default" chip, `...` menu. Underneath, no plank: a 1px rim line fading right. Collapsed shelf = one row of 28px spine chips (colour dot + name), height 44.
- **Project card** 332 x 156, L2, radius 14. Spine colour is a 6px vertical glossy bar on the left edge (the project colour; it is the only place the colour shows large). Content:
  - Row 1: name 16/600 + right: state chip (see below).
  - Row 2: one-liner "last thing": 13 secondary, 2 lines max: "Plan approved: 3 cards" / "builder finished C-7" / "Opened 3 h ago" when nothing happened.
  - Row 3: presence stack (up to 3 Orb 24) + "2 working - 1 to review".
  - Row 4: left "Today $0.84", right kbd hint appears on focus: `Enter` open.
  - State chip: **Needs you 2** (apricot glass pill, bell) / **Working** (mint dot, arc) / **To review 1** (butter check) / **Quiet** (no chip). Highest priority wins; the others show in row 3 text.
  - Card with needs-you gets the apricot lamp line on the top edge (the desk lamp reused), card with working gets the mint one. Quiet cards have none.
- **Hover/focus:** lift 2px, rim brightens, one "Open" arrow appears bottom-right. Click or Enter opens the project window.
- **Ghost "New project" card** (4th slot of Now): dashed rim, plus icon, "New project" and `n`.
- **Menus:** shelf `...` popover (house popover, L3): Rename shelf `R`, Move up, Move down, Set as default, Collapse `z`, Delete shelf (rose; disabled when it has projects: "Move its projects first"). Card `...` or `m`: "Move to shelf" submenu (radio list of shelves), Rename, Reveal folder, Remove from shelf. Every move shows a toast "Moved Dotfiles to Someday. Undo" (H21).
- **New project dialog** (L3 dialog 520 x auto): Name field (label above), live folder line "It will live in ~/urus-projects/my-cool-app" (tertiary, never a raw path), "Start from" chip radio: Blank / Git address / Existing folder, Shelf select (popover select, default shelf), hint "Brain will offer to write a brief". Primary "Create project" (Enter); secondary "Cancel" (Esc). Duplicate name: field error "A project called Atlas API already exists. Pick another name." (H32).
- **Drag between shelves** keeps working; alternative `m` menu (H46).

### 3.4 States
| State | What shows |
|---|---|
| Empty (no projects) | Hero replaced by a welcome card: big brain Orb 120, "Welcome to Urus", "Make your first project and the brain will help you plan it.", primary "New project", secondary "Open an existing folder". Shelves hidden. |
| Working | Running column live; cards show mint lamp. |
| Needs you | Needs column populated, cards with apricot lamp, top bar count, Home status. |
| Error | A project whose folder disappeared: card grey, rose chip "Folder missing", actions "Locate folder", "Remove". Home-level error (can't read projects): rose banner inside the hero "Couldn't read your projects. Try again" with Retry. |
| Loading | Hero and cards render as shape-matched skeletons (H29) for max 400 ms. |
| Light | Dawn glass; lamps become coloured top-edge shadow + the 2px line. |
| Long names | Name truncates with tooltip; chips never wrap. |

### 3.5 Keyboard
`/` search, `n` new project, `h j k l` or arrows move between cards (grid), `Enter` open, `m` move menu, `[` `]` previous/next shelf, `z` collapse, `R` rename shelf, `g n` focus the Needs you list (new), `?` sheet. Focus order: top bar, search, New shelf, New project, briefing Needs rows (each row's Open), Running rows' Watch, Cost sparkline bars (one tab stop, arrows), shelf header buttons, cards in reading order (one tab stop per shelf, arrows move inside).

**Heuristics/laws:** H1 (New project is the sole primary), H16, H31, H47, Hick's (one verb per row), Zeigarnik (needs-you list), Peak-end (empty-to-first-project welcome).

---

## 4. Project window = the lobby

**The one question (window):** "Who is working on what, and what needs me?"

### 4.1 Sessions frame (shared by Chat, Agents, Kanban)
```
Top bar                 y 0-52
Sessions subheader      y 60-100   : tabs Chat | Agents | Kanban (+ count badges) ... right: meters
Lobby rail              y 104-190  : 86px L2 glass, 1416 x 86, inset 12
Stage (tab content)     y 198-844  : 646px
Status bar + msg        y 850-900
```
- **Subheader tabs:** Chat, Agents, Kanban (+ apricot badge "1" if needs you). `g c / g a / g k`. Right side meters: **Cost pill** "$0.42 of $5.00" (2dp, meter 48px wide), **Needs you pill** "1 needs you N" (apricot when >0, otherwise hidden), **Review pill** "2 to review" (butter), **Signed-in chip** "Claude login" (neutral; click opens Settings). "No sessions running" chip is removed (the rail says it better).
- **Lobby rail** (the room, always there): left label "The lobby" 12/600 secondary + count "1 working". Then four **presence cells**, each 300 x 64: Orb 40 + name + state line (13) + live detail. Brain first, then in floor order. Working cell: "builder - Editing orders.ts" + "2:14 - $0.31" (tabular, right). Waiting cell: apricot text "Waiting: wants to run npm install" + inline small "Review" button (jumps to the ask; key `n`). Idle cell: "scout - Free" tertiary text and orb dim. Right end: "New agent +" ghost button (hidden on Agents).
- On **Agents** the rail collapses to a 48px "mini rail" (Orb 32 + name only) because the floor beneath is the big version (Stage 684px).
- The rail never scrolls; if > 5 presences, it shows 4 plus "+2" popover.

### 4.2 Chat: empty
**Question:** "What should we do first?"
Stage layout (646px): left **chats list** 264 (L1) | main (1136).
- **Chats list:** header "Chats" + `+` (new chat, `Ctrl-Shift-N`? keep as `n`). Items: Orb 24 (state), title 14/600 one line, state text ("Idle - just now", "Needs you", "Working 2:14"), linked card "C-3". Selected = L2 with periwinkle left edge. Empty list: just the current "New chat".
- **Main empty:** a light cone from the top (soft radial of lilac at 14% alpha, "a stage light") over the **brain Orb 120** centered at y 70; headline 28/700 "What are we building in Atlas API?"; sub 14 secondary 520 wide: "I plan first and write nothing until you approve." Under it **4 starter chips** in a 2 x 2 grid (each 360 x 64, L2, icon + title + one-line hint): "Plan a feature" ("Describe it. I'll split it into cards."), "Find something" ("Ask scout where a thing lives."), "Review the latest changes" ("reviewer reads the diff."), "Fix a bug" ("Paste the error or the steps."). Selecting a chip fills the composer with a starter sentence and focuses it (not auto-send; H22). Below chips: "Pick up where you left off" row with the last 2 chats (title, time). Then composer at bottom.
- Vertical rhythm: orb 70-190, headline 210-250, sub 262-310, chips 340-480, recents 500-560, composer 580-640. Fills the stage, no dead lower half.
- **Composer** (L2 pill, 760 wide centred, 56 tall, grows to 5 lines then scrolls): left **pill button** `Opus - High - Plan first` (see 4.2.1), text area (placeholder "Ask the brain, or pick a starter above"), right **Send** primary (gradient, kbd `Enter`; label "Send"). While streaming Send becomes **Stop** (secondary, rose outline). **Stop = `Ctrl-.`** plus the visible button (H49); `Esc` only leaves the box.
- Below the composer, one line hint row (12): `i` write, `Shift-Enter` new line, `Esc` leave the box, `y` `a` `n` answer a request. Chips never wrap.
- "Replies run on: Claude Code login" moves into the status bar and the sign-in chip; removed here.
- Not signed in state: starter chips disabled, a mint-bordered card "Claude isn't signed in. Sign in with `claude` in a terminal, or add an API key." with primary "Open settings".

#### 4.2.1 Composer pill (model / effort / permissions, no native selects)
- Button shows "Opus - High - Plan first". Click or `Alt-M` opens an L3 popover (340 wide) anchored above:
  1. **Model** radio list (3 rows with a one-line hint each): "Opus - Best for hard problems", "Sonnet - Fast and capable", "Haiku - Quick and cheap".
  2. **Effort** segmented control: Low, Medium, High (3 segments).
  3. **Permissions** radio list: "Plan first. Nothing changes until you approve." (default, mint check), "Ask each time", "Accept edits", with a rose-tinted warning row on any option that loosens protection.
  Footer: "Applies to this chat" + link "Make default".
- Keys inside: arrows move, Enter select, `1 2 3` jump to model, `Esc` closes and returns focus to the pill.

### 4.3 Chat: active (the live objects)
Message column 720 wide centred (H8 line length), all objects L2 cards radius 14, 16px between.
Order seen in a typical turn:
1. **You**: bubble right-aligned, periwinkle-tinted L2, max 520.
2. **Tool steps** (H49): collapsed one-line rows: chevron + tool icon + "Searched the codebase" + elapsed. Expand shows args in mono. While running: mint dot with orbit. Never raw "mcp__urus_board__card_create": map names to verbs ("Created card").
3. **Streaming reply:** text appears with a soft caret (a 2px mint bar blinking 1s, not under reduced-motion: static). Above it a header "brain is replying" with the brain Orb 24 (working) and **Stop** (secondary, visible).
4. **Plan card** (the centrepiece, L3-feeling glass with lilac rim): header: brain Orb 40 + "Plan: Rate limiting for the API" + "3 cards - about $1.40 - 12 min". Body: checklist rows (checkbox, card id preview "C-3", title, agent chip with avatar `builder`, estimate "$0.50"); each row expands to goal and done-when. Checkboxes default checked; unchecking updates the footer. Footer line (secondary): "Nothing is written until you approve." and right **primary "Approve 3 cards"** (count live, Enter when card focused; `p`), secondary "Ask for changes" (focuses composer with quote). Approved state: card collapses to one line "Approved 3 cards - on the board", with link "Open board" (`g k`) and a toast "3 cards added to Ready. Open board" (H17, says where they went).
5. **Permission ask (inline):** apricot-ringed card, builder or brain Orb 40 with apricot halo; title "builder wants to run a command"; code block (mono 13, wrap, max 6 lines then "Show all"); three buttons: **"Allow once" `y`** (primary gradient), **"Always for this project" `a`** (secondary), **"Deny" `n`** (text rose), optional field "Tell Claude why (optional)". Keys work only when focus is not in the textarea. Resolved state: collapses to "You allowed `npm install nodemailer` once." (check icon) or "You denied it." (cross). Never lost to scroll: while any ask is open, a sticky "Answer to continue" bar docks above the composer with the same y / a / n. A needs-you toast is not shown (it is on screen).
6. **Running agent object:** card with Orb 40 (working, arc), "builder is working on C-3 Rate limit per API key", one-liner live "Editing src/middleware/limit.ts" (relative path), meters "2:14 - $0.31 of $0.50", mini progress hairline for budget, actions **Peek** (opens card drawer on the Evidence/Timeline tab) and **Stop** (secondary rose outline; confirm popover "Stop builder? Work so far is kept on the card." with Stop / Keep going).
7. **Review result object:** reviewer Orb 40 with butter check; "reviewer finished C-7": outcome chip "Looks good" (mint) or "2 things to fix" (butter), three-line summary, "Tests passed" proof pill, cost, actions "Open card" and (primary) **"Accept"** only when outcome good.
8. **Reply done:** subtle footer "Opus - 4.1k tokens - $0.12" 12px tertiary.
- Scroll: stick to bottom while streaming; if the user scrolled up, show "Jump to latest" pill. Focus never moves automatically except to an inline ask.
- Error states: network/rate limit/auth are distinct cards (rose rim): "Claude didn't answer. Check your connection." Retry; "Rate limit reached. Try again in 40 s" with timer; "Not signed in" with Open settings; "This chat reached its $5.00 budget" with "Raise budget" (opens Settings) (H32, H50).

**Keyboard (Chat):** `i` or click focuses composer, `Esc` leaves, `Enter` send, `Shift-Enter` newline, `Ctrl-.` stop, `y a n` answer open ask, `p` approve plan, `n` (when no ask open) jump to what needs you, `Alt-M` pill popover, `g c/a/k`, `[` `]` previous/next chat, `Ctrl-Shift-N` new chat. Focus order: Sessions tabs, meters, rail cells, chat list, message log (one tab stop, arrows move objects), open ask buttons, composer pill, textarea, Send/Stop.

### 4.4 Kanban

**Question:** "What is done, what is stuck, what needs me?"
Stage 646px. Full-height columns (each L1, radius 20, internal scroll), widths: Inbox 190, Ready 190, Doing 240, **Needs you 280**, Review 210, Done 190; gap 12; right edge **Parked rail** 32 wide (Blocked 1 / Failed 1 as vertical text and rim badges; click or `Shift-P`... existing `Shift-P` stays: opens a 300px L3 panel overlay listing Blocked then Failed cards with the reason). Total 1300 + 60 gaps + 32 = 1392 plus 12+12 margins.
- **Column header:** icon, name, count, and per-column action: Inbox "+ Add card" (`c`), Ready "Run" (secondary; runs next ready card), Needs you none. Doing column background has a faint mint wash; Needs you a faint apricot wash and 1px apricot rim (the only warm column).
- **Card** (L2, 14px radius, width fills column): row 1 "C-3" tertiary + origin ("from the brain" / "by you"); row 2 title 14/600 (2 lines, wrap); row 3 meta: agent Orb 24 with state halo + name, "Waits for C-3" chip when blocked-by; row 4: proof pill ("Tests passed", "Diff 4 files", none) + cost "$0.31". Doing cards show live one-liner under the title (13, mint dot) and timer. Working card has a thin mint lamp line on top edge.
- **Needs you queue** holds typed asks (not only cards), each with a verb badge: **Permission** (bell, "builder on C-3 wants to run `git rm ...`", inline y/a/n kbd buttons), **Plan to approve** ("3 cards from the brain", button "Review plan"), **Proposed agent** ("The brain suggests `tester`", "Review"), **Card ask** ("C-9 needs a decision: ..."). Orb 40 on each. Sorted oldest first. Count in header and in the Sessions tab badge.
- **Empty column copy:** Inbox "Ideas you or the brain add land here."; Ready "Nothing queued. Move a card here with ]"; Doing "Nobody is working. Run a ready card." ; Needs you "Nothing waits for you."; Review "Finished work shows up here."; Done "Accepted cards live here." Each empty is a small centred glyph plus line, never just "Empty".
- **Done** column shows last 8, footer "See all 24" link.
- **Parked:** Blocked cards show reason ("Blocked by C-4"), Failed show rose reason ("Out of budget at $0.50") plus actions "Try again" and "Send back to Inbox".
- **States:** Loading: skeleton cards per column; Error: column-level rose strip "Couldn't load the board. Retry"; Light as 0.3.
- **Moves:** humans move Inbox to Ready with `]` and back with `[` (Urus owns the rest). Drag Inbox to Ready exists; the button alternative is the key and card menu "Move to Ready" (H46).

**Keyboard (Kanban):** `h j k l` / arrows move card focus (spatial), `Enter` opens drawer, `]` `[` move Inbox/Ready, `c` new card, `n` jump to first needs-you, `y a n` on a focused permission ask (conflict: `n` means deny when an ask has focus, otherwise jump), `Shift-P` parked, `r` run next ready, `g c/a/k`. Focus order: tabs, meters, rail, columns left to right (one tab stop per column, arrows inside), Parked rail.

### 4.5 Agents (the studio floor)

**Question:** "Who can work, and who is working?"
Stage 684px (mini rail on top).
- **Floor (top 300):** L1 panel with a perspective floor gradient (night to deeper night, a faint vanishing-line grid at 4% alpha) and **desks in a row**: brain, builder, reviewer, scout, plus a ghost **"New agent" desk** (dashed rim, plus icon). Each desk 248 x 232 (the alcove, 1.5): lamp line, Orb 88, name 16/600, role line 13, state line (per 1.3), timer and cost when working, linked card chip "C-3" (click opens drawer). Gaps 16, so 5 desks = 1240+64 = 1304 + padding.
  - Idle desks look asleep (dim, "zz"), with action "Give it a card" (secondary; opens Ready cards popover to assign) so idle presence is useful, not dead.
  - "Room for more" copy kept as a subtle footer line in the floor: "One writer at a time for now. Parallel writers arrive with worktrees."
- **Molds (below, 300):** header "Agents you can call" + help "Saved as files in this project. The brain can use the ones that are on." + **New agent** (secondary; the primary here is none, the floor ghost desk is the entry). List of **mold rows** (L2, 72px): Orb 40 (no halo), name + description, model chip (`sonnet` mint-ish / `opus` rose-ish / `haiku` aqua: chips use identity-neutral glass with text, 11px), tool chips (Read, Grep, Glob, Edit, Write, Bash; Bash chip carries a small shield to show it asks), **"Brain may use" switch** (right, labelled, keyboard Space), edit button (pencil, tooltip "Edit builder").
- **Edit / New agent (drawer 480 right):** name, "What it does" (one line), model **chip radio** (opus, sonnet, haiku), tools **chip checkboxes**, "Brain may use" switch, live preview card "builder.md" in tertiary mono, primary "Save agent" / "Create agent", secondary "Cancel". The brain's **proposed agent** appears as a ghost desk with dashed lilac rim "Proposed by the brain: tester" with Review / Dismiss (also in Needs you).
- **States:** All idle (default): desks asleep, headline above floor "Everyone is free. Ask the brain for a plan." with button to Chat; working: lamp lines on; needs you: that desk amber; failed: rose lamp dashed and "Stopped: out of budget. Retry".
- Keys: `h l` move between desks, `Enter` open desk's card (or give card when idle), `e` edit mold, `Space` toggles "Brain may use" when on the switch, `n` new agent when not typing. Focus order: mini rail, floor desks, molds list rows (row, switch, edit), New agent.

### 4.6 Card drawer

**Question:** "What did this card do, and do I trust it enough to accept?"
Drawer is an L3 right panel **520 wide x full stage height (646)**, slides from right (240 ms ease-out, opacity+transform), does not cover the lobby rail (the rail stays, so presence persists), board dims 20% and stays interactive via Esc only. Focus moves to drawer title; Esc closes, returns focus to the card.
Regions top to bottom:
1. **Header (88):** "C-7" tertiary, state chip (Review butter / Needs you apricot / Doing mint / Blocked / Failed rose), close X (24px target, `Esc`). Title 20/700 two lines. Row: agent Orb 40 + name + model chip + live one-liner (when working) + **cost pill** "$1.12 of $2.00" (meter).
2. **Tabs (40):** Overview, Evidence, Timeline (arrow keys; `1 2 3`). Peek from chat opens on Evidence or Timeline. Default Overview.
3. **Overview body (scroll):** **Goal** paragraph; **Done when** checklist (checkbox list, checked by the agent shown mint check with "agent said so", user may tick to confirm; unchecked = open box); **What the agent says** (a quote card with agent Orb 24); **Files** summary "4 files - +82 - 14" with list rows (relative path, +/- numbers, tooltip full path) and "Open in editor" per row.
   **Evidence tab:** proof pills row (Tests passed, Typecheck ok), terminal-style block (mono 13) of test output, wrapped, copy button, "Show full output".
   **Timeline tab:** vertical thread of events: dot + sentence + time ("builder started - 2:14 ago", "Asked to run npm test - you allowed once", "reviewer left 2 notes"), each an icon plus words.
4. **Needs-you strip** (inside drawer when state is needs you): the same ask as on the board (y/a/n).
5. **Footer (64, sticky, L3 with top rim):** left: **primary "Accept" (kbd `a`)** for Review; secondary "Send back" (`s`; opens an inline field "What should change?" required, then primary "Send back"); for Doing: secondary **Stop**; for Failed: primary "Try again"; for Blocked: secondary "Open C-4". Right: "Budget $2.00 per run".
- **Accept** result: drawer shows a calm success moment (Peak-End): lamp-coloured check bloom 400 ms, then closes; toast "C-7 accepted and merged. Undo" (H21 reversible 10 s) and the card slides to Done.
- **Send back** error: empty note says "Say what to change so the builder can try again."
- Needs-you drawer: footer replaced by y / a / n buttons.
- Light: see 0.3. Keys inside: `Tab` cycles, `Esc` closes (field open: Esc closes the field first), `[`/`]` previous/next card in column, `a` accept, `s` send back.

**Heuristics/laws for 4:** H1 H16 H17 H20 H21 H28 H31 H32 H37 H49 H50; Fitts (Approve near the card), Zeigarnik (checklists), Peak-End (accept moment), Working Memory (sticky answer bar), Common Region (L2 objects).

---

## 5. Databases (the showpiece instrument)

**Question:** "What does my data say?" (one query, one answer, glanceable).

### 5.1 Layout (Home window and project window, same screen)
```
Left column 304 (L1)   | Right (1100): editor band 188 | result panel flex (about 560) | optional inspector 300 (slides in, steals from the grid)
```
Content y 60-844 (784 tall, no lobby rail here). Left column and right are separate L1 panels with 12 gaps.
- **Left column, top: Connections (h about 150):** header "Connections" + `+ New` (secondary). Connection card (L2, 64): engine glyph tile 40 (DuckDB duck-yellow `Dk` replaced by a simple duck glyph), name "Demo warehouse" 14/600 on **its own line**, line 2: status dot + "Connected" (mint) and engine chip `DuckDB`. They no longer overlap (critic #5). Selected card has periwinkle rim. States: Connecting (dot orbit, "Connecting..."), Disconnected (butter dot "Not connected" + "Connect" button), Error (rose dot "Couldn't connect: file not found" + "Edit").
- **Left column, bottom: Schema tree** fills the rest of the column (so the column has no void): search field "Filter tables" (`/`), "Tables 3" section, rows with expand chevron, table glyph, name, right tertiary row count "10,000 rows", type "view" chip for views. Expanded table: columns with type chips (BIGINT, VARCHAR, MAP(...)), key icon for PK. Double click or `Enter` inserts `select * from orders limit 100` into the editor (does not run). Right-click or `...`: "Preview rows", "Copy name".
- **Editor band (188):** L1 glass with its own rim (it is a lit window). 3 visible lines minimum, soft wrap ON (SQL line never clipped, critic #5), line numbers, vertical resize splitter under it (keyboard `Alt-Up/Down` 24px steps; min 112, max 50%). Syntax from the existing palette. Top-right inside: dialect label "DuckDB" and Vim mode pill (small) because it is the same Vim editor. Under it, a **run bar** (44): primary **Run** (gradient, kbd `Ctrl-Enter`), "Run selection" appears when a selection exists, secondary "Explain" (plan), text "Demo warehouse - demo_warehouse" (tertiary) right; during run: Run becomes "Cancel" (`Esc`) with a hairline periwinkle shimmer across the band top.
- **Result panel:** header row (44): title "Result" + tab chips "Table" (default), "Chart (soon)" omitted, no placeholders. Right: "Columns" popover (show/hide), "Copy" button.
  - **Grid:** header row 40 sticky: `#` (48), then each column: name 13/600 + type chip 11 (tiny, `VARCHAR`) + sort arrow (button, `aria-sort`), pin icon on hover. **Column sizing so everything fits:** `table-layout: fixed`, widths by type with total = panel width: `country` VARCHAR 120, `orders` BIGINT 110 right-aligned tabular, `revenue` DOUBLE 140 right-aligned tabular with thousands separators ("155,366.67"), `by_status` MAP 240 chip, `tags` LIST 160 chip, `hist` histogram 200 sparkline. Leftover width is distributed proportionally; min 96; columns beyond the viewport scroll horizontally only after min widths are exhausted, with a fade-out at the right edge and a "+2 more columns" pill; **no column is ever pushed off by another's content** because cell content clips inside its cell (ellipsis, tooltip with full value, `Space` expands).
  - **Nested cells as chips** (L2 pill, radius full, mono 12): MAP/STRUCT: `{US: 3, BR: 2, +1}` (first two entries, then `+n`); LIST: `[5 items]` or `[1, 2, 3 +2]` for short numeric; click, `Enter` or `Space` opens an L3 popover (max 360 x 320) with a collapsible tree (key: value rows, nested chips inside, Copy as JSON). NULL renders as an italic "null" tertiary.
  - **Histogram cell:** 90 x 24 inline sparkline, 12 bars max, mint at 70%, the max bar full; tooltip and aria-label "Distribution: 12 buckets, 1 to 980"; click opens inspector. Never a 4px tick.
  - Row height 40, zebra none, hover L2, selected row periwinkle left bar. Number cells right-aligned; text left (H12). Frozen first two columns on horizontal scroll.
  - **Footer (36):** "5 rows - 18 ms - Export" where Export is a popover button (CSV, JSON, Parquet), plus "Click a column header to sort, double-click to profile". Footer replaces the status-bar text for rows/time (kept in bar too).
- **Inspector (300, slides in over 220 ms when a column header is double-clicked or `p`):** column name, type, "Nulls 0", "Distinct 5", min / max, **large histogram 260 x 120** with hover value, top values list. Esc closes. This is where the instrument feeling is: gauge-like readouts, tabular numerals 20/600.
- **States:**
  - **No query run:** result panel centred empty: instrument icon, "Run a query to see rows.", and 3 chips "Preview orders", "Count by country", "Latest 10 orders" that fill the editor. 
  - **Running:** skeleton rows, shimmer hairline, "Running... 1.2 s" with Cancel.
  - **Zero rows:** "No rows came back. Check your filter or LIMIT." plus the query summary.
  - **Error:** rose banner in result panel: "Syntax error near `fromm` (line 1, column 24)" and the editor underlines it with a rose squiggle; secondary "Show details". Say what/why/fix (H32).
  - **No connection:** left card empty state "No database yet", primary "New connection"; editor disabled with banner.
  - **Success:** the footer row count animates once (number tick).
  - **Light:** the grid is white glass, the editor band a deeper lavender L2 so it still reads as "the lit window".
- **Connection form** (L3 dialog 520): engine chip radio, name, file or host/port fields, "Test connection" secondary (result line), primary "Save connection". Password field `autocomplete=off`, never printed.
- **Keys:** `Ctrl-Enter` run, `Esc` cancel run or close popover, `Ctrl-O` file picker unchanged, `g d` here, `/` filter tree, `Ctrl-Shift-C` copy result as CSV, `p` profile focused column, `Alt-Up/Down` resize editor, arrows/Home/End/PageUp/PageDown in grid (roving tabindex, grid role), `Enter` on a chip expands, `Space` toggles row select, `Tab` leaves the grid. Focus order: Connections, Schema filter, tree, editor, Run, Explain, result header controls, grid, footer Export.
- Vim: the SQL box is a Vim editor with the same mode pill (compact) at the editor band's top-left; mode colour appears only on that pill and the cursor.

---

## 6. Editor (keep, make Vim visible)

**Question:** "Where is that thing, and can I change it fast?"

Keep: mode pill and mode-coloured cursor line, tabs with dirty dot (dot turns x on hover), tree/netrw switch, right-side terminal with splitter, picker on `Ctrl-O`, `Ctrl-J` send, `-` netrw.

### 6.1 Layout (Home window; project window identical, tree rooted at the project)
```
Sidebar 264 (L1) | Editor card (flex, L1, 20 radius) | Splitter 8 | Terminal 440 (when open; min 280, max 60%, kbd resize with Alt-Left/Right 24px)
```
Editor content area y 60-844. Tabs row 40, buffer, then thin mode-aware gutter.
- **Tabs:** each tab: file glyph, name, dirty dot (mode-neutral butter `#ffdb8a` dot; it is the one non-mode dot) or x; `+` opens picker. No full path; hover shows path.
- **Vim made visible (the discipline):**
  1. **Mode pill** bottom-left in the status bar (Occam: no duplicate; the pill lives **once**, in the status bar left 28px, 13/600, glyph shaped like the cursor). Editor card top edge carries a **1px mode-coloured rim** (not a glow) that cross-fades 150 ms on mode change.
  2. **The carry-with-discipline rule:** mode colour appears in exactly five places: pill, cursor (and its glow), current-line number in the gutter plus a 3px left bar of the current line, selection outline (inset), the 1px top rim. Not in tabs, not in buttons, not in the terminal, not in toasts.
  3. **`~` filler lines:** after the last buffer line, the gutter shows `~` in tertiary (`#8a90c0` at 55%, mono) for every empty row to the bottom, exactly like Vim. These also fill the "dead" area under short files. `~` does not selectable and is hidden from screen readers (aria-hidden).
  4. **Which-key hint:** after a prefix key and 400 ms of no input (or `?` after prefix), an L3 panel docks above the message line, full editor width, 96px tall, 4 columns of `key  label` rows. `g`: `g g` top, `G` bottom, `g c` chat, `g a` agents, `g k` kanban, `g d` databases. `Ctrl-W`: `w` next pane, `h` editor, `l` terminal, `=` equalise. `:`: shows matching commands as completions (w, q, wq, e file, Ex, Lex, term, ls, help). `y`/`d`/`c` operators: motion hints (w word, $ end, 2? count). Any key dismisses and runs; Esc cancels. Panel keys are tertiary 12, chips mono.
  5. **Message line** is the real `:` command line (butter-coloured text in Command mode). `:help` opens the `?` sheet on the Editor group (shares the one command list, section 8). `:` shows "Press : for commands" when idle.
  6. **Mode names** in sentence case: Normal, Insert, Visual, Visual line, Command.
  7. Visual selection count appears in the pill: "Visual - 3 lines" and the send hint chip "Ctrl-J sends to terminal" in the status right.
- **Tree / netrw:** switch (2 icons: tree, list) in sidebar header; netrw opens as a tab; mint tip card ("Press - to browse the folder like Vim") shown once, dismissible, returns focus to the Netrw button.
- **Terminal:** L1 on a plum-ink `#12102a` (dark) / plum `#2b2446` (light, per round 2) body; header: title "Terminal", shell chip "PowerShell", `+`, close; running command shows a mint dot, errors a rose line prefix. Splitter is a visible 8px grab line with a 2px dot handle on hover/focus (`role=separator`, arrows 24px, Home/End min/max). `Ctrl-J` send works; a flying ghost of the sent lines and a toast "Sent 3 lines to the terminal" (skips blanks: "Sent 3 lines, skipped 1 blank or comment").
- **Picker (`Ctrl-O`):** L3 dialog 840 x 520 centred 80px from top: input (20px) with a find icon; left list (320) of file rows (file glyph, name, dim relative dir), right preview (520) with matching line highlighted; footer chips `Enter` open, `Ctrl-N/P` or arrows move, `Esc` close, count "6 of 214". Empty query shows "Recent" first. No results: "No files match 'ordx'. Try fewer letters." Light: white glass.
- **States:** Empty ("Nothing open"): glyph, "Nothing open yet", primary "Go to file" (`Ctrl-O`), secondary "Browse folder" (`-`); saving: "Written orders.ts" in message line; dirty close attempt `E37` message; read errors: rose strip "Couldn't open that file. It may have moved." with Retry; terminal exited: "Process finished - Restart".
- **Focus order:** top bar, sidebar header switch, tree rows (one tab stop), tabs, editor buffer (Tab in Insert inserts spaces, Esc leaves; Ctrl-W h/l jumps), splitter, terminal. Vim keys per round 2 (`i a A I o O Esc v V h j k l w b 0 $ gg G x dd yy p u :`).

---

## 7. House controls kit (the "Kit" screen)

One screen, 1440 x 900, 3 columns of L1 sections: **Selection**, **Feedback**, **Surfaces**. Every control shown in default, hover, focus-visible, active, disabled, loading (where async) in a mini matrix (H18). Names and specs:
- **Button:** primary (gradient fill, ink text; one per view), secondary (L2 glass, rim), ghost (text), danger (rose text, rose rim on hover), icon button (32 x 32 visible, 32 minimum target; 24 hit min), loading (orbit spinner replaces icon, label stays). Heights 28 / 32 / 40.
- **Popover select:** trigger (L2, chevron) + L3 listbox (max 8 rows then scroll, selected has check and periwinkle text, hint line under each row optional, typeahead, arrows, Enter, Esc). Replaces every native `<select>`.
- **Segmented control:** L2 track, thumb is L3 glass with rim that slides 180 ms (transform); `role=radiogroup`; arrows.
- **Switch:** 40 x 24, on = mint glass with white knob and check glyph inside (H16), off = neutral; label always visible to the right; Space toggles.
- **Chip radio** (single) and **chip checkbox** (multiple): pill 28 tall, selected = periwinkle rim plus check icon; used for models, tools, engines.
- **Tooltip:** L3 mini, 12px, 400 ms delay (immediate on keyboard focus), also shows kbd chip; never carries critical-only info (H45).
- **Toast:** L3, bottom-centre above message line, 4 s (8 s with action), Orb or icon, sentence saying where things went ("3 cards added to Ready. Open board"), optional action (Undo, Open), pause on hover/focus, `Esc` dismisses; stack max 3. Success mint icon, error rose icon (persistent until dismissed).
- **Dialog:** L3, 520 default (640 settings, 840 picker), radius 20, title 20/700, body, footer with primary right and secondary left of it; scrim night 55%; focus trap; Esc closes; first field or safest button focused (never a destructive one).
- **Drawer:** L3 right panel, 520, slides 240 ms, same rules as dialog but non-modal for the rail.
- **Kbd chip:** mono 11, L2 pill with 1px rim, `white-space: nowrap`, a sequence `g c` is two chips with a thin "then".
- **Avatar / Presence:** the six states at three sizes (section 1) on dark and light, and a sample of custom agents.
- **Status dot:** 8px, plus text always (idle grey, working mint orbit, needs apricot, review butter, error rose).
- **Cost pill:** "$0.84" tabular 13/600, optional meter 48 x 4 (butter 80%, rose 100%), label "of $5.00". Format rules: 2 dp; under a cent shows "<$0.01"; >=$100 no decimals.
- **Empty state:** glyph 56 + title 16/600 + one line + one primary or link; max width 420; used for each data view.
- **Chip/proof pill:** neutral glass with a leading icon: "Tests passed" (mint check), "Review" (butter), "Needs you" (apricot bell). State chips always carry an icon plus words (H16).
- **Meter, skeleton, banner (info, warn, error), divider (rim line).**

---

## 8. Keyboard layer (`?` sheet and `Ctrl-K` palette)

**One command list** (a single array: `{ id, title, keys, scope, group, run }`) feeds both.
- **`?` sheet** (L3, 900 x 560, opens from `?` when not typing, from the top bar Help, and `:help`): left rail of groups, ordered **current context first**: "Here: Kanban", then "Chat", "Agents", "Home", "Editor (Vim)", "Databases", "Everywhere". Right side: two-column list `title ........ [kbd]`, search field at top ("Filter shortcuts"), the group matching the current screen preselected. Footer: "Ctrl-K to run any of these." Esc closes and returns focus. Every existing key appears (Ctrl-O, Ctrl-J, `-`, `:`, Alt-H, `/`, `n`, `g c/g a/g k`, `i`, `y a n`, Ctrl-Enter, Ctrl-+/-/0, Shift-Y, Shift-P).
- **`Ctrl-K` palette** (L3, 640 wide, top 96px): input (20px) "Type a command or search"; results grouped: "Go to" (Home, Chat, Kanban, Agents, Databases, Editor, a project by name), "Do" (New project, New chat, Run query, Approve plan, Open settings, Toggle theme), "Files and cards" (matches from the project: files `orders.ts`, cards `C-3`), "Recent". Shows max 8 rows (Hick), arrows move, Enter runs, `Tab` completes, `Esc` closes. Each row: icon, title, scope tag (right, tertiary), kbd chips. Scope-aware ranking: commands valid on this screen rise; invalid ones are hidden, not disabled, except when typed exactly (then they explain "Open a project first").
- **Empty result:** "Nothing matches 'xyz'. Try fewer words." + "Search files instead".
- **Per-screen hint rows** show at most 4 chips, always the same place (bottom of the stage on project screens, status right in Editor) and always end with `?` "more keys".
- **Rules:** bare-letter keys are ignored while any text input, textarea, contenteditable or the Vim buffer is focused (except Vim itself); `Esc` leaves the box first. Conflicts resolved: `n` = new project on Home; = "jump to what needs you" in project views; = "deny" only when an ask owns focus. The sheet states these in plain words.
- **Global:** `Ctrl-K`, `?`, `Alt-H`, `Ctrl-+ / Ctrl-- / Ctrl-0` zoom, `Ctrl-,` settings (new), `Alt-M` composer pill (new), `Ctrl-.` stop streaming (new), `Ctrl-Shift-N` new chat (new). All new ones are listed here so the dev can see what is added.

---

## 9. Settings dialog (gear)

**Question:** "Is Claude connected, how much may it spend, and can other apps use Urus?"
L3 dialog 640 x auto (max 760), **one scroll with three sections** (no sub-nav, Occam), sticky section headers, `Ctrl-,` opens, Esc closes. Footer: "Done" (primary), values save as they change (H21; each shows "Saved" for 2 s at the field).
1. **Claude sign-in:** segmented control "Claude Code login" | "API key". Login: status line with dot "Signed in as Claude Max" (mint) or "Not signed in" (butter), help "Run `claude` in a terminal to sign in. Urus never stores your login." and secondary "Check again". API key: password field "API key" (autocomplete off, paste allowed, show/hide toggle), help "Stored encrypted on this PC. Used for new chats.", secondary "Test key" with result line. Never echoes the key in toasts.
2. **Budgets:** three number fields with `$` prefix, stepper keys, helper line each: "Budget per chat. A chat stops when it has spent this much." (default 5.00), "Budget for this project" (only in a project window; "Leave empty to use the default"), "Budget per card. A worker on one card stops at this (default 2.00)". Validation on blur: min 0.10, max 1000, "Enter an amount between 0.10 and 1,000." (H26). Live summary "This month: $42.10 across 7 projects".
3. **Other apps (MCP):** title row with the **switch** "Let other apps see and act on what you edit" (off by default). When on: status dot "Running on port 47327" (mint) or "Starting..." / rose "Couldn't start: port in use"; **Port** number field (1024-65535, restart note "Changing the port restarts the server"); label **"Add Urus to Claude Code"** then a read-only mono block (wrap, 3 lines) with `claude mcp add --transport http urus http://127.0.0.1:47327/mcp --header "Authorization: Bearer <token>"` (token masked as `urus_...a4f2` until Copy; Copy puts the real command on the clipboard) and a **Copy** secondary button that turns to "Copied" with check for 2 s and toasts "Command copied. Paste it in a terminal." Row: "Token created Tuesday" + **New token** (secondary; confirm popover "Make a new token? The old one stops working." New token / Keep) + "Last used: 12 minutes ago by Claude Code" (or "Never used").
- **States:** Loading: skeleton lines; Error: rose banner per section; MCP off: command block hidden, helper line "Turn this on to get a command you can paste."; Light: same.
- Focus order: close X, segmented control, key field or check button, budgets, MCP switch, port, Copy, New token, Done. Initial focus: the first segmented control.

---

## 10. Cross-cutting

### 10.1 Motion (H33-H36)
- Micro 120 ms (hover, press), standard 220 ms (popover, tab), large 320 ms (drawer, dialog). Entering ease-out `cubic-bezier(0,0,.2,1)`, exiting ease-in 160 ms. Only transform and opacity.
- Ambient: **one** (the working orbit). Backdrop washes are static (a one-time 1.2 s fade-in when the app opens; not looping).
- `prefers-reduced-motion`: no orbit, no breathing, no slides (instant), no number ticks; flashes become a static colour change. Feedback never removed: states still change colour, face, badge, text.

### 10.2 Accessibility floor
- Contrast: text 4.5:1 and UI parts 3:1 measured against the **opaque fill** of the glass, in both themes. Computed here: dark text `#eceeff` 15.1 on L2, secondary 7.9, tertiary `#8a90c0` 5.1-5.6; modes on `#151833` 7.5-13.0; ink on every identity hue 8.4+. Light values in 0.3 are 5.0-5.3 minimum for hues.
- Focus ring 2px periwinkle + offset (3:1+ on both L1/L2/L3 in both themes; in light use `#6d4ee6`). Never `outline: none` without replacement.
- Hit targets: 24 x 24 minimum, controls 28 / 32 / 40 tall.
- **One polite live region** (hidden, `aria-live=polite`): receives needs-you arrivals, run finished/failed, toast text, mode changes in Vim ("Insert mode"). The message line and the toasts are not themselves live (avoid duplicate announcements).
- Roles: tabs (tablist/tab, roving), grid (DB result), listbox (popover select), menu (shelf/card menus), dialog (aria-modal), complementary for drawer, switch, radiogroup, status for cost? (no; keep to live region).
- Esc order: closes the top-most overlay only, returns focus to the opener; inside Vim Esc that closes an overlay does not change mode (round-2 rule kept).
- Reflow: min window 1100 x 700; at < 1200 the rail shows 3 presences + "+n", Kanban narrows Done/Inbox to 160; below 1100 not required.

### 10.3 Void budget (each screen vs the 15% rule)
Home 3% slack, Chat empty fills by hero + chips + recents + composer, Chat active scroll-fills, Kanban full height columns, Agents floor 300 + molds 300 + mini rail, Databases left column filled by tree + grid panel flexes and the inspector, Editor `~` fillers, Kit full, `?` and palette are overlays. Any panel shorter than its container gets `flex: 1` or a designed empty state; never a bare black.

### 10.4 Copy rules
Sentence case everywhere ("Visual line", "Needs you", "New project"). Verbs first on buttons. No jargon in chrome ("agent", not "worker/mold" outside the Agents mold list heading "Agents you can call"). Money 2 dp. Times human ("3 h ago", "yesterday", "29 Oct"). Errors: what happened, why, what to do. Never "Something went wrong."

### 10.5 How the direction shows up (summary per screen)
- Home: a lit hero floating over washes; lamps on cards mean state.
- Lobby rail: the same orbs on every sub-tab; the room is always occupied.
- Chat: the brain under a stage light; plan card is the brightest glass in the app because it is the decision.
- Kanban: warm Needs-you column is the only warm region; working cards carry a mint lamp.
- Agents: perspective floor with desks and lamps; idle ones asleep but actionable.
- Databases: the lit editor band and the grid as a display; inspector as a gauge; nested chips and sparklines.
- Editor: one rim colour that changes with mode; `~` rows; which-key panel as a floating instrument.
- Light: Dawn glass: frosted white, coloured soft shadows instead of bloom, identical structure.

### 10.6 Choices worth defending (UX trade-offs)
- Home offers "Open"/"Review", not inline Allow: a permission needs its context (Cognitive Load); decisions inline live in Chat, drawer and Kanban.
- Identity hue vs state: separating them costs some colour richness but prevents "is builder blue or is it working?" confusion (Similarity, H16).
- Glass blur is cosmetic; the contrast rule is against opaque fills so the look never lowers accessibility.
- New keys added (`Ctrl-,`, `Alt-M`, `Ctrl-.`, `Ctrl-Shift-N`, `g n`, `c`, `r`, `e`, `p`): all in the one command list, none replace an existing key.
- Not designed (out of scope): worktree/parallel writers view, window resize below 1100 px, per-project settings beyond budgets.
