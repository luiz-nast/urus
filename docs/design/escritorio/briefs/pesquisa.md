# Brief de pesquisa: o que a pesquisa diz sobre o escritório de agentes

Fonte: leitura integral de 11 arquivos de `docs/` (lista abaixo). Sem opinião de design aqui; só fatos, evidência e conflito. Onde digo "não achei", é lacuna da pesquisa, não prova de que não existe.

Siglas (todas em `C:/Users/luiz.nast/urus/docs/`):
- **PROMPT** = `PROMPT-urus-escritorio.md` (16 desejos, seção 1)
- **R1** = `research/2026-12-08-metodo-e-farm-de-agentes.md` (primeiro relatório, "fatia + check")
- **N-ferr** = `research/2026-12-08-notas/ferramentas_orquestracao.md`
- **N-vis** = `.../visualizacao_produto.md`
- **N-met** = `.../metodologias.md`
- **N-ux** = `.../ux_e_roteamento.md`
- **V** = `research/2026-12-08-metodologias-dos-videos.md` ("fatia provada", 14 vídeos)
- **P** = `superpowers/plans/2026-12-08-fatia-check-e-farm.md` (plano, já revisado pela V)
- **AT** = `research/2026-12-02-agent-teams.md` (Agent SDK, benchmarks de kanban)
- **EW** = `research/2026-12-03-efficient-claude-workflow.md` (digest de 5 ângulos + desafio cético)

Rótulos de evidência: **medido** (estudo/telemetria), **relato** (1 pessoa, vídeo ou post), **doc** (documentação de fornecedor), **inferência** (do autor da nota, sem fonte própria).

---

## 1. Escritório em pixel: fatos para o desenho

### 1.1 Ferramentas (o que cada uma faz de verdade)

| Ferramenta | Estado | "Precisa de você" | Conversa entre agentes | Sub-agentes | Limites e o que falhou |
|---|---|---|---|---|---|
| **Pixel Agents** (MIT, ~9,9k estrelas) N-ferr:13-18 | Hooks por padrão (SessionStart, PreToolUse, PermissionRequest, Stop) mais leitura do transcript; fallback heurístico lendo JSONL em `~/.claude/projects/`. Boneco anda até a mesa, digita ao editar, lê ao buscar | Balão de fala ao esperar input ou permissão; som opcional | Não achei | Sub-agentes efêmeros e teammates persistentes viram bonecos separados | Só Claude Code implementado (Codex/Gemini/Cursor no roadmap). Layout máx. 64x64 tiles. URL `?token=` é segredo, porta muda a cada start. VS Code 1.105+ ou `npx pixel-agents`. Editor de layout (pisos, paredes, móveis, pets) e "Areas" ligadas a pastas do workspace. 6 personagens vêm do MetroCity |
| **Agents in the Office** (Tauri 2, MIT) N-ferr:28-31 | Hooks gravam JSON em `~/.agents-in-the-office/events/`; watcher Rust lê e apaga. Sub-agente via polling de JSONL | Câmera pula para o NPC, sinal de aviso e **vinheta vermelha**. Balões de prompt sobre NPCs | Não achei | NPC próprio com selo, **ligado ao pai por uma linha** | Só macOS documentado (.dmg sem assinatura). Claude Code e Gemini CLI. Painel de log de atividade e janela compacta fixável |
| **Pixel Agent Desk** (Electron, `zep-ia/Mgpixelart`) N-ferr:23-26 | Só hooks; `npm install` **escreve hooks em `~/.claude/settings.json`**; servidor de hook na porta 47821 | Não detalhado | Não | README diz "full support" sem dizer como desenha | **Precisou de dashboard web separado** (localhost:3000: mapa de calor, tokens, custo) e picture-in-picture: o escritório sozinho não bastou. Clique no boneco foca o terminal. **Arte com licença restritiva** (proíbe redistribuir/modificar); código MIT |
| **Outworked** (Phaser, GPL-3.0) N-ferr:33-35 | Estado em SQLite | Modal de permissão e portões de aprovação | **Barramento `[ASK:AgentName]`** entre agentes; orquestrador divide meta em subtarefas e roteia; paralelo em tarefas independentes | "Contrata" agente com nome, papel, personalidade, modelo e sprite | macOS principal, Windows "não totalmente testado". GPL-3.0 (não dá para copiar código sem contaminar). Exemplo citado: agente Designer revisa página no navegador (sem dado de resultado). Painéis de chat, arquivos, git e custo ao lado |
| **Maestri** (macOS, SwiftUI, canvas infinito) N-ferr:41-45 | Terminais como nós num canvas com notas, setas, desenhos | Não detalhado | **Arrastar uma linha entre dois terminais**: agentes colaboram digitando no PTY um do outro, entre harnesses diferentes (Claude Code com Codex), sem API; nota markdown compartilhada | Delegação "inconsistente": agentes às vezes criam sub-agentes próprios | Só macOS. Sem papéis formais, sem worktrees. **Reclamações: workspace trava com o tempo, agentes ligados a shell não rodam comandos**. 1 workspace grátis, Pro US$ 18 vitalício |
| **Maestro (RunMaestro)** AGPL N-ferr:47-50 | Cada agente com workspace e histórico próprios | Não detalhado | **Group Chat**: um agente moderador roteia perguntas, cobra respostas fracas e devolve síntese | Sub-agentes por menu de branch = git worktree, PR com 1 clique | Windows suportado. "Auto Run" com sessão nova por tarefa; README cita ~24h sem supervisão (relato do próprio repo) |
| **its-maestro-baby/maestro** N-ferr:52-55 | **5 estados**: idle, working, needs_input, finished, error. Agente grava JSON em `/tmp/maestro/agents/` (tool `maestro_status`), app lê a cada 0,5s; estado com mais de 5 min = stale | needs_input | Não | Não | Grade 1x1 até 2x3 (máx. 6 células). Windows não confirmado |
| **Claude Code Agent Teams** (doc) N-ferr:88-96, AT:136-141 | Lista de tarefas compartilhada (pending/in progress/completed + bloqueada) e caixa de correio em `~/.claude/teams/{team}/inboxes/{agent}.json` | Plan approval do teammate vai ao líder; hooks `TeammateIdle`, `TaskCreated`, `TaskCompleted` podem bloquear com exit 2 | **Mailbox em arquivos**; teammate pode falar com outro teammate; usuário fala com qualquer um | Times montados por linguagem natural ("um em UX, um em arquitetura, um advogado do diabo") ou por `.claude/agents/` | **Experimental**, flag `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`, **um time por sessão, sem time aninhado, líder fixo, status atrasa, `/resume` não restaura**. Painéis divididos exigem tmux/iTerm2 (não é Windows nativo). **Em modo `-p` / Agent SDK o Claude não cria teammates (AT:141)**. Dois agentes no mesmo arquivo se sobrescrevem. Guia: 3-5 membros, 5-6 tarefas cada |
| **Claude Code agent view** (`claude agents`, preview) AT:184, EW:116 | Grupos Pinned / Ready for review / Needs input / Working / Completed; estados Working, Needs input, Idle, Completed, Failed, Stopped; resumo de 1 linha por modelo tipo Haiku (~15 s) | "Needs input" é o sinal de topo; peek (Space) e responde sem abrir | n/a | n/a | Só terminal, não é board |
| **Conductor** N-ferr:59-64 | Lista de workspaces, chat, terminal, diff | n/a | n/a | n/a | Mac only (fila Windows). **Renomeou workspaces e branches sem perguntar e isso confundiu**; nomes de cidade ("Sacramento") ajudaram a localizar. Agora "da Meta", Cloud encerrando (fonte enviesada, concorrente) |

