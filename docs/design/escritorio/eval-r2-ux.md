# Round 2 - UX heuristics evaluation (vencedor)

Judge lens: design-better (H1-H50 and Laws of UX), same 10 criteria as round 1 (`eval-ux-heuristics.md`), absolute 0-100. I looked at all 24 PNGs in `vencedor/shots/` (7 screens in dark and light, plus entrada-rapido, sala-login, review-refazer, vitrine-aceito, andar-aceito, andar-login, flow-comecar-sala, andar-w-light).

## Round 2

### Score table (0-10 per criterion)

| # | Criterion | Round 1 best (C) | Round 1 A | Vencedor R2 |
|---|---|---|---|---|
| 1 | Clarity of what is happening | 9 | 8 | 9 |
| 2 | What needs me (findable, not noisy) | 9 | 9 | 9 |
| 3 | Navigation floor > room > desk > review > vitrine | 8 | 8 | 9 |
| 4 | Entry speed (few questions) | 9 | 8 | 9 |
| 5 | Review without reading code | 9 | 9 | 9 |
| 6 | Understanding features (Vitrine) | 9 | 9 | 9 |
| 7 | State count / simplicity | 8 | 8 | 8 |
| 8 | Recognition over recall | 8 | 8 | 9 |
| 9 | Error prevention (Accept, discard) | 7 | 6 | 8 |
| 10 | Accessibility and keyboard | 8 | 6 | 8 |
| | **Total** | 84 | 79 | **87** |

Verdict: 87, above the 85 bar. No blocking fix.

### Good

- andar (dark and light): the floor is calm now. Each room is plaque, agents, pips, one "Agora:" line. Labels are readable (about 13 px). Only apricot rings and "!" mark Login and Modo escuro. Prägnanz and Cognitive Load much better than round 1 A. Closed-door row ("3 salas fechadas, já na Vitrine") and `w` hint answer Recognition over recall (H48).
- andar needs-you panel: big "Responder" / "Ver" plus a one-line "E agora?". Header pill duplicate is gone (Occam). Selective Attention goal path is clear.
- andar-aceito: Modo escuro collapses to a closed door with "Aceito hoje, já está na Vitrine", badge drops 2 to 1, panel recomputes its "E agora?". Strong feedback loop (H17, Peak-End).
- sala: "Pronto quando" with feito / rodando / ainda não (icon + word, not colour only, H16), slices row with current slice ringed, dashed hand-off with balloon, mural with `14:52 builder -> design`, and the "E agora?" sentence ("Você não precisa fazer nada") removes anxiety (Paradox of the Active User, Zeigarnik).
- sala-login / flow-comecar-sala: "Começar já" lands in the new room with "o cérebro está lendo o código" and a toast. The round-1 navigation break is fixed (Flow, Mental Model).
- mesa: now has "O que está fazendo agora", files with +/- and state, readable log, diff folded, a send-note field. The agent speaks. Light theme is finished.
- entrada: 3 answered questions with a "Recomendada" pill (peri, not apricot), plan with "prova:", one primary "Começar já" plus "Me interroga" and a plain sentence of what it does (Tesler, Hick, H27). Feature / Rápido toggle at the top and entrada-rapido ("Suposições (2)", "Mudar pra Feature", "Se errar, sobe pro Sonnet sozinho") is the best escape hatch of all three teams.
- review: before/after fill the height, 3 lines, ticked "Pronto quando", diff and evidence folded. "Aceitar" carries consequence copy ("Junta urus/T-19 na main e põe na Vitrine. Dá pra desfazer.") and the toast has "Desfazer" (H21, H22, H32). review-refazer opens "Refazer: o que mudar? Vira uma fatia nova" plus "Criar fatia": clear.
- vitrine: timeline on `main` with dates, big Antes/Depois side by side with labels, "Agora dá pra...", ticked lines, area filter, pending-review banner with "Ver". vitrine-aceito shows the new card on top, "hoje", with the "Visual" area chip added. Easiest screen to understand.
- lapidar: round pips and photos, "E agora?" sentence, stop conditions in plain words, "Chega, tá bom assim" as the one primary, Luiz lens card with 3 states (sendo feito / na fila). Goal-Gradient is visible.
- Light theme: lavender lifted, panels white, apricot flat with dark ink (AA). "Only apricot = you" holds in both themes.

### Bad (with screen refs)

