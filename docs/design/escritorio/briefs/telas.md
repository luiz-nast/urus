# Brief: telas atuais do Sessions (inventário, ruído, o que sai)

Fonte: prints `.shots/sessions/*-dark.png` e `.shots/passo1/*`, código em `src/renderer/sessions/*.ts`, estados em `src/shared/{board,tasks,sessions}.ts`. Critério: desejos 3, 4, 5, 6, 16 do `docs/PROMPT-urus-escritorio.md`.

## 0. Veredito em 6 linhas

1. A tela principal (Tasks) mostra a MESMA coisa 5 vezes: chão de agentes, headline, parede "Needs you", lista (com chips de estágio + chip "Needs you") e rodapé de atalhos. Quem tem 7 pendências vê 7 em quatro lugares.
2. Existem 7 estágios, 8 status de passo, 4 estados de tarefa, 8 tipos de "precisa de você", 6 estados de check, 8 formas da tela de tarefa. Dono vê pelo menos 4 vocabulários diferentes para "em que pé está".
3. Nenhuma tela responde "o que foi feito?". O estado `done` é uma linha de texto + lista de arquivos com barra +/- (`task.ts:303-312`). Não há antes/depois, nem visual, nem histórico por feature. Desejos 5 e 6 estão 0% atendidos.
4. O Review (`task-review-dark.png`) é denso: veredito, tira de 4 métricas, "What changed / Why / Risk", achados, Diff colapsado, Evidence colapsado, e só então Accept/Send back. Mostra prova técnica, não resultado.
5. Kanban (`tasks-board`) tem 6 colunas, 3 delas quase sempre vazias (Ready, Done, Parked) e repete exatamente os chips da lista. É a lista em outro formato, não um cenário novo: custa uma tecla (`b`), um toggle, `moveBoard` (~20 linhas) e CSS.
6. O que o dono ama e deve ficar: agentes fofos (brain roxo, builder de capacete azul, reviewer verde de óculos, scout coelho rosa) e a entrevista (pergunta com resposta "Recommended", `Start now`, `Ask me more`).

## 1. Inventário por tela

Casca (`index.ts:50-61`, sempre visível): topbar do app (Home, projeto, Sessions/Editor/Databases, busca, tema), sub-abas **Tasks / Studio / Memory / Ask** com bolinha de contagem em Tasks, medidor "Spent $4.37 of $5.00" ou "Week 40% used · 5 h x%" (`index.ts:201-205`), botão "New task + n", aviso de projeto não confiável (`#sx-trust`), **chão de agentes** (3 tamanhos), corpo, rodapé do app com a linha do agente mais ocupado + 6 a 7 atalhos (`index.ts:30-37`, `paintSlot`).

### 1.1 Tasks, lista (`tasks-dark.png`, `tasks.ts`)
- Chão "band" 160 px: 5 mesas (brain, builder, builder 2, reviewer, scout), cada uma com avatar 56, lâmpada, mesa, post-its de passos, caneca, nome, chip T-id, timer, custo, linha de estado; brain tem quadro "The brain's board" (`floor.ts:20-29`).
- Headline: "7 things need you. 2 tasks are running. You spent $4.37 today." (`tasks.ts:173`) + linha "Send back rate / Time to accept / Cost per task" quando 3+ aceitas (`:172`).
- Parede "Needs you": título, contador, "oldest 50 min", botão "+4 more (w)", até 3 notas (`WALL_NOTES`, `:27`), cada nota: tipo+ícone, chip T-id, idade, título, corpo, 1 a 4 botões (Open in editor [a], Open task, Try again, Park, Allow once, Deny, Accept…) (`noteHTML :113-136`).
- Barra: 8 chips (All, Needs you, Running, Review, Ready, Shaping, Done, Parked, cada um com contagem; `:178`), campo Filter [/], toggle List/Board [b].
- Lista agrupada por estágio (6 grupos, `STAGE_ORDER`), cada linha: rosto 24, T-id, título, linha de contexto, chip de estágio, bolinhas de passos 1/3, chip de check, custo, tempo (`rowHTML :188-199`). **7 informações por linha.**
- Aviso condicional "4 tasks wait for review. Finish before starting more." (`:271`).
- Compositor: "What do you want done?" + seletor Quick/Plan/Interview + [n] (`:231-235`).

