# Urus, team Calm Night (round 1)

## Direction
- Deep ink-indigo night, one soft glow per moment, warm accents (apricot, rose, mint) so it feels friendly, not cold-techy.
- Crisp and quiet: glass panels (CSS translucency plus backdrop blur, no OS vibrancy), 12 to 18 px radii, soft shadows, almost no borders.
- Dark only: Vim lives in long night sessions, and glow only reads on dark. A light theme would be a token swap later.

## Palette (all tokens in `:root`)
- Ink: `#0a0b1a` `#0f1126` `#151833` `#1c2043` `#2a2f5c`. Text: `#eceeff` `#a7acd6` `#8a90c0` (raised from `#6e73a3` for WCAG AA 4.5:1).
- Modes: Normal periwinkle `#93a6ff`, Insert mint `#74e6c0`, Visual apricot `#ffb987`, Visual line rose `#ff91b4`, Command butter `#ffdb8a`. Error coral `#ff7a8a`.
- Primary buttons and active nav: apricot to rose gradient.
- Syntax: keyword rose, string mint, number apricot, comment slate, function periwinkle, property sky.

## Type scale
- UI: Segoe UI Variable / Segoe UI / system-ui. Code: Cascadia Code / Consolas.
- 12 (hints, kbd), 13 (status, grid, terminal), 14 (UI, code), 16 (panel titles, brand), 20 (drawer and picker input), 28 (icon sheet). Code line height 24 px.
- Mode names are sentence case ("Visual line"): the Hallmark floor forbids capitals as labels.

## File navigation: tree, netrw and picker
One file model, three doors. The tree (rail button, `:Lex`) is the always-there overview for the mouse. Netrw (`-`, `:Ex`, rail button, or the list icon in the tree header) opens the current folder as a real tab in the editor area, driven with `j k Enter -`, so it also lives in tabs and `:ls`. The picker (`Ctrl-O`, "Go to file" button, `+` tab) is fuzzy, shows a live preview, and is the fast path. All three call the same `openFile`, so a file opened anywhere gets one tab and highlights in the tree.

## Three choices I am proudest of
1. The mode pill is the heartbeat: it breathes in the mode colour, its glyph reshapes into the cursor (block, bar, underline, wide block), the label rolls in on change, and the whole editor frame and cursor glow take the same colour. Click it for a mode menu.
2. Send to terminal: in Visual or Visual line, a hint chip appears; `Ctrl-J` flashes the selection mint, flies a ghost of the lines down into the terminal, types them in with a stagger, runs them for real (`console.log` output appears) and toasts "Sent 3 lines".
3. The icon: aurochs horns forming a U over a face that carries a Vim block cursor, on an indigo squircle. Reads as a bold horn crescent at 16 px.

## Prototype notes
- Keys: `i a A I o O`, `Esc`, `v V`, `h j k l w b 0 $ gg G`, `x dd yy p u`, `:`; commands `:w :q :q! :wq :e file :Ex :Lex :term :ls :bn :bp :help`. The unsaved `server.js` tab shows `E37` on `:q`.
- The Screens menu (top right) jumps to each state; the icon at 512/64/16 px is under "App icon".
- DB: click a connection, a table, or a column header; edit or add a connection with the form.
- Hallmark sloplint: 0 FAIL, 24b spacing waived (dense tool, 24 px code rhythm).

## Craft audit (design-better pass)
- Contrast: tertiary text and comment colour raised to AA on ink surfaces (H14); form control borders now 3:1 (`--line-ctl`, H15); placeholders use the tertiary token.
- Keyboard (H37): Tab was swallowed by Vim handling in Normal/Visual and Enter/Space never activated focused buttons; both fixed. Tabs and tree rows are focusable and activate with Enter/Space. Picker is modal, traps Tab and returns focus on close; connection form focuses its first field.
- Empty state: closing the last tab shows a friendly "Nothing open" screen with Go to file and Browse folder (H31). Commands and Screens no longer assume tab order.
- One primary per view (H1): Databases "New" is now secondary so "Run" leads. Target size: tab close buttons 24 px (H39).
- Motion restraint (H33): removed the always-on breathing glow on the editor frame; the mode pill heartbeat stays as the single ambient motion.
- Semantics: mode label and command messages are live regions, tablist/tab roles, unsaved tabs announce "(unsaved)", port field `inputmode`, password `autocomplete`.
- Icon: horn stroke thickened (54 to 70) so the crescent holds at 16 px.
- Known limits: Tab in Insert mode inserts spaces (Esc leaves it); netrw rows are driven by j/k/Enter or mouse, not Tab.
