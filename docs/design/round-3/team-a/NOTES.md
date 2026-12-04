# Urus round 3, Team A: "The living studio" (polish pass after UX review)

## Direction
- The company of agents is the hero. The brain, builder, reviewer and scout are little people with a face, a colour, a prop and a desk lamp, and they are on screen everywhere: top bar, presence strip on every Sessions tab, Kanban cards, chat objects, Home briefing, status bar.
- Projects are objects on calm shelves: seven books with their own emblem that carry live state. In light they are pastel spines with a deep emblem.
- Calm Night stays. Warmth and motion come from the cast (lamp cone, a hop on Done, a shake on Failed), never from decoration. Only the lamp is ambient; at most two faces move at once.

## Token changes (all in `:root`, light twin in `:root[data-theme=light]`)
Carried from the first pass, dark / light:
- Agents: `--ag-brain #c9a7ff / #7a55d6`, `--ag-builder #7cc7ff / #1f78b8`, `--ag-reviewer #b5e48c / #4a7a1e`, `--ag-scout #ff9ec7 / #b8346f`. Prop `--hat` = `--butter` / `#ffd27a`.
- Signals: `--wait` = apricot (needs you), `--ok` = mint, `--err` = coral, `--focus` = periwinkle. One apricot-to-rose gradient button per view, always the next ask.
- Surfaces: `--s1 #151833 / #fefcff 72%`, `--s2 #1c2043 / #f3eeff`, `--s3 #222752 / #ffffff`, `--s-warm`. Elevation `--e1 0 1px 2px`, `--e2 0 8px 24px`, `--e3 0 24px 64px`.
- Spines `--sp-*`, plank, motion `--d1 120ms --d2 240ms --d3 320ms`, mode colours unchanged (Normal `#93a6ff`, Insert `#74e6c0`, Visual `#ffb987`, Visual line `#ff91b4`, Command `#ffdb8a`).
Changed or new in this pass:
- Studio floor: `--wall` is now night indigo (`mix(ink-3 78%, ink-1)` / `#e9e0fb`), `--wall-2` skirting (`mix(ink-4 55%, ink-2)` / `#ddd2f6`), `--flr` (`mix(ink-3 93%, apricot)` / `#f4e6d8`), window sky `--sky-top` (`ink-0` / `#bfdcff`) to `--sky-bot` (project colour dusk, `mix(sp-atlas 58%, ink-3)` / `#ffd9bf`), skyline `--sky-fx`, desk `--desk-top` / `--desk-fr` (`mix(ink-4 70%, apricot)` and `mix(ink-3 70%, apricot)` / `#efcfae` and `#dcb28b`), whiteboard `--board #f4efe6`, `--board-ink #2a2443`.
- Light faces: `--face-ink` is now `#2a2443` (was white). Bodies are `mix(--ag 40%, white)` with a warm 1.4 px outline, so they keep their warmth.
- Light AA: `--apricot #a63e12` (was `#b8481a`), `--mint #0a6f52` (was `#0b7c5c`), `--coral #b02358` (was `#c42a65`). New `--tint` (16% dark, 12% light) for status chip fills.
- Light spine: `.book .sp` = `mix(--sp 15%, white)`, emblem in the deep tone, 2 px deeper edge. Dark unchanged.
- Sizes: text floor 12 px (`--t-xs`); `.count` 20 px, switch 40 x 24, checkbox hit area 24 x 24 (visual box 18), shelf chevron 24 x 24.
- Contrast measured (WCAG ratio, solid approximations of the translucent surfaces): dark text-3 on s1 5.64, on s3 4.62; apricot on s1 10.4, on 16% tint 7.3; light text-3 on s1 6.0; apricot on 12% tint 4.9, mint on tint 4.8, coral on tint 5.0; on-accent on apricot 10.4 dark / 6.1 light, on rose 8.3 / 5.1.