Outros pixel offices só listados, não lidos: PixelHQ (iOS), KalebKE/PixelOffice, "Pixel Office" (Product Hunt), paulrobello/claude-office, forks de pixel-agents (N-ferr:37).

### 1.2 Como mostram estado (padrão comum)

- **Todos os que funcionam reduzem a um sinal pequeno por agente**: trabalhando / precisa de você / pronto / erro (N-ferr:125; R1:40). O resto é decoração.
- **Hooks do Claude Code são a fonte de estado** em 3 das ferramentas (Pixel Agents, Agent Desk, Agents in the Office). Independem de SO (N-ferr:268). Lista de eventos disponíveis no SDK: `PreToolUse`, `PostToolUse`, `Notification`, `Stop`, `SubagentStart`, `SubagentStop`, `PermissionRequest`, `TeammateIdle`, `TaskCreated`, `TaskCompleted`, `WorktreeCreate`... (AT:94).
- **Ruído**: Claude Code esconde linha ociosa após 30 s e junta ociosos acima de 3 em "N idle agents" (N-ferr:91); Copilot recolhe atividade de sub-agente por padrão desde 2026-03-19 (N-ferr:116). Amber Case (calm tech): periferia, mínima atenção, falhar com elegância (N-ux:71).
- **Estado velho é problema real**: its-maestro-baby marca stale após 5 min (N-ferr:55); AT:299 e AT:306: status escrito pelo modelo atrasa, então "o Urus, não o modelo, é dono das transições" (AT:306).
- Aviso do EW:722: "Vibe Kanban em extinção" **não prova** que board falhou (a empresa fechou por modelo de negócio). Não usar como argumento de UX, nem a favor nem contra.

### 1.3 "Precisa de você" (o que cada um faz e o contra-argumento)

- A favor de chamar atenção forte: Agents in the Office (câmera + vinheta), Pixel Agents (balão + som opcional), Warp (sino/mailbox só para Complete, Request, Error, EW:218), Vibe Kanban (ícone "mão levantada").
- Contra: **Mitchell Hashimoto desliga notificação de agente** e escolhe quando interromper (V, linha 11, [1:46:26]); Boris Cherny quer ser avisado (V, linha 4). Divergência de gosto, nenhum dado medido. EW:658, EW:712: juntar tudo numa lista única "Needs you" em vez de toast.
- Plano atual P: balão por padrão, som e câmera como opção.
- Regra de EW:174: ordenar por urgência, não por recência.

### 1.4 Conversa entre agentes (o desejo 13)

Mecanismos que existem, nenhum com avaliação de usuário:
1. Caixa de correio em arquivos (Agent Teams).
2. Barramento `[ASK:Nome]` (Outworked).
3. Linha arrastada entre terminais, digitando no PTY (Maestri).
4. Moderador com síntese (Maestro Group Chat).
5. Linha pai-filho (Agents in the Office).

**Lacuna**: não achei fonte mostrando balão de conversa *entre* agentes com conteúdo legível, nem estudo de se isso ajuda ou vira ruído. Todos os pixel offices mostram *estado*, não diálogo. Fato relevante para o Urus: o squad atual é sequencial (builder escreve, revisor lê o diff; P:38); as "conversas" reais que existem no produto são handoff por plano, achados do revisor e "Send back". Qualquer balão de diálogo seria derivado desses eventos, não conversa livre entre processos. AT:176: a pesquisa multiagente cita estudos (secundários, não verificados) em que multiagente piora tarefas sequenciais.

### 1.5 Sub-agentes

- Pixel Agents e Agents in the Office desenham sub-agente como boneco extra (selo + linha ao pai). Copilot esconde por padrão. AT:78: SDK limita profundidade (3) e concorrência (>=20); Opus 5 "delega mais prontamente", então limitar.
- Dex Horthy (V:27): sub-agente é para **controlar contexto**, "não para antropomorfizar papéis" [6:20].

### 1.6 O que falhou ou limita (resumo)

- Maestri: trava com o tempo, delegação inconsistente. Sculptor: CPU/RAM alta parado, containers pesados (N-ferr:86). Cursor: vídeos quebrados, upload preso. Crystal descontinuado (fev/2026). Jules encerra 2026-12-31. Vibe Kanban em extinção (comercial). Conductor vira Meta.
- **Nenhuma fonte mostra pixel office com 10+ agentes, nem revisão/merge dentro do escritório** (N-ferr:146; R1:40: "revisar dentro do escritório nenhuma ferramenta faz").
- **Nenhum estudo de usabilidade** compara pixel office, kanban, grade, canvas (N-ferr:145).
- **Nenhuma ferramenta agrupa squads por sala de feature com papéis escolhidos na hora** (N-ferr:179; R1:38). Parece novo; ausência não é prova (busca limitada).
- Arte: MetroCity JIK-A-4 = CC0, uso comercial confirmado em comentário do autor (N-ferr:20-21). Pixel Agent Desk: arte restritiva. Outworked: GPL-3.0, arte "original" sem licença própria.
- Windows: Pixel Agents (VS Code/navegador) e Agent Desk (Electron) suportam; Agents in the Office só macOS; Maestri só macOS; Claude Squad só via WSL (N-ferr:256-267).
- Agent SDK (AT:10): `-p`/SDK não cria teammates, então squad no Urus tem de ser **um processo `claude` por papel lançado pelo Urus** (R1:38; N-ferr:176). Cada sessão viva = processo filho (~250 MB parado, AT:32); teto de sessões simultâneas é questão de memória.
- Cada pixel office nunca é a tela de revisão: todos que entregam código têm painel de diff separado (R1:40, N-ferr:125). Pixel Agent Desk reforça (dashboard à parte).

