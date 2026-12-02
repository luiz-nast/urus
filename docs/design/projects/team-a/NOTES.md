# Team A: Mission Control

## Direction (3 lines)
- The project window is a calm command center: the Kanban is the main stage, the brain chat is a docked 400 px conversation on the right.
- One loud thing per screen: an apricot "Needs you" lane on top; everything else stays quiet Calm Night glass, with a dark default and the Soft Glass light twin (toggle in the top bar, remembered).
- Mostly done with existing tokens (Calm Night ink, apricot to rose primary, mint for live work). Fonts are system only, labels sentence case.

## Information flow per screen
- **Home · Projects** answers "what needs me, where did I stop?". Top: "Needs you in N projects" (hot panel) and "Working now" across all projects. Below: shelves. Each card shows only name, a tiny status and the "where I left off" line.
- **Project · Sessions · Kanban** answers "what is happening and what needs me?". Lane "Needs you" first (permission, plan, new agent, each with its buttons in place), then Inbox, Ready, Doing, Review, Done, then a folded "Blocked and failed". Doing cards show a live one-liner that changes, plus cost.
- **Sessions · Agents** answers "who is working and who can I pull?". Live lobby on top (avatar, card, action now, elapsed, cost, Stop), the roster of molds below, a brain-proposed mold in apricot, and a form that previews the `.claude/agents/<name>.md` file as you type.
- **Chat dock** answers "what did the brain decide?". Collapsed tool calls, the "Plan: 4 cards" approval, the permission request (Allow once / Always for this project / Deny), streaming with a Stop button. The session dropdown lists every chat with state badge and linked card.
- **Project · Editor** answers "where is that code?". One search box (file names and text), results grouped by file, a preview with the matching lines, the terminal on the right. No picker.
- **New project** answers "can I start without an empty page?". Name (shows the folder), template (blank, git URL, existing folder), shelf, then the brain offers a brief.

## How home and project windows relate
- Home owns Projects, Editor, Databases and is never tied to a project. Opening a card spawns a separate window (the task strip at the bottom simulates the OS taskbar; Alt+Left/Right cycles). The project window has Sessions, Editor, Databases and no project selector.
- State is shared: resolving the permission in the project window changes the badges on the home strip and the card. Only `urus` has a full board; any other project opens the empty-state window (board empty, brain asking for a brief), which is also what a new project shows.

## Keyboard map
`?` list. Home: `/` search, `n` new project, `j` `k` move between cards, `Enter` open window, `m` then `1` to `9` move to shelf, `g p/e/d` tabs. Project: `g s/e/d` tabs, `b` Kanban, `a` Agents, `c` chat, `y` allow the first permission once, `Ctrl-O` or `/` search (editor), `j` `k` or arrows through results. `Esc` closes the top layer and returns focus. Alt+Left/Right switches windows.

## Three choices I am proudest of
1. The Needs you lane is the single attention queue. It holds real cards and also the non-card asks (plan, new agent), answerable in place without opening anything; the same state drives the home strip, the tab badge and the title bar.
2. The permission, plan and mold approvals exist in two synced places (lane and chat), so the vibe coder can act where his eyes already are, and every resolution moves a card and shows a toast saying where it went.
3. Cost and liveness are honest and calm: one spend meter with the login chip in the top bar, per-card cost, and an elapsed clock and action line that tick without redrawing the board.

## Left out
Drag between Kanban columns (Urus owns state changes from real events; humans use Accept, Send back, Start). Parallel lanes per worker (the lobby grid shows the future). Real Editor and Databases content on the home tabs beyond a short placeholder. Draggable terminal splitter. Settings for the API key. Multi-select and bulk move on shelves.

Checks: Hallmark sloplint 0 FAIL (24b and 47a waived); flows exercised in the browser (approve plan, allow permission, new agent, accept card, search, new project, theme).
