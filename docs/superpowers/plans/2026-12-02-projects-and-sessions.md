# Projects, Sessions, Agents and Kanban — spec and plan

Owner request (2026-12-02, condensed): projects in `~/urus-projects`, a Projects home with shelves, Editor and Databases free of any project, one window per opened project, project search (names + content) instead of the picker, and per-project Claude sessions with Agents and Kanban sub-tabs so he can see a "lobby of agents running inside a company". He said: go fast, do not ask.

Inputs:
- Research: `docs/research/2026-12-02-agent-teams.md` (SDK API names in §1, card states and orchestrator flow in §5).
- Design: `docs/design/projects/brief.md`; prototypes `team-a`, `team-b`, `team-c` (`index.html` + `NOTES.md`); evaluations `eval-owner-persona.md`, `eval-ux-heuristics.md`.
- App identity: Calm Night (`docs/design/round-2/`), already in `src/renderer/styles.css`.

## Design decision (planner)

Base is **team C "The studio"** (highest combined score, owner-persona winner): presence strip "At their desks" (avatar, name, live one-liner, lamp glow while working, apricot ring while waiting for him, `n` jumps to what needs him) on every Sessions sub-tab; studio floor of desks on Agents; evidence badges on every card; "Parked" for Blocked/Failed with the reason (folded `<details>` with "All clear" per A, so Done never clips); plan card with cost estimate, per-card checkboxes, "Nothing is written until you approve", Approve label with the count.