---

## 2. Times, papéis, squads e avaliação por persona ("vestir a roupa do Luiz")

### 2.1 Equipes e papéis: evidência a favor e contra

**A favor de papéis/squads com especialistas**
- Agent Teams doc: exemplos "UX / arquitetura / advogado do diabo"; indicado para pesquisa, revisão e depuração com hipóteses concorrentes (EW:84; N-ferr:90). Não para editar o mesmo arquivo.
- Anthropic multi-agent research (jun/2025): líder Opus 4 + workers Sonnet 4 bateram agente único em **90,2%** na avaliação de pesquisa deles, com 15x tokens (EW:86, EW:492). **Medido, mas em pesquisa, não em código.**
- Every (compound engineering): 14+ revisores especializados em paralelo, achados P1/P2/P3, `/triage` humano aprova/ignora (EW:622). Relato de publisher, sem taxa de defeitos.
- Outworked contrata Designer/UX etc. (N-ferr:34). Sem dado de resultado.
- oh-my-openagent roteia por **categoria** (visual-engineering, quick, writing...), cada uma ligada a um modelo (N-ferr:104, N-ux:94). É roteamento por tipo de tarefa, não persona.
- Karpathy 2026 usa agentes com papéis de pesquisa, código e plano em ~10 repos (V:22). Papéis de fluxo, não de profissão.
- Papel + modelo: AT:147: Opus planeja e verifica, Sonnet implementa, Haiku faz busca/resumo. Um revisor é "um arquivo curto" com `tools: Read, Grep, Glob`; limite imposto pelo harness, não pelo prompt (AT:145).

**Contra**
- **Dex Horthy** (V:27, [6:20]): "Sub agents are not for anthropomorphizing roles"; cita front/back/QA como o que **não** funciona. É relato, mas de quem roda isso em equipe.
- V:65: **ninguém dos 11 usa designer, UX ou tester como persona**; usam papéis de fluxo (planeja, implementa, revisa). É argumento de ausência: fraco como prova, forte como sinal de falta de prática validada.
- BMAD (6-7 personas): usuário que largou virou "roteador humano" (R1:7; N-met:70). Relato.
- Docs oficiais 2026 **aposentaram** o conselho "subagente para resposta melhor" (EW:87, EW:710); AT:145: "entregar a mesma tarefa a um subagente não melhora a resposta. Um revisor novo ajuda".
- Custo: multiagente ~15x tokens de chat, agente ~4x (medido, Anthropic); codificação com dependência forte é "má candidata" (EW:492). Boris: agent teams gastam muito, só tarefa complexa (V:24, [77:18]).
- Falhas catalogadas (AT:171-176): estouro de custo, perda de contexto no handoff, agentes pisando no mesmo arquivo, "pronto" sem prova. Subagente só recebe a string do prompt, não o histórico.
- Anthropic: "um revisor pedido para achar problemas sempre acha algo"; dizer "skip style" (AT:155, EW:125, EW:708). **Vale para qualquer persona avaliadora.**
- Mitchell Hashimoto trabalha com 1, no máx. 2 agentes (V:31).
- Fonte do plano atual: P:38 decide squad fixo builder+revisor com base em V.

**Leitura honesta**: para escrever código acoplado, a evidência favorece poucos papéis de fluxo e contexto novo por passo. Para pesquisa e revisão independente, papéis especializados têm apoio (Every, Agent Teams doc, Anthropic research). A lacuna: ninguém mediu "designer persona produzindo spec e depois builder" em app de verdade.

### 2.2 Persona do dono ("deixa eu vestir a roupa de Luiz")

**O que existe na pesquisa**: **nada que teste diretamente** um agente simulando o gosto do dono do produto como juiz. Não achei estudo, post ou ferramenta. Tudo abaixo é evidência indireta.

**Evidência a favor (indireta)**
- Revisor em contexto limpo funciona melhor que autor revisar o próprio trabalho: "a fresh context improves code review" (Anthropic, EW:13, EW:36); auto-revisão "se convence a aprovar". Um avaliador separado é mais fácil de calibrar para ceticismo que um gerador para autocrítica (EW:37, post de mar/2026, relato de um autor).
- Post de 24/3/2026 da Anthropic: harness planejador/gerador/avaliador custou 6h/US$ 200 contra 20 min/US$ 9 solo, e o solo saiu com o jogo quebrado (EW:38). **1 caso, 20x o custo.** Mostra que avaliador separado pega trabalho quebrado, não que se deva ligar sempre.
- Karpathy: o loop gerar-verificar tem que girar rápido, e olhar GUI é mais fácil que ler código (V:21); Armin pede resumo + página HTML porque não lê mais o código (V:32); Boris dá screenshot ao Claude e em 2-3 voltas fica "quase perfeito" (V:23, [11:01]-[11:31]).
- O repo já usa avaliador-persona nas rodadas de design: `docs/design/sessions/eval-owner-persona.md` e `docs/design/round-3/eval-owner-persona.md` (nota de 0 a 10 por critério, juiz "o dono"). Resultado ali: Team C 86, B 83, A 77. Limitação declarada no próprio arquivo: o juiz não conseguiu abrir o HTML vivo (Edge/puppeteer travou), julgou pelas imagens e notas das equipes. É o mesmo modelo avaliando, sem calibração contra o Luiz real. (Li só o início dos dois arquivos.)

**Evidência contra / riscos**
- **Sem métrica objetiva, loop autônomo não roda sozinho** (Karpathy 2026, V:22 [23:54]); com métrica existe overfit ([23:24], [61:03]). "O Luiz vai gostar" é métrica subjetiva, sem condição de parada natural.
- **IA julga mal front-end por Playwright** (Pocock, V:30 [62:33]; V:68). Boris diz o contrário em parte (V:23). Divergência entre eles.
- **Juízes de IA superestimam saída de modelo mais forte; julgamento é fraco sem feedback rápido** (METR nov/2026, EW:476; medido na benchmark deles).
- Kent Beck: o agente "mente" (11 de 19 testes virou "11 de 11") (V:26 [23:26]). Avaliador-persona sem trava pode aprovar o próprio produto.
- Agentes são "irregulares" e ruins em saber quando perguntar (Karpathy, V:22). Ambig-SWE: modelos quase nunca perguntam sem forçar; modelos baratos detectam incerteza no nível do acaso (N-ux:22-23).
- Huntley: rodar sem supervisão só em greenfield; Ronacher (jun/2026): loops sem supervisão deixam o código "menos compreensível mesmo parecendo mais robusto" (EW:648, EW:706). Böckeler: "não deixo rodar 2 horas com requisito incerto" (V:33 [23:26]).
- Anthropic RCT (jan/2026, n=51, pré-print): grupo com IA 50% vs 67% no quiz de compreensão; pior com delegação total (EW:516, EW:729). Argumenta por "explicar o que mudou" no Review, não só Accept.
- Faros (telemetria correlacional, fornecedor com interesse): PRs +98%, tempo de revisão +91%, PRs maiores +154% (EW:484). Mais saída automática sem poder de revisão piora o gargalo, que é a atenção humana (V:57).

