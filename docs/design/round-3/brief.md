# Urus — Design brief, round 3 ("interface foda")

## Why this round

Urus works: Vim editor, terminal, DuckDB databases, projects home, project windows with Claude sessions, agents and a Kanban run by a "brain". The owner's central goal now is **"me dê uma interface foda"**: when he looks at any screen it must feel designed, alive and his, not like a tidy dev tool. Exit criterion from the project prompt: as beautiful as an Apple interface, as clear and functional as a Google one.

Six critics (3 UI with Hallmark, 3 UX with design-better) walked real screenshots of today's build. Their verdict, shared by all six: *competent and tokenised, but reads as a dark admin panel*.

Look at the real screenshots before you design (open them with the Read tool):
`C:\Users\luiz.nast\urus\.shots\before\*.png` — names like `home-projects-dark.png`, `project-kanban-light.png`, `databases-dark.png`, `editor-terminal-dark.png`, `project-chat-dark.png`, `project-agents-dark.png`, `project-card-dark.png`, `picker-dark.png`, `netrw-dark.png`, `claude-settings-dark.png`, `home-new-project-dark.png`. Live Claude flows: `C:\Users\luiz.nast\urus\.shots\live\*.png` (chat streaming, permission ask, plan proposal, Kanban running, Needs you on Home).

## What the critics found (fix all of it)

1. **No life, no characters.** The prototype's studio (agents with names, avatars, desks, lamps) was lost. "At their desks" is a flat text strip saying "Nobody is working". Agents are a settings table. The owner wanted to see "a lobby of agents working inside a company".
2. **Dead lower halves.** Home, Chat, Agents and Kanban fill the top 50-60% and leave a black void below.
3. **Programmer chrome leaks.** Raw temp paths in mono at the bottom of every screen; native `<select>`s (model, effort, permissions, shelf); a stray 3 px project-colour line on the top edge of project windows; `$0.0000` four-decimal costs; the `Alt-H` key chip wraps; the status bar shows the editor file while in Databases.
4. **Home.** The shelf "planks" are heavy pink bars that look like progress bars; project cards carry only a name and "opened 3 h ago" (no state); the Needs you / Doing now strip truncates its sentences.
5. **Databases looks broken** while it should be the showpiece: the connection card's name and "connected" overlap; list/struct/map columns are pushed off the right edge; the histogram is a 4 px tick; the SQL line is clipped.
6. **Accent means everything.** The apricot-to-rose gradient pill is used for nav, theme toggle and primary actions at the same time, so nothing is the accent. Depth is one flat glass everywhere (no elevation ladder). Light theme is a twin that was never designed.
7. **Keyboard is invisible.** About 15 shortcuts (`/`, `n`, `g c|a|k`, `i`, `y/a/n`, `Ctrl-O`, `Ctrl-J`, `-`, `:` ...) and no `?` sheet, no `:help`, no palette.
8. **The editor** is the best screen, but Vim lives only in the status pill.

## Scope: design all of these, in ONE clickable prototype

1. **App shell**: top bar (brand mark, view tabs, project chip, Home, settings, theme), status bar that changes per view, command/message line, no raw paths anywhere (`~/urus-projects/atlas-api`, `src / routes / orders.ts`, full path only on hover).
2. **Home (Projects)**: a Monday-morning briefing that answers "what needs me, what is running, what did it cost" in one look; shelves of project cards that carry live state (needs you, working, to review, agents, last thing that happened); new project and shelf menu.
3. **Project window = the lobby.** Agents are **characters**: each has a face (avatar), a name, a colour, a desk/presence, and a visible state (idle, working with a live one-liner and timer and cost, waiting for you, done). Presence is visible on every Sessions sub-tab. Then:
   - **Chat**: empty state that invites (starter chips), and an active conversation with the live objects: streaming reply, plan card (cards, cost estimate, checkboxes, "Nothing is written until you approve", Approve N cards), inline permission ask (`y` allow once, `a` always for this project, `n` deny), a running agent object (one-liner, timer, cost, Peek, Stop), review result. Model / effort / permission mode as one composer pill with a house popover, never native selects.
   - **Kanban**: full-height board (Inbox, Ready, Doing, Needs you, Review, Done) plus Blocked/Failed, cards with agent avatar, proof pill, cost; the Needs-you queue also holds non-card asks (plan approval, proposed agent, permission).
   - **Agents**: the studio floor where the agents live (idle ones too), their mold (model, tools, "brain may use" switch), new agent.
   - **Card drawer**: goal, done-when checklist, what the agent says, evidence, files and diff summary, timeline, cost, Accept / Send back.
