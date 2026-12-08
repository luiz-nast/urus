## Round 2

Judge: UI craft (Hallmark floor: tokens, no tracked caps, one primary, flat colour, 13 px text). All 24 shots in `vencedor/shots/` viewed, dark and light, 1440x900. Absolute score, same 10 criteria as round 1 (round 1: A 70, C 79).

### Scores (0-10)

| Criterion | Round 2 |
|---|---|
| Hierarchy | 8 |
| Typography | 8 |
| Colour and the single "you" colour | 8 |
| Spacing rhythm | 7 |
| Pixel art quality and consistency | 9 |
| Light theme finish | 8 |
| Dark theme finish | 8 |
| Motion restraint (judged from static shots and notes) | 8 |
| Density / cleanliness | 8 |
| "Apple-beautiful, Google-clear, pixel vibe" | 9 |
| **Total** | **81 / 100** |

Below the 85 bar. Big jump from A's 70; the gap is a few concrete defects, not the direction.

### Good

- `andar` (dark, light): calm at last. Door plaque, bigger agents, pips, one "Agora:" line per room. Apricot ring plus "!" is the only loud thing, and it reads from across the room. Needs-you panel is a normal app card with big Responder / Ver and one "E agora?". Best screen of the three rounds.
- `sala`, `sala-login`: strongest scene. Desks, dashed hand-off with balloon, timestamped mural (sender to receiver), slices row, "Agora / E agora?" bar. The pixel feel lives here and nowhere else, as planned.
- `entrada` (dark, light): the dead third is gone; Feature / Rápido toggle, peri "Recomendada" (no apricot), one filled primary. Clean, Google-like.
- `review` (dark, light): photos fill the height, side column, "Aceitar" with consequence copy, "Refazer: ..." opens the one-line note (`review-refazer-dark`). Light panels are soft.
- `vitrine` (dark, light): timeline rail, Antes / Depois side by side, "Agora dá pra...", ticks, area tags, banner with Ver. Clear and calm. No black slider.
- `lapidar` (dark, light): round photos, "E agora?", four stop conditions in plain words, one primary "Chega, tá bom assim", Luiz lens with the big sprite. Good balance.
- Apricot is flat and used only for the "you" signals and the primary. Light value is now a proper apricot with dark ink, no brick red.
- Light theme is finished: white panels, soft lines, lifted lavender page.

### Bad

- `andar-aceito-dark`, `andar-login-dark`, `flow-comecar-sala-dark`, `sala-login-dark`: the toast is not anchored well. It sits left of centre and covers the "Agora:" line of the night room, part of the "E agora?" sentence, and the "Tecla w" hint. In `sala-login-dark` it cuts "o builder começa..." in the middle. It also hides the Vitrine cards in `vitrine-aceito-dark`.
- `andar-aceito-dark`: the collapsed closed door leaves a big empty hole under it (right of the first row). The needs-you panel then stretches with a ~120 px gap between "E agora?" and "3 salas fechadas". Not purposeful.
- `andar-light`: the night-shift room stays a dark navy block inside a light floor, with a grey "Agora" strip that does not match the white strips of the other rooms. Reads as a bug, not as a night room.
- Pixel frames are still 3 px and heavy around the whole floor and the room plaques; the floor outer frame plus room frames plus plaque frames is three nested pixel borders (`andar-*`). Scene, so allowed, but nesting is noisy.
- `entrada-rapido-*` is vertically centred (about 150 px blank on top) while `entrada-*` is top aligned. Switching the toggle makes the whole form jump about 120 px.
- `review-*`: the three text cards on the right are tall with a lot of empty space inside (text sits at the middle, about 40 percent blank). Small labels ("O que mudou", "Por quê") are 12-13 px. Button "Refazer: ..." with a literal ellipsis looks unfinished.
- `mesa-*`: the log pane is 60 percent empty; the left sprite panel has a heavy frame next to soft cards on the right (two styles side by side, though scene vs panel).
- `sala-*`: the "Pronto quando" board is half blank and the TV in `sala-login` is a flat black or white box with "sem foto ainda"; the top band is heavier than the desks.
- `vitrine-*`: text inside the before/after thumbnails is under 9 px (picture, fine), but the "Antes / Depois" pills overlap the bottom edge of the picture and the bottom line of the thumbnail ("Receita", "Salvo em Favoritas") collides with them.
- Pips on the floor are colour only (green, peri, empty). No tick shape; weak for colour-blind users.
- Mono is still used for the plate id and the mural time; fine as data, but the mural's cork plus mono plus pixel plus app font is four voices on one screen.

