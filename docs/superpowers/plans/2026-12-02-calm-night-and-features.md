# Calm Night UI + navigation, terminal, databases — plan

Approved design: `docs/design/round-2/index.html` (single-file prototype, the visual source of truth), `NOTES.md` and `GRAFTS.md` next to it. Port the look and behaviour into the real Electron app. Tasks run in order; each one leaves the app building, typechecking and passing tests.

## Global constraints

- Electron 45 (Node 24), electron-vite, TypeScript, Vitest, CodeMirror 6 + `@replit/codemirror-vim`. Windows only.
- Keep the security model: `contextIsolation`, `sandbox: true`, no `nodeIntegration`. Everything with Node runs in main and is reached through `window.urus` (`src/shared/api.ts` + `src/preload/index.ts`). Validate IPC inputs in main.
- Keep the Part 1 data-safety behaviour and its tests (atomic write, mtime check, EOL/BOM, the exact Vim messages listed in `docs/superpowers/plans/2026-12-01-editor-core.md`).
- No network at runtime, system fonts only ("Segoe UI Variable", "Segoe UI", system-ui; code "Cascadia Code", Consolas). CSP stays strict (add only what a task needs, e.g. `img-src data:`).
- Visual direction: copy tokens, radii, shadows, motion and copy text from the prototype; do not invent new styling. UX craft per design-better (contrast AA, focus visible, keyboard reachable, Esc closes overlays and returns focus, reduced motion).
- Downloads: the npm registry works. GitHub release downloads from Node fail on this network (TLS); do not add dependencies that download binaries at install time, except `node-pty` (ships prebuilds in the npm tarball, N-API).
- Logic that can be tested without the DOM goes in small pure modules with Vitest tests.
- Commit at the end of each task, message in Conventional Commits, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Rulings (planner)

- `:q` on the last tab keeps quitting the app (Part 1 behaviour, tested). The prototype's `E444` is skipped: in a real app it would leave no Vim way to quit.
- `Shift-Y` / `Shift-P` replace Vim's `Y` / `P` as the owner asked: `Y` copies to the Windows clipboard, `P` pastes from it.
- Terminal sends each line followed by `\r` (what ConPTY treats as Enter).

## Task 1 — Calm Night shell (look and chrome)

Replace the bare layout in `src/renderer/index.html` / `view.ts` with the prototype's shell:
- Theme tokens for dark (default) and light (`:root[data-theme=light]`), persisted in `localStorage`; top-bar Dark/Light switch; `:set background=light|dark`, `:set bg=…`, `:set background?`.
- Top bar: brand (small text mark; no icon work), view tabs **Editor** / **Databases** (Databases shows a placeholder panel until Task 4), theme switch.
- Left rail with buttons for Files (tree), Netrw, Go to file, Terminal (wired in later tasks; disabled/hidden until then).
- File tab strip: name, dirty dot that turns into × on hover/focus, close button (24 px target) that follows `:q` rules (E37 if dirty), `+` button = `:tabnew`, tablist/tab roles.
- Editor card: CodeMirror theme from the prototype's syntax palette, line numbers, mode-coloured current-line wash + bar, selection, cursor glow, and outer card glow, all from a `--mode` variable driven by the `vim-mode-change` event.
- Status bar: mode pill (glyph shaped like the cursor, label in sentence case, colour per mode), file path, unsaved marker, `line:col`, per-mode hint text.
- Command/message line: idle hint "Press : for commands"; messages fade after 6 s, errors (text starting with `E` + digits) stay until the next command.
- Empty state "Nothing open" when no tab exists (if the app reaches that state).
Acceptance: app looks like the prototype's Editor screen in both themes; all existing tests pass; a unit test for the message classification/fade rule and the theme `:set` parsing.

## Task 2 — File navigation (tree, netrw, picker)

