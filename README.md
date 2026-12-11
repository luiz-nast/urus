# Urus

A Vim-style editor for Windows (Electron and CodeMirror 6) with a terminal, a database tab and **Sessions**: Claude builds features in your project while you watch it happen as a small pixel office.

## Install

Requires Node.js 24+ and Windows.

```powershell
npm install
npm run dist
```

Run `dist\Urus Setup <version>.exe`. It installs for the current user, adds Start Menu and desktop shortcuts, and appears in Settings > Apps. To update, pull, run `npm run dist` again and run the new setup.

Sessions needs the official `claude` CLI, signed in. Urus runs it as a subprocess with your own login.

## Editor

- **Vim** via `@replit/codemirror-vim`: modes, motions, operators, registers, search. Tabs: `:e <file>`, `:tabnew`, `gt` / `gT`, `Ctrl-N` for a new tab.
- **Safe saving**: `:w`, `:w!`, `:w <file>`, `:q`, `:q!`, `:wq`, `:x`, `:e!`. Writes are atomic and UTF-8 only. BOM and line endings are kept. A file changed on disk is never overwritten silently.
- **Files**: side tree (`:Lex`), netrw-style listing (`-`, `:Ex`, with `/` and `?` to search names), fuzzy picker (`Ctrl-O`).
- **Terminal** (PowerShell): `Ctrl-J` or `:term` opens it, and `Ctrl-J` again goes back to the editor. In Visual or Visual line, `Ctrl-J` sends the selected lines and runs them.
- **Clipboard**: `Shift-Y` copies, `Shift-P` pastes.
- **Font size**: `Ctrl-+`, `Ctrl--`, `Ctrl-0` (editor, SQL and terminal together).
- **Theme**: dark and light (`:set background=light|dark` or the top-bar switch).
- **Projects**: the Home window lists your projects on shelves. `Ctrl-Shift-N` opens New project from any window.

## Databases

One DuckDB session with your saved connections attached (DuckDB file, SQLite, Postgres, MySQL, SQL Server). Query across all of them, and over CSV, Parquet or JSON files by path. `Ctrl-Enter` runs the statement under the cursor or the selection. Passwords are encrypted with Windows DPAPI. DuckDB downloads each extension once, on first use.

## Sessions

Type what you want and press Enter. Urus picks one of two routes:

- **Faço já**: a small, clear change. A dev agent starts at once.
- **Vamos conversar**: the chef (Opus) asks at most 3 questions, shows a plan split into slices and waits for "Pode fazer".

You can switch routes inside the room. Then:

1. **Every request is a room** with its own git worktree and branch `urus/<task>`. Your checkout is never touched, and agents never push.
2. **Every slice has a check** (a command). Urus runs it after the agent stops, so an agent cannot mark itself done. A check written by an agent runs only after you approve it.
3. **Agents ask before anything risky.** Reading files and running the slice's own check never ask. Editing inside the room's copy is allowed in a trusted project, unless the Chef is set to ask about everything. Any other command waits for your yes. Git hooks never run from Urus.
4. **Review** ("Pronto pra ver") shows what changed, the check output and before/after photos of the app. **Aceitar** merges, with 18 s to undo. **Refazer com nota** sends it back. **Lapidar** runs up to 3 rounds of review lenses (one of them judges as the owner would) and turns their points into new slices.
5. **Vitrine** lists what the project can do now, one line per accepted room (also written to `CHANGELOG.md`).

Limits: a slice gets 20 minutes. Cheap slices start on Haiku and move to Sonnet after failed checks or on a quota error.

Tabs: **Escritório** (the floor), **Vitrine**, **Chef** (spend, parallel rooms, how much to ask you), **Memória** (`CLAUDE.md`), **Pergunte** (free chat that can become a room). Keys: `n` new request, `h` / `l` between rooms, `Enter` opens, `Esc` back, `a` accepts in the Review.

## MCP server

Off by default. Settings > Other apps (MCP) lets Claude Code see what you edit. It listens on `127.0.0.1` only (port 47327), rejects browser requests and needs a bearer token. Tools: `context`, `read_buffer`, `open_file`, `projects`, `board`, `card_propose` (adds a card for you to approve). The settings dialog shows the command to connect:

```powershell
claude mcp add --transport http urus http://127.0.0.1:47327/mcp --header "Authorization: Bearer <token>"
```

## Development

See [CLAUDE.md](CLAUDE.md) for the code map, the rules and how to test.

```powershell
npm run dev
npm test
npm run typecheck
```

The app icon (`build/icon.png`) is cropped from a public-domain (CC0) photo by Harvey Bold on Wikimedia Commons: [2025 Lamborghini Urus SE PHEV, Blu Aegir](https://commons.wikimedia.org/wiki/File:2025_Lamborghini_Urus_SE_PHEV_-_3996cc_4.0_(789PS)_PHEV_-_Blu_Aegir_-_02-2025,_Front.jpg). Urus is a project name only; it is not affiliated with Automobili Lamborghini.
