# Round 3: owner-persona evaluation ("uma interface foda")

Judge: the owner. A Brazilian, lifelong terminal-Vim user, about 80% vibe coder, who lost track of his own projects and wants a lobby of agents working like a company, with Apple beauty, Google clarity, soft, cute and modern. Method: each `index.html` opened at 1440x900 in Edge headless through puppeteer-core (file:// URL). I went through every screen in the Screens menu (Home, Chat empty, Chat active, Kanban, Agents, Card drawer, Databases, Editor + terminal, `?` sheet, Ctrl-K palette, Settings, Kit) in dark and light, pressed the keys (`?`, `Ctrl-K`, `g c|a|k|n`, `/`, `n`, `j k y n a p i`, `r`, `]`, `Ctrl-O`, `Ctrl-J`, `Esc`), read the three NOTES.md files and looked at each team's shots. My renders are in `C:\Users\luiz.nast\urus\.shots\judge-owner\`. Prototypes untouched.

## Criteria (each 1-10)

1. **Morning pull.** Does Home make him want to open it, and does one look answer "what needs me, what is running, what did it cost"?
2. **What is happening now (agents as characters).** Does he see a lobby of little workers with faces, names and states, on every Sessions screen?
3. **What needs me.** Can he find, reach and answer asks fast, from Home and inside a project?
4. **Beauty.** Apple-grade: depth, softness, cute without cartoonish, the light theme as a designed twin.
5. **No confusion.** One accent, no clipped content, no dead zones, no lying or contradictory state.
6. **Keyboard and brief coverage.** Vim-native keys, `?` and palette, which-key, all brief screens present.

## Scores

| Criterion | A: Living studio | B: Calm precision | C: Night glass |
|---|---|---|---|
| 1. Morning pull | 9 | 7 | 9 |
| 2. Agents as characters | **10** | 5 | 8 |
| 3. What needs me | 9 | 9 | 9 |
| 4. Beauty | 8 | 6 | **10** |
| 5. No confusion | 7 | **9** | 7 |
| 6. Keyboard and brief coverage | 9 | **10** | 8 |
| **Total (60)** | **52** | **46** | **51** |

One-line why per cell:

- **A1 (9).** "Good morning. 7 projects, 2 working, 6 waiting" plus Needs you / Running now / Today ($1.74 of $15), then a cast strip and shelves of project "books" with emblems and state chips. Everything answered in one look.
- **A2 (10).** This is the studio he lost: a Studio floor with a window, plant, clock, a board on the wall and four desks with lamps; faces change (wide eyes, "!" bubble, grin, sweat). The cast shows on Home, top bar, every Sessions tab, Kanban cards, chat objects and the status bar.
- **A3 (9).** Needs you on Home with `Open 1/2/3`, a "1 2 3" jump, gradient button only on the next ask, `j/k` through asks in Chat, a Needs-you column on the board that also holds plan and permission asks.
- **A4 (8).** Cute and warm, the light twin is a real pastel design (spines, deep emblems). Slightly busy: many tiny avatar stacks and a lot of small chips.
- **A5 (7).** Dense in Chat and Kanban; three presence layers on screen at once (top bar stack, cast strip, objects). Some wording repeats ("waiting for you in Atlas API" twice). No truncation or voids.
- **A6 (9).** Best operability: roving tab stops, `j/k` ask focus, `y a n p` bound to the focused ask, `r ] [` on the board, `Ctrl-O` and `Ctrl-K` everywhere, `?` sheet with Here/Everywhere/All tabs. The picker and which-key are not in the Screens menu (the key works, the which-key shot exists in its folder).
- **B1 (7).** Clear and quiet briefing with "Review 5 asks", but it is a table of text. A strip of empty canvas sits right of the Now shelf and below; no cast, no emblem. Does not pull.
- **B2 (5).** Avatars are 20 to 28 px with a status dot; the studio is a row of cards with a small lamp. Informative, not alive. This is the "settings table with pictures" the owner complained about.
- **B3 (9).** Strongest triage: Home Needs you has inline `Allow once`, one filled "Review 5 asks", every ask has the age ("waiting 11 min"), the single accent follows the oldest ask. Slight risk: allowing from Home hides the context.
- **B4 (6).** Clean and legible but flat; the light theme is plain white with a brown accent. Reads as a good dev tool, not as "foda".
- **B5 (9).** Cleanest and most honest: no clipping, Send becomes Stop, "Earlier: 2 messages" collapse, presence consistent across rail, crew bar and cards, error messages say what to do.
- **B6 (10).** One registry feeds the `?` sheet, palette, dock hints and dispatcher. Has which-key (`g` then ...), Ctrl-O picker, New project dialog, `Space` leader, `t` theme, `m`/`z` shelf keys. Nothing missing.
- **C1 (9).** "Monday morning. 4 things need you, 2 agents are working, and you spent $4.82 this week." with a glass briefing and cost sparkline. Best hello.
- **C2 (8).** Luminous orbs with a face, a halo and a state badge, plus accessories (halo, hard hat, glasses, antenna) and a lobby rail on every Sessions tab. They are lovely but all the same blob: it reads as status lights, not as colleagues at desks. No place for them to live.
- **C3 (9).** Needs you rows say the type (Permission, Plan to approve, Proposed agent, Review), one filled button, `g c/a/k` even work from Home. The permission is deliberately not answerable from Home.
- **C4 (10).** The only one that feels Apple: elevation ladder with a light rim, three soft washes, Calm Night kept, a dreamy lavender/peach light theme, databases as an instrument.
- **C5 (7).** Voids: Kanban columns are empty from mid-height down (Inbox, Ready, Doing), Doing shows one card and a long gap, Agents leaves ~10% empty at the bottom. Orbs of similar colour are easy to mix up across screens.
- **C6 (8).** Palette and sheet are good (grouped by place, "g then c" chips); `Ctrl-O` does nothing outside the editor; no `j/k` through asks; the focus model is thinner than A or B.

## Per-design findings

### Team A: The living studio (52, winner)
- **Strong.** The owner's mental picture, literally: a room with four people at desks, each with a lamp that turns on when working and goes dark when waiting, a "Room for more" slot, and the brain's board on the wall. Presence is everywhere, never colour alone (face, "!" bubble, lamp, text). Home books with emblems carry live state and the last thing that happened. The Kanban is full height, balanced and readable, with a `Parked` drawer for blocked and failed.
- **Weak.** Chat and Kanban are crowded: top-bar avatar stack plus 4-tile strip plus inline avatars repeats the same fact three times. Databases and Editor still show a stray `Press : for commands` line and a mode pill that has no job in Databases. Light theme pastel spines are lovely but the book emblems are small.
- **Owner reaction.** "Agora sim, é a minha firma." The only team whose agents feel like people.

### Team B: Calm precision (46)
- **Strong.** Honest, calm and complete: one registry for every key, a which-key panel, the picker, a New project dialog, query history, a column profile, Kanban column footers, "Stop" replacing "Send", ages on every wait. Best at "no confusion" and at keyboard coverage.
- **Weak.** It is the same admin panel with better manners. Agents are tiny; Home leaves an empty block to the right of shelves; light is plain white. It does not answer "interface foda" or "lobby of agents working like a company".

### Team C: Night glass (51)
- **Strong.** The most beautiful object in the round. Orbs, rims, soft glow, a headline that talks to him, a Databases screen with a profile gauge, totals row and sparkline histogram that is a real showpiece. Drawer is a calm side panel, not a modal.
- **Weak.** The agents are glowing dots on a shelf: no desks, no place, little identity beyond colour. Kanban columns look half empty. A few dim texts (hints at the bottom of the screen) are hard to read on glass.

## Winner

**Team A, "The living studio", 52/60.** C is one point behind and is the better painter; A is the only one that delivers the central wish (a company of agents you can watch), and its keyboard layer is the deepest. Ship A's structure and pull C's finish into it.

## Graft list onto A

1. **C: Home headline sentence.** Replace "Good morning / 7 projects, 2 working, 6 waiting" with C's "Monday morning. 4 things need you, 2 agents are working, and you spent $4.82 this week." with the "4 things need you" underline (`team-c/index.html` Home render). Weekday-aware, voice of a colleague.
2. **C: elevation ladder and rim light.** `--g1/--g2/--g3`, 1 px gradient rim (`.l1 .l2 .l3::before`), three static washes in the page background, the warm brightest glass only for the Needs-you column and plan card. A has `--e1..--e3` but one flat surface; this is the missing Apple depth. Keep A's solid light-theme pastels.
3. **C: Databases showpiece pieces.** The column profile side panel (Nulls, Distinct, Min, Max, Distribution, Top values) and the Total row; keep A's `Ask scout` card, history and relationship mini-map (A's lower half is stronger). Remove the mode pill and the `Press :` line from Databases.
4. **C: typed Needs-you rows.** Prefix every ask with its type (Permission, Plan to approve, Proposed agent, Review) as C does on Home and Kanban; A's rows say it in prose only.
5. **C: orb halo for the "working" avatar.** Add the orbiting arc on the single working face in A's presence strip (one animation, still within A's two-moving-faces budget).
6. **C: `g c / g a / g k` from Home.** Jump straight into the last project from Home; in A the keys do nothing on Home.
7. **B: which-key and picker screens.** B's "After g" popover (`g g`, `G`, `g c`, `g a`, `g k`, `g d`, `g e`, `g n`) and the Ctrl-O picker; make both reachable from the Screens menu and show the which-key automatically after a leader key. This is the Vim signal the owner values.
8. **B: ages on every wait.** "waiting 11 min" on asks, cards and Home rows, and the rule that the filled primary button goes to the oldest ask.
9. **B: stream controls.** Send becomes Stop (also `Esc`), "Jump to latest" pill, "Earlier: 2 messages" collapse.
10. **B: Kanban column footers and the dock of keys.** Footers like "Starts when a worker is free", "2 running, $0.88 so far", and context-filtered key hints in the status bar.
11. **B: Query history and sort on headers** in Databases (A has history; add sort and `Ctrl-H`).
12. **B: tooltip with chord** (`data-tip` + `data-chord`) for every icon button.
13. **Fix in A before ship.** Cut the triple presence (drop the avatar stack from the project chip or the strip tile text that repeats "in Atlas API"); fill the Kanban empty tail under short columns with C's drop-here hint; keep AA of small mono labels.
