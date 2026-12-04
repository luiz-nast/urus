# Urus

A Vim-style text editor for Windows, built with Electron and CodeMirror 6.

## Features

- **Vim editing** via `@replit/codemirror-vim`: modes, motions, operators, registers, search. Multiple tabs: `:e <file>`, `:tabnew`, `gt` / `gT`.
- **Safe saving**: `:w`, `:w!`, `:w <file>`, `:q`, `:q!`, `:wq`, `:x`, `:e!`. Atomic writes with fsync, UTF-8 only, BOM and line endings preserved, no silent overwrite of a file changed on disk.
- **Calm Night look**, dark and light (`:set background=light|dark` or the top-bar switch). The editor glow and the mode pill follow the Vim mode.
- **File navigation**: side tree (`:Lex`), netrw-style listing as a tab (`-`, `:Ex`; `j` `k` `Enter` `-`), fuzzy picker (`Ctrl-O`). In netrw, `/` and `?` search entry names (incremental, `n` / `N` repeat, wraps).
- **Integrated terminal** (PowerShell): `Ctrl-J` or `:term` opens it. The panel sits right of the editor; drag the splitter (or use its arrow keys, double-click resets to 40%). In Visual / Visual line, `Ctrl-J` sends the selected lines and runs them (blank and comment-only lines are skipped).
- **Font size**: `Ctrl-+` / `Ctrl--` / `Ctrl-0` resize the editor, SQL editor and terminal together (10-28 px, remembered).
- **System clipboard**: `Shift-Y` copies (line in Normal, selection in Visual), `Shift-P` pastes.
- **Databases tab on DuckDB**: saved connections (DuckDB file, SQLite, Postgres, MySQL, SQL Server) are attached to one DuckDB session, so the query panel runs DuckDB SQL across all of them and over CSV/Parquet/JSON files by path. Nested results (`histogram()`, lists, structs, maps) render inside the cell; click one for the full value. `Ctrl-Enter` runs the statement under the cursor, or the selection. Passwords are encrypted with Windows DPAPI (Electron `safeStorage`).
  DuckDB downloads each extension (postgres, mysql, sqlite, mssql) once, on first use.
- **Sessions**: Claude works on your project as tasks you approve and review, not as a chat you watch. The loop:
  1. Capture a task (`n`): Quick, Plan, or Interview, where Claude asks one multiple-choice question at a time.
  2. Claude writes a read-only plan; you approve it. Tiny changes skip this.
  3. Every step has a check (a command). Urus runs it after the worker stops and attaches the output, so a worker cannot mark itself done. A step without a check is flagged.
  4. Each task gets its own git worktree and branch `urus/<task>`, so your checkout is never touched.
  5. Review shows what changed, why, the evidence, and an optional read-only reviewer's findings. Accept merges the task into your branch (a conflict goes to Needs you). Send back carries a reason and can add one learned line to `CLAUDE.md`. After two send-backs the step restarts with a fresh context.

  Sub-tabs: **Tasks** (a Needs you queue on top, list by stage, `b` for a board view), **Studio** (the agents, autonomy, reviewer, parallel tasks), **Memory** (`CLAUDE.md` and loop numbers), **Ask** (free chat that can become a task). Keys: `j` `k` rows, `Tab` regions, `/` filter, `n` new task, `b` board, `w` Needs you, `a` then `Enter` to accept. Autonomy is "ask before changes" or "edits allowed in the task's own copy"; in both, workers can never `git push` or change files outside their worktree. There is no "Undo merge": revert with git.
- **MCP server** (off by default): Settings > Other apps (MCP) lets Claude Code and other MCP clients see what you edit. It listens on `127.0.0.1` only (default port 47327), rejects browser requests, and needs a bearer token (kept encrypted, "New token" replaces it). Tools: `context` (window, project, active file, selection, tabs), `read_buffer` (a file open in Urus, with unsaved edits), `open_file` (path, line, col), `projects`, `board`, and `card_propose`, which only adds a card to the Inbox for you to approve. Connect Claude Code with the command the settings dialog shows:

  ```powershell
  claude mcp add --transport http urus http://127.0.0.1:47327/mcp --header "Authorization: Bearer <token>"
  ```

## Run

Requires Node.js 24+ on Windows.

```powershell
npm install
npm start -- path\to\file.txt
```

### Install (Start Menu and Apps list)

```powershell
npm run dist
```

This builds `dist\Urus Setup <version>.exe`. Run it to install Urus for the current user: it gets a Start Menu and a desktop shortcut and appears in Settings > Apps, where it can be uninstalled. Re-run both steps after pulling changes.

The app icon (`build/icon.png`) is cropped from a public-domain (CC0) photo by Harvey Bold on Wikimedia Commons: [2025 Lamborghini Urus SE PHEV, Blu Aegir](https://commons.wikimedia.org/wiki/File:2025_Lamborghini_Urus_SE_PHEV_-_3996cc_4.0_(789PS)_PHEV_-_Blu_Aegir_-_02-2025,_Front.jpg). Urus is a project name only; it is not affiliated with Automobili Lamborghini.

## Development

```powershell
npm test
npm run typecheck
npm run dev
```

Screenshot harness: `node scripts/shoot.mjs --out .shots/before` and `node scripts/shoot-sessions.mjs` launch the built app and save 1440x900 PNGs (dark and light) of the main screens and of every Sessions screen. `--only a,b`, `--theme dark|light|both` and `--no-build` narrow a run.

Design docs and plans live in `docs/superpowers/`.
