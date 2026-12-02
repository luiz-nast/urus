# Urus — Design brief: Projects, Sessions, Agents, Kanban (round P1)

## Who it is for
The owner: a developer who calls himself "80% vibe coder, 10% programmer, 10% low coder". He uses Vim, Claude Code, skills. He says he "lost track of his own projects" and wants to come back "with full force". He wants a great place to work, where he can SEE what is being done: "that lobby of agents running inside a company".

## What exists today (keep its identity)
Urus is a Windows Electron editor. The approved visual identity is **Calm Night** (dark, with a light twin): `docs/design/round-2/index.html` + `NOTES.md` + `GRAFTS.md`. Reuse its tokens, radii, glass, mode pill, type scale. Current app: top tabs Editor / Databases (DuckDB), file tabs, tree / netrw / `Ctrl-O` picker, terminal on the RIGHT side with a draggable splitter, Vim everywhere.

Read the research first: `docs/research/2026-12-02-agent-teams.md` (Claude Agent SDK capabilities, benchmarks of agent lobbies/kanbans, recommended card states and orchestrator flow).

## The new experience (owner's words, translated and condensed)
1. A folder on disk: `~/urus-projects/`. Each project is a folder there.
2. **Projects home**: project cards (just the name, maybe a tiny status), organized on **shelves** ("estantes"). Each shelf has its own dropdown (collapse/expand, rename, delete). Every new project is born on the default shelf. Move cards between shelves (drag + keyboard).
3. The **Editor** and **Databases** must NOT be hostage to a project: the home window keeps Projects + Editor + Databases.
4. Opening a project opens a **new window instance** of the same interface, parent of that project, with no project selector inside. As many project windows as he wants.
5. Inside a project there is no file picker: **search** goes into subfolders without leaving the project folder, by file name AND by text content. No loss of function.
6. Every project has **Sessions**: multiple chats with Claude (a "mini Claude" inside the project). Where the home has shelves, the project has the sessions.
7. Inside Sessions, two sub-tabs: **Agents** (the team "molds": templates the orchestrator can pull as many of as it wants, or it can create new ones) and **Kanban** (see what is being done, who is doing what).
8. A **brain** (Opus) orchestrates: decides which agents to pull for each task, activates its team, creates cards.
9. He wants to follow the process: what each agent is doing now, what needs him, what is done, how much it cost.

The owner said this is motivational, not a spec: "you can make something super mega great that does not necessarily follow these paths". Keep the intent: projects on shelves, free Editor/Databases, one window per project, search instead of picker, Claude sessions with Agents and Kanban, visible multi-agent work.

## Decisions already taken (by the planner)
- Home window tabs: **Projects · Editor · Databases**. Project window tabs: **Sessions · Editor · Databases** (Sessions first, it is the heart of a project).
- Claude runs through the Claude Agent SDK on the owner's own Claude Code login by default (API key optional in settings); the UI always shows which one is in use and spend.
- Card states (from the research): Inbox → Ready → Doing → Needs you → Review → Done, plus Blocked / Failed. Urus owns state changes driven by real events; the orchestrator proposes cards and agents; the human approves plans, new agents, out-of-policy tool calls, merges and spend above a cap.
- v1 runs one worker per card, sequentially; parallel later. Design must show the future (several agents at once) gracefully.
- Home also shows a cross-project strip of what needs him ("Needs you" and "Doing" across all projects), because he lost track.

## Screens the prototype must show (ONE clickable `index.html`, 1440×900)
1. **Home · Projects**: shelves with dropdowns, project cards, default shelf, new project, move card between shelves, empty shelf state, cross-project "Needs you / Doing" strip, search projects.
2. **Project window · Sessions**: list of chats (each with state badge and linked card), the open chat with the brain (streaming text, collapsed tool calls, an inline approval: "Plan: 4 cards — Approve / Edit"), a permission request ("Agent wants to run `npm install` — Allow once / Always for this project / Deny"), spend and login indicator.
3. **Sessions · Agents**: roster of molds (name, role, model chip Opus/Sonnet/Haiku, tools, "orchestrator may use" toggle), who is running right now (live lobby: avatar, card, current action one-liner, elapsed, cost), create/edit a mold (form that writes `.claude/agents/<name>.md`), a mold proposed by the brain awaiting approval.
4. **Sessions · Kanban**: the columns above; cards with agent avatar, live one-liner, cost, evidence badge; "Needs you" emphasised; open a card: goal, acceptance criteria, activity timeline, touched files, diff summary, reviewer notes, Accept / Send back.
5. **Project window · Editor** with project **search** (file name + text results, grouped by file, preview) replacing the picker; terminal on the right.
6. How a new project is created (name → folder in `~/urus-projects`, optional template: blank / from git URL / from existing folder; first session suggests a brief).

## UX rules
- Primary user is mostly a vibe coder: plain words, the next action always obvious, progress always visible, no jargon without a tooltip. But it stays keyboard-first (Vim user): every action has a key, and `?` shows them.
- Information flow first: for each screen, write what question it answers for him ("what needs me?", "what is happening now?", "where did I stop?").
- Visual direction is owned by the Hallmark skill; UX craft by the design-better skill (numbered heuristics, Laws of UX). Do not use impeccable, frontend-design or ui-ux-pro-max.
- Buildable with HTML/CSS in Electron on Windows. System fonts only. No network requests.

## Deliverable
`index.html` (single self-contained file, inline CSS/JS, fake data that feels real: 3 shelves, ~8 projects, one project "urus" with a running orchestrator, 2 agents working, 1 card in Needs you) and `NOTES.md` (direction in 3 lines, information flow per screen, how home/project windows relate, keyboard map, the 3 choices you are proudest of, what you left out).