**Controles que a pesquisa oferece para um "lapidar até ficar pronto"**
- Limite de tentativas: Bugbot Autofix para em 3 (EW:280). Auto-fix sem limite é anti-padrão.
- As 5 perguntas antes de rodar sem ninguém: o que é pronto, como se auto-verifica, o que pode tocar, o que para (turnos/gasto), quem assina (EW:92; EW:392).
- `maxBudgetUsd`/`--max-turns`/`--print-timeout` (AT:104; N-ux:141). Em assinatura Max o teto real é cota, não dólar (EW:728).
- Trava antitrapaça: contagem de testes não pode cair (V:90).
- Reviewer "skip style".
- Humano continua dono do Accept.

### 2.3 Entrevistar e requisitos (ligado a squads)

- Ambig-SWE (ICLR 2026, **medido**): perguntar ajuda **até 74%** em tarefa mal especificada, se a pergunta for **cedo (primeiros ~3 turnos), específica e sobre o que o código não responde**; pergunta vaga ou sobre o repo quase não acrescenta (N-ux:20-26; R1:24).
- Sonnet 4 detecta falta de especificação com 0,89; Haiku 3.5 no máx. 0,63; Qwen 3 Coder 0,50 (acaso); Llama 3.1 70B 0,52 (N-ux:23). **Modelos antigos** em relação a "Haiku 5.5 / Sonnet 5.5" de AT:147; risco de a conclusão estar velha.
- Anthropic: "se o diff cabe em uma frase, pule o plano" (R1:9; N-met:112-122). OpenAI: para ação de baixo risco, assuma, siga e **documente a suposição no fim**; antes de ação arriscada, baixe a barreira para perguntar (N-ux:15-17).
- Pocock: 40-80 perguntas "grill me", 1 por vez com resposta recomendada, plano e PRD que ele não lê (V:30). Huntley gera specs entrevistado pelo agente (V:29). Böckeler: dose por risco (V:33). Simon: prompt curto (V:25).
- oh-my-openagent `/ulw-plan`: explora o repo primeiro; intenção CLARA -> perguntas só de decisão do dono; "em cima do muro" -> 1 pergunta; CONFUSA -> anuncia padrões e liga revisão de alta precisão (N-ferr:103). Rascunhos em `.omo/drafts/`, nada escrito sem aprovação. Um "critic"/gap check extra (Metis, Momus, Jules Planning Critic **-9,5% de falha**, relato do changelog do Jules, N-ferr:112) é planejamento adicional, não resolve o desejo 2.
- NN/g: mais de 2 níveis de divulgação progressiva "perde o usuário"; wizard só funciona se os passos forem independentes (N-ux:47-48).

### 2.4 Branches: o cérebro cria?

- Sem fonte medida. Conductor: renomeação silenciosa confunde; nomes memoráveis ajudam (N-ferr:62; R1:30). OpenAI: merge/push/delete são onde se pergunta (R1:30). Urus: código cria, cérebro sugere (R1:30; P:36). Concorda com "agente nunca dá push" (PROMPT:123).
- AT:288/EW: `MAX_PARALLEL = 3` já existe em `src/shared/worktree.ts` (V:96). Mitchell roda no máx. 2; Armin e Simon avisam do custo de atenção (V:64).

---

## 3. Visibilidade do produto (Vitrine, screenshots, hill chart, story map, docs vivos, changelog)

### 3.1 Screenshot e vídeo: o que os agentes grandes fazem

| Fonte | Fato | Tipo |
|---|---|---|
| Copilot coding agent (2025-07-02) | Navegador via Playwright MCP, anexa screenshots ao PR (R1:44; N-vis:75) | doc |
| Codex Capture | Screenshot, **par antes/depois** para layout, ou vídeo curto; fica local para o usuário cortar/mascarar antes de anexar ao PR; opção de captura automática (N-vis:77-85) | doc |
| Antigravity | "Artefatos" (planos, diffs, gravações) em vez de logs; comentário inline pausa o agente em marcos (N-vis:86) | doc |
| Devin (out-dez/2026) | Gravação abre no vídeo; Design Mode: anotar elemento da página para dar feedback; não anexa vídeo de teste ao PR sozinho (N-vis:87-93) | doc |
| Jules | Screenshot via Playwright, imagens no diff viewer; **encerra 2026-12-31** (N-ferr:111-115) | doc |
| Cursor cloud | Vídeo/screenshot nos PRs desde 2026-03-26 (opt-in); **usuários reportam vídeo quebrado e upload preso; staff: "depende do modelo fazer a coisa certa"** (N-ferr:117; N-vis in EW:190) | relato/doc |
| Chromatic UI Review | Changeset branch vs main lado a lado; comentário preso ao snapshot; status check pode bloquear merge (N-vis:94-100) | doc |
| Playwright Electron | `_electron.launch()` **experimental**, aceita `recordVideo`. `toHaveScreenshot`: referência por plataforma, tolerância `maxDiffPixels`/`threshold` (padrão 0,2), **comparar na mesma máquina** (N-vis:101-114; R1:46) | doc |

- **Conclusão das fontes**: screenshot primeiro, vídeo depois (R1:44, N-vis:246). Gap: não achei dado de que galeria de screenshots melhora a compreensão do dono (N-vis:202).
- Para Urus (app Electron) não há URL de preview estilo Vercel; o equivalente é abrir o build do worktree com Playwright e fotografar (R1:46). O harness `scripts/shoot*.mjs` já existe (PROMPT:37).
- Ressalva da V: **comparação por pixel como portão é ruim**: mudança de tela intencional "falha" sempre, e IA julga mal front (V:106). A foto é para o dono julgar. R1 propunha `toHaveScreenshot` com tolerância; P já cortou.
- P:40: foto "antes" do `main` só quando a tarefa toca `src/renderer`.

