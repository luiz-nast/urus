# Projects round P1: UX craft evaluation (design-better heuristics + Laws of UX)

Judge: UX craft (design-better skill). Method: each `index.html` loaded at 1440×900 in headless Chromium (Playwright), served through an in-memory route (no network). I clicked through every screen in the brief: home, shelf menu, card move menu, `?` sheet, new project, project window, chat, Agents, new mold, Kanban, a Needs-you card, a Review card, Editor search with hits and with no hits. I also ran a keyboard-only pass (`j`/`k`, `m`, `Esc`, `Tab`, `y`). I read each NOTES.md. None of the three files had a page error or made an external request. I did not edit the designs.

Heuristics are cited as H#. Laws are cited by name.

## Criteria (each 1-10)

1. **State clarity.** Can he answer "what needs me?", "what is running now?" and "what did it cost?" from any screen? (Selective Attention, Von Restorff, H16, H48.)
2. **Information flow and brief coverage.** Does each screen answer one question, in order, and are all the brief's elements present? (Cognitive Load, Hick's Law, Zeigarnik, H31.)
3. **Keyboard-first operability.** Is there a key for every action, a `?` sheet, and focus management that works (focus goes to the right place and comes back)? (H37, H20, Jakob's Law against the existing Urus keys.)
4. **Accessibility and interaction craft.** Live regions, dialog semantics, labels, reversal/undo, constraints, feedback. (H17, H21, H22, H32, H38, H40, H49.)
5. **Layout integrity and hierarchy.** No clipped or overlapping content, one primary action per view, proximity and common region. (H1, H3, H4, H6, Law of Prägnanz.)
6. **Buildability in Electron + HTML/CSS.** Can the layout and state model map onto the real app (multiple BrowserWindows, Agent SDK events, Vim editor, right-side terminal) without exotic tricks? Does it keep the Calm Night tokens?

## Scores

| Criterion | A: Mission Control | B: Talk first | C: Studio |
|---|---|---|---|
| 1. State clarity | 8 | 8 | **9** |
| 2. Flow and coverage | 7 | **9** | **9** |
| 3. Keyboard-first | 8 | **9** | 8 |
| 4. A11y and interaction craft | 7 | 7 | **8** |
| 5. Layout integrity and hierarchy | 5 | **9** | 7 |
| 6. Buildability | 8 | **8** | 7 |
| **Total (60)** | **43** | **50** | **48** |

**Winner: Team B, "Talk first" (50/60).** C is close behind (48). The graft list below takes most from C.

## Per-design findings

### Team A: Mission Control (43)
- **Strong.** The Needs-you lane at the top of the board is the single attention queue. It holds non-card asks too (plan, new agent), and each can be answered in place (Selective Attention, Flow). The spend meter shows "$4.83 of $15" next to the login chip. The help sheet is clean. After `Esc`, focus returns to the control that opened the layer (H37). The toast after a decision says where the card went: "Allowed. Builder is back to Doing" (H17, Peak-End). Editor search shows File names / Inside files chips and the scope line "Search never leaves it."
- **Weak.** With the chat docked at 400 px, the Kanban is too narrow. Doing, Review and Done cards clip their titles, costs ("$1.", "$0.(") and evidence chips (H6, Prägnanz). On Agents, the roster cards have the model chip overlapping the title and "Edit" overlapping the toggle. In the lane, the `npm install exceljs` code box overflows its card. The sessions list is a dropdown in the chat header, not a list (the brief asks for a list; Recognition over Recall, H48). After "Allow once", the title-bar badge still reads "3 needs you" while the lane and the taskbar say 2. State is out of sync (H48; line ~375). Home "Working now" has no cost.
- **Buildability.** Simple and close to the current shell. The layout must be reflowed before it works at real widths.

### Team B: Talk first (50, winner)
- **Strong.** The chat is the stage. The plan, live agent objects (one-liner, timer, cost, **Peek**, **Stop**), the review result, the permission with one-key answers (`y`/`a`/`n`) and the new-agent proposal all appear in the conversation where the brain gave its reason (Mental Model: talking to a tech lead). The pulse chips (2 working / 2 need you / 1 to review) and the spend pill ("$2.44 of $5.00") stay in the header. The Kanban is the cleanest of the three: a true Needs-you column, no clipping, glow only on the column that needs him (H1, Von Restorff). The review drawer has goal, criteria, timeline, files, diff, Accept / Send back. The new-project dialog uses radio cards with plain descriptions (H23, Tesler). Shelf menus disable "Make default" and "Delete" on the default shelf (H22). Moves and deletes have Undo (H21). The search empty state says what, why and the scope (H31, H32). The home strip has **Allow once** inline, so a cross-project ask can be answered without opening a window (Fitts, Flow). It has the richest key map: `Alt+H`, `Alt+1..9`, `[ ]` moves on shelves and on the board, `z` folds.
- **Weak.** There is no `aria-live` region anywhere, so streaming text, toasts and state changes are silent to assistive tech (H49). After `Esc` from the card menu, focus falls to the document start instead of returning to the card (H37). Editor search uses `Ctrl-P`, but Urus today uses `Ctrl-O` (Jakob's Law, inside the app). Result paths use `direction: rtl` for ellipsis, which flips punctuation: `.claude/agents/builder.md` renders as `claude/agents/builder.md.` (line 306). The shelf chevrons point right while the shelf is open. Agents and Kanban drop all presence: the pulse gives counts only, not who is doing what. Blocked and Failed are only counters ("Blocked 0 Failed 0", line 859). Home "Doing now" has no cost.
- **Buildability.** Best of the three. The chat is a stream of typed message objects, which maps one-to-one onto Agent SDK events. The board, lobby and chat render one shared state.

### Team C: Studio (48)
- **Strong.** The **"At their desks" presence strip** stays on Chat, Agents and Kanban. It shows each agent's avatar, name and live action, an apricot ring when the agent waits for him, and a "1 needs you `n`" jump button. This is the clearest answer to "what is happening now?" (Selective Attention, Working Memory). **Evidence badges** appear on every card: "No proof yet", "Tests passed", "Check failed" (H16). A **Parked row** holds Blocked and Failed cards with their reasons. The home "Working now" shows **cost per agent** and deep-links to the card. The plan card shows a **total cost estimate**, has **per-card checkboxes in Edit**, and says "Nothing is written until you approve" (H50, Cognitive Bias honestly applied). The Stop button sits in the composer. Search states its scope and labels each hit Name or Text. The keys are `y`/`Y`/`x`, `p`, `n` and `w`. It has 2 aria-live regions and 5 dialogs, and focus goes into the menus.
- **Weak.** The bookshelf metaphor costs density. The books are 148 px wide with staggered heights and small text, so shelves need a scroll at 1440×900, and the empty shelf is below the fold (Occam's Razor, Prägnanz). The book's move handle appears only on hover or focus (H20). The plan "Approve" is the primary action while "Stop" is a quiet ghost button during streaming (H49 asks for Stop at primary weight). The "Opened urus in its own window" toast sits over the header controls. Search for "shelf" found nothing while a file says "shelves". The fake index is too small to show the matching behaviour.
- **Buildability.** It works, but there is more bespoke CSS: book transforms, spine colours, lamp glow keyframes, staggered heights. The spine colour carried into the project window's top edge is cheap. The bookshelf is not.

## Graft list onto B (from the losing designs)

1. **Presence strip on every Sessions sub-tab** (C: `#studio` render, `team-c/index.html` line ~649, `.lamp` CSS lines 208-213). Replace B's count-only `.pulse` (B line 706) with avatar + name + live one-liner + "needs you" ring and an `n` jump. B then answers "who is doing what" on Agents and Kanban too.
2. **Evidence badge on every Kanban card** (C: `evBadge()` line ~730). Show "No proof yet / Tests passed / Check failed" on B's cards, not only on Review and Done.
3. **Parked row for Blocked and Failed with the reason** (C: `.parked`, line ~742). Replace B's "Blocked 0 Failed 0" counters (B line 859) with real cards that say why ("Waits for C-13", "Exit 1, typedoc is not installed").
4. **Plan card with a cost estimate, per-card checkboxes and "Nothing is written until you approve"** (C: lines 687-688, `plantoggle`; A shows "About $1.60" in its lane card, line ~470). B's plan only shows the approved state. Make the pending plan editable item by item, and make the Approve label carry the count ("Approve 4 cards").
5. **Cost per agent and a deep link in the home cross-project strip** (C: `#lobby` "Working now", lines 608-609, rows that link to the card). B's "Doing now" rows show who and what but no money and only "Watch".
6. **Needs-you lane on the Kanban with non-card asks answerable in place** (A: `section.lane`, line ~470). B's Needs-you column holds only cards. Plan approvals and new-agent proposals should also appear there with their buttons, so he can act without going back to the chat.
7. **Toast that names where the card went** (A: line 622, "Allowed. Builder is back to Doing" / "Denied. Card moved to Blocked"). Add this feedback to every B resolution (allow, deny, accept, send back), with Undo where it can be undone (H17, H21).
8. **Search scope sentence, Name/Text hit labels and the existing `Ctrl-O` key** (C: line 775, `#fhint` "Looks in ~/urus-projects/urus and every folder inside it. Nowhere else."; A also binds `Ctrl-O`). Keep `Ctrl-O` as the search key (Jakob's Law, inside Urus) and drop or alias `Ctrl-P`.

## Fixes B must make regardless (not grafts)
- Add one polite `aria-live` region for streaming status, toasts and state changes (H49). Today B has none.
- Return focus to the invoking card or button on `Esc` (H37).
- Drop `direction: rtl` on result paths (line 306). Truncate from the middle in JS instead.
- Fix the shelf chevron orientation. Make Stop the primary-weight control while streaming (B already swaps Send for Stop, so keep that).
