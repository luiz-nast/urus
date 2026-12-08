# Vencedor (round 2): Andar em pixel, calmer

Base: `team-a/index.html` (untouched). Grafts from C (Vitrine timeline, Lapidar rounds, mural with times, Rápido entry) and B (consequence copy, needs-you panel).

## Direction (5 lines)
1. The pixel office stays, but only inside scenes: floor, rooms, desks, wall board, TV, mural, name plates.
2. Everything that is not a scene is the normal app surface: soft radius, 1 px border, app font, no offset shadows.
3. The floor is calm: door plaque, agents (bigger), pips for "Pronto quando", ONE "Agora:" line. Board and TV live only in the room.
4. Apricot means "you" and nothing else: ring and "!" on rooms that need the owner, and the one primary button. It is flat, and the light value is no longer brick red.
5. Every screen says what is happening and what comes next ("Agora:", "E agora?"), in plain pt-BR, text 13 px or more.

## What changed from round 1, and why
- andar: whiteboard, TV and "Depois" left the floor; pips and one line replaced them. Wider agents (k 3.2). Header badge on the project pill removed (it duplicated the tab badge). Needs-you panel is now an app card with "E agora?". After Accept the room collapses to a closed door (the idle-room collapse, now drawn).
- sala: mural has times and sender → receiver; "E agora?" sentence under the slices; Agora/slices/dashed hand-off line/TV kept. "Começar já" now opens the new Login room (`#s=sala-login`) with "o cérebro está lendo o código".
- mesa: the agent speaks (balloon), board is readable, log and cards are soft.
- entrada: decorative side card gone. Feature / Rápido are two cards at the top (toggle), centered column fills the height. Rápido has the assumptions list (open) and "Mudar pra Feature". Recommended answer uses peri, not apricot.
- review: photos fill the height, "Aceitar" with consequence copy ("Junta urus/T-19 na main e põe na Vitrine. Dá pra desfazer."), "Refazer: …" opens a one-line note that becomes a slice, toast "Desfazer" for 7 s after Accept.
- vitrine: timeline of `main` (date on the rail), Antes / Depois side by side with labels (no slider), "Agora dá pra…", ticked lines, area tag that filters, pending-review banner on top.
- lapidar: round photos with pips, "E agora?" sentence, stop conditions in plain words, "Chega, tá bom assim" as the one primary, Luiz lens card with its 3 points and a bigger sprite.
- Light theme: page `#f5f2fc`, softer lines, apricot `#f2a05c` with dark ink (AA), panels white.
- Waiting agents that are not the owner show "…" (neutral); only the owner's question shows the apricot "!".

## Polish 1 (after the round-2 judges)
- Toast now sits in the empty middle of the tab bar (never over Agora/E agora/cards), "Desfazer" lasts 18 s and pauses on hover/focus; plain toasts 4 s.
- Floor: pips carry a glyph (tick done, dot running, empty todo); plaque is flat and "Agora:" is a quiet line (no box), so rooms read as one frame; Plantão tagged "Plantão, noite" and its room is light in the light theme. After Accept the closed door leaves the grid, the needs-you panel takes the column (top-aligned, "4 salas fechadas" list), no hole.
- Needs-you: solid apricot only on the first item, "Ver" is an outline button.
- Sala: desks have hover/focus and an "Abrir mesa" chip; board gets a pip line ("1 de 3 linhas prontas"). Mesa: "E agora?" card, mural last message plus "Entrega pra:" under the sprite, log shrinks to content, diff open.
- Entrada: both modes top-aligned (toggle does not jump); Rápido shows the plantão queue.
- Review: photos end on a full row (no mid-grid crop), right cards shrink to content, "Refazer" (tooltip explains), new quiet "Descartar" (H21).
- Vitrine: Antes/Depois are captions under the photo; "hoje" card shows a full row. Lapidar: volta 2 photo differs (done items moved to the end, "Limpar" inside the phone), header pips have tick/numbers.
- Extra shots script: `docs/design/escritorio/shoot-extra.mjs` (entrada-rapido, vitrine-aceito, andar-aceito, sala-login, andar-login).

