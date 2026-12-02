# Urus, team A: Soft Glass

## Direction
- Light, airy pastel backdrop (lavender, peach, mint) with slow drifting blobs; every surface is a frosted, rounded, floating card.
- The Vim mode is the heartbeat: one mode colour (violet, mint, peach, pink, sky) drives the status capsule, the cursor, the current line, the selection and a soft glow around the whole editor card.
- Cute but considered: a friendly aurochs in empty states, springy hover lifts, tasteful motion that respects reduced-motion.

## Palette and type
- Backdrop: lavender #ece5ff, peach #ffe6d6, mint #d9f6e8, cream #fff3d9. Ink #2a2443, ink-2 #645e82, ink-3 #9791b4. Glass is white at 52 to 78 percent with a white hairline and a violet-tinted shadow.
- Modes: normal #7a5cf5, insert #1fae82, visual #f08652, visual line #e5559a, command #3f9be6. Syntax: keyword #8a55e8, string #1c9c75, number #e0702a, function #3a78d8, type #d2527f, comment #a8a2c4.
- Type: Segoe UI Variable / Segoe UI for UI, Cascadia Code / Consolas for code. Scale 12, 13, 14, 16, 20, 28 (code 14.5). Radii 10, 16, 24, pill. Labels are sentence case, never tracked capitals.
- Light only, on purpose: the pastel-glass look needs a bright field to blur and tint; a dark twin would be a second design. The terminal is a deep plum glass slab so it still gives contrast.

## File navigation: tree + netrw + picker
Three tools, one job each, never competing for the same pixels.
- Tree (sidebar): the ambient map, for the mouse and for glancing. Click opens, folders fold.
- netrw (an editor tab, key `-`, `:Ex`, or the list button in the sidebar header): the same folders as a Vim buffer. j/k, Enter, `-` for the parent. It lives in the tab strip like any file, so it is a place you can leave and come back to.
- Picker (Ctrl-O, search buttons, `:e` with no name): fuzzy find by name with a live file preview; matched letters are underlined in peach. This is the fast path when you know the name.

## Prototype keys
`i a o` insert, `Esc` normal, `v` / `V` visual, `:` command (`:w`, `:q`, `:e file`, `:Ex`, `:term`), `hjkl w b 0 $ gg G x dd yy p`, `-` netrw, `Ctrl-O` picker, `Ctrl-J` terminal (in visual modes it sends the selected lines and runs them). Click the mode capsule to switch mode by mouse; use "Screens" (top right) to jump to any state, including the icon at 512/64/16.

## Proudest of
1. The mode capsule that tints the whole window: one colour change tells you where you are, felt in the peripheral vision, not read.
2. The send moment: selected lines flash pink, a chip flies up, and the terminal types and runs them one by one.
3. The aurochs icon: a U drawn by two horns over a plum head. Thick shapes, so it still reads at 16 px.

## Review pass (design-better audit)
Fixed after auditing against the heuristics, Laws of UX and the brief:
- H14/H15 contrast: ink-2 #4d4770, ink-3 #625c85, comment #6a648c; syntax colours deepened (kw #7a40d8, str #0c7656, num #b04a0a, fn #2860c0, type #b0305f); mode fills deepened (normal #6d4ee6, insert #0b7c5c, visual #c2501a, visual line #c42a7c, command #1f6fc0) so white capsule text is >= 4.5:1; ok #0c7a58, err #c42a65, warn dot #c97d00, warn text #8a5600; pill text mixed toward ink.
- H37/H38 keyboard: the global Vim handler was swallowing Tab, Enter and Space, so nothing could be reached by keyboard. Tab now always moves focus (except as indent in INSERT, Esc leaves), Enter/Space activate focused buttons, menus take focus and arrow keys. Tabs are real buttons with a separate 24 px close button; connection edit is a real button revealed on hover, focus or selection. Focus rings added to the command line, terminal and picker input.
- H1: "Screens" was the primary button in the top bar; it is now a ghost button so nothing reviewer-only competes with the product.
- H21: added `u` undo (one step per normal edit or insert session). `dd` was destructive with no way back.
- H20/H48: command line shows an idle hint (`Press : for commands`), terminal header says how to get back (Esc) and hide (Ctrl-J).
- Ctrl-J in visual mode with only blank or comment lines now says so instead of claiming "Sent 3 lines"; chip count is the lines actually sent.
- H36: flash has a static fallback under reduced motion; flash clears itself. Cursor no longer pulses (motion restraint).
- H39: tab close target 24 px. H26/H32: connection form validates host on Save, focuses first field, Esc closes, port is numeric, password uses new-password.
- H16/a11y: unsaved tab dot has hidden text, mode and message line are polite live regions, picker and drawer are dialogs, tabular numerals in result grid.
- Icon: horns were cream on a pastel tile (about 1.1:1, invisible). Horns now share the dark head, eyes and nose enlarged: one bold silhouette, reads at 16 px.

Known and left: fixed 1440x900 desktop layout (min-width 1100, no 320 px reflow, by brief); Tab indents in INSERT mode (Esc is the exit); light theme only.