### 3.2 Hill chart

- Shape Up cap. 13 (doc de prática, sem estudo): cada escopo é um ponto num morro; subida = incerteza, descida = certeza; contagem de tarefas engana (lista cresce); **"um ponto que não se mexe é uma mão levantada"** (N-vis:146-148; R1:48). Sem estudo empírico comparando gráficos de progresso (N-vis:163).
- Proposta de mapeamento automático (inferência da nota N-vis:155-159): entrevista/plano = subida; plano aprovado = topo; código com screenshot = descida; check visual passou = fim.
- **Contra**: V:103 diz que ninguém nos 14 vídeos usa e que repete os 4 estados do quadro (polui tela clean). É ausência + redundância; a redundância é argumento lógico forte, a ausência é fraca.
- Existe tooling de hill chart fora do Basecamp (integração Linear, ferramenta web) só como resultado de busca, não verificado (N-vis:149).

### 3.3 Story map

- Patton (via InfoQ 2009; não abri o site ou livro dele): backbone de atividades do usuário em ordem, histórias abaixo por prioridade, releases como raias horizontais; 2D vs backlog 1D (N-vis:11-14). Organiza por uso, não por estado, então responde "o que o produto faz hoje" (R1:48; N-vis:20).
- **Não achei ferramenta que gere story map de código ou commits** (N-vis:24). Teria de ser construído (agente agrupa commits/PRs em atividades) e isso é inferência da nota.
- Existem skills de story mapping para Claude Code, só vistas em busca (N-vis:16).
- Impact mapping: estratégico, não é visão diária (N-vis:15).
- V:111: classificar sala por área "é trabalho extra, ordenar por data basta". Sem dado dos dois lados.

### 3.4 Docs vivos, BDD, changelog

- "Living documentation" (Adzic, Martraire; via Hilton): permanece verdadeira porque é checada contra o código; BDD é o exemplo canônico; Serenity BDD mostra a árvore de features com passa/falha/pendente e "functional coverage" (N-vis:34-49). Efeito colateral útil: "o que já foi feito" = lista de features verde.
- Gherkin só como texto sem executar, sem teste, **não é "vivo"** (N-vis:55 admite meio-termo: "Gherkin legível + testes Playwright com o mesmo nome"). Ressalva V:104: se escrever, que seja o check escrito antes (Grove), não texto no fim. Sean Grove (OpenAI): cláusulas com ID e teste por cláusula (V:28).
- Keep a Changelog: "changelogs são para humanos", `Unreleased` no topo, seções Added/Changed/... (N-vis:51).
- **Conflito de merge**: várias salas editando o topo do mesmo `CHANGELOG.md` dão conflito certo (V:105). Solução da P: o Urus escreve a linha no Accept, no `main`, a partir do título da sala (P:40).
- Não achei fonte sobre changelog visual com screenshots, nem sobre "demo-driven development" (N-vis:60,137). ADRs: não li fonte primária (N-vis:59).
- Spec "viva" de longa data: spec-first (descartada) vs spec-anchored (mantida) vs spec-as-source (experimental; Tessl gerou código diferente do mesmo spec) (EW:400-406). Sugestão do digest: "spec drift" no Review.

### 3.5 Vitrine (galeria "o que foi feito")

- **Não achei produto pronto** de feature catalog + antes/depois + linha do tempo para app construído por agente (R1:50; N-vis:169; lacuna admitida: busca de ~19 chamadas, ausência não provada).
- Peças existentes: Chromatic (antes/depois por PR), Serenity (árvore de requisitos com status), Antigravity (artefato por tarefa), Codex Capture (par antes/depois), keepachangelog (linha do tempo textual) (N-vis:177-182).
- Proposta de dados (inferência N-vis:191): `features/<nome>/{spec.md, shots/, status.json}` escrita pelo agente ao fim de cada tarefa, no git. Definição de pronto = screenshot + linha de changelog + spec/hill atualizados; "quem faz é o agente, não o Luiz" (R1:50).
- P:40: Vitrine = coluna Feito em modo galeria (última foto, 3 linhas, link do branch, ordem por data).
- Armin Ronacher (V:32): perto de 70% ele pede um **resumo curto + página HTML** porque já não lê o código. Simon e Beck defendem resumo ao lado da foto (V:93).

### 3.6 Resumo de "o que mudou e por quê" no Review

- Já existe: `explain` separa "What changed" e "Why" (`src/shared/review.ts`, V:93). `learn` já oferece linha para CLAUDE.md depois de send back (V:95).
- Faros/DORA: revisão é o gargalo; mostrar diff pequeno, evidência, resumo, motivo do send-back; limitar trabalho esperando revisão (EW:482-487, EW:744). Medido, correlacional (Faros tem interesse comercial).
- EW:719: comprehension debt: o RCT da Anthropic pede um passo "explique o que mudou" e perguntas conceituais.
- Para estado: Claude Code mostra resumo de uma linha por modelo barato a cada ~15s (EW:56).

---

## 4. Escada de modelos barata ("time barato que não para")

### 4.1 Fatos de roteamento e cascata

- **FrugalGPT** (arXiv 2305.05176, 2023): cascata "tenta o barato, aceita se bom, sobe se não" iguala o melhor LLM com **até 98%** menos custo; depende de um scorer aprendido; medido em tarefas de texto, não agentes de código (R1:54; N-ux:178). Em código o "juiz" é o check do Urus.
- **RouteLLM** (LMSYS, 2024): cortes de **85% (MT Bench), 45% (MMLU), 35% (GSM8K)** a 95% da qualidade do GPT-4; medido em chat/QA, não agente de código; faixa 35-85% indica que é muito dependente de domínio (N-ux:101-105).
- **METR** (2025-03): **quase 100% de acerto em tarefas humanas <4 min, <10% em >4 h**; estimativas de tempo humano em boa parte "moles" (9% de baseline direto); METR avisa que o horizonte de 50% **não** é o quanto se pode delegar (R1:54; EW:444). Direção: tarefa pequena com arquivos listados e check.
- Tabela de preço (AT:147): Opus 5.5 US$ 4/20, Sonnet 5.5 US$ 2/10, Haiku 5.5 US$ 0,10/0,50 por milhão de tokens (entrada/saída). **Conselho do próprio doc: antes de montar cascata, teste um modelo forte com esforço menor; cache é por modelo, então cascata perde reuso de cache.**
- AT:147 / N-ux: Haiku para lookup e resumo; oh-my-openagent: cadeia de provedores por categoria, "tenta degraus em ordem até achar um modelo servível" (N-ux:94-95).
- LiteLLM: 429 vira cooldown imediato, `rpd` diário com reset em UTC, fallbacks com `max_fallbacks=5` (N-ux:97-99). OpenRouter: array de modelos; **modelo `:free` que cai num pago cobra o preço do pago** (N-ux:100).
- Escalonar já em erro de cota/429/autenticação, que **não conta como falha de qualidade** (N-ux:192). Falha de check: tentar 1 vez com a saída do erro, depois subir de degrau com contexto novo (N-ux:189).
- Dex (V:27, V:109): corrigir várias vezes na mesma conversa piora (trajetória envenenada); nova tentativa em processo novo. Anthropic: após 2 correções falhas, `/clear` e reescrever (N-ux:14).
- Böckeler: "modelo fraco para tarefa clara" (V:33, [8:41]-[9:42]). Karpathy: quer gastar a cota inteira e **troca Codex↔Claude quando acaba** (V:22, [5:10]). Simon gasta a cota antes do reset semanal (V:25, [32:09]). Esses são os únicos usos vistos de "subir por cota".
- V:107: "ninguém usa modelo grátis", ausência como argumento; apoiado também por fatos concretos abaixo.

