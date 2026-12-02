# Urus, team C: Warm Paper

## Direction
- Light, warm paper surfaces (a cream desk, ivory cards) with two joyful accents: tangerine for action and focus, mint for success and data.
- Chunky soft rounding (22px cards, pill controls), "pressed key" buttons with a hard under-shadow, a friendly empty state with the aurochs bobbing.
- Playful but tidy: Things 3 / Notion calm, with a Vim user's heartbeat (the mode pill) as the one loud object on screen.

## Palette
Paper `#F4EDE0`, card `#FFFCF6`, ink `#2D261F`, ink-2 `#5A5045`, ink-3 `#6F6453`, line `#EEE5D3`, input edge `#9A8B72` (3:1).
Tangerine `#FF7A3D` (deep `#B33D0B`, soft `#FFE4D3`), mint `#2DB78C` (deep `#13705A`, soft `#D5F3E7`).
Mode colours: NORMAL tangerine, INSERT deep mint, VISUAL sun `#F2AE1C`, VISUAL LINE rose `#C93D6E`, COMMAND ink. Text on a mode colour is ink on tangerine and sun, cream on the others (`--mode-on`); the glyph and current line number use `--mode-g`, a darker twin.
All text pairs are at least 4.5:1 (checked by hand); focus ring is tangerine-deep, 2.5 px.
Terminal: warm cocoa `#2B231C`. Syntax: keyword tangerine-deep, string mint-deep, number dark amber `#8F5E00`, function plum, constants blue, comments `#7A6D58` italic.

## Type scale
System stacks only. UI: Segoe UI Variable / Segoe UI / system-ui. Code: Cascadia Code / Consolas.
12 / 13 / 14 (UI and code base) / 18 (section and brand) / 22 (form and empty-state heads). Labels are sentence case, untracked.

## File navigation
Three doors, one destination (`openFile`):
- Tree is ambient: always in the side card, mouse friendly.
- Netrw is a buffer: it opens as a tab in the editor area (`-` in a buffer, `:Ex`, or the Netrw switch in the sidebar). `j`/`k` move, Enter opens, `-` goes up.
- Picker is the fast lane: `Ctrl-O` or the search buttons; fuzzy match with highlighted letters and a live preview.
The Tree/Netrw switch in the sidebar header is the visible control for the first two; the tip card teaches `-`.

## Interactions to try
`i`, `Esc`, `v`, `V`, `:` (then `w`, `e README.md`, `q` on a modified buffer for E37, `q!`, `Ex`, `term`), h j k l w b 0 $ gg G x dd yy p o O a A I. `Ctrl-J` opens the terminal; in VISUAL or VISUAL LINE it sends the selected lines (sweep highlight, toast, lines run). Databases tab: connection list, New / Edit form (engine chips, test connection), table browser, SQL box (Ctrl-Enter), sortable grid. Logo opens the icon sheet; Screens (top right) jumps to any state.

## Proud of
1. The mode pill: it changes colour, glyph and bounce on every mode, and the editor card rim and cursor shape follow it, so the mode is felt without reading.
2. The send-to-terminal moment: a tangerine sweep over the lines, a bouncing toast, and the commands echoing into the terminal one by one.
3. The aurochs icon: a chunky lyre of horns with one nose dot on a tangerine squircle, which stays readable at 16 px.

## Notes
Light only: the identity is paper; a dark twin would be a different product. Dirty tabs show a tilted tangerine square that turns into an x on hover. Shortcuts: the tree has no keyboard control (netrw is the keyboard route); SQL is a tiny parser (select, where, limit); data is fake. The old Windows-style lint tier was run: 0 FAIL.

## Craft review (design-better)
Fixed: AA contrast on muted text, syntax colours, buttons, pill, badges and error text (ink on tangerine and mint, deeper rose and sky); focus ring contrast and a focus state for the terminal input; Tab no longer swallowed outside INSERT and Enter/Space work on focused buttons; tree rows, connections, tables, sort headers and tabs are keyboard operable; Ctrl-J in VISUAL now sends even when the terminal is closed (opens it first); Ctrl-J/Ctrl-O ignored while the picker is open, picker traps Tab and returns focus to the editor; Esc closes menus; close buttons 24 px; aria roles and live regions for mode, messages, tabs, picker, terminal; engine chips grouped properly; the 16 px figure is now a real 16 px raster magnified 8x; icon gradient darkened so the white horns hold 3:1; reduced motion keeps the sent-lines and toast feedback; the empty-state bob stops after three loops.
Known gaps: `:` in VISUAL drops the highlight (no `'<,'>` range yet), no delete-connection or field validation on blur in the form, window is fixed to desktop widths (min 1100 px).
