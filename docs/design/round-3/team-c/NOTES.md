# Urus round 3, Team C "Night glass"

## Direction (3 lines)
- Cinematic depth: the app is a night room, panels are layered glass with a real light rim, and light only ever means state (agent halo, needs-you amber, error rose, mode colour, focus).
- Agents are luminous presences (a face, a hue, a halo) shown the same way on Home, the lobby rail, chat, Kanban, the studio floor and the drawer; Databases and the editor are instruments (lit SQL band, profile gauges, mode-coloured rim).
- Dark is the main room; light is "Dawn glass": frosted white, lavender/peach/mint wash, coloured soft shadows instead of bloom, deep state hues with cream ink.

## Files
- `index.html`: one file, inline CSS/JS, no network. Open it at 1440 x 900. Top-right "Screens" menu (14 screens plus Dark/Light); the real nav, tabs, `?`, `Ctrl-K`, `Ctrl-,`, `Alt-H`, `g c|a|k`, `n`, and in Editor `i v V : g Esc` all work.
- `shots/<screen>-<dark|light>.png`: renders of every screen in both themes.

## Token changes (names and exact values)
Kept: ink `#0a0b1a #151833 #1c2043`, text `#eceeff #a7acd6 #8a90c0`, mode colours (`#93a6ff #74e6c0 #ffb987 #ff91b4 #ffdb8a`), error `#ff7a8a`, system fonts, radii family.
New or changed (dark / light):
- Backdrop: `--bg0 #0a0b1a / #ece5ff` plus three static washes (periwinkle top-left, rose bottom-right, mint low-centre) at 13/10/8% alpha / lavender `#e4d9ff`, peach `#ffe6d6`, mint `#d9f6e8`.
- Elevation ladder: `--g1 rgba(21,24,51,.62) / rgba(254,252,255,.55)`, `--g2 rgba(28,32,67,.72) / rgba(254,252,255,.78)`, `--g3 rgba(35,40,87,.93) / rgba(255,255,255,.96)`; blur 18 / 12 / 28 px; `--rim-a/--rim-b` 1px gradient border (`.l1 .l2 .l3::before`); shadows `--sh1/2/3` (black in dark, lavender `rgba(60,40,140,.14/.24)` in light). Contrast is checked against the opaque fills `--f1 #151833 --f2 #1c2043 --f3 #232857` (light `#f6f1ff #fefcff #ffffff`).
- State hues in light: periwinkle `#6d4ee6`, mint `#0b7c5c`, apricot `#b8481a`, rose and error `#c42a7c`, "butter" becomes blue `#1f6fc0`; modes use these. Text `#2a2443 #4d4770 #5f5982`.
- `--on-acc` ink on the gradient (`#1a1030` / `#2a2443`), `--on-fill` ink on solid state fills (`#1a1030` / cream `#fffaf3`).
- Agent identity hues (disc fill only): brain `#c9a7ff`, builder `#7cc8ff`, reviewer `#a8f0a0`, scout `#8ce6ee`; face ink `--face #14163a / #2a2443`.
- Accent grammar: gradient `#ffb987 -> #ff91b4` is only the one primary action per view; apricot solid = needs you; periwinkle = selected nav, focus, Normal; mint = working; rose = error; butter = to review. Theme, settings, tabs are neutral glass.
- Type: added 11 px (kbd, meters), 28 px (empty headline), 40 px (Home headline). Money is always 2 dp.
- Focus: 2 px `--focus` ring, 2 px offset, plus a 5 px glow (`#93a6ff` / `#6d4ee6`).

## Component kit (Kit screen shows all of them)
Buttons (primary / secondary / ghost / danger / icon / hover / focus / disabled / loading), popover select, segmented control, switch (with check glyph), chip radio and chip checkbox, tooltip, toast (says where things went), dialog, drawer, kbd chip (with "then" sequence), avatar/presence (six states, three sizes, custom hues), status dot (always with words), cost pill with meter (warn at 80%, over at 100%), proof and state chips, banner, skeleton, empty state, elevation ladder.

## Presence: how characters work
- One component `orb(agent, state, size)`: a disc in the identity hue with a face, an accessory per agent (brain: thinking ring, builder: hard-hat brim, reviewer: glasses, scout: antenna), a halo and a state badge.
- States: Idle (dim, closed eyes, "z", no halo), Working (mint ring and bloom, a 90 degree arc orbiting every 3.2 s, focused face), Needs you (solid apricot ring, raised brows, bell badge, one pulse then still), Review ready (butter ring, smile, check), Done (smile, mint check), Failed (dashed rose ring, x eyes, cross).
- Signals are never colour alone: face, badge and words repeat the state ("Waiting: wants to run npm install", "Working 1:05 $0.18"). Every orb has `aria-label` and a title with the same sentence. The working orbit is the only ambient animation; reduced motion freezes it into a static arc.
- Where it shows: lobby rail on every Sessions tab (mini rail on Agents), studio floor desks (lamp line on the card top edge: mint, apricot, butter), chat list, plan card, permission ask, running-agent object, Kanban cards and asks, drawer header, Home briefing, project card stacks, top-bar project chip dot and count.
- Cast of the demo: brain waits on a plan, builder waits on a permission, reviewer is working on C-6, scout is free.