Grafts:
- From **B**: the Chat sub-tab is conversation-first — plan, live agent objects (one-liner, timer, cost, Peek, Stop), permission asks (`y` allow once / `a` always for this project / `n` deny), review results and agent proposals render inline as live objects; pulse counters in the session header (`working · need you · to review`); "Room for more" dashed desk ("v1 runs one writer per card. Parallel writers come with worktrees."); Undo on shelf moves/deletes; new-project radio cards; denser home shelves (C's books are too sparse: make them compact cards on a plank, several per row, no staggered heights); home cross-project strip with **Allow once** in place.
- From **A**: Needs-you queue on the Kanban holds non-card asks too (plan approval, proposed agent, permission) answerable in place; toasts that say where the card went ("Allowed. Builder is back to Doing"); calm empty states.
- Fixes from the evaluations: one polite `aria-live` region; focus returns on Esc; no `direction: rtl` truncation; Stop is primary weight while streaming; search key stays `Ctrl-O`.

## Rulings (planner)

- Claude runs through `@anthropic-ai/claude-agent-sdk` pinned at `0.3.334` in the main process, with its bundled `claude.exe` (asarUnpack `node_modules/@anthropic-ai/claude-agent-sdk-win32-x64/**`; installer grows ~400 MB). Auth: Urus never reads or stores Claude tokens; by default the binary uses the owner's own Claude Code login; Settings offers an API key (safeStorage, passed as `env.ANTHROPIC_API_KEY`). The UI always shows which is active (`apiKeySource` from the `init` message) and spend.
- Orchestrator ("the brain"): model `opus`, `effort: 'high'`, starts in `permissionMode: 'plan'`; `settingSources: ['user','project','local']` (his skills and `~/.claude/agents` load); `maxBudgetUsd` per session from project settings (default $5); env caps `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1`, `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS=2`.
- v1 workers: Urus (not the model) starts one worker `query()` per Ready card, sequentially, `agent: <mold>`, `cwd` = project folder, `permissionMode: 'default'` + `canUseTool` → Needs you, `maxBudgetUsd` per card (default $2). No worktrees in v1.
- State changes are owned by Urus from real events; the model only proposes (cards via MCP tools, agents via `agent_propose`).
- Storage: `~/urus-projects/<slug>/` holds `CLAUDE.md` (created with a short template), `.claude/agents/`, `docs/`, `.urus/project.json`, `.urus/board.json`; `.urus/sessions.json` (card ↔ SDK session ids) is gitignored. Shelves and project order live in `~/urus-projects/.urus/shelves.json`. Each new project gets `git init`.
- The home window keeps Projects · Editor · Databases. Project windows get Sessions · Editor · Databases, title "<project> — Urus", `Needs you` count in the title. Projects open as new `BrowserWindow`s from the same renderer bundle with `?project=<slug>`; a project already open is focused, not duplicated. The window-close dirty check runs per window.

## Global constraints

Same as `docs/superpowers/plans/2026-12-02-calm-night-and-features.md` (security model, IPC validation in main, data safety, line endings, Calm Night styling copied from prototypes not invented, Hallmark for visuals, design-better for UX, tests with Vitest, Conventional Commits ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, no push). All IPC with a project carries the project slug and main resolves paths under `~/urus-projects/<slug>` only (reject `..`, absolute or foreign paths). Prefer the Sonnet model for implementer subagents.

## Task P1 — Projects home and project windows

- Main: projects store (`~/urus-projects`, shelves.json with default shelf "Now", create project from blank / git URL (`git clone` via `execFile`, no shell) / existing folder ("adopt": move the folder into `~/urus-projects/<slug>` with `fs.rename` only after a confirmation that shows source and destination; same-drive only, otherwise refuse with a clear message; never copy-then-delete); rename/delete shelf (delete moves cards to default), move project between shelves and reorder, delete project = move folder to the Recycle Bin via `shell.trashItem` after confirmation.
- Multi-window: home window + project windows (`openProject(slug)`), per-window workspace root (project folder for project windows), per-window terminal pty (keyed by webContents id), close flow per window.
- Renderer: Projects tab (shelves with dropdown menu, compact project cards on planks, search `/`, new-project dialog, Undo toasts, keyboard `m` move menu, `[ ]` reorder, Enter opens), cross-project strip placeholder fed by `board.json` of each project (empty until P3).
- Project window: tabs Sessions (placeholder until P2) · Editor · Databases; tree rooted at project; `Ctrl-O` opens **project search**: file names (fuzzy, existing scorer) + text content (main-side search over the project, skip ignored dirs, binary and files > 1 MB, cap 500 hits, cancel on new query), grouped by file, preview with the hit line highlighted, scope sentence "Looks in <folder> and every folder inside it. Nowhere else."
Acceptance: unit tests for the projects store (shelves default, move, delete shelf → default, slug + path guard), content search (hits, caps, ignore), window registry (focus existing). Drive the app: create project, move between shelves, open window, search by text, open hit.

## Task P2 — Claude sessions (chat)

- Main `claude/` module: per-project session manager over the SDK (`query()` with streaming input `AsyncIterable<SDKUserMessage>`; `resume` for existing sessions; `includePartialMessages`; `canUseTool` bridged to the renderer with a promise per request; `interrupt()`; cost and usage from result messages; rate-limit events; `init` message → model, apiKeySource). Max 4 live session processes, idle ones closed and resumed on demand. List/rename/archive via `listSessions`/`renameSession`/`archiveSession`.
- Renderer Sessions › Chat (B layout with C identity): session list (title, state badge, linked card), conversation stream with markdown, collapsed tool calls, inline permission asks (`y`/`a`/`n`), Stop as primary while streaming, header pulse counters and spend pill "$x of $cap", login chip.
- Settings (gear in top bar): auth mode, API key, per-project budget caps.
Acceptance: unit tests for the message → view-model reducer (partial text, tool call collapse, permission ask lifecycle, result cost) using recorded SDK message fixtures; the session manager with a fake `query`. Manual: a real short chat in a test project ("say hi" with Haiku via model override to keep cost tiny), permission ask for a Bash command, Stop.

## Task P3 — Agents and Kanban

- Molds: read `.claude/agents/*.md` and `~/.claude/agents/*.md` (frontmatter: name, description, model, tools), roster on Agents with model chip, tools, "brain may use" toggle (stored in project.json; disabled molds are passed as `disallowedTools` for `Agent(<name>)`), create/edit form writing `.claude/agents/<name>.md` (validated name), proposed molds from the brain awaiting approval.
- Board: `.urus/board.json` (card fields per research §5.3), in-process MCP server `urus_board` for the orchestrator (`board_list`, `card_create`, `card_update` (note/evidence only), `card_request_review`, `agent_propose` with `permission_policy: "always_ask"`); plan approval moves proposed cards Inbox → Ready.
- Runner: sequential worker per Ready card (above rulings); hooks/events update the card (start → Doing with live one-liner from tool use / `agentProgressSummaries`; permission → Needs you; result → cost; `card_request_review` → Review with evidence; failure → Failed with reason); Accept → Done, Send back → Doing with note.
- Renderer: presence strip on all Sessions sub-tabs, studio floor of desks (+ "Room for more"), Kanban wall with Needs-you queue (cards + non-card asks), evidence badges, Parked fold, card drawer (goal, acceptance, timeline, files, diff summary via `git diff --stat` for touched files, reviewer notes, Accept / Send back), toasts with where the card went.
- Home cross-project strip goes live (Needs you / Working now with cost, Allow once in place via IPC to the owning window's session manager).
Acceptance: unit tests for board transitions (only allowed moves, events → states), MCP tool handlers (validation), mold parse/write, runner sequencing with a fake query. Manual: in a test project ask the brain for a tiny plan (2 cards), approve, watch one worker run, see Needs you on a permission, Accept.