### 1.2 Tasks, board (`tasks-board-dark.png`)
Mesmo cabeçalho, chão, chips, filtro. Parede some (`wall.hidden = board`, `:265`). 6 colunas (`BOARD_ORDER :17`: Shaping, Ready, Running, Review, Done, Parked), cada uma com contador, "N need you", dica de uma linha ("The brain writes the plan.", "Starts when a desk is free."…, `:19`), cartões (id, rosto, custo, título, bolinhas, chip de check, rótulo do need). Rolagem interna cortando cartões.

### 1.3 First run (`first-run-dark.png`, `states.ts:43-115`)
Chão com 4 mesas vazias; cartão "Describe your first task" com texto, 3 modos, 3 linhas de setup (git, checks, login), botão; cartão lateral "What Urus does" com 3 passos e 1 nota sobre a parede. Dois botões levam ao mesmo lugar (modo e "Describe your first task").

### 1.4 Intake (`intake-plan-dark.png`, `intake.ts`)
Textarea, dica do brain ("Small ask? Quick skips the plan. [Use Quick]"), 3 cartões de modo (Quick 1, Plan 2, Interview 3), linha de promessa ("Nothing changes until you approve the plan."), campo "Proof command" (só Quick), Cancel, botão de ação que muda de nome (Start now / Make a plan / Start interview) + Ctrl Enter. Variante "Brought over from Ask" com arquivos que o scout leu.

### 1.5 Tarefa (`task.ts`), moldura comum
Chão "strip" 72 px (a mesa da tarefa + 4 mini avatares + botão "7 need you (w)"), cabeçalho (Back [Esc], T-id, título, chip de estágio, custo, chip de check, chip de branch `urus/T-12`, Park, Discard task), trilho "Stages" (Brief, Plan, Steps, Review, Learned com subtítulo cada, `railItems :92-106`), coluna de seções, barra de ações fixa (só em plan e review).
Variantes (`kindOf :70-78`), **8**:
- `ask` / entrevista (`task-interview-dark.png`): "Question 2 of 3", pergunta, 3 a 4 respostas com "Recommended" e teclas 1-4, "Plan so far" (lista numerada), campo livre + "Send answer", "Start now" + legenda + "Ask me more" (`:120-128`).
- `shaping`: "The brain is writing a plan" + linha viva; ou "The brain stopped without a plan" + Try again (`:154-160`).
- `plan` (`task-plan-dark.png`): "Plan from the brain" + chips "Read-only..." e "waiting 11 min", "In plain words", Risks, Assumptions, lista de passos com checkbox, "Passes when"+comando, "Add a check" com seletor; barra: Approve N steps [a], Discard plan [x], resumo de custo, "Add the missing check".
- `steps` (`task-running-dark.png`): resumo do Plan, seção Steps com "1 of 4", cada passo: ícone, nº, título, timer, custo, chip de status, chip de check, comando, agente, linha "now", Peek [p], Stop [s], texto de ajuda; Peek abre 5 blocos (Doing now, Files, Notes, Evidence, History); pedido de permissão inline (Allow once [y], Always [l], Deny [n]).
- `review` (`task-review-dark.png`): faixa de veredito, tira Tests / Reviewer / Not checked / Diff, tabela What changed / Why / Risk, achados com checkbox e "Not a problem", Diff (dobrável), Evidence (dobrável, comandos expansíveis); painel "check failed" (tentativas, "builder says, not proven", Try again, Stop, Edit the check); barra Accept [a] / Send back [s].
- Send back (`task-sendback-dark.png`): título, contador de achados, seletor de passo, textarea, 4 botões de motivo, texto de regra "1ª vez / 2ª vez começa do zero", interruptor "Add a line to CLAUDE.md" + campo + nota, Send back / Cancel.
- `conflict` (`task-conflict-dark.png`): lista de arquivos, 3 caminhos (Open in editor, "I fixed it, finish the merge", Abort merge), armar-e-confirmar.
- `done` (`task-merged-dark.png`): "T-8 is in main.", resumo, 3 chips, "Back to tasks", bloco "Learned from this task", "What shipped" (lista de arquivos). `parked`: uma frase.

### 1.6 Studio (`studio-dark.png`, `studio.ts`)
Chão grande + 6 cartões: Autonomy (2 opções + nota fixa), Reviewer (3 opções), Parallel tasks (1/2/3), Work (gasto, rodando, botão "7 things need you"), Detected checks (2 linhas + "Use on 8 steps"), Agents (lista de moldes com modelo, escopo, ferramentas) + "Changes apply at once".

