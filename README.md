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

Planned: an MCP server. See `PROMPT.md`.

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

Design docs and plans live in `docs/superpowers/`.
