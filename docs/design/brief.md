# Urus — Design brief (round 1)

## What Urus is
A desktop code editor for Windows (Electron + CodeMirror 6) driven by Vim key bindings. Single user: a developer who has used terminal Vim forever and is making a GUI for the first time. He wants the GUI to be the reason to use it.

## The feeling (owner's words, translated)
"Clean and beautiful." "That millennial feeling: an interface that is a bit cute/soft, but in the end it is beautiful because it is modern." He hated the current version: "a square from 2010, no play at all."
Exit criterion from the project prompt: as beautiful as an Apple interface, as clear and functional as a Google one.

Read this as: soft, rounded, airy, considered; gentle color and depth (subtle gradients, translucency, soft shadows); playful micro-details (a friendly empty state, a smooth mode indicator, tasteful motion); never cluttered, never corporate-grey. References in this space: Arc, Linear, Raycast, Things 3, Notion, visionOS. Do not copy any of them.

## Screens and states the mockup must show (all in ONE clickable prototype)
1. **Editor area with multiple file tabs.** Fake code with syntax colors. Tabs show unsaved state. Line numbers.
2. **Vim mode indicator** (NORMAL / INSERT / VISUAL / VISUAL LINE / COMMAND) — make it delightful, it is the heartbeat of the app. Plus a command line (`:w`, `:e file`, messages like `E37: No write since last change (add ! to override)`).
   Prototype keys: `i` → INSERT, `Esc` → NORMAL, `v` → VISUAL, `V` → VISUAL LINE, `:` → COMMAND line focused.
3. **File navigation, two styles** (decide how they combine: side by side, a switch, or something better):
   - **Tree explorer** (side panel).
   - **netrw style** (Vim's directory listing shown as a buffer inside the editor area).
   - **File picker** (quick open by name, like `Ctrl-O` / fuzzy finder).
4. **Integrated terminal** (a real shell later). `Ctrl-J` with no session opens it. In VISUAL / VISUAL LINE mode, `Ctrl-J` sends the selected lines to the terminal and runs them. Show both: the open terminal, and the moment selected lines are sent (a small, satisfying feedback).
5. **Database connections tab** at the top of the app: like DBeaver but MUCH simpler, only what matters — a list of saved connections (Postgres, MySQL, SQLite, SQL Server), add/edit a connection form, a schema/table browser, and a query result grid.
6. **App icon**: an original vector (inline SVG) at 512, 64 and 16 px. It may evoke the Lamborghini Urus car or the aurochs (Latin *urus*, the wild ox the car is named after). No Lamborghini logo or badge, no photo. It must read clearly at 16 px.

## Interaction rules
- Keyboard first (it is Vim), but every feature also has a visible, discoverable control (button / menu) for the mouse.
- Status bar: mode, file path, unsaved marker, `line:col`.
- Dark and light: pick what fits your direction; if you do only one, say why.

## Deliverable
A single self-contained file at the path you are given: `index.html` with inline CSS and JS, no network requests, no external fonts (use system font stacks: e.g. "Segoe UI Variable", "Segoe UI", system-ui; code: "Cascadia Code", Consolas, monospace). Viewport 1440×900. A small top-right "Screens" switcher may help reviewers jump between states, but the main navigation should be the real UI.
Also write `NOTES.md` next to it: the direction in 3 lines, the palette and type scale, how file navigation combines tree + netrw + picker, and the 3 choices you are proudest of.

## Constraints
- Visual direction is owned by the Hallmark skill; UX craft by the design-better skill (numbered heuristics, Laws of UX). Do not use impeccable, frontend-design or ui-ux-pro-max.
- It will be built with CodeMirror 6 inside Electron on Windows: anything you design must be buildable with HTML/CSS (no native-only effects; Windows has no vibrancy by default — fake translucency with CSS).