- andar-aceito-dark and andar-login-dark: the toast sits over the "Agora:" line of Corrigir acento and over the "Tecla w" hint, and the side panel keeps an empty gap between "E agora?" and the closed-doors row. A transient overlap, but it hides the one line the floor relies on (H41 spirit, H45).
- Toast "Desfazer" lasts 7 s. Too short for a keyboard or slow reader; undo is the only safety net for a merge to `main` (H21, WCAG 2.2.1). Also no visible "discard / reject room" path anywhere (H21).
- andar pips (1 of 3 etc.) differ by colour and order; no tick glyph (H16). The line "Pronto quando: 1 de 3, fatia 2 de 3" saves it, but the pips alone are weak. The team admits this.
- andar: Plantão room is a dark scene even in the light theme and its "Agora:" strip is dark-on-dark, so it reads as a different region (Similarity). Two apricot buttons ("Responder" and "Ver") compete in the panel; the owner must still choose which first (Von Restorff dilution, minor).
- sala-dark/light: "Pronto quando" board has a big empty lower half and the TV frame sits unused; "Clique numa mesa pra ver o que ela faz" is a hint, desks have no visible hover/affordance in the shot (H19, H20).
- mesa: log box is half empty and the screen still has no "E agora?" line, so the "what next" promise is kept on 6 of 7 screens, not 7.
- review: the three text cards are tall with the text floating at mid-height (dead space inside cards, not around them). "Refazer: ..." button label is cryptic before it is opened. Photos are cropped (cut mid-grid), which can read as a bug.
- lapidar: Volta 1/2 photos are narrow slivers inside wide frames with large empty margins; the "Quando isso para" card mixes 4 numbered items that look like steps, not conditions (numbers imply order).
- Accessibility: focus ring visible (andar-w-light, review-refazer input) and `w` / Esc documented. But 11-12 px mono text survives in the mesa log and the "Tecla w" hint, and nothing shows keyboard order inside the pixel scenes (desks as buttons?). Not verified from PNGs.
- Time and Pergunte tabs are still not redesigned (stub), noted by the team.

## Blocking fixes

None.

## Other fixes (most important first)

1. Keep the toast clear of the "Agora:" line and the panel hint (move it to bottom-center above the footer or into the top bar), and lengthen "Desfazer" to 15-20 s or until the next action; pause on hover and focus.
2. Add a tick glyph (or number) inside the done pips on the floor, so state is not colour only.
3. Make "Refazer: ..." readable ("Refazer com uma nota") and show un-cropped photo fade at the bottom of review pictures; trim the empty height inside the three text cards.
4. Give the pending needs-you items a clear order: the first card gets the solid apricot button, the second "Ver" gets a quiet outline until its turn (Hick, Von Restorff).
5. Add a visible hover/focus state and a "Abrir mesa" affordance on desks in `sala`, and a one-line "E agora?" in `mesa`.
6. Close the panel gap in andar after Accept (push the closed-doors row up) and render the Plantão scene with the light-theme night tone so the strip text keeps contrast.

---

## Round 2 polish 1

Judge lens: design-better (H1-H50, Laws of UX), same 10 criteria as round 1, absolute 0-100. I opened all 38 PNGs in `vencedor/shots/` (7 screens dark and light, plus entrada-rapido, sala-login, andar-aceito, andar-login, vitrine-aceito in both themes, review-refazer-dark, flow-comecar-sala-dark, andar-w-light). Keyboard order and focus were not testable from PNGs.

### Score table (0-10 per criterion)

| # | Criterion | R2 first pass | Polish 1 |
|---|---|---|---|
| 1 | Clarity of what is happening | 9 | 9 |
| 2 | What needs me (findable, not noisy) | 9 | 9 |
| 3 | Navigation floor > room > desk > review > vitrine | 9 | 9 |
| 4 | Entry speed (few questions) | 9 | 9 |
| 5 | Review without reading code | 9 | 9 |
| 6 | Understanding features (Vitrine) | 9 | 9 |
| 7 | State count / simplicity | 8 | 8 |
| 8 | Recognition over recall | 9 | 9 |
| 9 | Error prevention (Accept, discard) | 8 | 9 |
| 10 | Accessibility and keyboard | 8 | 8 |
| | **Total** | 87 | **88** |

Verdict: 88, above the 85 bar. No blocking fix.

### Good (polish fixes confirmed)