### Blocking fixes

1. Fix the toast: centre it at the bottom, above the room content (or reserve a 56 px bottom bar), never over the "Agora:" / "E agora?" lines or the Vitrine cards. It must not cover anything the owner needs for 7 seconds. (`andar-aceito-dark`, `flow-comecar-sala-dark`, `sala-login-dark`, `vitrine-aceito-dark`)
2. Give the collapsed closed door a purposeful layout: the other rooms reflow into the free cell, or the needs-you panel stops stretching. No empty hole. (`andar-aceito-dark`)

### Other fixes (most important first)

1. Make the night-shift room follow the theme in light (`andar-light`): a light floor with the same white "Agora" strip; keep only the lamp and bunny as dark accents.
2. Top-align `entrada-rapido` like `entrada` and keep the toggle position fixed so nothing jumps.
3. Review right column: shorten the three cards to content height or add a small preview, and raise the labels to 13 px or more; replace "Refazer: ..." with "Refazer" (the note field opens on click).
4. Add a tick glyph to completed pips on the floor (`andar-*`) and in the Lapidar header dots.
5. Drop one pixel frame level on the floor (the outer frame or the plaque frame), so rooms read as one layer.
6. Fill the lower half of `mesa` (a "Pronto quando" strip or the slice trail), and move the "Antes / Depois" pills in `vitrine` above the picture or inside a safe margin.

### Verdict

Direction is right and the craft is close: 81 now. Fix the two blocking items and the light night room and it should clear 85.


---

## Round 2 polish 1

Judge: UI craft (Hallmark floor, same 10 criteria). All 27 shots in `vencedor/shots/` viewed, dark and light, 1440x900. Absolute score. Previous: 81.

### Scores (0-10)

| Criterion | Polish 1 |
|---|---|
| Hierarchy | 9 |
| Typography | 8 |
| Colour and the single "you" colour | 9 |
| Spacing rhythm | 8 |
| Pixel art quality and consistency | 9 |
| Light theme finish | 8 |
| Dark theme finish | 9 |
| Motion restraint (static shots and notes only) | 8 |
| Density / cleanliness | 8 |
| "Apple-beautiful, Google-clear, pixel vibe" | 8 |
| **Total** | **84 / 100** |

One point under the 85 bar, and it is not one defect, it is rough edges listed below. None of them is blocking by itself.

### Good

- `andar` dark and light: the plaque is flat, "Agora:" is a quiet line, pips carry glyphs (tick, dot, empty), the Plantão room is light in the light theme. The solid apricot sits on one button only ("Responder"); "Ver" is outline. Reads as one frame per room.
- `andar-aceito`, `andar-login`: the closed door leaves the grid and the needs-you panel takes the column with "Tudo calmo por aqui." and the "E agora?" line. No hole. Real state changes are drawn, not faked.
- `sala`, `sala-login`: the best scene. "Abrir mesa" chips, board pip line, dashed hand-off with balloon, timestamped mural, "Agora / E agora?" bar. Toast now sits in the tab bar gap and no longer hides content (`sala-login-*`).
- `mesa` dark and light: "E agora?" card, readable log, open diff, the agent speaks in a balloon. App cards plus one pixel scene column: the two styles now have a clear border between them.
- `entrada`, `entrada-rapido`: toggle does not jump, the plantão queue gives Rápido real content, one filled primary ("Começar já" / "Mandar pro plantão"), "Mudar pra Feature" as a plain link.
- `review`: Aceitar with consequence copy, "Refazer" and the quiet "Descartar", cards shrink to content. `review-refazer-dark`: the inline note plus "Criar fatia" is clear.
- `vitrine`, `vitrine-aceito`: Antes / Depois captions under the photos, "hoje" card in full, filter chips (Visual appears after Accept), the "Desfazer" toast is visible and not covering content.
- `lapidar`: round photos, pips in the header, the stop conditions in plain words, one primary "Chega, tá bom assim", a big Luiz lens with 3 points, the current point ringed.
- Light theme is finished: white panels, soft lines, flat apricot with dark ink, no brick red.

### Bad