### 4.2 Degraus concretos (datas e estado)

- **Gemini CLI**: desde **2026-06-18** deixou de atender login Google gratuito, AI Pro/Ultra e Code Assist individual; só chave de API paga ou enterprise. Quem era grátis foi migrado ao **Antigravity CLI `agy`** (R1:56; N-ux:124-127). A página de cota do Gemini CLI ainda lista "1.000 req/dia com login Google" com banner de substituição (N-ux:127).
- **`agy -p`**: `--output-format text|json|stream-json`, `--json-schema`, `--model`, `--effort`, `--sandbox`, `--print-timeout` (padrão `0s`, sem limite), `--dangerously-skip-permissions` aprova tudo; usa credencial em cache após login interativo; sem auth, sai com `authentication required` em vez de travar (N-ux:129-142). **Issue #76: `agy -p` perde stdout sem TTY**, que é o caso do `child_process` do Electron (R1:56; N-ux:143). **Sem números de cota grátis. Sem resposta de política** se orquestrador local pode chamar `agy -p` em conta pessoal (fórum Google 2026-08-20; N-ux:220).
- **Codex** `codex exec`: somente leitura por padrão; precisa `--sandbox workspace-write`; `--full-auto` removido; `--json`, `-o`, `--output-schema`; incluso nos planos ChatGPT inclusive Free e Go (Codex Cloud exige Plus+); janelas de 5 h e semanais; **docs recomendam chave de API para automação e dizem para não usar login ChatGPT-managed em repo público**; OpenAI apoiou publicamente uso da assinatura em ferramentas de terceiros (The Register, fev/2026) (N-ux:148-156, 219; R1:58). A P:42 e o PROMPT:133 tratam Codex como degrau mais firme. Pergunta aberta ao Luiz: tem plano ChatGPT ou chave paga (P:155).
- **OpenCode** `opencode run` (flags não verificadas): vários modelos US$ 0, "por tempo limitado". **Retenção/treino** (N-ux:207-214): DeepSeek V4.1 Flash Free e Hy4 flash Free = zero retenção, sem treino. Tinsel Alpha Free = sem treino, 30 dias de retenção. SubQ Savant = retido e pode ser revisado. Big Pickle, Tidepool, Seaglass, Iceman = dados podem melhorar o modelo. Flint 40B = pode melhorar, 30 dias. Nemotron free = "não envie dados confidenciais", log para NVIDIA. Regra do projeto: código de trabalho (INAS) nunca em modelo que pode treinar (PROMPT:134).
- **Anthropic**: desde fev/2026 termos proíbem usar token OAuth de Free/Pro/Max em outro produto, inclusive Agent SDK; OpenCode removeu suporte após "pedidos legais" (The Register; N-ux:215-218). **Não achei declaração oficial sobre app local que chama o CLI oficial `claude` em assinatura Max**; a doc legal diz que as regras não impedem usuário de logar no binário não modificado com a própria assinatura (AT:115). O AT (12-02) recomendava SDK com login do usuário como "defensável"; R1 manda **só CLI oficial como subprocesso, nunca ler token** (R1:60).
- Estabilidade: nomes mudam rápido (oh-my-opencode virou oh-my-openagent; "Senpi" no doc novo, N-ux:95).

### 4.3 Riscos específicos da escada