## The 3 choices I am proudest of
1. The orb: one luminous face object whose halo, badge and expression say the state, so the room is never empty and nothing relies on colour.
2. The elevation ladder with a real light rim (1px gradient border from a bright top-left): the plan card and Needs-you column are the only warm, brightest glass, so the decision is the brightest thing on the page.
3. Databases as an instrument: the SQL band is a lit window, nested cells are compact expandable chips (`{ok: 3,950, late: 140, +1}`, `[5 items]`), the histogram is an inline sparkline, and the profile panel reads like gauges.

## Assumptions and open points
- `Shift-Y` is shown as "Copy to the clipboard" in Editor; confirm what the real key does.
- Home "Needs you" is deliberately Open/Review, never inline Allow (a permission needs its context); decisions live in chat, Kanban and the drawer.
- Blur is cosmetic: every contrast value is computed against the opaque fill. Headless render here ran without GPU, so the real blur is stronger than the screenshots.
- Hallmark sloplint (app scope): 0 FAIL. About 160 REFLEX on gate 24b (a 2 px grid for dense toolbar chrome), not waived because the waiver was rejected by the linter's word guard.

## Implementation map
- `src/renderer/styles.css`: tokens (both themes), washes, elevation ladder and rim, buttons, kbd, seg, pills, cost, scrollbars, focus, reduced motion, toast, dialog, popover, switch.
- `src/renderer/view.ts`: top bar (project chip, tabs, palette trigger, help, gear, theme), no 3 px project edge, message line.
- `src/renderer/status.ts`: per-view status bar (Databases shows the connection, Editor shows mode pill and crumb).
- `src/renderer/projects.css` / `projects.ts`: Home headline, briefing hero (Needs you, Running, Cost), shelf headers, project cards with lamp and state chip, shelf and card menus, new project dialog.
- `src/renderer/sessions.css` / `sessions.ts`: lobby rail, orb component, chat empty and active, composer pill and popover, plan card, permission ask, running and review objects, studio floor, mold rows, drawer.
- `src/renderer/board.ts`: Kanban columns, cards, typed Needs-you asks, drop zones, Parked rail.
- `src/renderer/dbview.ts`: connections, schema tree, wrapping SQL band, grid with fixed columns, nested chips, sparkline, profile panel, footer.
- `src/renderer/styles.css` (editor section): mode rim, `~` filler, which-key panel, terminal skin.
- `src/renderer/claudesettings.ts`: Settings dialog (sign-in, budgets, MCP with copy command).
- One shared command list (`CMDS` in the prototype) should live next to `view.ts` and feed both the `?` sheet and the `Ctrl-K` palette.

## Review fixes in this pass (UX lead findings)
- Focus: `render()` still rebuilds the DOM, but `fkOf/fkFind` restore focus by a stable key (tag + `data-act`/label/id + index). Openers store `S.ret`; closers (`closeLayer`) return focus to the opener. Popover, drawer, overlays take focus on open, drawer and dialogs trap Tab, Esc closes the topmost layer.
- Palette: real combobox (`role=combobox`, `aria-activedescendant`, listbox/option), ArrowUp/Down, Enter runs, Tab completes, live region says "N results". It reads the same `CMDS` list as the `?` sheet and runs through `RUN[id]`; context commands come first, "Approve plan" and permission answers hide when nothing waits.
- Keys wired as demos: `y a n`, `p`, `[ ]`, `r`, `c`, `Shift-P`, `s`, `-`, `Ctrl-J`, `Ctrl-Enter`, `Ctrl-+ / - / 0`, `Ctrl-.`, `Alt-M`, `Ctrl-Shift-N`.
- Light AA: pills use deep ink text on tinted fills; the contrast script (`review/r3_contrast.mjs`) reports 0 light failures; dark reports only the gradient-button false positives.
- Home: headline has air, first Needs-you row carries the gradient primary, hero is 304 px tall so all four rows fit, cost bars have tooltip and 24 px hit area. Kanban: proof chip wraps, Blocked/Failed are 44 px pills, drawer slides the board and makes it inert, permission row is one line. Agents: five desks, lit pool under each orb, lobby collapses to one line on this tab. Editor: which-key docked above the status bar with "Esc cancel". Databases: totals row styled as summary, hollow dot for "Not connected", mode pill once. Message line only in the editor.
- Last touches: Kit tooltip no longer stretches, terminal splitter has a 24 px hit area, Done column footer wraps instead of clipping.
- Overlay entrance motion is a fade/transform of 180-240 ms and a plain fade under `prefers-reduced-motion`.
- Re-check commands: `node review/r3_shots.mjs` (all shots), `node review/r3_test.mjs` (keyboard), `node review/r3_contrast.mjs`, `node review/r3_audit.mjs` (targets, clipping).