## Polish 2 (after the polish-1 judges)
- Stale shots: `andar-w-light` and `flow-comecar-sala-dark` deleted (covered by `andar-aceito` and `sala-login`). Everything reshot; extras now also `review-refazer`, `review-descartar`, `sala-foco` (keyboard focus on a desk).
- Review: "Refazer" is now "Refazer com nota"; "Descartar" is an outlined button that opens a confirm line ("guarda a branch por 7 dias", "Descartar mesmo" in coral, "Voltar") plus a toast. Photos end on a full row (taller cards, no mid-row crop), stamp moved to the caption row, 20 px under the action row, summary cards pack to the top.
- Lapidar: phones wider and bigger, volta 2 marks what changed (outline on Limpar and the 2 struck items, caption says it), volta 3 placeholder is a narrow column, "Chega, tá bom assim" sits in the header of the stop card, the 3 parallel conditions use hollow dots instead of 1-3.
- Andar after accept: panel is "Tudo em dia" (no needs-you wording), the closed Modo escuro is the first row of the closed list ("hoje"), rows grow to fill the column. Mesa: dashed arrow from the desk down to the mural "Entrega pra", 14 px mural text.
- Entrada: peach corner gradient gone in light, Rápido spaced down the page. Vitrine: active filter is neutral, so apricot "Ver" is the one loud colour. Floor pips 26 px; pips have `title` and an `aria-label` (feito, rodando, ainda não). Section labels 13.5 px.
- Not done: Time and Pergunte still only restyled; the review/lapidar phones still leave empty space inside the frame.

## The 16 wishes
1. Cute agents stay: the four characters, bigger, with idle animation (typing, blink, breathing).
2. Fewer questions: Feature has 3 answered questions plus "Começar já"; Rápido has none.
3. Clean: calm floor, one primary per screen, pixel only in scenes.
4. Few scenarios: 5 rooms, 4 states (Trabalhando, Precisa de você, Pronto pra ver, Lapidar) and a closed door.
5. See what was done: Vitrine timeline.
6. Visual result: before/after pictures in review, Vitrine and Lapidar.
7. Method without boredom: "Pronto quando" lines, slices, "Agora / E agora?".
8. Not everything on the brain: cast of brain, builder, reviewer, lenses, each at a desk with its own role.
9. Branches: the plaque shows `urus/T-n`; "Aceitar junta … na main" says who does it (Urus, not the brain).
10. Organisation and parallelism: 5 rooms side by side, slices row.
11. A whole team: design and Luiz lenses, scout.
12. One office room per feature: the floor.
13. Rooms talking: dashed hand-off line plus balloon, mural with time and sender → receiver.
14. Lapidar: lens "vestindo a roupa do Luiz", rounds, stop conditions.
15. Cheap night shift: corner room with lamp, bunny, Haiku, 3 slips in the queue.
16. Not boring: short pt-BR copy, small jokes ("Tá bom assim"), motion only on transform/opacity.

## What left the interface
Whiteboard and TV on the floor, "Depois" line on the floor, header badge on the project pill, the side card and Feature/Rápido side cards on entrada, the black slider in Vitrine, apricot on plates, pills and banners, pixel borders on non-scene panels, gradient/offset shadow on buttons.

## Open doubts
- The floor has no real idle room in the demo data; the closed door only appears after Accept (and as the "3 salas fechadas" row). Worth a decision on how long a closed door stays.
- Floor rooms are 3.2x sprites. 4 agents is the width limit; a 5th agent would need a 2-line room.
- Review photos show a cropped, taller app; real screenshots will have their own aspect.
- "Aceitar" vs the English "Accept" the owner says out loud.
- Pips on the floor ("1 de 3") use colour plus order, not shape; maybe add a tick glyph.
- Time and Pergunte are sketches (only restyled, not redesigned).
- Light theme: whiteboards and the cork mural stay warm tan in both themes by design (scene props).

## Shots
`shots/` has andar, sala, mesa, entrada, review, vitrine, lapidar in dark and light, plus extras: entrada-rapido, sala-login, review-refazer-dark, vitrine-aceito-dark, andar-aceito-dark, andar-login-dark, flow-comecar-sala-dark, andar-w-light.
Hash: `#s=<screen>&t=<dark|light>`; extra screens `sala-login`, `entrada-rapido`.