## Component kit (Kit and Kit: states screens)
Avatar (4 characters x 7 states), lamp, desk tile, book, status chips, proof pill, cost pill, status dot with labels, kbd chip, buttons (primary gradient, secondary, ghost, small, warn, apricot outline `.ow`), segmented, switch, chip radio, popover select, tooltip, toast with Undo, dialog, drawer, empty state, meter, skeleton, error row, ask card, plan card, permission ask with collapsed row, running object, Kanban card with progress, column footer, free-desk slot, result grid, nested chips, sparkline, which-key, ER summary. The states row (Kit: states) shows default, hover, focus, pressed, disabled and loading for button, primary, switch, chip radio and select.

## How presence works
One function draws every face: `av(agent, state, size)`; one function draws every lamp: `lamp(size)`. State is a data attribute on the avatar and on its desk and drives six channels so colour is never alone: ring, lamp, face, motion, text label, desk glow.
| State | Ring | Lamp (28 px strip, 40 to 52 px floor) | Face | Motion | Label |
|---|---|---|---|---|---|
| idle | none | dim shade, ember bulb, no cone | smile | none (breathes only on hover or focus) | "Last: ..." |
| starting | agent colour | lit, cone | wide eyes | ring pulse | "Starting" |
| working | agent colour | shade in agent colour, glowing bulb, cone of light on the character, desk pool of light | eyes down, flat mouth, prop acts | prop animation, cone pulse | one-liner, timer, cost, card id |
| waiting | apricot | off (outlined shade, no bulb, no cone) | raised brows, "!" bubble | none | "Waiting for you: ..." (click opens that ask) |
| done | mint | dim | grin, sparkle | one hop | "Finished C-7" |
| failed | coral | off | worried, sweat | one shake | reason in plain words |
| off | dashed | off | eyes closed | none | "Brain can't use this one" |
Motion budget: `capMotion()` marks the 2 largest animated faces on screen with `data-m`; every prop animation is gated on it, so a screen never has more than 2 moving characters plus lamps. `prefers-reduced-motion` stops all of it and keeps a static halo and cone.
Priority when several apply: waiting > failed > working > starting > done > idle > off. The brain and scout states are computed from the real asks (`cur()`), so answering an ask changes every tile, chip and count at once. Waiting tiles no longer carry y/n chips; clicking one focuses its ask in Chat.

## Keyboard layer (one list, `CMD[]`)
- `CMD` binds the keys (`dispatch()`), fills the `?` sheet and fills the palette. Each entry has `k` (shown), `bind`, `run`, `av` (when it applies), `w` (sheet note) and `pal:false` to hide it from the palette. Entries with no `run` are native behaviour that works (Enter on a focused book, card or desk; Space on a switch; Ctrl +/-/0; Esc).
- Roving tabindex: `[data-rove]` containers (`home` books, `board` cards and asks, `agents` desks, `strip` tiles) keep one tab stop; `h j k l` and the arrow keys move by geometry (`rove()`). Kanban dropped from 25+ tab stops to 12, Home to 21.
- Asks (Chat): exactly one ask has focus (apricot ring, `j` / `k` to move). `y a n` act only on the focused permission, the toast names it ("Allowed once: git rm -r src/routes/v0"), a second press within 700 ms is ignored, and with no permission waiting nothing happens. `p` and `e` need a plan. The hint line under the composer names the target.
- Home `/` search (a real input that filters books), `1 2 3` open the asks, `n` new project. Chat `i` focuses the composer, `Ctrl Enter` sends, `1` to `4` starters on the empty chat. Kanban `r` starts the first Ready card, `]` and `[` move a card between Inbox and Ready, `a` and `s` only with a card open. Agents arrows or `h l`, Enter peeks, `n` new agent. Editor `-` netrw, `Shift Y`, `Shift P`, `Ctrl J`, `:`; Databases `s` sorts, `Alt Up` and `Alt Down` walk the history.
- `?` sheet: sized to content, notes the conditional keys, footer says "In the editor, ? is search: press F1 or type :help." Palette: only commands that apply here, chips only on project and file rows, footer with Enter, Tab (completes), arrows and Esc, an Ask the brain row always visible.
- Card drawer: focus always goes to the title, Tab and Shift-Tab are trapped inside, the board behind is `inert`, Esc returns focus to the card.

