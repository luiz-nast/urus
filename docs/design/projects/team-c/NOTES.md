# Urus Projects, team-c: the studio

## Direction (3 lines)
- Calm Night kept as is (dark default, Soft Glass light twin, same tokens, radii, glass, mode pill language). The studio metaphor lives in objects, not in cartoon art: books on a soft shelf, desks with a lamp, a wall of cards.
- The lamp is the only ambient motion: an agent's avatar glows softly only while it works, and turns apricot (no glow) when it waits for you. Warm colour is reserved for "needs you", so the eye finds it first.
- Delight comes from small, true feedback (a book lifts when you reach for it, spines show on a collapsed shelf, timers and costs tick), never from decoration. Hallmark sloplint: 0 FAIL, 8 WARN (glow on the needs-you surfaces is intentional), 24b/13/47a waived on the record in the stamp.

## Information flow per screen
- **Home, Projects** ("what needs me, and where did I stop?"): top lobby with two lanes, Needs you (permissions and reviews across all projects) and Working now (who is doing what, where). Below, shelves. Each book shows the name, a tiny "2 for you / 2 working" and a one-line "where I left off". One click opens that project in its own window, deep-linked to the card that needs you.
- **Project, Sessions** ("what is happening now?"): left list of chats with state badge and linked card. Top "At their desks" strip is visible on Chat, Agents and Kanban, so presence never leaves the screen. Chat holds streaming text, collapsed tool calls, the plan card (Approve / Edit with per-card checkboxes) and the permission card (Allow once / Always for this project / Deny). Spend and login (shield) sit top right, always.
- **Agents** ("who can work, who is working?"): the studio floor (desks with avatar, role, model chip, current action, elapsed, cost, card), free desks for roles that are off duty, Brain's proposed role awaiting approval, the roles list (model chip, tools, "Brain may use" switch), and the New role form with a live preview of `.claude/agents/<name>.md`.
- **Kanban** ("what is done, what is stuck?"): Inbox, Ready, Doing, Needs you, Review, Done, with Needs you wider and warm, plus a Parked row (Blocked, Failed). Cards carry avatar, live one-liner, cost, evidence badge. The drawer shows goal, "Done when", reviewer notes, files, diff in short, timeline, then Accept and merge / Send back (asks what to change).
- **Editor** ("where is that thing?"): one search field replaces the picker. Names, text or both, grouped by file, matching lines highlighted, the first hit previewed. It only ever looks inside the project folder (stated under the field). Terminal stays on the right with a keyboard-resizable splitter.
- **New project**: name, live folder preview (`~/urus-projects/my-cool-app`, slugged), blank / git address / existing folder, shelf is stated (born on the default shelf), duplicate names are blocked in plain words. It opens the new window with Brain offering to write the brief.

## Home and project windows
Each window is a full app instance with its own title bar chip. Home keeps Projects, Editor, Databases (free of any project). A project window has Sessions, Editor, Databases and no project picker. Its top edge takes the colour of the book's spine, and its chip in the title bar shows `(n) name` with the Needs you count, so you can tell windows apart without opening them. The chips are how the prototype fakes several windows; `w` cycles. Closing a project window would leave the book on the shelf.

## Keyboard map (`?` opens it in the app)
- Everywhere: `?` help, `w` next window, `t` theme, `Esc` back, `g p/e/d` home tabs, `g s/e/d` project tabs.
- Home: `/` search projects, `n` new project, `h j k l` move between books, `Enter` open, `m` move menu, `[` `]` previous / next shelf, `z` collapse shelf, `R` rename shelf. Drag and drop works too.
- Sessions: `g c/a/k` chat, agents, kanban; `n` jump to what needs you; `y` allow once, `Y` always, `x` deny; `p` approve plan; `i` write to Brain; on the wall `h j k l`, `Enter`, `[` `]` Inbox to Ready and back.
- Editor: `Ctrl O` or `/` focus search, `Enter` open result.

## Three choices I am proudest of
1. **The lamp.** One signal for "alive": an avatar glows only while the agent works; waiting is a solid apricot ring plus text. Same avatar appears in the strip, the desk, the card and the lobby, so you learn it once.
2. **The shelf as a real object.** Books with spines in the project's colour, a plank with a soft shadow, hover lifts the book, collapsed shelves become a row of spines, move by drag, by `m` menu or `[ ]`, always with Undo. The spine colour follows into the project window's top edge.
3. **Presence everywhere, decisions inline.** The "At their desks" strip stays on all three sub-tabs, and every decision (plan, permission, accept) can be taken where you see it: chat, card drawer or keyboard.

## Left out
Real Vim in the editor and real Databases behaviour (stubs, the identity docs cover them). Drag between Kanban columns (humans move Inbox to Ready with `]`; Urus owns the other transitions by design). Per-session chats for projects other than urus are minimal. Settings, API key switch, window resize behaviour below about 1100 px, worktree view and parallel-writer conflict view. Data is in memory; only the theme persists.
