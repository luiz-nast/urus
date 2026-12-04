# Urus round 3, Team B "Calm precision" (revision after UX review)

`index.html` is one self-contained file (inline CSS and JS, system fonts, inline SVG, no network). Open it at 1440 x 900. The dashed "Screens" menu (top right) jumps to every screen. The sun and moon control switches theme. URL params `?s=<screen>&theme=light` open a state directly. PNGs of every screen in both themes are in `shots/` (30 files).

## Direction in 3 lines
1. Apple-calm restraint, Google clarity: one accent per screen with one meaning ("your move"), a strict type scale, hairlines instead of boxes, an elevation ladder (canvas, surface, raised, overlay).
2. Presence is quiet and exact: four faces (builder, reviewer, scout, brain) from one shared state model, so the same agent never says two different things on two screens.
3. The keyboard layer is part of the look: chords are printed on buttons and in the dock, and every chord is a real, working command from one registry.

## What changed in this revision
Blockers:
- Dead or lying chords: one registry (`CMD`) now drives the `?` sheet, the Ctrl-K palette, the dock hints and the key dispatcher. A chord that is not in the registry is not drawn, and a chord that is drawn is handled. Dock hints are filtered by the current context, so `y a n` only shows when an ask is on screen. Zoom chords were removed from the sheet because they are Electron-native and not drawn here. `a` now gives its own toast ("Always allowed for Atlas API").
- Focus and Esc: opening an overlay stores the opener, and closing restores it (fallback: the main region). Re-rendering keeps focus by signature. Keyboard focus rings show for keyboard input only, so programmatic focus does not draw a ring after a mouse click.
- Chat streaming: Send is disabled on an empty draft; while streaming it becomes Stop (Esc also stops); a stopped run says "Stopped. What you saw is kept."; a "Jump to latest" pill appears when scrolled up; older turns collapse into an "Earlier: 2 messages" hairline. Empty chat goes to the first chat by sending.
- Single accent: exactly one filled primary per view, chosen by `firstAsk()` (the oldest waiting ask). Others are outlined.
- Contrast: see the table below.

Majors: presence contradictions removed (brain is waiting with "Proposed a plan of 3 cards", waits are consistent across Crew bar, rail and cards); Databases fills its lower half with a column profile strip and a 7-row query history (Ctrl-H); sort on headers; `+0` map chips removed; Kanban hides proof and cost until a card starts, anchors drop zones at the bottom, adds column footers, a Parked list and an undo toast; Home rows no longer run on and ghost cards are gone; the palette dedupes by label, has Recent, and scopes (`>` commands, `@` files, `#` projects) with "Not available here" reasons; Agents has a 5-column desk grid, 64 px faces, a desk line with a lamp glyph, state words and "Let the brain use this agent" switches; Settings focus order and the MCP command block were fixed.

Minors done: New project dialog (Ctrl-Enter creates), hit targets (checkbox, switch and splitter click areas expanded with `::after` to 32 to 40 px, the 1 px overflow fixed by making the live region `position:fixed`), Editor visual selection and `~` clipping, Drawer starts at the top with a collapsible timeline and calm focus, Kit fits, avatar sizes in two columns, and a real tooltip replaces `title=`.

## Token changes (declared at `:root`, light in `:root[data-theme=light]`)
| Token | Dark | Light |
|---|---|---|
| `--canvas` / `--surface` / `--raised` / `--raised-hover` | `#0a0b1a` / `#0f1229` / `#171b3b` / `#1f2450` | `#ece8f8` / `#f6f3fd` / `#fefdff` / `#f1edfb` |
| `--hair` | `rgba(167,172,214,.15)` | `rgba(42,36,67,.14)` |
| `--hair-mid` (new, dividers that must be seen) | `rgba(167,172,214,.30)` | `rgba(42,36,67,.30)` |
| `--hair-strong` (control edges, raised from .34/.36) | `rgba(167,172,214,.56)` | `rgba(42,36,67,.56)` |
| `--accent` / `--accent-soft` / `--on-accent` | `#ffb987` / unchanged / `#2a1608` | `#a83f14` / `rgba(168,63,20,.08)` / `#fffaf3` |
| `--mint` (also insert mode, string syntax, project colour 2) | `#74e6c0` | `#0a7456` |
| `--m-visual` and `--syn-num` | unchanged | `#a83f14` |
Other tokens (text, coral, agent hues, term, radii 6 / 10 / 14 / 20, spacing 4 / 8 / 12 / 16 / 24 / 32, type scale) are as in the previous revision.