- `review-refazer-dark`: the right cards stretch to fill the height and become tall boxes with the text floating in the middle (3 of the 4 cards have 60 px of empty air); the photo also crops a third row mid-card and the "Revisado" stamp sits on top of that crop. Looks accidental. The default `review` shot is fine, so this is the state change that breaks it.
- `review-dark` and `review-light`: "Antes" photo has about 100 px of blank cream at the bottom while "Depois" is full; the rows end unevenly. The "Aceitar" bar is pinned right on the bottom edge with only about 12 px margin.
- `mesa` dark and light: the "Mandar recado" row touches the bottom edge (button ends at about y 886) and the left scene column is cut by the viewport at 890. Tight, no bottom breathing room.
- `lapidar`: the "Volta 1" and "Volta 2" photos are almost the same, each phone is half empty (blank white below the list), and "Volta 3" is a big dashed void with one sentence. The page is balanced but the pictures carry little. Stop-condition list is two columns with a button inside the grid, so "Chega" floats at the bottom right of the fourth cell instead of reading as the page's action.
- `entrada` and `entrada-rapido`: bottom 90 to 150 px stay empty and the column is top aligned, so the screen looks unfinished on the lower third, especially in `entrada-rapido`. In light theme a peach corner gradient shows at the bottom right (decoration, Hallmark would drop it).
- `vitrine`: mini app photos have 7 to 9 px text; fine as pictures, but the date rail, the card and the photos give three nested frames (rail dot, card border, photo border). The first card in `vitrine` (dark) has a pale-green rail dot, the light theme a dark-green one: fine, but the `Todas` chip is blue-violet, not apricot or neutral, and competes with the "Ver" button.
- Stale shots: `andar-w-light.png` still shows the old floor (boxed "Agora:" strips, dark Plantão room in the light theme, no `Plantão, noite` tag) and `flow-comecar-sala-dark.png` still shows the toast covering the "E agora?" sentence. Both contradict the fixes in NOTES.md; a reviewer who opens them will think the fixes failed. Retake or delete.
- `andar` light: the 4 px navy frame around the whole floor is heavy next to the soft white panel on the right; the right panel top-aligns with the rooms, but in `andar-aceito-light` and `andar-login-light` the lavender void under the panel is large (about 330 px).
- `andar` dark and light: inside each room there is a 40 to 60 px gap between the plaques under the sprites and the pips; sprites are 3.2x but the room is wide, so 2-agent rooms (Login, andar-login) look sparse. Pips are about 20 px: small for the key progress signal.
- Typography: still monospace for branch chips and timestamps (`urus/T-21`, `14:52`). Acceptable as code, but Hallmark's floor discourages mono labels; the pixel plaque titles use the app font so it holds. Labels such as "O que mudou" in `review` are 12 px: under the 13 px rule.

### Blocking fixes (must happen before ship)

None. No defect hides content, breaks a flow or contradicts a wish. The stale shots are a process fix, not a design fix.

### Other fixes, most important first

1. `review` refazer state: stop the right cards stretching (`align-content: start`), crop the photo on a full row, and move "Revisado" off the crop.
2. Give `mesa` and `review` a 20 px bottom margin so the action rows do not sit on the viewport edge.
3. Retake `andar-w-light` and `flow-comecar-sala-dark` so all shots match NOTES.md.
4. `lapidar`: make volta 2 visibly different from volta 1 (the Limpar change is 8 px) and shrink the empty phone body; move "Chega, tá bom assim" out of the 2x2 grid to the right of the "Quando isso para" heading.
5. `entrada` / `entrada-rapido`: vertically balance or add the "O que acontece depois" sentence; remove the peach corner gradient in light.
6. Raise label text to 13 px (`O que mudou`, `Por quê`, `O que supus`, `Ver o diff` counts) and make the floor pips about 26 px.

### Verdict

84, one point short. The floor, sala and the light theme are now at Apple-level calm with a clear pixel scene; what remains is spacing on the state variants (review refazer, mesa and review bottoms, lapidar photos) and two stale shots. One more small batch should reach 85 or more; no redesign needed.


---

## Round 2 polish 2

Judge: UI craft (Hallmark floor, same 10 criteria). Every PNG in `vencedor/shots/` viewed, dark and light, 1440x900. Absolute score. Previous: 84.

### Scores (0-10)

| Criterion | Polish 2 |
|---|---|
| Hierarchy | 9 |
| Typography | 8 |
| Colour and the single "you" colour | 9 |
| Spacing rhythm | 8 |
| Pixel art quality and consistency | 9 |
| Light theme finish | 9 |
| Dark theme finish | 9 |
| Motion restraint (static shots and notes only) | 8 |
| Density / cleanliness | 9 |
| "Apple-beautiful, Google-clear, pixel vibe" | 8 |
| **Total** | **86 / 100** |

