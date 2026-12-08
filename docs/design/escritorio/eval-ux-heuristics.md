# Round 1 - UX heuristics evaluation (office / escritorio)

Judge lens: design-better (numbered heuristics H1-H50 and Laws of UX), plus the brief's 10 criteria. I looked at every dark shot and the light shots for andar, review and entrada-rapido (the light themes of the other screens differ only in tokens). Re-shooting was not needed.

## Scores (0-10 per criterion)

| # | Criterion | Team A (pixel floor) | Team B (building cutaway) | Team C (line map) |
|---|---|---|---|---|
| 1 | Clarity of what is happening | 8 | 7 | 9 |
| 2 | What needs me (findable, not noisy) | 9 | 8 | 9 |
| 3 | Navigation floor > room > desk > review > vitrine | 8 | 7 | 8 |
| 4 | Entry speed (few questions) | 8 | 8 | 9 |
| 5 | Review without reading code | 9 | 8 | 9 |
| 6 | Understanding features (Vitrine) | 9 | 8 | 9 |
| 7 | State count / simplicity | 8 | 7 | 8 |
| 8 | Recognition over recall | 8 | 7 | 8 |
| 9 | Error prevention (Accept, discard) | 6 | 7 | 7 |
| 10 | Accessibility and keyboard | 6 | 5 | 8 |
| | **Total** | **79** | **72** | **84** |

## Team A - "Andar em pixel"

Good
- andar: each room has a plain "Agora: ... Depois: ..." strip (Recognition over recall, H48; Paradox of the Active User). The owner never has to guess what happens next.
- Needs-me channel is triple and consistent: apricot outline plus "!" on the room, the "Precisa de voce (2)" panel with Responder / Ver, and the `w` key. Only apricot means "you" (Von Restorff, H1). Pronto pra ver is treated the same as a question, so one scan finds everything.
- review: before/after side by side, 3 plain lines (O que mudou / Por que / O que supus), ticked "Pronto quando", diff and evidence folded. Accept is the single dominant button, bottom-left, with "Refazer: ..." beside it.
- entrada: 3 answered questions, 4-line plan with "prova:" per slice, Comecar ja primary, Me interroga secondary, Feature vs Rapido side cards explain the difference (Tesler, Hick).
- vitrine: "Agora da pra ..." sentences, ticked lines, date and area chip. Pending "Modo escuro" banner with Ver links back to the review (Zeigarnik).
- lapidar: 3 rounds with photos, 3 Luiz points with state, stop conditions listed, "Quem da o Accept e sempre voce".

Bad
- andar is dense: 5 rooms x (board + TV + 3-4 sprites + strip), a lot of 11-12 px text (the team admits it). Cognitive load higher than C (Occam).
- H14/H39: tiny labels under sprites and TV text are at the AA limit; pixel sprites lose detail at floor zoom.
- H21/H22: Accept is one click with no consequence text and no undo; the "Refazer: ..." input has a vague placeholder.
- vitrine: before/after is a black slider line cutting the photo, which reads as a rendering glitch; the dashed apricot banner competes with the cards.
- "Comecar ja" returns to the floor instead of the new room (navigation break on the main path). Time and Pergunte are stubs. Idle-room collapse is not drawn.

## Team B - "Predio em corte"

Good
- andar: building metaphor is memorable. Right column "Precisa de voce" with big Responder and "Ver e aceitar" buttons, plus a "E agora?" sentence, is the clearest needs-me block of the three. Spend is one number (R$ 3,10).
- entrada: three full-width question rows with numbered options (1/2/3 hints, keyboard friendly), plan below, and a Rapido card on the side with the assumptions chip.
- review: states the consequence of Accept ("Aceitar junta a branch urus/T-19 e poe na Vitrine"), which is the best error-prevention copy of the three (H22, H32).
- lapidar: "O Lapidar para quando" checklist and "Aceitar do jeito que esta" / "Parar o Lapidar" give a clear exit.

