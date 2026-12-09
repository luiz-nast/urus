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
- **Sessions** (the Escritório): Claude works on your project as rooms, not as a chat you watch. Each feature is a **room** on the **Andar** (the floor), drawn as a small pixel scene; a room is in one of four states: working, needs you, ready, done. The loop:
  1. **Balcão** (`n`): one door, no project type to pick. Type what you want under the Andar and press Enter. A Haiku triage picks the route: **Faço já** (a small, clear change: a dev starts at once) or **Vamos conversar** (the chef, on Opus, talks it through with you in question cards, then shows a plan and waits for "Pode fazer"). When unsure it talks. You can switch the route in the room either way. The chef's plan is read-only and splits the work into slices.
  2. Every slice has a check (a command). Urus runs it after the worker stops and attaches the output, so a worker cannot mark itself done. A check whose passed-test count drops fails even if it exits 0. A check written by an agent never runs until you approve it; only commands Urus detected itself run on their own, and only in a trusted project.
  3. Each room gets its own git worktree and branch `urus/<task>`, so your checkout is never touched. Agents never push.
  4. **Sala**: the desks of the chef and the devs, with the recados between them and a TV with before/after photos of the screen (Urus starts the preview app for the photo only after you approve its command). Every problem (a failed check, a merge conflict, a finding, a permission, a stop) shows in the room as a card with its buttons. **Mesa**: one agent's desk (log, files, notes). The check is the proof: a second model reads the diff only when the slice is risky, when no check ran on it, or when you ask.
  A project with no commit does not block: Urus makes the first commit itself and says so on the mural.
  5. **Review** ("Pronto pra ver"): what changed, the evidence and the photos. **Aceitar** merges after an 18 s window with "Desfazer"; Haiku writes the "Agora dá pra..." line that goes into `CHANGELOG.md` inside the merge commit and into the **Vitrine** (what the project already does). **Refazer com nota** sends it back; **Lapidar até ficar bom** (`l`) runs up to 3 rounds of the lens Luiz and the room's lenses, turning points into slices, until you say "Chega, tá bom assim" (`c`).
  6. Limits: a slice has a 20 min limit; a failed check retries in a fresh process; the cheap team climbs Haiku, then Sonnet after 2 failed checks or at once on a quota error.

  Tabs: **Escritório** (the Andar, with the "O que precisa de você" drawer, `w`), **Vitrine**, **Chef** (three controls: how much to spend per request, how many rooms at once, how much to ask you; what the kitchen is doing now; the spend; "Mais ajustes" with the second-model reading, autonomy, agents and proposed agents to approve, and the checks Urus found), **Memória** (`CLAUDE.md`), **Pergunte** (free chat that can become a room). Keys: `h` `l` between rooms or desks, `Enter` opens, `1`-`4` a desk, `Esc` goes back, `a` accepts in the Review, `n` the balcão. Keys work with focus on the page, no click needed. Autonomy is "ask before changes" or "edits allowed in the room's own copy"; in both, workers can never `git push` or change files outside their worktree. There is no "Undo merge" after the 18 s window: revert with git.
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