- Toast moved into the top bar between the tabs and "Hoje" (andar-aceito, vitrine-aceito, sala-login, andar-login): it no longer covers "Agora:" or the "Tecla w" hint. "Desfazer" now lasts 18 s and pauses on hover/focus (NOTES). H21, WCAG 2.2.1 satisfied.
- andar: pips now carry a glyph (tick, dot, empty) next to "Pronto quando: 1 de 3", so state is not colour only (H16). "Agora:" is a quiet line, the room reads as one frame. Plantao has its own tag "Plantao, noite" and a light room in light theme (Similarity fixed).
- andar needs-you panel: solid apricot only on "Responder"; "Ver" is an outline button (Hick, Von Restorff). One "E agora?" line, no header duplicate.
- andar-aceito / andar-login: the closed door leaves the grid, the panel is top-aligned with "4 salas fechadas" and a list with dates; no hole. "Tudo calmo por aqui" and "Nada espera por voce" give a clear calm state (Peak-End).
- sala: "Abrir mesa" chips under each desk, current slice ringed, board with "1 de 3 linhas prontas" pip line, mural with time and sender -> receiver, one-line "Agora / E agora" strip. sala-login: new room starts at "o cerebro esta lendo o codigo" with empty-state copy ("Ainda nao tem foto", "sem foto ainda") (H31).
- mesa: "E agora?" card added, so the what-next promise now holds on 7 of 7 screens. Mural last message plus "Entrega pra:" explain the hand-off.
- entrada / entrada-rapido: both modes top-aligned, toggle does not jump; Rapido shows the plantao queue and the escape "Mudar pra Feature". One primary per screen.
- review: photos end on a full row, right cards shrink to content, "Aceitar" with consequence copy, "Refazer" plus a new quiet "Descartar" (H21). review-refazer opens a one-line note ("Vira fatia nova") with "Criar fatia".
- vitrine: Antes/Depois are captions under the photo, "hoje" card shows a full row in vitrine-aceito, area filter gained "Visual". Easiest screen to read.
- lapidar: header pips with tick/numbers, volta 2 photo differs from volta 1, "E agora?" sentence, "Chega, ta bom assim" the one primary.
- Light theme is consistent in all 7 screens; apricot stays flat and "you only" (H1, Similarity).

### Bad (with screen refs)

- Stale shots: `andar-w-light.png` still shows the pre-polish floor (boxed "Agora:", dark Plantao room, two solid apricot buttons) and `flow-comecar-sala-dark.png` shows the toast over the "E agora?" line and no pip line. They contradict the current build; re-shoot or delete so nobody judges from them.
- andar-login-dark: after the only owner item is gone, the panel is still titled "Precisa de voce" and lists "Modo escuro, aceito agora" with an "Abrir" button. A title that says "needs you" over a "nothing needs you" body is a small label clash (Mental Model).
- review-dark/light: left photo has about 100 px of empty cream below the grid while the right photo fills; the pair does not read as before/after of the same frame (Prägnanz). "Refazer" is still cryptic as a bare label; tooltip only (H20, H45 hover-only). "Descartar" has no visible confirm in any shot (H22); it is an underlined text link at the far right.
- review-refazer-dark: the three text cards stretch tall with the text floating mid-card (dead space inside), unlike review-dark. The mode inflates the layout.
- lapidar: volta 1 and 2 photos are narrow phone columns inside wide frames with large empty margins; "Quando isso para" numbers 1-4 still imply an order though they are parallel conditions.
- sala-dark/light: the "Pronto quando" board and TV leave about 80 px of unused space under the lines; "Clique numa mesa..." top-right hint is small and far from the desks, now partly redundant with the "Abrir mesa" chips.
- mesa: left column text ("Entrega pra:", mural caption) is about 12 px; the log is mono. Right column is rich, left is cramped.
- Time and Pergunte are still not redesigned and not in any shot, so tab 3 and 4 of the nav are unverified (H47 consistency).
- Accessibility: contrast looks fine, but sprites/rooms are visual scenes; no shot shows focus on a desk or room, and the "!" and rings rely on colour plus glyph only inside the scene. Not verifiable from PNGs.

## Blocking fixes

None.

## Other fixes (most important first)

1. Re-shoot or delete `andar-w-light.png` and `flow-comecar-sala-dark.png`; they show old states.
2. Add a confirm line or an "Undo" toast to "Descartar" and give it a visible label like "Descartar a sala" (H21, H22).
3. When no item needs the owner, retitle the panel to "Tudo certo" (or hide "Abrir" under a "Fechadas hoje" heading) so the title matches the content.
4. Rename "Refazer" to "Refazer com nota" visibly, and stop the review-refazer cards from stretching.
5. Fill review's left photo to the same height as the right (or fade the empty bottom), and let lapidar photos use the full frame width.
6. Lapidar stop conditions: replace the 1-4 numbers with bullets or ticks; mesa: lift the 12 px left-column text to 13 px; draw Time and Pergunte or hide them until ready.

## Round 2 polish 2

Judge lens: design-better (H1-H50, Laws of UX), same 10 criteria as round 1, absolute 0-100. I opened all 32 PNGs in `vencedor/shots/` (7 screens in dark and light plus andar-aceito, andar-login, entrada-rapido, sala-login, sala-foco, review-refazer, review-descartar, vitrine-aceito).