### 1.7 Memory (`memory-dark.png`, `memory.ts`)
Mini chão, CLAUDE.md com numeração de linhas e marcação "Learned / From T-8 / Preview", "The loop in numbers", "Pending suggestions" com Add [a] / Drop [d].

### 1.8 Ask (`ask-dark.png`, `ask.ts`)
Mini chão, chat com o scout (só leitura), 4 perguntas-exemplo com tecla, campo + Send, "Make this a task [t]".

### 1.9 Overlays
Drawer "Needs you" (`tasks.ts:149-165`), diálogo Discard task (`states.ts:270`), diálogo Abort merge, toast, estados de erro/loading/skeleton/filtro vazio (`states.ts:302-322`).

## 2. Contagem de estágios, estados e cenários

| O que | Qtd | Onde |
|---|---|---|
| Estágios de tarefa | 7 (`shaping, ready, running, needs, review, done, parked`) | `tasks.ts:8` |
| Estágios na lista | 6 grupos (`needs` vira flag) | `parts.ts:28` |
| Colunas do kanban | 6 | `tasks.ts:17` |
| Chips de filtro | 8 (All + Needs you + 6) | `tasks.ts:178` |
| Estado salvo da tarefa | 4 (`shaping, open, merged, parked`) | `board.ts:53` |
| Status de passo | 8 (`inbox, ready, doing, needs, review, done, blocked, failed`) | `board.ts:10` |
| Rótulos de status de passo na tela | 8 distintos de "Doing/Working", "Proposed/Inbox"… (dois dicionários: `STATUS_LABEL` board.ts:12 e `ST_TEXT` task.ts:23) | duplicado |
| Tipos de "precisa de você" | 8 (`permission, plan, review, failure, conflict, mold, chat, question`); "question" e "chat" têm o mesmo rótulo "Question" | `tasks.ts:214`, `parts.ts:54` |
| Estados de check | 6 (`none, pending, running, passed, failed, partial`) | `sessions.ts:13,15` |
| Estados do avatar | 7 | `kit.ts:335` |
| Estados da mesa | 3 | `sessions.ts:124` |
| Modos de entrada | 3 | `board.ts:50` |
| Formas da tela de tarefa | 8 (+ send back como sub-estado) | `task.ts:70-78` |
| Etapas no trilho | 5 (Brief, Plan, Steps, Review, Learned) com 4 estados visuais (`done, cur, you, todo`) | `task.ts:91-106` |
| Telas/abas | 4 abas + first-run + loading + error | `index.ts:115-124` |
| Tamanhos do chão | 3 (band, mini, strip) | `floor.ts:11` |

**Cenários de kanban hoje: 6 colunas x flag "needs" x 6 estados de check x 8 tipos de need.** Uma tarefa em "Review" pode ser: revisão normal, revisão com falha de check, revisão com conflito, revisão com permissão pendente, revisão "Accept step" (parcial) ou "Accept and merge". Combinações visíveis com rótulos diferentes: mais de 15. O dono falou "cenários demais" (desejo 4): é isso.

Sobreposição concreta de estado (o mesmo fato em vários rótulos), exemplo T-9 em `tasks-dark.png`: grupo "Review", chip "Needs you", chip "Merge conflict" na parede, "Check passed", "waiting 26 min" na linha e na nota. Cinco palavras para "o merge deu conflito".

## 3. Julgamento com os olhos do dono

### Essencial (fica, talvez reescrito)
- Os 4 agentes fofos com estado (trabalhando / esperando / ocioso) e o halo laranja em quem espera você. É a única parte que dá vida e orientação.
- Uma lista única de "o que precisa de você" com UM botão principal.
- Entrevista curta com resposta recomendada + Start now (`task.ts:120-128`).
- Prova ("Passes when ..." em português, `passText`) e o veredito honesto do Review.
- Accept com 2 cliques para merge (irreversível) e Send back com nota.
- Custo/uso do plano em um lugar só.

