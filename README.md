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
