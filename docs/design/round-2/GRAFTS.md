# Round 2 — Calm Night + grafts (owner approved)

Start from round-1 team-b (Calm Night). Keep its identity. Apply all of these:

1. **Light theme twin.** Add a light theme built on team-a's pastel glass tokens (lavender/peach/mint backdrop, white frosted cards, plum terminal), as Calm Night's sibling. A visible theme toggle (top bar) + `:set background=light|dark`. Both themes must pass WCAG AA for text.
2. **Mode tints the whole buffer.** The mode colour also tints the current line, the selection (fix weak VISUAL LINE contrast) and a soft glow around the editor card — not only the pill and cursor. Use team-c's `--mode-on` rule: dark ink text on light mode colours, cream on dark ones.
3. **Tree / Netrw segmented switch** in the sidebar header (from team-c), plus a dismissible tip card teaching `-` to open netrw.
4. **Databases opens alive:** a connected, populated state by default (schema expanded, filled result grid with typed column headers, value pills, "8 rows in 16 ms"), sortable grid headers, engine chips and a "Test connection" button in the connection form. Keep the friendly empty state for "no results".
5. **Honest Ctrl-J send:** in VISUAL / VISUAL LINE, if the terminal is closed, Ctrl-J opens it first, then sends. Count only lines actually sent; blank/comment-only selection says "Nothing to send". Keep sent-line feedback under reduced motion.
6. **Esc closes every overlay** (icon sheet, picker, forms, menus) and returns focus where it was.
7. **Icon at 16 px for real:** the icon sheet shows a true 16 px raster magnified 8x and the icon in a tab-strip/taskbar context. If the horn-U + face + cursor muddies at 16 px, simplify the small size (single bold silhouette) while keeping the 512 px mark.
8. **Small Vim touches:** `E444: Cannot close last window` on `:q` of the last buffer; idle command-line hint "Press : for commands"; dirty-tab dot that turns into × on hover (team-c).
