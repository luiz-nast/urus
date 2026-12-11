# Urus: working on the code

Electron + TypeScript, built with electron-vite. UI text is Brazilian Portuguese; code, comments and commits are English.

## Map

- `src/main/`: the Electron main process. `index.ts` wires IPC and windows.
  - `board/`: Sessions engine. `runner.ts` runs one slice (an agent process, its permission gate, then the check). `guard.ts` decides what an agent may do without asking. `git.ts` handles worktrees and merges. `checkrun.ts` runs checks. `tools.ts` holds the chef's board tools (`task_ask`, `card_create`...). `helpers.ts` runs the review lenses. `polish.ts` runs Lapidar. `shots.ts` takes the before/after photos. `snap.ts` builds the snapshot the UI renders.
  - `claude/`: chef conversations (`manager.ts`), permission asks, settings, trust, usage.
  - `db/`: DuckDB session and encrypted connections. `mcp/`: the MCP server. `projects/`: Home, search, create.
- `src/shared/`: pure logic, used by both sides and covered by tests. Sessions model: `board.ts` (data), `tasks.ts` (rooms, needs, limits), `triagem.ts` (Faço já or Vamos conversar), `chef.ts` (asking levels, autonomy), `pedido.ts`, `pronto.ts`, `review.ts`, `vitrine.ts`, `ptbr.ts` (agent text shown in Portuguese).
- `src/renderer/`: the UI. `view.ts` is the project window. `commands.ts` is the key and command registry. `vim.ts` holds the Vim mappings. `sessions/` holds the office screens.
- `src/preload/` and `src/shared/api.ts`: the IPC bridge. Change both together.
- A project's Sessions state lives in `<project>/.urus/` (`board.json`, `project.json`).

## Rules that do not bend

- Agents run through the official `claude` CLI as a subprocess, on the owner's own login. Never read, copy or reuse the OAuth token, and never read `~/.claude/.credentials.json`.
- The owner's code never goes to a free model that may train on it.
- Agents never `git push`. Only **Aceitar** merges a room into the project.
- An agent's shell command waits for the owner's yes unless Urus proves it is read-only or is the slice's own check. Every git call from Urus disables hooks (`core.hooksPath`).
- An untrusted project gets the user's settings only: its `CLAUDE.md` and hooks are not loaded.

## Owner's taste

`.claude/agents/luiz.md` lists what the owner wants and how he judges a screen. In short: few questions and fast execution, a clean screen that guides, visible proof of what was done, no layout jumps. Visual design follows the Hallmark skill, and UX follows design-better.

## Test

Run all three before every commit:

```powershell
npm test
npm run typecheck
node scripts/shoot-sessions.mjs
```

`shoot-sessions.mjs` (and `shoot.mjs` for the editor screens) launches the built app with seeded projects and saves 1440x900 PNGs of every screen to `.shots/`. Look at them. `--only a,b`, `--theme dark|light|both` and `--no-build` narrow a run.

Keyboard features are tested by typing in the real app, not only by unit tests. The live harness in `scripts/live4/` runs the real app on a temp project with real models:

```bash
LIVE4_SEED=velha LIVE4_KEEP=1 node scripts/live4/start.mjs   # builds, prints "ready <root>", keeps running
LIVE4_SEED=velha node scripts/live4/open.mjs                 # opens the project window
node scripts/live4/do.mjs "await p.keyboard.type('gg'); return await L.txt(p, '.cm-content')"
touch scripts/live4/STOP                                     # closes the app
```

`do.mjs` runs Puppeteer code with `p` (the project page), `L` (helpers in `lib.mjs`) and `c` (the connection). `LIVE4_CHEAP=1` maps every model to Haiku. `LIVE4_AUTONOMY=ask|edits` saves an autonomy level. `LIVE4_REUSE=<root>` restarts on the same projects.

## Conventions

- Everything lands on `main`. No feature branches on GitHub. Pushing needs the owner's yes.
- One commit per step, Conventional Commits.
- Keep each file's line endings: many files are CRLF. Check with `git ls-files --eol <file>` that `i/` and `w/` match after an edit. Do not run `sed -i` on CRLF files.