4. **Databases showpiece**: connections, schema tree, SQL editor that wraps, result grid where every column fits, nested cells as compact expandable chips (`{US: 3, BR: 2, +1}`, `[5 items]`), histogram as an inline sparkline, footer "5 rows · 18 ms · Export".
5. **Editor**: keep what works (mode pill and mode-coloured cursor line, tabs with dirty dot, tree/netrw switch, right-side terminal with splitter, picker on `Ctrl-O`), make Vim more visible (e.g. `~` filler lines, a which-key style hint after a leader key, the mode colour carried with discipline).
6. **House controls kit** (shown on one "Kit" screen): popover select, segmented control, switch, chip radio, tooltip, toast that says where things went, dialog, drawer, kbd chip, avatar, status dot, cost pill, empty state.
7. **Keyboard layer**: a `?` sheet (grouped by where you are, current context first) and a `Ctrl-K` command palette that share one command list.
8. **Settings dialog** (gear): Claude sign-in (login or API key), budgets, and "Other apps (MCP)": switch, port, ready-to-paste `claude mcp add ...` command with Copy, New token, last used.

## Must keep

- Identity "Calm Night" (ink-indigo night, warm apricot/rose/mint/butter accents, soft and rounded, a bit cute, never corporate grey). You may evolve the tokens; say exactly what changes.
- Mode colours are the heartbeat: Normal periwinkle `#93a6ff`, Insert mint `#74e6c0`, Visual apricot `#ffb987`, Visual line rose `#ff91b4`, Command butter `#ffdb8a`.
- Real names and shapes so the prototype maps onto the code: projects `Atlas API`, `Billing portal`, `Data warehouse`, `Dotfiles`, `Recipe box`, `Pixel garden`, `HN digest` on shelves `Now`, `Side quests`, `Someday`; agents (molds) `builder` (sonnet), `reviewer` (opus), `scout` (haiku), plus the orchestrator "the brain"; card ids `C-1`..`C-12`; Kanban states Inbox, Ready, Doing, Needs you, Review, Done, Blocked, Failed.
- Existing keys keep working: `Ctrl-O`, `Ctrl-J`, `-`, `:`, `Alt-H`, `/`, `n`, `g c` / `g a` / `g k`, `i`, `y` `a` `n`, `Ctrl-Enter`, `Ctrl-+` / `Ctrl--` / `Ctrl-0`, `Shift-Y` / `Shift-P`.
- Dark is the default and must be the best; light must be a designed twin, not an inversion.

## Constraints

- Visual direction is owned by the **Hallmark** skill; UX craft by the **design-better** skill (numbered heuristics, Laws of UX). Do not use impeccable, frontend-design or ui-ux-pro-max.
- Buildable in Electron + HTML/CSS on Windows: no native vibrancy (fake translucency with CSS), system fonts only ("Segoe UI Variable", "Segoe UI", system-ui; code "Cascadia Code", Consolas), no network, no external images (inline SVG only).
- Accessibility floor: AA contrast in both themes, visible focus, keyboard reachable, Esc closes and returns focus, `prefers-reduced-motion`, one polite live region.
- Every screen fills 1440 x 900 on purpose: no unexplained void over ~15% of the viewport.

## Deliverable

`index.html`: one self-contained file (inline CSS and JS), viewport 1440 x 900, a small top-right "Screens" switcher (Home, Chat empty, Chat active, Kanban, Agents, Card drawer, Databases, Editor + terminal, `?` sheet, `Ctrl-K` palette, Settings, Kit) plus a Dark/Light switch; the main navigation is the real UI.
`NOTES.md` next to it: the direction in 3 lines; token changes (exact values); the component kit; how presence/characters work (states and signals); the 3 choices you are proudest of; and an implementation map (which real file each piece lands in: `src/renderer/styles.css`, `projects.css`, `sessions.css`, `projects.ts`, `sessions.ts`, `board.ts`, `dbview.ts`, `view.ts`, `status.ts`, `claudesettings.ts`).