- Main: `listDir(path)` → sorted entries `{name, isDir}` (dirs first, case-insensitive); `listFiles(root)` → recursive relative file paths, skipping `.git`, `node_modules`, `out`, `dist`, capped at 20 000 with a `truncated` flag; `pickFolder()` dialog. Workspace root: the folder of the first file opened from argv, else the launch cwd, changeable with "Open folder".
- Tree sidebar (rail button, `:Lex` toggles): lazy-expanding folders, current file highlighted, Enter/Space/click opens via `App.openPaths`, keyboard j/k/arrow navigation.
- Netrw: `-` (normal mode) and `:Ex` open the current file's folder as a special read-only tab listing `../` and entries; `j k` move, `Enter` opens file or enters folder, `-` goes up. Sidebar header has the Tree/Netrw segmented switch and the dismissible tip card teaching `-` (from the prototype).
- Picker: `Ctrl-O` (replaces the old open dialog) and the "Go to file" button: modal, fuzzy match over `listFiles`, arrow keys + Enter, Esc closes and returns focus; footer button "Browse…" keeps the old native open dialog.
- All three open through the same path so a file never gets two tabs.
Acceptance: unit tests for the fuzzy scorer, the entry sort, and the ignore/cap logic; manual check in the app.

## Task 3 — Terminal, Ctrl-J, clipboard

- Dependencies: `node-pty@1.1.0`, `@xterm/xterm`, `@xterm/addon-fit`. node-pty is used only in main; mark it external for the main bundle and add `asarUnpack` for its native files in the electron-builder config.
- Main: spawn `powershell.exe` (fallback `cmd.exe`) in the workspace root via node-pty; IPC for write, resize, data events, exit; kill on window close.
- Renderer: bottom terminal panel styled like the prototype, xterm with theme colours from the tokens, fit on resize, rail button and `:term` open it.
- `Ctrl-J` in Normal/Insert: toggle the panel (open and focus if closed; if focused, return focus to the editor). In Visual / Visual line: open the panel if needed, then send the selected lines. Lines that are blank or that are only a comment (`#`, `//`, `--`, `REM`) are skipped; each sent line is followed by `\r`. Feedback: the sent lines flash mint, toast "Sent N lines" (plus ", skipped M blank or comment" when M > 0); nothing sendable gives "Nothing to send" and keeps the selection. Afterwards return to Normal mode.
- Clipboard: in Normal mode `Y` copies the current line (with trailing newline, linewise), in Visual modes `Y` copies the selection; `P` pastes the clipboard (linewise text goes above the current line, other text before the cursor). Use Electron's `clipboard` in main through IPC.
Acceptance: unit tests for the line selection/filtering for send and the linewise paste decision; manual check that a real PowerShell runs and `Get-Date` sent from a visual selection executes.

## Task 4 — Databases tab

- Dependencies: `pg`, `mysql2`, `mssql`; SQLite through `node:sqlite` (built into Electron's Node). All run in main.
- Saved connections in `userData/connections.json` (`id, name, engine, host, port, database, user, file` for SQLite); passwords encrypted with `safeStorage` and never sent back to the renderer (the form shows "saved" and only replaces it when typed).
- IPC: list/save/delete connection, test connection (returns ok + server version or the error message), schema (tables/views with columns and types, primary-key flag), run query (returns columns with type names, rows capped at 1 000 with a `truncated` flag, elapsed ms; one statement per run).
- Databases view from the prototype: connection list with engine chips, add/edit form (engine chips, fields per engine, Test connection with result line, Save/Delete), schema tree, SQL editor (CodeMirror + vim + SQL language), Run button and `Ctrl-Enter`, result grid with typed headers, key marker, sortable headers (`aria-sort`), footer "N rows in X ms", empty state "No rows came back", errors shown in the result area.
Acceptance: unit tests for the connection-store (round-trip, password never leaves main), the SQLite driver path against an in-memory/temp DB (schema + query + timing shape), and result sorting; other engines verified by typecheck only (no servers here).
