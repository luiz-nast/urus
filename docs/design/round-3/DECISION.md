# Round 3 — planner decision

Judges split: owner persona picked A (52 / 51 C / 46 B), UX heuristics picked B (49 / 48 A / 48 C), UI craft picked C (66 / 63 A / 58 B). Evaluations: `eval-owner-persona.md`, `eval-ux-heuristics.md`, `eval-ui-craft.md`.

## Base: team A, "The living studio"

The owner's goal is a lobby of agents working like a company. A is the only prototype where agents are characters (faces with expressions, desks, lamps, a studio floor) and where Home cards carry live state with an emblem and a colour spine. It also has the safest keyboard model (one focused ask, roving tabindex).

`team-a/index.html` and `team-a/NOTES.md` (tokens, kit, implementation map) are the source of truth, with these grafts.

## Grafts

From C (`team-c/index.html`):
- Home headline sentence ("Monday morning. 4 things need you, 2 agents are working, and you spent $4.82 this week.") instead of "Good morning"; typed Needs-you rows (Permission, Plan to approve, Proposed agent, Review) with one action each; the Cost panel.
- Elevation ladder (`--g1` / `--g2` / `--g3`), 1 px rim light; warmest glass only for what needs the owner.
- **Databases screen as a whole**: connection cards, table filter, wrapped SQL, grid with map/list chips and histogram sparklines, Total row, column profile panel, recent queries, footer. Add A's "Ask scout" and relationship summary only if cheap.
- Palette as a real combobox with "Not available here, because ..." rows.

From B (`team-b/index.html`):
- `firstAsk()`: exactly one filled primary per view, chosen by data (the oldest ask).
- Ages on every wait ("waiting 11 min").
- Stream controls: Send becomes Stop, Jump to latest, "Earlier: N messages".
- Which-key popover after a leader key; key hints dock in the status bar; tooltips with the chord on icon buttons.
- One command registry drives keys, the `?` sheet and the palette.

Fixes to A: do not repeat the same presence fact three times on one screen; keep AA on small mono labels; `capMotion()` (at most two animated faces), static halo under reduced motion.

## Sessions

The Sessions screens of round 3 (Chat, Kanban, Agents, card drawer) are superseded in structure by `docs/superpowers/specs/2026-12-03-sessions-restructure.md` (Tasks, Task view, Studio, Memory, Ask). They get their own design round on A's visual language; A's studio floor becomes the Studio tab.