## Three choices I am proudest of
1. The lamp is a real object (arm, shade, bulb, cone of light) that lights the character and the desk when they work, goes dark when they wait on you, and is the only ambient motion.
2. One list of commands binds the keys, draws the sheet and fills the palette, and every ask has a single focus, so `y` can never answer something you did not see.
3. Agents is a studio: night window with the project's dusk, the brain's whiteboard with C-3, C-4, C-13, desks with papers and a mug, and a mold card under each desk, aligned to its column.

## Implementation map
- `src/renderer/styles.css`: token block, elevation, buttons and states, chips, kbd, switch, segmented, popover, toast, dialog, drawer, `.av` character styles, `.lamp`, skeleton, status bar, reduced-motion block.
- `src/renderer/projects.css` + `projects.ts`: briefing card (two-line rows, footer link), company strip, shelf and book (pastel spines in light), search input, plank, new project dialog, shelf menu.
- `src/renderer/sessions.css` + `sessions.ts`: project frame, sub-tabs, presence strip (`desk()`, `lamp()`, 76 px tiles), chat list grouped Needs you / Today / Earlier with a last-7-days card, one 720 px column for transcript and composer, `PERM`, `pendAsks()`, `focusAsk()`, ask rows, plan card, running object, composer textarea and hint line, agents floor (`.floor`, `.wb`, `.win`, `.dk`, `.tbl`) and mold cards (`.molds`, `.mc`), new agent drawer.
- `src/renderer/board.ts`: Kanban columns with footers, `kcard()` (proof pill only from Review on, estimate in Inbox and Ready, progress in Doing), `askHTML()` and the Needs you cap of 3, free-desk slot, Parked lane, card drawer with focus trap, Accept and Send back.
- `src/renderer/dbview.ts`: connection cards, schema tree with the ER summary, wrapping SQL editor, error state with "Did you mean" chip, grid with sort, nested chips, sparkline, history and scout panel.
- `src/renderer/view.ts`: top bar (chip `aria-label`, count once on the chip and once on Kanban), `go()`, `CMD[]`, `dispatch()`, `rove()`, `?` sheet, palette, `capMotion()`, inert and focus handling.
- `src/renderer/status.ts`: per-view status bar, toasts that name the target, one polite live region.
- `src/renderer/claudesettings.ts`: Settings dialog (sign-in choice shows the key field only for API key, neutral "Not tested yet", focus on the selected radio card; Budgets with spend meters; Other apps with MCP switch, port, `claude mcp add`, Copy, New token, last used; Appearance).
- Editor (existing code): `~` filler, which-key panel anchored to the editor card, terminal with scrollback and a Ctrl J hint, netrw toggle.
- The dashed "Prototype" pill (Screens menu and Dark / Light) is dev chrome only and does not ship.

## Prototype notes
- Screens menu: Home, Chat empty, Chat active, Kanban, Agents, Card drawer, Databases, Databases error, Editor + terminal, `?` sheet, Ctrl-K palette, Settings, Settings Budgets, Settings Other apps, Kit, Kit states. Hash links work (`index.html#agents`).
- Checked in a real browser at 1440 x 900, dark and light, 17 PNGs each in `shots/` (the which-key state included), no console errors. A scripted key test confirmed: `/`, `1`, `j`, `l`, `i`, `y` (second press ignored), `p` (second press ignored, 15 cards not 18), `g k`, `j`, ArrowRight, `]`, `r`, Agents arrows and Enter, drawer focus and Tab trap, starters, palette filtering, `-`, `Shift Y`.
- Known limits: the review object is not in the Chat shot (it lives in Kanban and the drawer, to keep one focused ask on screen); the contrast numbers use solid approximations of translucent surfaces; Hallmark sloplint was not re-run after this pass.
