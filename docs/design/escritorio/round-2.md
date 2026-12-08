# Round 2: team A's pixel office, cleaned up, with grafts from C and B

The planner's decision after round 1 (scores and reasons are in `eval-*.md`):

- UX picked C (C 84, A 79, B 72). UI craft picked C (C 79, A 70, B 57). The owner persona picked A (A 84, C 75, B 70).
- **The base is A.** The objection rule requires the alternative to be *clearly* better on beauty, clarity and fun at the same time. C is cleaner but loses the pixel office and the agents at their desks, which the owner dreams of (wishes 1, 12, 13). It is not clearly better on fun, and the owner's judge put it last on vibe. A delivers the dream but is too dense. Round 2 keeps A's world and C's calm.

Work in `docs/design/escritorio/vencedor/`. Start from a copy of `team-a/index.html`; `team-a/` stays untouched as history. Same screens, same demo data and the same rules as `brief.md`, plus everything below.

## Fixes to A (all three judges agree)

1. **Calmer floor.** On `andar`, each room shows only: the door plaque (feature, branch, state), the agents at their desks (bigger, alive), a compact "pronto quando" progress (for example 1 of 3, as pips) and ONE "Agora:" line. The full whiteboard and the TV live only inside the room. A room with no activity collapses to a closed door.
2. **Text is 13 px or more** everywhere (labels under sprites, plaques, whiteboard, TV captions). AA contrast in both themes.
3. **Pixel only inside scenes.** Panels that are not part of the scene (`mesa` right column, the Vitrine cards, `entrada`, `review`, the side panel) use the normal app surface: soft radius, 1 px border, the app font. No 2 to 3 px pixel borders or offset shadows there.
4. **Apricot is the only "you" colour, and it stays flat.** Use it for the needs-you ring and "!", and for the one primary button of a screen. Remove it from plates, badges and banners. Fix the brick-red light-theme value. No gradients on buttons.
5. **No dead space.** `entrada`, `review`, `lapidar` and `mesa` fill the 900 px height with purpose, or are vertically balanced. Drop the decorative side card on `entrada`.
6. **"Começar já" enters the new room** in its first state ("o cérebro está lendo o código"), not the floor.
7. **The light theme is finished.** Softer panels and lighter borders; the flat lavender is lifted.

## Grafts

- From C, the **Vitrine** as a timeline of `main`: big before/after pictures side by side or as a labelled toggle (no black slider line), "Agora dá pra …", ticked lines, a date, area tags that filter. Plus, from A, a pending-review banner at the top that links to "Modo escuro".
- From C, the **Lapidar** strip: rounds as pips with a photo per round, the stop conditions in plain words (máx. 3 voltas, nenhum ponto importante, orçamento, "Chega, tá bom assim" button). The Luiz lens card keeps "vestindo a roupa do Luiz".
- From C, the **mural** with timestamps (14:52, 14:41…) and sender → receiver, and the **"E agora?"** sentence ("Quando o check da fatia 2 passar, a lente de design olha e o revisor lê. Você não precisa fazer nada.") in the room.
- From C, **entrada** with a Rápido variant: a tab or toggle with the assumptions chip, and a way to switch to Feature.
- From B and C, **review consequence copy**: "Aceitar junta urus/T-19 na main e põe na Vitrine". After Accept, a toast with "Desfazer" (a few seconds). "Refazer: …" opens a one-line note that becomes a new slice.
- From B, the **needs-you panel** on the floor keeps its big "Responder" / "Ver" buttons and a one-line "E agora?". Remove anything else that repeats it: no header pill that duplicates the tab badge.
- From A itself, keep: the Agora/Depois strip, the slices row under the desks, the dashed hand-off line with a one-line balloon, the night-shift corner with the lamp and the bunny, and the TV in the room.

## Exit criteria for this round

All three judges score 85 or more, with no fix they call blocking. Shots for all 7 screens in dark and light, and zero console errors.
