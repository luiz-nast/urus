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
3. The icon: a flat side-view drawing of the Lamborghini Urus super-SUV (long low stance, raked windscreen, coupe roofline, hexagonal arches, big dark five-spoke wheels with a light rim ring, slit Y headlight), apricot-to-rose body on the indigo squircle. The 16 px mark is a separate simplified silhouette (body, window band, two wheels). Original drawing, traced by proportion only; no badge or wordmark. Standalone files: `icon.svg` (512) and `icon-16.svg`. Proportions studied from two photos on Wikimedia Commons, both CC BY 2.0: "Lamborghini Urus Performante (2024) (53622082989)" and "(53621960053)" (files on commons.wikimedia.org; author per each file page, via Flickr).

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

## Round 2

Calm Night kept as the identity; eight grafts applied (see GRAFTS.md). Still one self-contained file, system fonts, no network.

### What changed
1. **Light twin.** `:root[data-theme=light]` swaps tokens only. Top-bar Dark/Light switch and `:set background=light|dark` (also `:set bg=`, `:set background?`); choice persists in localStorage when available. Both themes checked for WCAG AA with a contrast script (text, secondary text, every syntax colour on the plain, current-line and selection backgrounds, mode ink on every mode fill, button text on the apricot-to-rose gradient).
2. **Mode tints the buffer.** `--mode` now also drives the current line (11% wash plus a 3 px bar), the selection (inset outline, so it reads without relying on tint alone) and an outer glow around the editor card. The cursor shows the character under it in `--mode-on`. Fixed the real cause of the weak Visual line: the full-width selection had zero width (its overlay had no width); it now spans the line with a 4 px mode bar.
3. **Tree / Netrw switch** in the sidebar header (pressed state follows the active tab), plus a dismissible mint tip card teaching `-`. Dismiss returns focus to the Netrw button.
4. **Databases opens alive.** Local Postgres connected, `users` expanded, `SELECT * FROM users LIMIT 8` run: typed column headers (key marker, type chip), sortable headers (arrow, `aria-sort`, keyboard), plan pills, footer "8 rows in 16 ms". Form has engine chips and a Test connection button with a result line. `LIMIT 0` shows the friendly "No rows came back" state.
5. **Honest Ctrl-J.** Visual or Visual line with the terminal closed: it opens first, then sends. Only non-blank, non-comment lines are sent and counted ("Sent 3 lines, skipped 1 blank or comment"); nothing sendable says "Nothing to send" and keeps the selection. Under reduced motion the sent-line flash and the toast now stay visible (before, the 0.01 ms animation hid them instantly).
6. **Esc closes every overlay** (icon sheet, picker, connection form, mode menu, help, Screens) and returns focus to the control that opened it; Esc that closes an overlay does not also change Vim mode. The icon sheet is a modal dialog with a focused close button.
7. **Icon is now a car** (owner correction): a side-view Urus super-SUV, angular body, sloping coupe roof, hexagonal wheel arches cut with a mask, two-pane greenhouse, cream wheels, on the indigo squircle. Small variant (`#urus-s`, used for 16 px and the top-bar logo) drops arches and the window split for a bold silhouette with big wheels. The sheet shows 512, 64, a true 16x16 canvas magnified 8x (the small SVG rasterised by the browser, `image-rendering: pixelated`), a tab strip and a taskbar row in the current theme. No badge, no text, no photo.
8. **Vim touches.** `:q` / `:q!` / `:wq` on the last buffer gives `E444: Cannot close last window` (an unsaved buffer still gets E37 first; `:bd` and the tab x still close it to the "Nothing open" screen). The command line says "Press : for commands" when idle (messages fade after 6 s, errors stay). Dirty dot becomes an x on tab hover or focus.

### Light palette (Soft Glass tokens)
- Surfaces: backdrop lavender `#e4d9ff`, peach `#ffe6d6`, mint `#d9f6e8`; page `#ece5ff`, editor `#fcfaff`, frosted card `#fefcff` at 72% over the wash, raised `#f3eeff`, line `#ddd4f7`.
- Text: `#2a2443`, `#4d4770`, `#5f5982`.
- Modes (deep, cream ink `#fffaf3`): Normal `#6d4ee6`, Insert `#0b7c5c`, Visual `#b8481a`, Visual line `#c42a7c`, Command `#1f6fc0`. Error `#c42a65`.
- Syntax: keyword `#6f35cc`, string `#0a6b4f`, number `#983c06`, comment `#5f5985`, function `#1f55b0`, property `#4f4a74`, heading `#7d4d00`.
- Terminal: plum `#2b2446`, text `#efeafe`, mint `#7fe3be`, rose `#ff8db3`.
- Selection wash is 16% in light, 22% in dark; dark comment colour lifted to `#a3abdf` so it stays AA inside a selection.

### Adapted grafts and why
- **`--mode-on`**: team-c sets it per mode. Here it is per theme (`--on-mode`): all dark-theme mode fills are pale (ink `#14163a` on them), all light-theme fills are deep (cream on them), so the rule is the same with one token instead of five.
- **Tree/Netrw**: team-c's switch only flips a flag. Here Netrw opens the directory buffer as a tab (as before) and Tree returns to the last file tab, so the switch always matches what the editor shows.
- **Light terminal**: team-a's plum terminal needed its own token set; inside `.term` the light theme remaps text, mint and coral to terminal tokens so nothing dark lands on plum.
- **Icon contexts** show only the current theme (flip the switch to see the other) instead of two fixed strips.
- Token names stay Calm Night's (`--apricot`, `--butter`); in light they hold deep values, and Command uses `--m-command`.

### Verification
- Hallmark sloplint (`--scope app`): 0 FAIL; 24b still waived (dense tool); 7b fixed by tinting white to `#fefcff`; 5 WARN left unchanged (picker glow, `--text` near icon tokens, h2 balance, popover border).
- Known limits: icon context strips show the current theme only; the Test connection result is simulated; sent-line filtering treats lines starting with `//`, `/*` or `*` as comments (JS-style only).
