# Round 3: UX craft evaluation (design-better heuristics + Laws of UX)

Judge: UX craft (design-better skill). Method: each `index.html` opened at 1440x900 in headless Chrome through puppeteer-core (file:// URL), every screen in the Screens menu in dark and light (84 renders of my own, plus each team's `shots/`). I ran a keyboard pass on every team (`Tab`, `?`, `Esc`, `Ctrl-K`, `y`/`n`, `g k|a|c`, `Alt-H`), a DOM probe for clipped text and page overflow, and read each NOTES.md. No team had a page error or any network request. Light mode is a designed twin in all three. I did not edit the designs.

Heuristics are cited as H#. Laws are cited by name.

## Criteria (each 1-10)

1. **State clarity.** Can he answer "what needs me, what is running, what did it cost" from any screen? (Selective Attention, Von Restorff, H16, H48.)
2. **Information flow and brief coverage.** Each screen answers one question in order, and every critic finding is solved (life and characters, dead lower halves, chrome leaks, Home, Databases, accent, keyboard, editor). (Cognitive Load, Hick's Law, Zeigarnik, H31.)
3. **Keyboard-first operability.** `?` sheet, `Ctrl-K`, existing keys kept, focus and `Esc`. (H37, H20, Jakob's Law against the existing Urus keys.)
4. **Accessibility and interaction craft.** Live region, dialog semantics, focus ring, reversal, feedback, reduced motion. (H17, H21, H22, H32, H36, H38, H40, H49.)
5. **Layout integrity.** No clipping, no void over ~15%, one primary action. (H1, H3, H4, H6, Prägnanz.)
6. **Buildability in Electron.** Maps onto the real files, system fonts, no exotic tricks, cost of motion and blur. (Occam's Razor.)

## Scores

| Criterion | A: Living studio | B: Calm precision | C: Night glass |
|---|---|---|---|
| 1. State clarity | 9 | 8 | 9 |
| 2. Flow and coverage | 9 | 7 | 8 |
| 3. Keyboard-first | 9 | 9 | 9 |
| 4. A11y and interaction craft | 8 | 8 | 9 |
| 5. Layout integrity | 7 | 8 | 7 |
| 6. Buildability | 6 | 9 | 6 |
| **Total (60)** | **48** | **49** | **48** |

**Winner: Team B, "Calm precision" (49/60).** It is a one-point win. A is the best answer to the owner's first critic (life, characters) and C is the best on accessibility, so the graft list is large and mostly flows from A and C into B. If buildability were not scored, A would win.

## Per-team findings

### Team A: The living studio (48)
- **Strong.**
  - Characters are everywhere with one `av()` and one `lamp()`. The presence strip (avatar, state ring, lamp, live one-liner, timer, cost, card id) sits on Chat, Agents and Kanban. Agents is a real studio floor: night window, the brain's whiteboard with C-3/C-4/C-13, desks, a mold card under each desk. Nothing else in the three answers "a lobby of agents working in a company" this directly (Selective Attention, Von Restorff, Aesthetic-Usability Effect).
  - State is redundant, never colour alone (ring, lamp, face, motion, label; H16). Priority is explicit (waiting > failed > working). The brain and scout tiles are computed from the real asks, so answering one changes tiles, chips and counts together (H48).
  - Best focus model: roving tabindex on books, cards and desks (Home 21 tab stops, Kanban 12). Exactly one ask owns focus; `y a n` act only on it, the toast names it ("Allowed once: git rm -r src/routes/v0"), double presses within 700 ms are ignored. The hint line under the composer names the target (H22 constraints, H17, Postel's Law). The card drawer is modal, the board behind is `inert`, focus goes to the title, Tab is trapped. I verified `g k|a|c`, `Alt-H`, `y` and `n` all work.
  - Palette lists only commands that apply here and names the ask in the row ("Allow once: git rm -r src/routes/v0"); `?` sheet has Here / Everywhere / All and a filter. One `CMD[]` feeds keys, sheet and palette.
  - Databases is the showpiece: wrapping SQL, nested chips (`{paid: 1180, refunded: 62, +2}`, `[5 items]`), sparkline column, "5 rows · 18 ms · Export", history, ER summary, scout panel. It fills the screen. Chat empty state (big brain on a desk plus four starter chips that carry the right agent's face) is the most inviting of the three (Paradox of the Active User).
- **Weak.**
  - Kanban: Inbox, Ready, Review and Done leave 25-30% empty at the bottom of each column. Parked is a collapsed row that shows only counts "1 blocked / 1 failed", so the reason a card cannot move is hidden behind a click (H20, Recognition over Recall).
  - The Screens/Dark/Light prototype bar sits on the bottom status bar and covers its centre, in Editor and Databases it sits on the message line. Chrome that is not in the real app, but the layout reserves no space for it.
  - Databases status bar shows the Vim "Normal" pill and "Press : for commands" while in Databases, which is the leak critic #3 named (the status bar must change per view).
  - Which-key shows two chips per entry ("f | f Find file", "e | e Toggle tree"), so the sequence reads as a typo until you know it is Space then f f.
  - After `Esc` from `?` opened by key, focus falls to `body` (B and C land on `main`). Palette from Home offers no way to reach Kanban (no "not available here" reason).
- **Buildability.** Highest bespoke surface: lamp cone, desk pool, window skyline, `capMotion()` limiting moving faces to 2, seven avatar states times four characters, pastel spines. Well factored (one function each), but it is the most art to ship and keep in sync across `projects.ts`, `sessions.ts`, `board.ts`.

### Team B: Calm precision (49, winner)
- **Strong.**
  - One accent with one meaning, decided by data: `firstAsk()` makes exactly one filled primary per view and downgrades the rest (H1, Von Restorff). The only warm control on the Crew bar is the outlined "4 need you" button.
  - One `CMD` registry drives the `?` sheet (largest and best grouped, "Chat and asks / Here" first), the palette with `>` `@` `#` scopes and Recent, the dock hints (filtered by context, so `y a n` shows only when an ask exists) and the dispatcher. What is drawn is handled (verified: `g k|a|c`, `Alt-H`, `y`). Zoom keys are left out because they are Electron-native (Jakob's Law, honesty).
  - Chat is the stage and Kanban is the cleanest board: full height, a real Needs-you column with Allow once / Always / Deny, plan, proposed agent and a free-text question, a Parked list with reasons ("Blocked by C-7, Open C-7", "Tests failed, 2 of 14, Retry"), an activity strip, column footers, drop zones anchored at the bottom. No clipping.
  - The card drawer ties each done-when criterion to its proof ("Tests passed", "No proof yet", "2 of 3 met"), files with +/-, collapsible timeline, Accept and merge `Ctrl-Enter`. This is the best evidence UI (H16, H48, Goal-Gradient).
  - One polite live region, focus returns to the opener on close, Stop replaces Send while streaming (`Esc` also stops), "Jump to latest", "Stopped. What you saw is kept." (H49, H21). Warns that the real app must not copy the `innerHTML` re-render.
- **Weak.**
  - It does not fully solve critic #1. Faces are 20-32 px on a thin bar; Agents has no desks or presence beyond cards; nothing "lives". Idle agents are rendered as sleepy chips.
  - Dead space remains: Chat empty is about 35% void above the composer, the chat list is empty below its last item, Home leaves the right half of the Side quests / Someday rows empty (about 15% of the viewport), Home "Needs you" says "Review 5 asks" while it lists 3 + "and 2 more".
  - Palette on Home answers "kan" with "Nothing matches. Try fewer words." with no "not available here" reason, despite NOTES.md promising that. `Enter` with no match leaves the palette open.
  - Editor makes Vim only slightly more visible (mode pill, `~`); which-key is a separate screen, not on the editor by default.
  - The drawer covers the presence bar and the top bar (it starts at y=0).
- **Buildability.** Best of three: flat CSS, the elevation ladder (canvas, surface, raised, overlay) and tokens are exact, the shared `S.crew` state maps one-to-one onto Agent SDK events, hit areas expanded with `::after`.

### Team C: Night glass (48)
- **Strong.**
  - The lobby rail on every Sessions tab (large orbs with halo, badge, one-liner, "Review" button, "New agent") is the clearest at-a-glance "who is doing what". The orb has six states with face, badge and words, so colour is never alone (H16). Accessories per agent (hat, glasses, antenna, thinking ring).
  - Home is the best briefing: "Monday morning. 4 things need you, 2 agents are working, you spent $4.82 this week", typed rows (Permission, Plan to approve, Proposed agent, Review), cost with a 7-day chart and "Most spent". Per-card orb stacks and state chips fix critic #4.
  - Most correct combobox of the three: `role=combobox`, `aria-activedescendant`, listbox/option, live "N results", Tab completes, context commands first and "Approve plan" hidden when nothing waits. `?` sheet is a two-pane list with "Here: Kanban" first and "g then c" notation. Palette from Home reached Kanban (verified). Focus ring is 2 px plus a 5 px glow; two live regions; drawer traps Tab; Esc returns focus.
  - Databases is a real instrument: lit SQL band, grid with a Total row, profile panel with histogram, top values.
- **Weak.**
  - Kanban voids: Doing, Needs you and Inbox columns are 40-50% empty inside tall columns; Parked is two chips ("Blocked 1 / Failed 1") that hide what failed and why (H20).
  - The drawer is docked and the board behind it scrolls to Needs you / Review / Done, so Inbox, Ready and Doing vanish while he is reading a card (Working Memory).
  - Home "Needs you" is deliberately Open/Review, never an inline Allow, so a cross-project ask costs a window open (Fitts's Law, Flow).
  - Light theme: the brand mark is nearly invisible on the lavender, and the top-bar sun/moon area shows two sun-like controls plus a notification dot.
  - Hallmark lint note: about 160 REFLEX findings left unwaived; not a UX defect.
- **Buildability.** Highest risk: `backdrop-filter` blur on three glass levels, gradient rims, a radial orbit animation per working orb, three coloured washes. Headless render ran without GPU, so real blur cost and legibility on a low-end Windows GPU is unproven (the NOTES admits it).

## Heuristic and law checklist by team

| Check | A | B | C |
|---|---|---|---|
| H1 one primary per view | pass (gradient button = next ask) | pass, strongest (`firstAsk()`) | pass |
| H16 colour never sole signal | pass (6 channels) | pass (dot + glyph + words) | pass |
| H17 feedback names the target | pass ("Allowed once: git rm ...") | partial ("Allowed once. builder is running npm install.") | pass |
| H20 critical actions visible | Parked hidden | Parked visible | Parked hidden |
| H21 undo | toast with Undo | undo on moves | partial |
| H36 reduced motion | yes, static halo kept | yes | yes, orbit freezes to an arc |
| H37 operable by keyboard | pass, roving | pass | pass |
| H38 focus visible | pass | pass (keyboard only) | pass, strongest |
| H47 nav 5-9 | pass | pass | pass |
| H49 stream + Stop | Stop in composer and object | Send becomes Stop, `Esc` stops | Stop in object |
| Esc focus return (opened by key) | body | main | main |
| aria-live regions | 2 | 1 | 2 (+ "N results") |
| Native `<select>` / raw paths | 0 / 0 | 0 / 0 | 0 / 0 |

## Graft list onto B

1. **Characters, a studio floor and the lamp** (A: `av()`, `lamp()`, `.floor`, `.wb`, `.dk`). Replace B's flat 20-32 px faces and the thin Agents cards with 72 px desk tiles under the Crew bar and a studio floor on Agents. This is the answer to critics #1 and #2 and the one reason A could win. Keep A's `capMotion()` (at most 2 moving faces) and the reduced-motion static halo.
2. **Single-focus ask model** (A: one ask owns focus, `y a n` act only on it, 700 ms debounce, hint line names the target, `j`/`k` move). B's registry makes keys honest; A makes them safe (H22, Doherty Threshold).
3. **Roving tabindex** (A: `[data-rove]`, 25+ Kanban tab stops down to 12) on B's board and Home shelves.
4. **Toast that names what was acted on** (A and C: "Allowed once: git rm -r src/routes/v0", "Denied: read ../shared/openapi.yaml. C-4 went back to Inbox") and Undo, for every resolution in B (H17, Peak-End Rule).
5. **Palette as a real combobox** (C: `role=combobox`, `aria-activedescendant`, "N results" live text, Tab completes) plus "Not available here, because ..." rows from B's own NOTES. Fix B's dead "Nothing matches" on Home and the stuck Enter.
6. **Home briefing sentence and typed rows** (C: "4 things need you, 2 agents are working, you spent $4.82", rows typed Permission / Plan / Proposed agent / Review, cost with Most spent). Keep B's inline Allow once on the row.
7. **Lobby rail at 60-80 px with a "Review" button and "New agent"** (C) as B's Crew bar, with cost and timer per working agent.
8. **Chat empty state with a big agent on a desk and starter chips carrying the agent's face** (A) to remove B's 35% void; add C's "Pick up a card" row for resume.
9. **Databases extras** (A: ER summary, "Did you mean" error chip, scout "Ask for a query" starters; C: Total row, profile with top values). B's column profile strip and history stay.
10. **Drawer hygiene** (A: focus to title, Tab trap, board `inert`; C: Overview / Evidence / Timeline tabs). Keep B's per-criterion proof and its docked width so the board stays visible.
11. **Which-key on the editor by default after Space** (A and C) in B's Editor, one chip per key with "then".

## Fixes B must make regardless (not grafts)
- Fill the home lower-right (side shelves leave the right half empty) or let cards grow to a 3-column grid; fill Chat empty and the chat list below the last row.
- Home "Review 5 asks" must match the three rows plus "and 2 more": show five or word it "Review all".
- Palette on Home: explain unavailable targets; Enter with no match must close or give feedback.
- Do not copy the `innerHTML` re-render to the real app; update in place and keep a stored opener reference.