### Score table (0-10 per criterion)

| # | Criterion | Polish 1 | Polish 2 |
|---|---|---|---|
| 1 | Clarity of what is happening | 9 | 9 |
| 2 | What needs me (findable, not noisy) | 9 | 9 |
| 3 | Navigation floor > room > desk > review > vitrine | 9 | 9 |
| 4 | Entry speed (few questions) | 9 | 9 |
| 5 | Review without reading code | 9 | 9 |
| 6 | Understanding features (Vitrine) | 9 | 9 |
| 7 | State count / simplicity | 8 | 9 |
| 8 | Recognition over recall | 9 | 9 |
| 9 | Error prevention (Accept, discard) | 8 | 9 |
| 10 | Accessibility and keyboard | 8 | 9 |
| | **Total** | 87 | **90** |

Verdict: 90, above the 85 bar. No blocking fix.

### Good (polish-1 complaints confirmed fixed)

- review-descartar-dark/light: "Descartar" now opens a confirm line ("guarda a branch urus/T-19 por 7 dias"), a coral "Descartar mesmo" and "Voltar". Reversal is stated before the click (H21, H22). Accept keeps its consequence copy, so the two paths are symmetric.
- review-dark/light: both photos now end on a full row of cards and share one height, so Antes/Depois read as the same frame (Prägnanz). "Refazer com nota" says what it does. review-refazer: the one-line note plus "Criar fatia" sits in the action row; the three summary cards no longer stretch.
- andar-aceito / andar-login: the panel is titled "Tudo em dia" or lists only the real owner item; the "Modo escuro, hoje" row sits first in the closed list. Title and content match (Mental Model). No hole in the grid after the door closes.
- sala-foco-dark/light: keyboard focus is visible on a desk (ring plus filled "Abrir mesa" chip). This closes the old accessibility gap (H38, H37). Pips on the floor carry tick, dot and empty glyphs, so state is not colour only (H16).
- lapidar: stop conditions are hollow dots (parallel, not ordered), "Chega, tá bom assim" sits in the header of the stop card, volta 2 names what changed (outline on Limpar and the two struck items). The "E agora?" line removes anxiety.
- sala-login: the "Começar já" landing shows "lendo o código" with empty "Pronto quando" lines, "Ainda não tem foto", and an "E agora?" that says "Você não precisa fazer nada". The main path no longer breaks.
- Apricot stays the one "you" colour (rings, "!", Responder, Aceitar, Começar já, Chega). Vitrine's neutral filter keeps "Ver" the single loud item.
- Light theme: same structure, softer panels, apricot with dark ink. Consistent in all screens.

### Bad (with screen refs)

- Time and Pergunte are still not in any shot. Tabs 3 and 4 are unverified (H47 consistency, Jakob's Law). Not a blocker for the office, but the nav promises them.
- vitrine-dark/light: the third card is cut at the bottom edge of the 900 px frame with no visible fade or scroll hint (H48). Fine in a live page, a little abrupt in the shot.
- review-dark/light: about 50 px of empty space between the photo row and the "Ver o diff / Ver a evidência" bar, and the right column ends at "Revisor" with about 150 px empty. Minor dead space.
- lapidar: the volta 1 and volta 2 phones still leave blank area inside their frames; "Chega, tá bom assim" is apricot, so a "stop" action uses the "you" colour at the same weight as a primary. Acceptable (it is the owner's call) but it competes with nothing else, so it is okay.
- sala-dark/light: the "Clique numa mesa..." hint at top right is now redundant with the "Abrir mesa" chips. There is still about 80 px of empty space under the "Pronto quando" lines.
- andar-dark/light: the Plantão room has one agent and large empty floor, so the grid rows look uneven; the "Lapidar, volta 2 de 3" pill and the "Plantão, noite" pill are the same quiet style but mean different things (Similarity).
- mesa: the "Entrega pra:" line in the left column is still small (about 13 px) and low contrast on the cork.

### Blocking fixes

None.

### Other fixes (most important first)

1. Draw Time and Pergunte, or hide the tabs until ready, and add one shot of each.
2. Add a bottom fade or sticky hint to the Vitrine shot so the cut third card reads as "scroll".
3. Remove the "Clique numa mesa..." hint from sala (the chips say it) and use the freed space to enlarge the "Pronto quando" board.
4. Close the review dead space: let the right column carry the "Revisor" card to the bottom, or tighten the gap above the fold bars.
5. Give "Plantão" and "Lapidar" pills distinct shapes or icons.
6. Lapidar: use the full frame width for the round photos.
