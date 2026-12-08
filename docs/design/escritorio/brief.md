# Brief de design: o escritório do Urus (rodada 1)

Read first, in this order:
1. `docs/PROMPT-urus-escritorio.md`, section 1. These are the owner's 16 wishes, and they are the judging criteria.
2. `docs/design/escritorio/METODO.md`. This is the method the interface must show (rooms, slices, lenses, Lapidar, cheap night shift, 4 states).
3. `docs/design/escritorio/briefs/telas.md`, sections 4 and 5. They say what LEAVES today's interface and what the owner loves and must STAY.
4. `docs/design/escritorio/briefs/referencias.md`. These are reference tools and free art.
5. Look at today's app: `.shots/sessions/tasks-dark.png`, `task-interview-dark.png`, `task-review-dark.png`, `studio-dark.png`. Then `.shots/passo1/*.png`.
6. Read `src/renderer/kit.ts`, the `av()` function near line 355, and the CSS tokens it uses. These are the 4 characters the owner adores: the brain (purple with an antenna), the builder (blue helmet), the reviewer (green with glasses), the scout (pink bunny). Keep them recognisable. You may redraw them as pixel art, or put them in a pixel world.

## What to make

One file, `index.html`, a navigable HTML mockup at 1440 x 900. It needs dark and light themes and no external network. Inline everything: CSS, JS, and SVG or CSS pixel art you draw yourself. Do not use downloaded assets. If you want sprites, draw them; the CC0 rule is in `briefs/referencias.md`.

- URL hash `#s=<screen>&t=<dark|light>` opens a screen directly. The shooter (`node docs/design/escritorio/shoot.mjs <team-dir> <screens>`) depends on it.
- Clicking through must work for the main path: floor → room → desk (log or diff) → Review → Accept → Vitrine, and entry → questions → Start now → room.
- Keep the Urus top bar (Home, project pill, Sessions / Editor / Databases, search) so it reads as the real app. Sessions tabs should be at most: the office, Vitrine, Team (Studio + Memory), Ask.
- Motion: subtle idle animation for agents at work (typing, reading), respecting `prefers-reduced-motion`. Animate transform and opacity only.

### Required screens (the hash ids are fixed, so judges can compare)

| id | What it must show |
|---|---|
| `andar` | The whole floor. The 5 rooms of the demo, the night shift (cheap queue), and what needs the owner, without noise. Idle rooms collapse. |
| `sala` | Inside the "Busca por ingrediente" room. The requirements are visible (the "pronto quando" lines with their state), and so are the slices (2 of 3). The cast is the brain, the builder, the reviewer and a design lens. One real conversation hand-off is shown (a one-line balloon on a line between desks), and the room's mural holds the full exchange. |
| `mesa` | One agent's desk opened: what it is doing now, the files, the log, and the diff, folded. |
| `entrada` | A new Feature: one screen with up to 3 questions, each with a recommended answer, the 3-5 line plan below, "Começar já" and "Me interroga". It also shows how a Rápido task differs (no questions, assumptions chip). |
| `review` | "Pronto pra ver" for "Modo escuro": the before/after photo, 3 lines (what changed, why, what was assumed), the "pronto quando" lines ticked, Accept and "Refazer: …". Diff and evidence are folded. |
| `vitrine` | What was already done: one card per accepted feature with "Agora dá pra …", the before/after photo, the ticked lines, the date and an area tag that filters. |
| `lapidar` | The "Lista de compras" room in Lapidar mode, round 2 of 3: the Luiz lens ("vestindo a roupa do Luiz") with its 3 points, the photos of each round, and the stop conditions visible. |

UI text is in **Portuguese (pt-BR)**, short and friendly. The owner speaks informal Brazilian Portuguese.

### Demo data (use it everywhere, so teams are comparable)

Project **recipe-box**, a recipe web app. Draw small fake app screenshots for the photos: simple, but they must look like a real recipe app.

| Room (feature) | Branch | State | Details |
|---|---|---|---|
| Busca por ingrediente | urus/T-21 | Trabalhando | Slice 2 of 3. The builder is typing and the design lens is waiting. Pronto quando: "digito 'tomate' e vejo as receitas com tomate" ✓, "busca com 2 ingredientes" (running), "lista vazia mostra sugestão" (not yet). |
| Modo escuro | urus/T-19 | Pronto pra ver | 2 slices done, reviewer: no serious finding, before/after photos. |
| Login com Google | urus/T-22 | Precisa de você | The brain asks question 2 of 3: "Quem pode entrar?" Options: "Qualquer conta Google" (recommended), "Só e-mails convidados", "Outra coisa". |
| Lista de compras | urus/T-17 | Trabalhando (Lapidar, volta 2 de 3) | Luiz lens points: "o botão de limpar some no celular", "a lista não agrupa por corredor", "falta desfazer ao riscar item". |
| Corrigir acento no título | urus/T-23 | Trabalhando (plantão) | Rápido, on Haiku, 1 slice, running its check. |

Vitrine (done): "Favoritar receita" (2 days ago, area Receitas), "Foto da receita" (5 days ago, area Receitas), "Tempo de preparo no card" (1 week ago, area Busca). Night shift queue: 3 small slices waiting ("Traduzir mensagens de erro", "Ordenar tags", "Remover console.log"). Today's spend: one small number, in one place only.

## Rules

- **Clean first.** Wishes 3, 4 and 16: the owner "não entende muita coisa". Each screen has one clear primary action. Only one colour means "you" (today: apricot). Idle things shrink. No dashboards of process metrics. Remove what `telas.md` section 4 says leaves.
- **The interface guides.** Every room says in plain words what is happening and what comes next.
- The owner loves the cute agents and the interview. Keep both. Make the agents feel alive.
- **Design skills:** use the `hallmark` skill (Skill tool) for visual craft. It is the only visual lead. Use the `design-better` skill for UX heuristics and Laws of UX. Do not use impeccable, frontend-design or ui-ux-pro-max.
- Accessibility: focus rings, AA contrast, targets of 24 px or more, keyboard for the main path (Esc goes back a level, `w` = what needs me).
- Write `NOTES.md` in your team folder: the direction in 5 lines, how each wish (1-16) is met, what left the interface, and what you are unsure of.
- Take your shots with `node docs/design/escritorio/shoot.mjs docs/design/escritorio/<team> andar,sala,mesa,entrada,review,vitrine,lapidar`. Zero console errors. Look at every PNG yourself with the Read tool and fix what is ugly before you finish.