### Ruído (o dono "não entende muita coisa")
- Texto de ajuda sobre ajuda: "Only you can merge. Nothing leaves its own copy.", "Stopping ends this try. You can retry the step after.", "Read-only, nothing changed yet", "Fresh context, read-only.", "Nothing changes until you approve the plan." (aparece em 4 telas).
- Tira de atalhos no rodapé (6 a 7 teclas), dica de tecla `kbd` em quase todo botão: o app Vim já tem a cultura, mas na tela de tarefa cada botão carrega ícone + texto + tecla.
- Medidor de gasto + headline "You spent $4.37 today" + custo em cada linha + custo em cada cartão + custo no passo + custo no chão: 5 lugares para dinheiro.
- Chips duplos por linha: estágio E check E needs E dots E fração.
- Trilho "Stages" com 5 itens, 3 sempre "After the steps / Nothing yet". Só serve na hora do plano.
- "Learned" como etapa do trilho e como seção. Alimenta o CLAUDE.md, valor real, mas não é etapa do trabalho do dono.
- Linha do brain/builder "Waiting for you: Wants to run git rm -r s…" truncada, sem ação.
- Painel de Peek com 5 blocos (Doing now, Files, Notes, Evidence, History) e Evidence aninhado duas vezes.
- Studio: Autonomy, Reviewer, Parallel são configuração de uma vez, estão num cartão no mesmo plano que "Work", que repete a headline e o botão da parede.
- Memory "The loop in numbers": 3 métricas de processo, só aparece com 3+ tarefas aceitas.
- First run: 2 botões para o mesmo gesto, 3 modos antes de setup, e o card "What Urus does" repete o chão.

### Duplicado (a mesma informação em mais de um lugar)
1. Needs: aba (badge 7) + chip "Needs you 7" + parede + grupo "4 need you" + chip na linha + botão "7 need you" no strip + headline + drawer "Needs you" + botão no Studio. **9 pontos de entrada para o mesmo conjunto.**
2. Lista x Board: dois layouts dos mesmos dados com chips e filtro iguais.
3. Chão: band (Tasks), mini (Memory/Ask), strip (Tarefa), grande (Studio). 4 apresentações do mesmo elenco; o desk "builder" aparece também como cartão em "Agents" no Studio.
4. Custo (ver acima) e tempo (timer no chão, na linha, no passo, no rodapé).
5. Rótulo de estado: `ST_TEXT` (task.ts:23) vs `STATUS_LABEL` (board.ts:12) vs `STAGE_LABEL` vs `STAGE_SUB` (tasks.ts:18) vs `BOARD_HINT` (tasks.ts:19) vs `NEED_LABEL`.
6. Modo Quick/Plan/Interview: aparece no compositor da tela (`:231`), no first-run (`states.ts:71`) e no intake (`intake.ts:67`). Três cópias do mesmo seletor, com 3 textos quase iguais (`MODES` duplicado em tasks.ts:20 e intake.ts:11).
7. Veredito e tira "Tests / Reviewer / Not checked / Diff" repetem o que o chip de check já disse na lista.

### O que falta (desejos 5, 6, 7)
- **Histórico de feito:** a única lista do "feito" é o grupo "Done" (1 linha) ou a tela `done` (nomes de arquivo). Não existe linha do tempo, nem "o que mudou na semana", nem agrupamento por feature. O CHANGELOG não é gerado.
- **Resultado visual:** sem screenshot, sem antes/depois, sem preview. O "What shipped" lista `src/auth/session.ts +53 -13`, que é linguagem de código. O dono quer ver o resultado do produto.
- **Funcionalidades em frase:** só `t.summary`, escrito pelo brain, em inglês técnico. Não há "o que o usuário passa a poder fazer".
- **Requisitos visíveis:** "Passes when" é por passo, dentro do plano, e some depois da aprovação (a tela running mostra só o comando).
- **Paralelismo/organização:** nenhuma visão de "quem trabalha em quê, em qual branch". O chão mostra mesas, não tarefas por feature. Branch aparece em chip pequeno no cabeçalho.

## 4. O que deve SAIR da interface

Cortar (nada disso é perda de função; é mover ou fundir):