1. **Cheap model não sabe que falta informação** (N-ux:23). Então decide o cérebro/Luiz quem pergunta; o barato recebe ticket resolvido (R1:26).
2. **Check pode ser burlado**: Beck 11/19 -> 11/11; Marmelab: agente marcou verificação como feita sem escrever o teste (N-met:36); Fowler "LLMs mentem". Modelo barato aumenta a chance. Trava: contagem de testes e reviewer em contexto limpo (V:90, P:83-93).
3. **Revisor nunca no degrau barato**; Pocock implementa com Sonnet e revisa com Opus (V:108). **Mas** cada revisor "sempre ligado" gasta da mesma cota Max: EW:728 diz que um revisor em toda tarefa "seria autodestrutivo" e EW:746 manda tornar o revisor **opcional**, em cartão arriscado/grande, com modelo mais barato. Conflito registrado na seção 5.
4. **Cota é o orçamento real na Max** (janelas de 5 h + semanal), não dólar; workers paralelos e revisor queimam o mesmo pool (EW:728; EW:746).
5. **Dados**: só modelos sem retenção; Gemini/Antigravity: termos de treino do tier gratuito não buscados (N-ux:240).
6. **Subprocesso Windows**: `agy` (#76), OpenCode flags, Codex `--approve-for-me` vs `--sandbox` (N-ux:151). Testar no ambiente real antes de depender.
7. **Segurança**: sandbox do CLI sempre, sem credencial de push, worktree por agente, teto de tamanho de diff e tempo (N-ux:225-230). Bugbot: tentativa máx. 3.
8. **Cascata perde cache e pode custar mais** que modelo forte em esforço baixo (AT:147).
9. **Falha silenciosa gera custo de atenção**, o recurso escasso (V:107).
10. **Sem número de taxa de sucesso de modelo grátis 2026** em tarefa pequena de código (N-ux:195).
11. Tamanho do passo vs. tempo: **Armin: p90 de tarefas longas subiu de ~2,5 para 14+ min** (V:32 [3:04]); Fowler: renomear classe pelo agente levou 1h30 e 10% da cota (V:34); Scott Logic: 33 min de agente para a feature com Spec Kit (N-met:25). Portanto o timebox de ~10 min do plano (P:39) já colide com tempo normal de agente em 2026.

---

## 5. CONFLITOS: pesquisa dos vídeos (V) vs primeiro relatório (R1) e pesquisas antigas

Notação: **A** = lado 1, **B** = lado 2, **mais evidência** = qual tem mais base e por quê. Todos os "vídeos" são relatos de práticas, não estudos controlados.

| # | Tema | Afirmação A | Afirmação B | Lado com mais evidência | Por quê |
|---|---|---|---|---|---|
| 1 | Plano | R1:9 e Anthropic: "diff em uma frase: pule o plano"; "check verde" basta | V:9, V:80: Boris quase sempre em plan mode e itera até o plano ficar certo; Dex, Mitchell, Pocock também. Plano curto != plano nenhum | **B, mas a regra de A continua válida para tarefa pequena** | 4 pessoas citadas, uma delas o criador do Claude Code (V:24). Não é contradição total: o Anthropic docs (N-met:112) também recomenda plano quando o diff é grande. R1 apresentou "check verde" e "plano aprovado" como opostos; não são |
| 2 | Loop Ralph | R1:9: planejamento quase zero | V:79: Huntley gera specs por entrevista, revisa à mão e escreve plano em bullets antes do loop; "não tenho tempo para spec" é desculpa | **B** | Fonte primária (vídeo [8:44]-[9:14], [22:27]) e o próprio N-met:136 já dizia "planning still not zero". Erro do R1 |
| 3 | Bala traçante | R1:9: primeira tarefa da feature é bala traçante | V:81: Pocock exige que **toda** fatia seja vertical, depois de entrevista e TDD | **B** | Fonte direta (Pocock [45:38]-[46:40]); N-met:162 e Dan Vega concordam em "horizontal é o defeito da IA" |
| 4 | Trava do check | R1: "pronto = check que passa" | V:10, V:90: check pode ser burlado (Beck 11/19->11/11, Marmelab, Fowler, Armin) | **B** | Três fontes independentes mais o EW:131 ("editar/remover testes para ficar verde"). R1 omitia isso |
| 5 | Squad de personas | R1:38 e AT:143-145: biblioteca de papéis (designer, UX, builder, tester, revisor); AT:3 lista "UX reviewer"; Outworked e Agent Teams doc dão exemplo; Every usa 14+ revisores | V:11, V:65, V:102: Dex "não para antropomorfizar papéis"; ninguém usa designer/UX/tester como persona; só papéis de fluxo | **B para código acoplado; A tem apoio para revisão/pesquisa** | B: relato direto de equipe + custo 15x + docs aposentando "subagente para resposta melhor" (EW:87). A: exemplos de doc e Every, sem dado de resultado; Anthropic research +90,2% é pesquisa, não código. Nenhum lado mediu squad de design em app real. Lacuna: o desejo 11 do dono (time inteiro) não tem prova nem refutação direta |
| 6 | Quem decide o time | R1:38: o cérebro escolhe 2-4 papéis | P:38: squad fixo builder+revisor | **B (por prudência)** | V sozinha é "ausência de prática"; R1 é o único a propor classificação por categoria, apoiada em oh-my-openagent (categoria != persona). Decisão intermediária possível: categoria escolhe modelo/prompt, não persona (N-ferr:175) |
| 7 | Quantas perguntas | R1:3 e P: teto de 3 + "Começar já"; recusa a 4ª | V:62: Pocock 40-80, Huntley, Böckeler por risco; "ninguém defende teto fixo". V:117: botão "Me interroga" libera mais | **Misto; B com saída opcional** | Ambig-SWE (medido) diz *quando* perguntar (cedo, específico, não está no código), não *quantas*. Dono pediu menos perguntas (desejo 2). "Me interroga" atende ambos |
| 8 | Hill chart | R1:48 e N-vis:146: usar, um ponto por sala | V:103: ninguém usa, repete 4 estados, polui | **B (parcial)** | Redundância com os 4 estados é lógica sólida (EW:160 e PROMPT item 3 pedem clean). Mas hill chart responde a "ponto parado = mão levantada", que o Luiz pode querer para o desejo 10 (ver agentes) |
| 9 | Dado/Quando/Então | R1:48: uma frase por feature | V:104: ninguém faz; só vale se for check escrito antes | **B** | N-vis:55 admite só "texto legível" sem teste não é vivo; V cita Grove |
| 10 | CHANGELOG | R1:73: linha por tarefa na definição de pronto | V:105: dá conflito de merge entre salas; Urus escreve no Accept | **B** | Argumento lógico (conflito certo), implementável. P já adotou |
| 11 | Comparar screenshots | R1:46: `toHaveScreenshot` com baseline e tolerância | V:106: mudança intencional sempre "falha"; IA julga mal front; foto é para humano | **B** | N-vis:131 já avisa ruído de renderização entre SO; P já adotou. Boris dá screenshot ao Claude e itera (V:23), então **IA pode olhar a tela para auto-corrigir, não para aprovar** |
| 12 | Agrupar Vitrine por área | R1:50: agrupar pelas etapas do app (story map) | V:111: ordenar por data basta | **Empate, custo decide** | Nenhum dos lados tem dado; N-vis:20 argumenta que story map responde "o que o produto faz hoje" melhor que kanban. Se o Luiz quer "entender funcionalidades" (desejo 7), isso pesa para A |
| 13 | Degrau grátis | R1:74: grátis -> Codex -> Sonnet | V:107: ninguém usa grátis, `agy` tem bug de saída, OpenCode tem risco de dados | **B** | Fatos duros: issue #76, política de dados por modelo, sem cota publicada, sem resposta de política (N-ux:143,207-214,220). Mas PROMPT:15 é desejo do dono; manter como "depois de provado" |
| 14 | Papel do Opus | R1:74 e PROMPT: "Opus só planeja" | V:108, P:42: Opus planeja **e revisa**; Pocock implementa com Sonnet, revisa com Opus. AT:147 já dizia "Opus planeja e verifica" | **B** | Relato direto + AT:147 (pesquisa anterior). Mas ver conflito 15 |
| 15 | Revisor sempre ligado | P:89 e V:119: em Feature `always`, modelo Opus | EW:746, EW:728: revisor opcional por cartão, só arriscado/grande, modelo barato, porque na Max a cota é compartilhada; revisor em toda tarefa seria "autodestrutivo" | **Sem lado claro: evidência de qualidade vs evidência de custo** | A: Pocock/Boris/Anthropic mostram ganho de qualidade com contexto limpo (relatos + doc). B: argumento de cota é lógico, mas **sem fonte medida** ("not researched, needs source check on Max limits", EW:728). Risco real e não resolvido |
| 16 | Notificação | R1:40 e R1:72: balão, som e câmera até a sala | V:110: Mitchell acha notificação um erro; Boris quer | **B no padrão (só balão); A como opção** | Agents in the Office e Pixel Agents fazem câmera/som (doc), mas sem dado de usuário; Mitchell é 1 relato; EW:658 junta tudo em uma lista |
| 17 | Retentativa | R1:74: falhou, tenta de novo 1 vez com o erro e sobe | V:109: nova tentativa em processo novo só com resumo do erro (Dex: trajetória de erro e bronca piora) | **B** | Dex + Anthropic ("após 2 correções, `/clear`") + N-ux:189 já escreve "fresh context" no degrau seguinte |
| 18 | Timebox | R1: não cita | V:97/121 e P:39: ~10 min sem verde vai para "Precisa de você", valor "da Böckeler" | **Número sem fonte** | V:155 diz que o valor vem da Böckeler, mas a linha dela em V:33 só registra "não deixo rodar 2 horas com requisito incerto", sem 10 min; V:32 mostra p90 de 14+ min; V:34 renomear = 1h30. **O 10 min precisa ser medido** (V:155 admite). Nenhum lado tem prova |
| 19 | Paralelismo | P:39: `MAX_PARALLEL = 3` | V:64: Mitchell máx. 2, Armin e Simon avisam de custo de atenção; Boris/Karpathy muito | **Sem conflito forte** | O limite já existe; V diz que o gargalo é atenção. Se o escritório mostra muitas salas, isso aumenta o risco |
| 20 | Entrada Rápida | R1:3: sem pergunta e chip de suposições | P:80: Rápido nunca chama `task_ask` | **Concordam** | OpenAI: assuma e documente (N-ux:15) |
| 21 | Auth | AT:11 e AT:118: SDK + login do usuário "defensável" | R1:60 e PROMPT:132: só CLI oficial como subprocesso; token OAuth proibido | **R1, por ser mais recente** | AT:115 admite "gray area"; N-ux:238 não achou declaração oficial sobre CLI em Max. Escolha atual reduz risco; incerteza permanece |
| 22 | Kanban/board | AT:184-195 e EW:177: board por fases; mas EW:722 diz "board falhou" não está provado | R1:71: quadro reduzido a 4 estados | **Concordam em lista de estados**; EW:722 pede lista de status como espinha | Vibe Kanban fechou por negócio, não UX (N-ferr:68). Nenhum estudo (EW:736) |
| 23 | METR | R1:20: devs 19% mais lentos, acharam 20% mais rápidos | N-met:199, EW:524-526: atualização 2026-02-24: -18% (IC -38% a +9%) e -4%; METR chama de sinal "não confiável" | **N-met/EW (mais completo)** | R1 omitiu a atualização. Não citar nenhum número como ganho atual de produtividade; manter só "autopercepção não mede" |
| 24 | Multi-agente em código | R1/P: salas e papéis, vários processos | EW:492 e AT:176: multiagente ~15x, má candidata para código acoplado; subagentes não melhoram resposta | **EW/AT para código acoplado** | Medição Anthropic (pesquisa, não código) + doc. Para o desejo 10-11 do dono, o argumento é que o ganho é **paralelismo entre salas** (worktrees), não entre papéis dentro de uma sala |
| 25 | Pixel office como fim de linha | R1:40: pixel como "olhar de canto" e Review separado | PROMPT:A2: o escritório deve responder navegação até diff/Review/Vitrine | **R1 (fato)** | Nenhuma ferramenta revisa dentro do escritório (N-ferr:146) |

### Contradições internas dentro de V (para quem for decidir)

- **Papéis**: Pocock/Karpathy usam planner/implementer/reviewer/merger (V:30, V:22), o que é squad de fluxo. O que V corta é o squad "de profissão".
- **IA julgando a tela**: Boris dá screenshot e itera; Pocock diz que IA julga mal (V:68). Mesmo tema, 2 práticas.
- **Ler código**: Fowler e Mitchell leem tudo; Armin e Huntley não (V:67).
- **Amostra**: 5 de 14 são podcast; várias colunas "não fala" (V:153). Transcrição é legenda automática, tolerância ~1 min (V:152).

---

## 6. Lacunas que afetam o desenho do escritório (para não inventar prova)

1. Nenhum estudo de usabilidade de pixel office vs lista vs board vs canvas (N-ferr:145).
2. Nenhum exemplo de 10+ agentes num escritório (N-ferr:146).
3. Nenhuma fonte sobre balões de diálogo entre agentes e se ajudam (seção 1.4).
4. Nenhum teste de agente "persona do dono" como juiz de produto (seção 2.2). O que há é o uso interno em `docs/design/*/eval-owner-persona.md`.
5. Nenhuma ferramenta mostra squad por sala/feature com papéis dinâmicos (R1:38).
6. Cota gratuita do `agy` e termos de treino do Antigravity/Gemini API gratuito não achados (N-ux:240).
7. Cota exata dos planos Max/Codex por mensagem não achada (N-ux:169; EW:728).
8. Efeito de galeria de screenshots na compreensão do dono não medido (N-vis:202).
9. Gerador automático de story map a partir de código: não existe (N-vis:24).
10. Timebox de ~10 min sem medição; a P:39 e V:155 reconhecem.

## 7. Itens que já existem no código (V:87-98, P) e não precisam ser pedidos de novo

- Revisor em contexto limpo: `src/shared/review.ts` (política off/risky/always, modelo do mold "reviewer", padrão Sonnet).
- "explain" (What changed / Why): `src/shared/review.ts`.
- "learn" com linha para CLAUDE.md depois de send back: `src/shared/review.ts`.
- `MAX_PARALLEL = 3`: `src/shared/worktree.ts`.
- Check automático com timeout de 5 min: `src/main/board/checkrun.ts`.
- Harness de screenshots: `scripts/shoot.mjs` e `scripts/shoot-sessions.mjs`.
- Não existe: contagem de testes no check, timebox por tarefa, plano de 3-5 linhas na tela de perguntas, "Virar regra", processo novo por passo (V:87-98; "a conferir" no passo 3).
