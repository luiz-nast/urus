# Urus

A Vim-style text editor for Windows, built with Electron and CodeMirror 6.

## Status

Part 1 (editor core) is done:

- Vim modes, motions, operators, registers and search (via `@replit/codemirror-vim`).
- Multiple tabs: `:e <file>`, `:tabnew`, `gt` / `gT`, `Ctrl-O` (open dialog, normal mode).
- `:w`, `:w!`, `:w <file>`, `:q`, `:q!`, `:wq`, `:x`, `:e!`.
- Safe saving: atomic writes with fsync, UTF-8 only, BOM and line endings preserved, refusal to overwrite a file changed on disk without `!`.
- Syntax highlighting for JavaScript/TypeScript, JSON, Markdown, HTML, CSS, Python and SQL.

Planned: file navigation (netrw and a side tree), integrated terminal, database connections and an MCP server. See `PROMPT.md`.

## Run

Requires Node.js 24+ on Windows.

```powershell
npm install
npm start -- path\to\file.txt
```

### Start Menu shortcut

```powershell
npm run install-shortcut
```

This builds the app and creates `Urus` in the Start Menu. The shortcut runs this checkout, so keep the folder in place and re-run the command after pulling changes.

## Development

```powershell
npm test
npm run typecheck
npm run dev
```

Design docs and plans live in `docs/superpowers/`.