1. **Board/kanban inteiro** (`boardHTML`, `cardHTML`, `moveBoard`, toggle List/Board, tecla `b`, `BOARD_ORDER`, `BOARD_HINT`, CSS). O escritório/sala substitui. Se precisar manter algo, mantém lista.
2. **Chips Ready, Shaping, Parked e Done como filtros** (de 8 para 3: Todos, Precisa de você, Feito). Ready/Shaping/Running viram uma única palavra "Trabalhando".
3. **Estágios 7 para 4 visíveis** (Trabalhando, Precisa de você, Pronto pra ver, Feito), como o prompt (seção 4, item 3). `ready`/`shaping`/`running` fundem; `parked` vira um filtro escondido ou some; `needs` já é flag.
4. **Tipos de need 8 para 4 verbos**: Responder (question/chat/permission), Aprovar plano (plan), Ver (review/failure), Resolver conflito (conflict). `mold` sai da parede (é do Studio).
5. **Parede "Needs you" como bloco fixo da lista**: fica só o drawer/painel (ou a própria sala), uma notificação, não três. Remove `WALL_NOTES`, "+N more", headline com "7 things need you".
6. **Headline** "7 things need you. 2 tasks are running. You spent…": fica um número só ou nada.
7. **Linha "loop numbers"** (`tasks.ts:172`) e cartão "The loop in numbers" da Memory: métrica de processo, o dono não pediu.
8. **Aviso "4 tasks wait for review"** (`tasks.ts:271`): vira dica na própria entrada da sala, não faixa fixa.
9. **Trilho "Stages" de 5 itens** na tarefa: no máximo 3 pontos (Plano, Trabalho, Pronto). Brief e Learned saem do trilho.
10. **Rodapé de atalhos** (`HINTS`, `TASK_HINTS`): fica no "?" Shortcuts que já existe. Tira kbd de todo botão exceto o primário.
11. **Textos de reforço de segurança repetidos** (ver ruído); manter 1 por tela, no ponto de risco (merge, discard).
12. **Chip de custo em linha, cartão e passo**: custo só por feature/sala e no total.
13. **Peek de 5 blocos**: reduz para "o que está fazendo agora" + arquivos; History/Notes/Evidence vão para um único "Detalhes" dobrável.
14. **Mini chão (Memory, Ask) e strip (Tarefa) como 3 tamanhos**: um só chão (o escritório), os outros viram o mesmo componente reduzido ou somem.
15. **Seletor Quick/Plan/Interview** no compositor da tela e no first-run: vira um só lugar (o intake), e o modo padrão vem da própria tarefa (curta = sem pergunta, desejo 2).
16. **Dois dicionários de status** (`ST_TEXT` e `STATUS_LABEL`) e `STAGE_SUB`/`BOARD_HINT`: uma tabela só.
17. **Studio**: Autonomy, Reviewer, Parallel vão para configurações do projeto (abrir uma vez); sobra no Studio o elenco/times.
18. **First run**: 1 botão, 1 frase, sem "What Urus does".

Tamanho do arquivo importante: `task.ts` tem 660 linhas e concentra 8 formas; a limpeza acima derruba em torno de 1/3 (board, trilho, Peek, strip).

## 5. O que o dono ama e deve ficar (não mexer sem alternativa melhor)

- **Os 4 personagens** (`kit.ts:355 av()`, sprites: brain roxo com antena, builder capacete azul, reviewer verde de óculos, scout coelho rosa), com estados e post-its de passos (`floor.ts:24`). Já é a vibe de pixel/mesa que ele quer estender para sala por feature (desejos 1, 12).
- **A entrevista** (`task.ts:120-128`, `intake` modo Interview): pergunta com resposta já escolhida ("Recommended"), teclas 1-4, "Plan so far", campo livre, "Start now" e "Ask me more". Manter o formato. Mudar só o teto: máx. 3 perguntas e só para feature, pequena sem pergunta (desejo 2).
- **Halo laranja em quem espera você**: orientação sem texto.
- **Aprovar plano lendo antes** (`seenPlans`, `tasks.ts:26`) e **merge em 2 cliques**: segurança, não ruído.
- **"Passes when ..." em português** (`passText`, `task.ts:144`): é a metodologia não chata em miniatura; levar para a sala como requisito visível.
- **Bolinhas de progresso** `●●○○` (`parts.ts:47`): leitura rápida e fofa.
- **Dark/light** funcionando e tipografia atual (cumprem "bonita e mostra a intenção").

## 6. Notas para o desenho novo (insumo, não decisão)

- Cada "tela" de hoje vira um ponto de uma hierarquia só: andar (todas as salas) > sala (feature = branch) > mesa > log/diff/Review/Vitrine. As 4 abas de hoje (Tasks, Studio, Memory, Ask) podem virar: Escritório, Vitrine, Equipe (Studio+Memory), Perguntar (Ask).
- O único lugar de "o que precisa de mim" deve ser sinal na própria sala (halo + balão) mais um contador, sem parede.
- A Vitrine tem de existir como destino único do "feito": linha da feature em frase simples, estado, antes/depois, changelog.
- Contagem alvo: estágios visíveis 4; filtros 3; formas da tela de tarefa de 8 para 4 (Perguntando, Plano, Trabalhando, Pronto pra ver) + Conflito como alerta; tipos de need 4.