Contrast, computed from the real tokens by a script (needs 3:1 for control edges, 4.5:1 for text):
- Dark `--hair-strong` on canvas, surface, raised, raised-hover: 3.45, 3.42, 3.30, 3.10.
- Light `--hair-strong`: 3.41, 3.52, 3.60, 3.46.
- Light accent as text: 5.16, 5.66, 6.12, 5.39. Light mint on canvas 4.79. Light coral on canvas 4.52.
- On-accent text on accent fill: dark 10.31, light 5.97.

## Component kit additions
Real tooltip (`data-tip`, optional `data-chord`, 500 ms delay, also on focus), stream controls (disabled Send, Stop, Jump to latest), field states with an error that says what to do, kbd chips that never wrap, avatar sizes 20 to 72, status dot with glyph from 32 px. Editor keys are flagged `ek` in the registry and handled by `editorKey`.

## Presence model
One `S.crew` object holds state, one-liner and wait time per agent, and every surface reads it. Idle agents show their last line (`S.last`). State words: working, waiting, done, failed, off duty. Lamp glyph on desks mirrors the dot. The permission ask has waited 11 min (oldest, so it gets the filled button) and the plan 4 min; the pixel garden waits 6 min. Answering an ask flips the agent on every surface at once.

## Three choices I am proudest of
1. The Crew bar: four faces always present, one outlined "need you" button as the only warm thing on the bar.
2. One accent, strictly, decided by data: `firstAsk()` makes exactly one primary per view and downgrades the rest.
3. One command registry that makes the keyboard layer honest: what is drawn is handled, what is unavailable says why.

## Keyboard layer
`CMD` is a list of `C(label, keys, group, where, opts)`. Options: `run`, `when`, `dock`, `dockKeys`, `multi`, `ek`, `nav`, `hide`, `always`, `pal`. `en(c)` is context plus `when`; global commands are disabled while an overlay is open unless `always`. The dock shows entries with `dock` that pass `en`. Roving keys on Kanban: `j k h l`, `Enter`, `]`, `[`, `n`, `r`. Agents: `n`, Enter, Space. Databases: Ctrl-Enter, Ctrl-Shift-E, Ctrl-O, `/`, Ctrl-H.

## Focus model, and a warning
The prototype re-renders with innerHTML and restores focus with `sig()` and `refocus()` (tag, id, data attributes, aria-label, text, plus nth index). `openOv` saves the opener and `closeOv` restores it. This exists only to make the prototype behave. The real TypeScript app must not copy the innerHTML re-render pattern: keep DOM nodes stable, update in place, and store the opener element reference.

## Implementation map
| Piece | Real file |
|---|---|
| Tokens, ladder, type, kbd, buttons, seg, switch, chips, avatar, dot, tooltip CSS | `src/renderer/styles.css` |
| Home briefing, shelves, project cards, new project and shelf menu | `projects.css`, `projects.ts` |
| Crew bar, chat (stream, Stop, Jump), composer, asks, plan card, agents studio, drawer | `sessions.css`, `sessions.ts` |
| Kanban columns, asks, parked list, undo toast | `board.ts` (plus `sessions.css`) |
| Databases grid, profile strip, query history, schema tree, saved queries | `dbview.ts` |
| Top bar, tabs, project chip, theme control, overlays (`?`, palette, dialogs), focus restore | `view.ts` |
| Dock (status bar, chord hints filtered by context) | `status.ts` |
| Settings dialog | `claudesettings.ts` |
| Command registry (`CMD`, `en`, dispatcher) feeding `?`, palette, dock | a new shared module used by `view.ts` and `status.ts` |

## Checks run
- Behaviour test in Edge headless (puppeteer-core), 29 checks, 0 fails: `g n`; Kanban `j k l h ] Enter n` with focus kept; Esc restores focus; agents `n` and Space; Databases Ctrl-Enter (Running, then 21 ms); Chat Send disabled, Ctrl-Enter streams, Esc stops; `a` and `y` toasts; Ctrl-K and `?` then Esc land on main; focus survives re-render; palette dedupe and `@` scope; no page scroll at 900; tooltip after 500 ms.
- Contrast script (numbers above), all pass.
- Hallmark sloplint: 0 FAIL.
- 30 screenshots (15 screens x 2 themes) regenerated, 0 console errors.

## Known limits
- Zoom chords are not in the sheet (Electron-native).
- Vim in the editor is a small subset handled by `editorKey`.
- The default Chat active shot holds the streaming text at a partial line.
- Esc-restore for popup menus uses the same stored opener; menus opened by pointer restore to the trigger.
- Reduced-motion fallbacks exist but were not visually checked.

## Screens
Home, Chat empty, Chat active, Kanban, Agents, Card drawer, Databases, Editor and terminal, Editor which-key, Picker, `?` sheet, `Ctrl-K` palette, Settings, New project, Kit. Each in dark and light.