Bad
- Floors are stacked as 5 rows of left text plus board plus sprites; the roof (Vitrine strip) and the basement (night shift) duplicate the Vitrine tab and add 2 more regions to parse. "Precisa de voce - 2" appears in the header pill AND the side panel AND on floor badges (redundant, Occam).
- Monospace pixel font for headings and labels at about 10 px hurts legibility (H11, H14) in both themes; hard for a user who "nao entende muita coisa".
- sala: big sprites but the "pronto quando" board and slices are separated; the mural is a long right-hand list; the sprite faces are huge and not what the owner loves (small cute agents). Only one CTA "Abrir a mesa do builder", other desks are not obviously clickable (H20).
- mesa: bare and empty lower half; nothing about assumptions or what comes next.
- vitrine fakes reuse a shopping-list "before" for Foto da receita (credibility), and no pending item points to the waiting review.
- Skills were not used by the team; focus rings and keyboard path are not evident beyond `w` / Esc in a footer hint.

## Team C - "O mapa de linhas"

Good
- andar: one line per feature, station = slice, filled dot = done, dashed = pending, ring = joins main, with a legend and the sentence "so 2 coisas esperam por voce". Progress is the picture, so state is readable in 2 seconds (Prägnanz, Cognitive Load, Goal-Gradient). Only the damasco buttons Responder / Ver o resultado are warm; the rest uses calm line colours. Idle rooms have a collapsed row ("Salas paradas ficam recolhidas").
- Night shift row: current task plus 3 queued papers; spend is one number in the top bar.
- navigation: every sub-screen has "< O mapa Esc" with the key shown (H20, H37); Vitrine is a timeline of the main line, which maps to the same mental model as the map (Mental Model, Jakob).
- sala: "Pronto quando" with running/not-yet states, an "E agora?" box in plain words, a "Quem esta na sala" legend, and desks linked by lines with a one-line balloon plus a full mural with timestamps. Slice rail on top.
- entrada: centred, narrow, 3 numbered questions on a vertical thread, plan, Comecar ja primary. The Rapido variant (entrada-rapido) shows "Cabe numa frase: vai direto", Suposicoes chip and an explicit "Era maior do que parecia? Troque pra Feature".
- review: all three lines plus "pronto pra entrar na main" line, Accept copy names the result ("Aceitar e mandar pra main"), Refazer with a real placeholder, diff and evidence folded. Revisor and builder faces on top.
- vitrine: timeline plus big before/after pairs, ticked lines, area chip and the filter. Easiest to understand.
- Type is a normal UI font at 13-16 px; text contrast and target sizes are the best of the three (H14, H39).

Bad
- Light theme shifts the "you" colour to red-magenta with a gradient button, so "only apricot means you" is blurred (Similarity). In dark mode it is apricot-to-pink gradient too.
- Pixel charm is gone; agents are small avatars. Cute, but less "alive" than A (not a UX score driver, but an owner wish).
- sala canvas has many floating elements (5 desk cards, 3 hand-off balloons, live-screen thumbnail, mural, two side panels); mural duplicates what the lines show.
- mesa lacks any "what is next" or assumptions; the three accordions (Mudancas, Prova, Anotacoes) are plain.
- Accept still has no undo or discard path shown; "Chega, ta bom assim" in Lapidar is the only stop control seen.

## Cross-team notes
- All three apply the same pattern for questions: recommended pill, Comecar ja primary, Me interroga secondary. That pattern is solid (H27 Smart defaults).
- None draws a discard or reject confirm and none shows an Undo after Accept (H21). The best partial fix is B's and C's consequence sentence.
- Keyboard: all three document `w` and Esc. Only C visibly puts the Esc key on the back affordance.

## Pick

**Team C (84)** is the stronger UX base: the lowest cognitive load on the floor, the cleanest review and Vitrine, the best entry (including the Rapido variant), and the most readable type. Team A (79) is the strongest on charm and on the "Agora / Depois" copy and should lend them. Team B (72) is last on readability and on region count.