Clears the 85 bar. No blocking fix.

### Good

- `andar` dark and light: one frame per room, flat plaque, bigger tick pips, one "Agora:" line. Solid apricot only on "Responder" and the ring and "!". Calm and readable from across the room.
- `andar-aceito-dark`, `andar-login-dark`: real state changes drawn, with "Tudo em dia" and the closed-door list. The panel no longer says "needs you" when nothing does.
- `sala`, `sala-login`, `sala-foco`: the best scene. Abrir mesa chips, dashed hand-off with balloon, timestamped mural, "Agora / E agora?" bar. The focus ring in `sala-foco-light` is clear.
- `mesa`: "E agora?" card, readable log, open diff, dashed arrow to "Entrega pra". App cards beside one pixel scene column read as two deliberate layers.
- `entrada` and `entrada-rapido`: the peach corner gradient is gone in light, Rápido has content (assumptions, plantão queue), one primary, "Mudar pra Feature" as a link. Same top alignment, no jump.
- `review`: Antes and Depois now end on the same full row; Aceitar with consequence copy; `review-refazer-dark` shows the one-line note and "Criar fatia"; `review-descartar-dark` shows a coral "Descartar mesmo" with the 7-day line. Cards pack to the top.
- `vitrine` and `vitrine-aceito`: timeline rail, Antes/Depois captions, "Agora dá pra...", the neutral active chip, so the apricot "Ver" is the one loud colour.
- `lapidar`: volta 2 shows what changed (outlined Limpar and struck items, caption), "Chega, tá bom assim" in the stop card header, hollow dots for the three conditions.
- Light theme: white panels, soft lines, flat apricot with dark ink. No brick red.

### Bad

- `lapidar` (dark, light): both phones still end in 60 to 90 px of blank cream inside the frame (the list stops, the frame keeps going), and the volta 3 dashed column is a tall empty strip. Reads a little unfinished next to the rest. Already listed by the team as not done.
- `andar-aceito-dark`, `andar-login-dark`: the right panel has a 200 to 250 px void between the closed-door list and the "Tecla w" hint. Not a defect, but the one place that still feels dead.
- `sala-login-dark` and light: the TV is a flat black (dark) or flat white (light) box with "sem foto ainda", and the mural is mostly empty cork. Honest for the state, but the loudest empty area in the set. The white box in light is brighter than anything around it.
- `mesa-dark` and `mesa-light`: the "Mandar recado" row ends at about y 882, only about 18 px from the viewport bottom. Tight but no longer touching.
- `vitrine` (all): thumbnail text is 7 to 9 px (it is a picture, fine) and the last card is cut by the viewport, so the page scrolls; the rail, the card border and the photo border still stack three frames.
- `vitrine-aceito-dark`: the hoje card has an apricot-free outline in peri, good, but its "Visual" tag and the "Todas" chip share the same peri, so the filter state and the card tag look alike.
- `andar-light`: the pixel frame around the floor is still 4 px navy next to the soft white right panel. Allowed (scene), a little heavy.
- Mono is still used for branch ids and mural times. It reads as data; fine.
- Motion cannot be judged from stills; the notes say transform and opacity only.

### Blocking fixes

None.

### Other fixes, most important first

1. `lapidar`: end the phone frame at the last list item (or fill it with a second screen state), and make the volta 3 placeholder shorter or add the three target points as a faint outline.
2. `sala-login`: give the empty TV a pixel "sem sinal" test pattern or a dim placeholder in the theme colours; in light, tone the white box down. Shrink the mural to its content or add a "ainda ninguém falou" line.
3. `andar-aceito` and `andar-login`: stop the closed-door rows from stretching, or put the "Tecla w" hint right under the list so no void is left.
4. `mesa`: add a 24 px bottom margin under the recado row.
5. `vitrine`: use a different tint for the area tag than the filter chip, and fade the last card at the fold so the cut looks intended.
6. Drop the floor frame from 4 px to 3 px in light.

### Verdict

86. The floor, sala, review, entrada and vitrine now read as Apple-calm with a pixel scene, in both themes. What is left is empty space inside two or three frames (lapidar phones, the new-room TV, the panel after accept), which is polish and not a flow problem. The exit bar for this judge is met.
