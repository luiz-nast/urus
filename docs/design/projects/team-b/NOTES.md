# Urus projects, team-b: "Talk first"

## Direction
- Calm Night kept as is (dark default, Soft Glass light twin, same tokens, radii, glass, type scale). The Hallmark custom run stays inside that identity.
- The brain chat is the main stage, like talking to a tech lead. Plans, agents, review results, permission asks and new-agent proposals appear inline as live objects. Agents and Kanban are rooms you step into, and they show the same live state.
- Warm apricot/rose is reserved for "needs you" so the eye goes there first; everything else stays quiet.

## Information flow per screen
- Home, Projects. Questions: "what needs me?", "where did I stop?". The strip on top lists what needs you and what is doing across all projects (with Allow once right there). Each card shows the name, one line about where you left off, and a tiny status.
- Project, Sessions, Chat. Question: "what is happening and what do you want from me?". Left: chats with state badge and linked card. Centre: the conversation. Top right: pulse (working, needs you, to review, spend). Composer at the bottom, Stop replaces Send while streaming.
- Sessions, Agents. Question: "who is working and who can I call?". Live lobby first (avatar, card, one-liner, elapsed, cost), then a pending mold proposal, then the roster (model chip, tools, "Brain may use it" switch). New mold form previews the `.claude/agents/<name>.md` file as you type.
- Sessions, Kanban. Question: "what is each agent doing and what is blocked on me?". Six columns, Needs you is tinted and glows. Card opens a drawer: goal, criteria, timeline, files, diff, reviewer notes, proof, Accept or Send back with a note.
- Editor in a project. Question: "where is that thing?". Search (names and text, subfolders only, grouped by file) replaces the picker; the selected hit previews in the editor; terminal stays on the right with a draggable splitter.
- New project. Name (folder preview, duplicate error), start from blank, git address or existing folder, shelf, then the project window opens with a first-session brief to pick or edit.

## How home and project windows relate
One app, one window per project plus the home window. Home has Projects, Editor, Databases and no project inside. Opening a card opens (or focuses) the project window with Sessions, Editor, Databases and no selector. The bottom taskbar lists open windows with their needs-you count. The shared state means answering an ask in either window updates both. Closing a project window returns to home; its chats keep running.

## Keyboard map (`?` shows it)
- Windows: `Alt+H` home, `Alt+1..9` project windows, `Alt+W` close, `1 2 3` tabs, `Esc` steps back.
- Home: `/` search, `N` new project, `h j k l` move, `Enter` open, `m` move menu, `[ ]` shelf up or down, `z` fold shelf.
- Chat: `i` type, `Enter` send, `Shift+Enter` newline, `y a n` allow once, always, deny, `p` approve plan, `ga gk gc` go to agents, kanban, chat.
- Kanban: `h j k l` move, `Enter` open card, `[ ]` move card between columns.
- Editor: `/` or `Ctrl-P` search, arrows pick a hit, `Enter` into the file.

## Three choices I am proudest of
1. Approvals live in the conversation: plan, permission, new mold and review each appear where the cause was explained, with a one-key answer, and the same ask shows on the home strip, the kanban card and the pulse.
2. Agents are objects in the chat: a live card with one-liner, timer, cost, Peek (see its last steps without leaving) and Stop. The lobby and board are views of the same objects.
3. Shelves are literal: cards sit on a plank; drag or `[ ]` moves, every move and delete has Undo, deleting a shelf never deletes projects.

## Left out
- Real Vim engine in the editor, real file contents, real DuckDB.
- Parallel worktree view (the lobby has room for it), Blocked and Failed lanes are only counters.
- Drag on Kanban (keys and drawer only), per-project cap editing, settings screen.
- No-JS fallback (the prototype is drawn by script; a noscript note says so).
- Sessions list for projects other than urus holds one session only.
- Waived on the record: 24b (dense tool spacing), 47a (title bar and taskbar are required by the brief). Hallmark sloplint was not run.
