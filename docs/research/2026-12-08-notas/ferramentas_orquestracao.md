# How AI coding-agent orchestration tools organize and display parallel agent work (2025-2026)

Context: input for redesigning "Urus" (Windows Electron app; Claude Code agents per task with git worktrees). Target vision: pixel-art "farm", one room per feature/branch, dynamic per-task squads (designer/UX/builder...), clean UI.

Research done 2026-12-08. Several pages were served from stored copies; retrieval dates noted where the tool reported them. Many tools have no visible version number on their pages; noted where missing.

---

## Per-tool profiles (quick reference)

### Pixel offices

**Pixel Agents (pablodelucca/pixel-agents)**, MIT, about 9.9k stars, (c) 2026, page retrieved 2026-10-27.
- UI: each Claude Code terminal becomes an animated pixel character in an office. Characters walk to desks, type when editing, read when searching, and show a speech bubble when waiting for input or permission. Optional sound chimes. Includes a layout editor (floors, walls, furniture, pets) and named "Areas" mapped to workspace folders. Runs as a VS Code panel or as a browser app via `npx pixel-agents`, with an embedded browser terminal. — [GitHub](https://github.com/pablodelucca/pixel-agents)
- State source: hooks mode is the default. A hook script receives SessionStart, PreToolUse, PermissionRequest and Stop events and forwards them to the server, and transcripts are read for missing details. The fallback heuristic mode scans JSONL transcripts under `~/.claude/projects/`. — [GitHub](https://github.com/pablodelucca/pixel-agents)
- Sub-agents and teams: ephemeral sub-agents and persistent Claude teammates appear as separate characters, including team roles and lifecycle changes. — [GitHub](https://github.com/pablodelucca/pixel-agents)
- Platform: Windows, Linux and macOS are listed. Requires VS Code 1.105+ and Node 20+. Only Claude Code is implemented; Codex, Gemini and Cursor are on the roadmap. Layouts are capped at 64x64 tiles. The `?token=` URL is a bearer secret, and the default port changes on each start. — [GitHub](https://github.com/pablodelucca/pixel-agents)
- Assets: six characters are based on JIK-A-4's MetroCity Free Top-Down Character Pack. — [GitHub](https://github.com/pablodelucca/pixel-agents)

**MetroCity Free Top-Down Character Pack (JIK-A-4)**
- Licensed "Creative Commons Zero v1.0 Universal". The author says "You can use it as you wish" and, in a comment, "Yes you can also use it in a commercial project." Credit is "not necessary but would be appreciated." — [itch.io](https://jik-a-4.itch.io/metrocity-free-topdown-character-pack)

**Pixel Agent Desk (zep-ia / Mgpixelart/pixel-agent-desk)**, page retrieved 2026-10-27.
- A standalone Electron app with a 2D pixel office, plus a web dashboard at localhost:3000 (activity heatmap, token and cost analytics) and a picture-in-picture floating window. Clicking a character focuses its terminal, and sessions auto-recover on restart. — [GitHub](https://github.com/Mgpixelart/pixel-agent-desk)
- State comes from Claude Code hooks only. `npm install` registers hooks in `~/.claude/settings.json`, and a hook server runs on port 47821. The README claims "full support" for sub-agents and team mode without describing how they are drawn. — [GitHub](https://github.com/Mgpixelart/pixel-agent-desk)
- Supports Windows, macOS and Linux. The code is MIT, but the art in `public/characters/` and `public/office/` is under a restrictive custom license that forbids redistribution or modification. — [GitHub](https://github.com/Mgpixelart/pixel-agent-desk)

**Agents in the Office (gukosowa/agents-in-the-office)**, page retrieved 2026-12-01.
- A Tauri 2 pixel office with Editor and Run modes. Each session spawns an NPC that moves according to the agent's activity. It has an activity log panel, a compact pinnable window, and prompt bubbles over NPCs. Approval alerts snap the camera to the NPC and show a warning sign with a red vignette. — [GitHub](https://github.com/gukosowa/agents-in-the-office)
- State: hooks write JSON event files to `~/.agents-in-the-office/events/`. A Rust file watcher picks them up and deletes them. Sub-agent activity comes from polling JSONL transcripts. Each sub-agent is a separate NPC with a badge overlay, linked to its parent by a line. — [GitHub](https://github.com/gukosowa/agents-in-the-office)
- Supports Claude Code and Gemini CLI; Codex is planned. Only macOS is documented (unsigned .dmg). Code is MIT, sprites come from MetroCity, and RPG Maker assets are not bundled. — [GitHub](https://github.com/gukosowa/agents-in-the-office)

**Outworked (outworked/outworked)**
- A Phaser pixel office where agents walk, sit at desks and collaborate, alongside chat windows, a file browser, a git panel and a cost dashboard. You "hire" agents, each with a name, role, personality, model and sprite. An orchestrator splits a plain-English goal into subtasks and routes them to agents. Agents message each other with `[ASK:AgentName]` over a shared bus, and independent subtasks run in parallel. — [README](https://cdn.jsdelivr.net/gh/outworked/outworked@main/README.md)
- Offers plan-first execution, approval gates and a permission modal. Example: a Designer agent reviews a page in the browser. State is stored in SQLite. macOS is primary; Windows and Linux builds are possible through Electron but "not fully tested". GPL-3.0, and the art is described as "original" without a separate license. — [README](https://cdn.jsdelivr.net/gh/outworked/outworked@main/README.md)

**Other pixel offices found but not researched in depth:** PixelHQ (iOS App Store), KalebKE/PixelOffice, the "Pixel Office" Product Hunt launch, paulrobello/claude-office, and several pixel-agents forks (Codex and OpenClaw variants). — [search results](https://apps.apple.com/ca/app/pixelhq/id6758467298), [PixelOffice](https://github.com/KalebKE/PixelOffice), [PH](https://www.producthunt.com/posts/pixel-office-3), [claude-office](https://cdn.jsdelivr.net/gh/paulrobello/claude-office@main/README.md)

### Canvas and terminal-grid orchestrators

**Maestri (themaestri.app)**, Product Hunt launch in 2026, page retrieved 2026-12-05.
- A native macOS SwiftUI app with an infinite canvas. Terminals are nodes placed alongside notes, arrows, shapes and freehand sketches. — [Product Hunt](https://www.producthunt.com/products/maestri)
- Agent-to-agent communication: you drag a line between two terminals, and the agents collaborate through PTY orchestration by typing into each other's terminals. This works across harnesses (for example Claude Code with Codex) with no API. Agents can read and write a connected markdown note. — [Product Hunt](https://www.producthunt.com/products/maestri)
- There is no formal role system and no mention of worktrees. macOS only. One workspace is free; Pro is an $18 lifetime purchase (per the maker's comment). — [Product Hunt](https://www.producthunt.com/products/maestri)
- Complaints: the workspace freezes over time (dragging and buttons stop responding), delegation is inconsistent (agents sometimes spawn their own sub-agents), and agents linked to a shell terminal don't run commands in it. — [Product Hunt](https://www.producthunt.com/products/maestri)

**Maestro (RunMaestro/Maestro, formerly pedramamini/Maestro)**, AGPL-3.0, README retrieved 2026-11-21.
- A cross-platform desktop app for keyboard-heavy power users ("Linear/Superhuman-level responsive"). Each agent has its own workspace, history and context. Sub-agents are created from the branch menu as git worktrees, with one-click PRs. — [README](https://raw.githubusercontent.com/RunMaestro/Maestro/main/README.md)
- Auto Run / Playbooks: runs a markdown checklist (spec-driven) or a free-text goal, with a fresh session per task and a live "Thought Stream". The README reports a run of about 24 hours unattended. — [README](https://raw.githubusercontent.com/RunMaestro/Maestro/main/README.md)
- Group Chat: one agent acts as moderator. It routes questions to other agents, follows up on thin answers and returns a synthesis. Mobile remote control works through a QR-code web server and a Cloudflare tunnel. Windows is supported, with Windows/Linux shortcuts listed. — [README](https://raw.githubusercontent.com/RunMaestro/Maestro/main/README.md)

**its-maestro-baby/maestro (a different project)**, retrieved 2026-10-08.
- A Tauri and React app running 1-6 CLI sessions (Claude Code, Gemini, Codex, plain shells) in a terminal grid from 1x1 up to 2x3. Each cell header has a status light, mode picker, branch picker and quick actions. — [Docs](https://docsearch.algolia.com/mcp/docs/repo/its-maestro-baby/maestro)
- One worktree per session at `~/.claude-maestro/worktrees/<repo-hash>/<branch>`. It allocates ports for parallel dev servers and ships a built-in MCP server; agents report state through a `maestro_status` tool. — [Docs](https://docsearch.algolia.com/mcp/docs/repo/its-maestro-baby/maestro)
- Statuses: idle, working, needs_input ("waiting for input"), finished ("done") and error. Agents write JSON to `/tmp/maestro/agents/`, which the app polls every 0.5 s, and a state older than 5 minutes counts as stale. "Cross-platform" is claimed, but Windows is not confirmed. — [Docs](https://docsearch.algolia.com/mcp/docs/repo/its-maestro-baby/maestro)

### Workspace / worktree managers

**Conductor (conductor.build)**
- Each workspace is one stream of work with its own branch, working tree, app processes and agent context. A workspace can be created from a branch, PR, or GitHub/Linear issue. It supports Claude Code, Codex, Cursor, OpenCode and other agents. — [Docs](https://www.conductor.build/docs/workflow)
- Review: a Diff Viewer with inline comments, which become attachments you send back to the agent. There is an agent "Review" action, a Checks tab, and Run / Spotlight testing per workspace. Cmd+Shift+P creates a PR; Conductor drafts the description, answers review comments, fixes failing CI and can ask an agent to resolve conflicts. Finished workspaces can be archived and restored from History. — [Docs](https://www.conductor.build/docs/workflow)
- Hands-on review (TNS, 2025-10-11): workspace list on the left, prompt at the bottom, terminal bottom-right, diff top-right. Workspaces get city names ("Sacramento"), which the reviewer found important for tracking. — [The New Stack](https://thenewstack.io/a-hands-on-review-of-conductor-an-ai-parallel-runner-app/)
  - Complaints: Mac-only with a Windows waitlist; Conductor renamed workspaces and branches without asking, so names got confusing; merging "still needs work"; constant context switching suits tech leads more than developers who need deep focus.
- Status (2026): the docs footer reads "(c) 2026 Meta" and says "Conductor from Meta". — [Docs](https://www.conductor.build/docs/workflow). A competitor article says Conductor is joining Meta, Conductor Cloud is shutting down, and the local Mac app works "for now"; this is vendor-biased (Nimbalyst CEO), updated 2026-11-12. — [Nimbalyst blog](https://www.nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/)

**Vibe Kanban (BloopAI)**, Apache-2.0.
- Issues sit on a kanban board. Each workspace gives an agent "a branch, a terminal, and a dev server". You review diffs with inline comments that go back to the agent, and AI writes the PR descriptions. A built-in browser has devtools, inspect mode and device emulation. — [GitHub](https://github.com/BloopAI/vibe-kanban)
- Sunsetting, announced 2026-04-10. The team "couldn't find a business model" because nearly all users were on free plans. The project continues as community-maintained open source with a fully local architecture, and remote kanban issues are being removed. — [Shutdown post](https://vibekanban.com/blog/shutdown)

**Claude Squad (smtg-ai)**, AGPL-3.0.
- A TUI listing sessions, with a tab key to switch between preview and diff. Each agent runs in its own tmux session with its own worktree and branch. It supports Claude Code, Codex, Gemini and Aider. `-y` is an experimental auto-accept / yolo flag. Pressing `s` commits and pushes; `c` commits and pauses. — [GitHub](https://github.com/smtg-ai/claude-squad)
- Requires tmux and gh. On Windows it runs only through WSL (per the vendor-biased comparison). — [Nimbalyst blog](https://www.nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/)

**Crystal (stravu)**
- Ran Claude Code and Codex in parallel worktrees in a desktop app. Deprecated in February 2026 and replaced by Nimbalyst. — [GitHub](https://github.com/stravu/crystal)

**Nimbalyst / Orca / Herdr and similar (vendor comparison, treat with caution)**
- Nimbalyst: macOS, Windows and Linux plus iOS, with a kanban board, optional one-click worktree per session, and a sidebar of edited files with diffs. — [Nimbalyst blog](https://www.nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/)
- Orca: one worktree per agent, with diff comments sent back to the agent, on all OSes plus mobile. — [Nimbalyst blog](https://www.nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/)
- Herdr: panes marked working, blocked or idle. — [Nimbalyst blog](https://www.nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/)
- cmux: a sidebar showing branch, PR status and ports. — [Nimbalyst blog](https://www.nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/)

**Sculptor (Imbue)**, Show HN about a year ago (roughly late 2025).
- An Electron app (TypeScript/React with a Python backend). Each Claude Code agent runs in its own Docker container, which avoids permission prompts and protects the host. "Pairing Mode" syncs the agent's uncommitted code both ways into your IDE. A beta "Suggestions" feature checks output with LLMs and pytest. — [HN](https://hn.svelte.dev/item/45427697)
- Praise: a clean, transparent UI that is understandable even without coding background.
- Complaints: heavy CPU and RAM use when idle, many containerized databases are heavy on a laptop, crashes on some setups, only Claude Code is supported, and pricing is unclear. — [HN](https://hn.svelte.dev/item/45427697)

### Claude Code native: subagents and Agent Teams (docs retrieved 2026-12-08)
- Agent teams are experimental and require `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`. One session is the lead. Teammates are separate Claude Code instances, each with its own context, coordinated through a shared task list (pending / in progress / completed, with dependencies and blocked tasks) and a mailbox (`~/.claude/teams/{team}/inboxes/{agent}.json`). — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)
- Teams form dynamically from natural language, for example "Spawn three teammates... one on UX, one on technical architecture, one playing devil's advocate". Claude decides the team size, or you specify it. Reusable roles come from subagent definitions (`.claude/agents/`) with their own tools and model. — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)
- Display: in-process mode shows an agent panel under the prompt, with arrows and Enter to view and message a teammate and Ctrl+T for the task list. Idle rows hide after 30 s; beyond 3 idle teammates, the rest collapse into an "N idle agents" row. Split-pane mode needs tmux or iTerm2, which is effectively not native Windows. — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)
- Planning: a teammate spawned while the lead is in plan mode plans first, then sends a plan-approval request to the lead. By default it is auto-approved. — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)
- Quality gates: `TeammateIdle`, `TaskCreated` and `TaskCompleted` hooks can block with exit code 2. — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)
- Guidance: start with 3-5 teammates, aim for 5-6 tasks per teammate, and avoid two teammates editing the same file. — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)
- Limitations: one team per session, no nested teams, the lead is fixed, task status can lag, and `/resume` does not restore in-process teammates. — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)

### oh-my-opencode / oh-my-openagent
- Older docs:
  - Prometheus is a read-only planner that interviews you, with questions adapted to the task type (for example, for refactors: test coverage, what must not change, rollback). It can launch explore and librarian agents, stops when requirements are clear, and you can force the plan early. — [Mintlify docs](https://www.mintlify.com/code-yeongyu/oh-my-opencode/guides/prometheus-planning)
  - Metis runs gap analysis automatically: hidden intentions, ambiguity, scope creep, missing acceptance criteria. Momus (optional, high-accuracy mode, GPT-5.2) rejects plans until file references are verified and criteria are concrete. — [Mintlify docs](https://www.mintlify.com/code-yeongyu/oh-my-opencode/guides/prometheus-planning)
  - Plans live in `.sisyphus/plans/{name}.md`. Atlas executes them via `/start-work` and delegates to specialists. `.sisyphus/boulder.json` holds state so work resumes after a crash. Sisyphus is the default session/orchestrator. — [Mintlify docs](https://www.mintlify.com/code-yeongyu/oh-my-opencode/guides/prometheus-planning)
- Newer docs (oh-my-openagent dev branch, retrieved 2026-11-28) replace the Greek names with generic roles:
  - The orchestrator "never writes product code". `/ulw-plan` explores the repo first, then classifies intent as CLEAR or UNCLEAR. CLEAR intent gets questions only for owner decisions; "on the fence" gets one question. UNCLEAR intent gets announced best-practice defaults and turns on high-accuracy review. Drafts go to `.omo/drafts/`, and nothing is written until you approve. — [orchestration.md](https://raw.githubusercontent.com/code-yeongyu/oh-my-openagent/dev/docs/guide/orchestration.md)
  - Category routing: architect, artistry, deep, quick, ultrabrain, unspecified-high/low, visual-engineering and writing, with models configured per category in `omo.json`. — [orchestration.md](https://raw.githubusercontent.com/code-yeongyu/oh-my-openagent/dev/docs/guide/orchestration.md)
  - Background workers dispatch in bursts, and each plan wave gets its own worktree. — [orchestration.md](https://raw.githubusercontent.com/code-yeongyu/oh-my-openagent/dev/docs/guide/orchestration.md)
  - Each checkbox passes five gates (plan reread, automated verification, a Manual-QA artifact, adversarial QA, cleanup receipts). An independent reviewer verifies the "done" claim, and evidence is kept in `ledger.jsonl`. — [orchestration.md](https://raw.githubusercontent.com/code-yeongyu/oh-my-openagent/dev/docs/guide/orchestration.md)

### Cloud agents
- **Devin 2.0** (2025-04-03): each parallel Devin has its own cloud IDE. Interactive Planning researches the codebase and replies "within seconds" with relevant files, findings and a preliminary plan, which you edit before autonomous work starts. Devin Wiki auto-generates architecture docs and diagrams. Review and editing happen in that IDE. — [Cognition blog](https://cognition.com/blog/devin-2)
- **Factory (Droids) Spec Mode**: read-only. You state the outcome, constraints and how to verify. The droid researches and may ask clarifying questions, then proposes a plan via `ExitSpecMode`. You approve it, pick an Autonomy Level, or keep iterating. Approved specs are saved to `.factory/docs/YYYY-MM-DD-slug.md`. On Windows and WSL, Ctrl+T toggles the mode. — [Factory docs](https://docs.factory.com/autonomy-and-safety/specification-mode.md)
- **Google Jules**:
  - Interactive Plan with clarifying questions (2025-08-08). A Critic agent reviews changes, with its reasoning visible in real time from 2025-09-03. A Planning Critic for auto-approved plans (2026-01-26) reportedly cut task failure by 9.5%. — [Changelog](https://jules.google/docs/changelog)
  - Web-app testing renders the front-end and returns a screenshot, with Playwright in the base image (2025-08-07). Images render in the diff viewer (2025-08-22). — [Changelog](https://jules.google/docs/changelog)
  - Open a PR at task end or at any time; it acts on PR comments and fixes CI. `--parallel` starts up to 5 tasks for the same prompt. — [Changelog](https://jules.google/docs/changelog)
  - **Jules winds down on 2026-12-31** (notice dated 2026-10-29). — [Changelog](https://jules.google/docs/changelog)
- **GitHub Copilot coding (cloud) agent**: an agents panel on any GitHub page lists sessions. Each session shows a log with reasoning, tools, and tests and linters run, plus token usage and duration. You can steer mid-session from the box under the log. Commits link to the session log. It is available on web, mobile, CLI and the Copilot app. — [GitHub Docs](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/track-copilot-sessions). Since 2026-03-19, subagent activity is collapsed by default, with a heads-up display of the current task that you can expand. — [Changelog](https://github.blog/changelog/2026-03-19-more-visibility-into-copilot-coding-agent-sessions/)
- **Cursor cloud agents**: with Computer Use, agents record screenshots and videos to `/opt/cursor/artifacts/`. These were visible only in Cursor's apps until 2026-03-26, when an opt-in setting allowed posting them to GitHub PRs. Staff warned the result "depends on the model doing the right thing". Users reported broken or malformed video references and uploads stuck on "Waiting for upload". — [Cursor forum](https://forum.cursor.com/t/cursor-cloud-agents-do-not-post-their-screenshots-or-videos-to-pr/152974)
- **OpenAI Codex cloud**: a community demo shows Codex visually checking its own front-end work, with "vision, voice, and Best-of-N", but no details of the UI were found. — [OpenAI community](https://community.openai.com/t/use-codex-cloud-as-your-front-end-design-partner/1364403)

---

## Which UI metaphors help users understand parallel work at a glance vs. which add noise?

### Takeaway
A glanceable per-agent **status signal** (working / waiting for you / done / error) is the common core across every successful tool. Pixel offices, grids, lists and panels are all ways to render that signal. Pixel offices win on ambient awareness and delight, especially by drawing "needs you" as a bubble or alert. They add noise once agents multiply, and they carry no review information. Every tool where the user ships code pairs the overview with a per-workspace diff/review pane.

### Cited Findings
- Pixel Agents maps activity to animations (typing = editing, reading = searching) and uses a speech bubble plus an optional sound for waiting or permission. — [Pixel Agents](https://github.com/pablodelucca/pixel-agents)
- Agents in the Office escalates approvals visually: the camera snaps to the NPC, with a warning sign and red vignette. It also offers an activity log panel and a compact pinnable window. — [Agents in the Office](https://github.com/gukosowa/agents-in-the-office)
- Pixel Agent Desk pairs the office with a separate web dashboard (heatmap, token and cost stats) and a picture-in-picture mode, so the office alone was not enough for tracking. — [Pixel Agent Desk](https://github.com/Mgpixelart/pixel-agent-desk)
- The terminal-grid design (its-maestro-baby/maestro) uses an explicit five-state model: idle, working, needs_input, done, error. It caps the grid at 6 cells (2x3). — [Maestro docs](https://docsearch.algolia.com/mcp/docs/repo/its-maestro-baby/maestro)
- Claude Code's own panel fights noise: idle rows hide after 30 s, extra idle teammates collapse into "N idle agents", and working or failed agents always keep their own rows. — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)
- Copilot collapses subagent activity by default behind a heads-up display of the current task (2026-03-19). — [GitHub changelog](https://github.blog/changelog/2026-03-19-more-visibility-into-copilot-coding-agent-sessions/)
- Conductor's layout is a workspace list, chat, terminal and diff. A reviewer found memorable workspace names (cities) important for tracking, but name confusion arose when the tool renamed workspaces and branches automatically. — [The New Stack](https://thenewstack.io/a-hands-on-review-of-conductor-an-ai-parallel-runner-app/)
- The Maestri canvas is flexible (terminals, notes and sketches on an infinite canvas), but users reported the workspace freezing over time and becoming unresponsive. — [Product Hunt](https://www.producthunt.com/products/maestri)
- Kanban (Vibe Kanban) was popular, with "thousands of daily users", but it is sunsetting for business reasons, not UX reasons. The team framed its goal as the "best interface for reviewing and planning code". — [Vibe Kanban shutdown](https://vibekanban.com/blog/shutdown)
- Sculptor was praised for a "clean, transparent UI" that is understandable even without coding background. — [HN](https://hn.svelte.dev/item/45427697)

### Inferences
- For Urus: a pixel farm can serve as the overview layer, provided the room/character visuals encode the same small state set (working / needs you / done / error) and "needs you" is loud (bubble, sound, camera focus). The review, diff and preview view should be a separate side panel or drawer opened by clicking a room.
- Grouping per feature/branch (one room = one worktree) matches the "workspace" unit used by Conductor, Vibe Kanban and Claude Squad. A room is a natural visual container for a squad, much as Pixel Agents maps "Areas" to folders.
- Noise control is a known need: hide or shrink idle agents, collapse sub-agents into their parent (a badge or line, as in Agents in the Office), and cap how many rooms are visible at once.
- Stable, human-friendly room names chosen or approved by the user help. Silent renames are disliked.

### Gaps
- No usability studies or quantitative data were found comparing pixel office, kanban, grid and canvas.
- No source shows a pixel office handling 10 or more agents, or offering review or merge inside the office view.

---

## How do they form teams/squads dynamically per task?

### Takeaway
Most workspace tools use **one agent per task/worktree** with no roles. Dynamic, role-based teams exist in three forms:
- Claude Code Agent Teams: roles described in natural language plus reusable subagent definitions.
- Outworked: an orchestrator routes subtasks to hired agents with personas.
- oh-my-opencode: category-based routing of specialist workers by task type, not a fixed roster.

### Cited Findings
- Claude Code Agent Teams: you describe roles in the prompt ("one on UX, one on technical architecture, one playing devil's advocate"), and Claude decides the count unless you specify it. Roles can reuse subagent definitions (tools, model, prompt body). The lead creates a shared task list with dependencies; teammates self-claim tasks using file locking. — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)
- Agent Teams constraints: start with 3-5 teammates, 5-6 tasks each, avoid same-file edits, no nested teams, one team per session, and the lead is fixed. — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)
- Outworked: you hire agents with name, role, personality, model and sprite. The orchestrator splits a goal into subtasks and routes them. Agents talk via `[ASK:AgentName]`, and a "boss agent" receives triggers. — [Outworked README](https://cdn.jsdelivr.net/gh/outworked/outworked@main/README.md)
- oh-my-openagent: work is routed by category (visual-engineering, artistry, deep, quick, ultrabrain, writing, architect...), each mapped to models in config. Each plan wave gets its own worktree, and "team mode" handles overlapping lanes. — [orchestration.md](https://raw.githubusercontent.com/code-yeongyu/oh-my-openagent/dev/docs/guide/orchestration.md)
- Maestro (RunMaestro) Group Chat: a moderator agent routes questions to other agents and synthesizes the answers. — [Maestro README](https://raw.githubusercontent.com/RunMaestro/Maestro/main/README.md)
- Maestri: the user wires agents manually by drawing lines on the canvas, with no formal roles. Delegation was reported as inconsistent. — [Product Hunt](https://www.producthunt.com/products/maestri)
- Conductor, Claude Squad and Vibe Kanban: one workspace (branch, worktree, terminal, dev server) per task or agent. — [Conductor](https://www.conductor.build/docs/workflow), [Claude Squad](https://github.com/smtg-ai/claude-squad), [Vibe Kanban](https://github.com/BloopAI/vibe-kanban)
- Jules `--parallel` runs up to 5 attempts of the same prompt (best-of-N style), not role teams. — [Jules changelog](https://jules.google/docs/changelog)

### Inferences
- For Urus's per-task squads, the simplest proven pattern combines:
  - a lead or planner that reads the task and picks roles from a small library (a designer, UX and builder are just subagent definitions with their own prompt and model);
  - a shared task list inside the feature room;
  - all agents of a room sharing that room's worktree.
- Because the docs warn that two agents editing the same file causes overwrites, roles inside one room should own disjoint files (for example, a designer produces specs or assets while the builder edits code), or run in sequence.
- Category routing (oh-my-openagent) is a lightweight way to make teams "dynamic": classify each subtask (visual, logic, writing) and pick the role and model from that.
- Running Urus squads on the native Agent Teams feature would hit "one team per session", the experimental flag, and the tmux dependency for split panes. Running each role as a separate `claude` process managed by Urus avoids those limits.

### Gaps
- No tool found shows squads as grouped characters per feature room with dynamic role assignment. This combination appears to be novel; no counter-example was found.
- How reliably Claude chooses sensible role sets without user specification is not documented with data.

---

## How do the best ones minimize upfront questions while still capturing requirements?

### Takeaway
The best pattern is **explore first, then ask only what code can't answer**. The agent reads the repo, drafts a plan with defaults, and asks only for owner decisions. A separate gap-analysis or critic pass catches what is missing, and the user approves one plan document instead of answering a long interview.

### Cited Findings
- oh-my-openagent `/ulw-plan` explores the repo first, then classifies intent:
  - CLEAR intent: questions only for owner decisions.
  - "On the fence": exactly one question.
  - UNCLEAR intent: announces best-practice defaults instead of asking, and turns on high-accuracy review.
  - Nothing is written until the user approves. — [orchestration.md](https://raw.githubusercontent.com/code-yeongyu/oh-my-openagent/dev/docs/guide/orchestration.md)
- Prometheus (older oh-my-opencode) interviews with task-type-specific questions and stops when it judges requirements clear; the user can force the plan early. Metis automatically checks for hidden intentions, ambiguity, scope creep and missing acceptance criteria before the plan is final. — [Mintlify docs](https://www.mintlify.com/code-yeongyu/oh-my-opencode/guides/prometheus-planning)
- Devin Interactive Planning researches the codebase and returns relevant files, findings and a preliminary plan "within seconds", which the user modifies. — [Cognition](https://cognition.com/blog/devin-2)
- Factory Spec Mode asks the user to state the outcome, constraints and how to verify. The droid researches read-only, "can ask clarifying questions", then asks for approval. The approved spec is saved as markdown. — [Factory docs](https://docs.factory.com/autonomy-and-safety/specification-mode.md)
- Jules Interactive Plan asks clarifying questions (2025-08). The Planning Critic reviews auto-approved plans and reportedly cut task failure by 9.5% (2026-01-26). — [Jules changelog](https://jules.google/docs/changelog)
- Claude Code Agent Teams: teammates can plan in plan mode and send plan approval to the lead, auto-approved by default. — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)
- Maestro Auto Run accepts either a markdown checklist (spec-driven) or a free-text goal (goal-driven). — [Maestro README](https://raw.githubusercontent.com/RunMaestro/Maestro/main/README.md)

### Inferences
- For Urus, a "planner" step per task fits these patterns:
  1. Explore the repo silently.
  2. Write a short plan or spec file in the room (stating its defaults).
  3. Ask at most 1-3 owner-decision questions.
  4. Run a critic or gap check.
  5. Show the user one approve/edit card.
- Saving the plan as a markdown file (as Factory, oh-my-opencode and Maestro all do) gives the room a durable "blueprint" the squad works from, and lets work resume after crashes.

### Gaps
- No source gives measured data on question count versus outcome quality beyond Jules's 9.5% figure for the planning critic.

---

## How do they let the user see the result (live preview, screenshots, demo video, PR summary)?

### Takeaway
Results appear in layers:
1. A per-workspace **diff with inline comments that go back to the agent** (standard in Conductor, Vibe Kanban and Orca).
2. A **live preview / dev server per workspace** (Vibe Kanban's built-in browser, Conductor's Run, Maestro's port allocation).
3. **Visual artifacts**: Jules screenshots, Cursor screenshots and videos.
4. **PR with an AI-written summary** plus a session log.

Visual artifacts are valuable but still unreliable in 2026.

### Cited Findings
- Conductor: a Diff Viewer whose inline comments become composer attachments sent back to the agent. It also has an agent "Review" action, a Checks tab, a Run button and Spotlight testing per workspace. Cmd+Shift+P creates a PR with a drafted description; it then responds to review comments and fixes CI. — [Conductor docs](https://www.conductor.build/docs/workflow)
- Vibe Kanban: diffs with inline comments, feedback to the agent without leaving the UI, AI PR descriptions, and a built-in browser with devtools, inspect mode and device emulation. — [Vibe Kanban](https://github.com/BloopAI/vibe-kanban)
- its-maestro-baby/maestro: allocates ports for parallel dev servers and offers dev server management per session. — [Maestro docs](https://docsearch.algolia.com/mcp/docs/repo/its-maestro-baby/maestro)
- Jules: renders the front-end and returns a screenshot (Playwright in the base image), shows generated images in the diff viewer, and exports a branch or PR at any time. — [Jules changelog](https://jules.google/docs/changelog)
- Cursor cloud agents record screenshots and videos via Computer Use. Posting them to PRs became opt-in on 2026-03-26. Users reported malformed video references and stuck uploads, and staff noted results "depend on the model doing the right thing". — [Cursor forum](https://forum.cursor.com/t/cursor-cloud-agents-do-not-post-their-screenshots-or-videos-to-pr/152974)
- Copilot: session logs show reasoning, tools, and tests or linters run before pushing. Commits link to the log, and you can steer mid-run. — [GitHub Docs](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/track-copilot-sessions)
- Outworked: a Designer agent reviews the page in a browser; a git panel and cost dashboard sit beside the office. — [Outworked](https://cdn.jsdelivr.net/gh/outworked/outworked@main/README.md)
- Sculptor Pairing Mode syncs agent code into your IDE so you can run and test it yourself. — [HN](https://hn.svelte.dev/item/45427697)
- oh-my-openagent requires a Manual-QA artifact and independent verification of each "done" claim, with evidence in `ledger.jsonl`. — [orchestration.md](https://raw.githubusercontent.com/code-yeongyu/oh-my-openagent/dev/docs/guide/orchestration.md)
- Claude Squad: a diff tab per session; `s` commits and pushes. — [Claude Squad](https://github.com/smtg-ai/claude-squad)
- Reviewer experience (Conductor): results still needed polish, one change was lost on rerun, and "merging still needs work". — [The New Stack](https://thenewstack.io/a-hands-on-review-of-conductor-an-ai-parallel-runner-app/)

### Inferences
- For Urus, each feature room could end with a "result card" containing:
  - a screenshot taken by Playwright against that room's dev server (on its own port);
  - a short plain-language summary of what was built;
  - the diff, with comments that go back to the squad;
  - "open preview", "merge" and "discard" buttons.
- Screenshots are a more reliable artifact than video, given Cursor's 2026 issues.
- A mandatory verification step ("prove it works") before a room shows "done" matches oh-my-openagent's gates and Claude Code's `TaskCompleted` hook (exit 2 blocks completion).

### Gaps
- No precise details were found on how Codex cloud displays Best-of-N variants or screenshots in its UI.
- Devin's PR and review presentation in 2026 was not documented in the source fetched (April 2025 post).

---

## Notes on Windows support (user is on Windows)
- Windows supported:
  - Pixel Agents (VS Code or browser). — [GitHub](https://github.com/pablodelucca/pixel-agents)
  - Pixel Agent Desk (Electron). — [GitHub](https://github.com/Mgpixelart/pixel-agent-desk)
  - Maestro by RunMaestro. — [README](https://raw.githubusercontent.com/RunMaestro/Maestro/main/README.md)
  - Nimbalyst, Orca, Herdr and T3 Code, per a vendor-biased source. — [Nimbalyst blog](https://www.nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/)
- Outworked: "possible but not fully tested". — [Outworked](https://cdn.jsdelivr.net/gh/outworked/outworked@main/README.md)
- Mac-only or not on Windows:
  - Maestri (macOS). — [Product Hunt](https://www.producthunt.com/products/maestri)
  - Conductor (Mac, Windows waitlist). — [The New Stack](https://thenewstack.io/a-hands-on-review-of-conductor-an-ai-parallel-runner-app/)
  - Agents in the Office (macOS documented). — [GitHub](https://github.com/gukosowa/agents-in-the-office)
  - Claude Squad (WSL only). — [Nimbalyst blog](https://www.nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/)
  - Claude Code Agent Teams split panes (tmux or iTerm2); in-process mode works in any terminal. — [Claude Code docs](https://code.claude.com/docs/en/agent-teams)
- Hook-based state detection (Pixel Agents, Pixel Agent Desk) is OS-agnostic because it relies on Claude Code hooks in `~/.claude/settings.json`. The JSONL fallback reads `~/.claude/projects/`. Both are viable for an Electron app on Windows. — [Pixel Agents](https://github.com/pablodelucca/pixel-agents), [Pixel Agent Desk](https://github.com/Mgpixelart/pixel-agent-desk)

## Status changes worth flagging (2026)
- Vibe Kanban is sunsetting (announced 2026-04-10). — [Vibe Kanban shutdown](https://vibekanban.com/blog/shutdown)
- Crystal is deprecated in favor of Nimbalyst (February 2026). — [Crystal](https://github.com/stravu/crystal)
- Conductor is now branded "from Meta", and its Cloud is reportedly shutting down. — [Conductor docs](https://www.conductor.build/docs/workflow), [Nimbalyst blog](https://www.nimbalyst.com/blog/best-session-managers-for-claude-code-and-codex/)
- Jules winds down on 2026-12-31. — [Jules changelog](https://jules.google/docs/changelog)
