# Brief de código: o que o Urus faz hoje e o que custa o escritório

Fonte: leitura de `src/shared/{tasks,board,sessions,worktree}.ts`, `src/main/board/*`, `src/main/claude/*`, `src/main/index.ts`. Data: 2026-12-08.

## 1. Tarefa -> worktree/branch hoje

- Nome da branch é regra pura: `taskBranch(id) = urus/<id>` (`src/shared/worktree.ts:2`). Pasta: `<projects-root>/.urus/worktrees/<slug>/<taskId>` (`src/main/index.ts` gitOf, `git.ts:42 worktreePath`).
- **Quem cria é o código, não o cérebro.** `ProjectRunner.workdir()` (`runner.ts:~118-133`) cria na **primeira vez que um passo da tarefa roda**: `hasCommits()` -> `base = t.base || git.branch()` -> `git.addWorktree(path, branch, reuse)` (`git.ts:87`) -> `setWorktree()` (`tasks.ts:86`) grava `branch/worktree/base` na Task. Sem commit no repo: erro `NO_COMMIT` (`runner.ts:41`); o app oferece o primeiro commit.
- O cérebro nunca toca em git. Ele só tem as tools MCP `urus_board` (`tools.ts`: `card_create`, `task_update`, `task_ask`, `card_update`, `card_request_review`, `agent_propose`, `board_list`). Roda em `cwd = dirOf(slug)` em modo plan (só lê). Resposta ao item 9 do dono: já é o código que cria branch.
- Modelo de dados: `Task` (`board.ts:58`) = 1 branch + N `Card` (passos, `board.ts:18`) em série na mesma worktree. Um passo aceito = 1 commit (`lifecycle.ts acceptStep`, só os `files` do passo se houver outro passo ocupado). Aceitar a tarefa = `merge --no-ff` na `base` + remove worktree/branch (`lifecycle.ts acceptTask`). Conflito deixa o merge aberto no checkout do dono e marca `conflict`.
- Criação da tarefa: `createTask` (`tasks.ts:47`), chamada em `index.ts:561`; abre o chat do cérebro com `brainOpening(t)` (`sessions.ts:222`, `index.ts:566`). Modos: quick (`state open`), plan/interview (`shaping`).
- **Conclusão:** tarefa == feature == branch já é verdade no modelo. "Sala = feature" é essencialmente renomear `Task` na UI; não precisa mudar git.

## 2. Como brain / builder / reviewer / scout rodam

Tudo via **`query()` do `@anthropic-ai/claude-agent-sdk` 0.3.334** (`package.json:40`), importado dinamicamente em main (`index.ts:240-242`). O SDK spawna o binário `claude` (em dev o do pacote; empacotado, `claude.exe` desempacotado em `app.asar.unpacked/.../claude-agent-sdk-win32-x64`, `index.ts:~249`, opção `pathToClaudeCodeExecutable`). Não é subprocess CLI escrito pelo Urus.

| Papel | Onde | Opções-chave |
|---|---|---|
| brain (por tarefa) | `SessionManager.ensureLive` `manager.ts:170-209` | streaming input (`InputQueue`, `manager.ts:44`), `model` da meta (default `opus`, `effort high`, `permissionMode plan`), `maxBudgetUsd = budget(slug)` (default US$5, `settings.ts:7`), `mcpServers:{urus_board}`, `allowedTools`, prompt `claude_code` preset + `BRAIN_PROMPT` (`tools.ts:~135`), `resume`/`sessionId` |
| builder | `ProjectRunner.worker()` `runner.ts:~213-300` | 1 `query()` por passo; `cwd` = worktree; `permissionMode` `default` ou `acceptEdits` (autonomia); `maxBudgetUsd = cap - gasto` (cap por card, `readCardBudget`); `model` = `card.model` (opus/sonnet/haiku) ou o do mold `card.agent`; `agentProgressSummaries:true`; `canUseTool` com `hardDeny` (`guard.ts`) + asks para o dono (`workerAsk`, `manager.ts:334`); `resume`/`sessionId` por card (`meta.cardSession`) |
| reviewer | `BoardHelpers.review()` `helpers.ts:~83-107` via `oneShot` | `model` do mold "reviewer" ou `sonnet`, `tools: REVIEWER_TOOLS` (só leitura), `maxTurns 12`, `maxBudgetUsd 0.5`, `persistSession:false`, timeout 3 min; só roda se `reviewDue(policy, diffSize)`; devolve `findings` (JSON parseado) |
| draftLine (CLAUDE.md) | `helpers.ts draftLine` | `haiku`, sem tools, 1 turno, US$0.1 |
| scout | = chat "Ask" (`SessionManager`, sem `urus_board`); em `buildDesks` é só uma mesa que acende quando `askWorking` |

- Passo = worker + **check rodado pelo Urus** (`runner.ts rounds`, `runCheck` em `checkrun.ts`); check falhou -> volta pro mesmo worker (resume) até `MAX_FIX_ROUNDS = 2` (`runner.ts:~39`), depois Review marcado "Check failed". 2º Send back reinicia com worker novo (`freshPrompt`).
- **Paralelismo:** `MAX_PARALLEL = 3` (`worktree.ts:6`), valor por projeto em `project.json parallelTasks` (`meta.ts:128`, `clampParallel`). `ProjectRunner.loop()` (`runner.ts:~100-125`) mantém até `parallel()` cards vivos, **um por tarefa** (`pick()` pula taskIds já rodando, `parked` e `conflict`; `nextCard` de `board.ts` respeita `dependsOn`). Fila = cards `ready` (ou `doing` com `sendBack`). Teto global de processos `maxLive = 4` (`manager.ts:70`): `canStart() = claude.hasSlot()`, `liveCount = chats vivos + workers`; chat ocioso é despejado para dar vaga (`evictIdle`). Sem vaga o card mostra "Waiting for a free slot" e tenta de novo a cada 2 s.
- Limite que bate no sonho: **um passo por tarefa por vez**, então dentro de uma sala não há paralelismo; e 3 tarefas simultâneas / 4 processos no app inteiro.

## 3. De onde vem o estado de agente para a UI hoje

- **Eventos do SDK -> reducer puro.** `messageEvents(m, track, cwd)` e `resultEvents` (`board.ts`) transformam `SDKMessage` em `BoardEvent` (`now`, `file`, `ask`, `answered`, `check`, `diff`, `cost`, `review`, `fail`, `findings`); `svc.event(id, e)` -> `applyEvent` grava no `board.json` e emite `change` -> `pushBoard(slug)`. Cada card tem `now` (frase ao vivo), `started`, `costUsd`, `files`, `history`.
- **Mesas:** `buildDesks()` (`sessions.ts:136-157`) deriva do board: 1 mesa brain (waiting se há need aberto, working se `brainWorking`), N mesas builder (`max(parallel, running)`; `stickies` = quadradinhos dos passos), reviewer (`reviewing[]` de `helpers.reviewing()`), scout (`askWorking`). Tipo `Desk.agent` é união fixa `'brain'|'builder'|'reviewer'|'scout'` (`sessions.ts:127`). `TaskView` (`sessions.ts:42`) traz progress, checks, needs, `now`, `agent`, `running`, `verdict`.
- **Hooks do Claude Code:** usados **só por dentro do SDK**, em memória, no worker (`runner.ts:~249-258`): `PostToolUse` (matcher `Edit|Write|MultiEdit|NotebookEdit`) para registrar `file`, e `PreToolUse` para `hardDeny`. Não há hook de settings.json, nem `SubagentStart/Stop`, `Notification`, `Stop` ligados à UI. `settingSources` vem de `settingSourcesFor(trusted)` (`trust.ts`): projeto não confiável não carrega `.claude` do repo.
- Chat do cérebro: `ChatState` (`shared/chat.ts`) reduzido de `SDKMessage` com `includePartialMessages`; push com throttle 50 ms.
- **Faltam para a vida do escritório:** mensagens entre agentes (não existem), identidade por papel além de `agent`, e "quem fala com quem". `PostToolUse` sobre `Task`/subagent e `agentProgressSummaries` já dão material para balões.

## 4. O que custa cada desejo (arquivo, função, tamanho)

**A) Sala = feature = branch com vários passos.** Já existe (Task + Cards + 1 worktree). Mudança é de apresentação e de regra:
- Renomear/expor `Task` como feature na UI: renderer (`src/renderer/sessions/*`), ~médio, sem tocar main.
- Se quiser que a feature tenha vários *passos em paralelo* na mesma branch: hoje `pick()` serializa por tarefa porque compartilham a worktree. Opções: (i) sub-worktrees por passo e merge para a branch da feature (novo em `git.ts` + `lifecycle.ts`, ~150-250 linhas, risco de conflito interno); (ii) manter serial e paralelizar só entre features (zero código, já funciona até 3). Recomendo (ii) primeiro.
- Aumentar `MAX_PARALLEL`/`maxLive`: 2 constantes (`worktree.ts:6`, `manager.ts:70`), mas conferir cota da assinatura.

**B) Esquadrão dinâmico, cada papel um processo.**
- Já há o conceito de *mold* (`shared/molds.ts`, tool `agent_propose`, `card.agent`, `listMolds` em `.claude/agents`): cada passo pode rodar com um agent diferente. Então "designer, UI, UX" = molds + cards com `agent`. O que falta: o cérebro (ou o código) **escolher o time** na criação da sala.
- Mudança: novo campo `Task.squad: {role, mold, model}[]` (`board.ts` + migração em `board.ts:~417`), `task_update` aceitar `squad` (`tools.ts`), validar contra `moldList`; `buildDesks` gerar uma mesa por papel do squad (`sessions.ts:136`, trocar a união fixa de `Desk.agent` por string), runner escolher mold por `card.agent` (já faz). Tamanho: ~200-300 linhas + UI. Cada papel já é um processo separado (1 `query()` por card); o limite é `maxLive 4`.
- "Conversar": sem canal hoje. Mínimo barato: quando o passo B começa, o prompt recebe o `summary`/`changed` do passo A (já existem em `Card.summary/changed/why`) e o Urus registra isso como "mensagem A->B" no `history` (`Entry`); a UI desenha o balão. ~80 linhas em `runner.ts cardPrompt` + `board.ts` evento `t:'say'`. Conversa livre agente-a-agente (MCP entre processos) é bem mais caro; não recomendo agora.

**C) Loop de lapidar com revisor persona ("vestir a roupa do Luiz").**
- Base pronta: `BoardHelpers.oneShot` + `reviewerPrompt` + `parseFindings` + `sendBackPrompt` + `MAX_FIX_ROUNDS`. Falta o **laço** automático: hoje findings viram sugestão para o dono, não retorno automático ao worker.
- Mudança: novo `src/main/board/polish.ts` (~150 linhas): após Review, rodar N personas (`reviewerPrompt` com persona do `docs/design/eval-owner-persona.md` injetada, modelo barato), juntar findings `high|medium`, chamar `kick()` com `card.sendBack = findingLines(...)` (já existe, `sessions.ts:215`), contar rodadas (novo `card.polishRounds`, teto 3 e teto de US$ via `budget()`), parar quando 0 findings ou teto. Gancho: `runner.ts rounds` linha do `this.d.review?.(id)` (`runner.ts:~196`). Precisa de `policy` novo (`readReviewer`) = `'polish'`. Risco: custo; sempre com teto e botão parar.

**D) Escada de modelos com `codex exec`.**
- `MODELS` é só `['opus','sonnet','haiku']` (`shared/claude.ts:7`) e tudo passa pelo SDK. Codex ou modelo grátis **não** passa pelo `query()`; precisa de um segundo executor.
- Mudança: interface `Executor` (hoje `QueryFn`) com 2 implementações. `worker()` em `runner.ts` está acoplado a `SDKMessage` (`messageEvents`); um executor Codex teria de emitir `BoardEvent` próprios a partir de `codex exec --json`. Novo `src/main/board/codex.ts` (~200 linhas: spawn `execFile` sem shell na worktree, parse de JSONL, cancelamento por abort, custo = 0 ou do arquivo de uso) + campo `card.executor` + roteador `ladder(card)` em `runner.ts` que sobe de degrau quando `fail` por cota (detectar erros `rate_limit`/`billing_error`, já listados em `chat.ts:43 AUTH_ERRORS`). Total ~350-450 linhas e testes. Sem hooks de segurança do Claude: o `hardDeny` (`guard.ts`) teria que rodar de outra forma (sandbox por worktree + `git diff` inspecionado depois). Isso é o item mais arriscado.
- Passo barato intermediário: só trocar o modelo dentro do próprio Claude (haiku -> sonnet -> opus) em `fail` por cota, ~40 linhas em `runner.ts runCard`.

**E) Screenshots por tarefa na Review.**
- Já existe `scripts/shoot.mjs` e `.shots/` para o próprio Urus (Electron). Para o produto do dono é outro problema: o Urus não sabe subir o app do projeto.
- Mudança: novo campo `Task.preview: {command, url}` (definido pelo cérebro em `task_update` ou em `project.json`), runner após `rounds` roda `preview` na worktree e captura com Playwright (já usado no repo? checar `package.json`), salva em `<worktree>/.urus/shots/<card>.png` fora do git; `Card.shots: string[]` em `board.ts`; UI Review mostra antes/depois (antes = captura da `base`). ~250 linhas main + UI. Reaproveita `checkrun.ts` para subir o servidor e matar depois.

## 5. Conformidade: login Pro/Max + Agent SDK

**Como o Urus autentica hoje (código):**
- `ClaudeSettings.env()` (`settings.ts:44-53`): modo `login` (padrão) **apaga** `ANTHROPIC_API_KEY` do ambiente e deixa o binário `claude` usar o login que o próprio Claude Code já guardou; modo `key` passa uma API key digitada pelo dono (criptografada com `safeStorage`). O Urus **não lê, guarda nem repassa token OAuth**: busca por `oauth|credentials` em `src` só acha a lista `AUTH_ERRORS` e um comentário `settings.ts:10` ("Urus never touches Claude credentials").
- O SDK spawna o binário `claude` local (o do pacote `@anthropic-ai/claude-agent-sdk-win32-x64`), com `env` herdado. Quem autentica é esse binário com o login do próprio usuário. O Urus só lê `accountInfo().subscriptionType` (`manager.ts:217`) e o arquivo `%APPDATA%/Claude/plan-usage-history.json` para mostrar uso do plano (`usage.ts`, só números, sem token).
- A UI rotula o chip "Claude Code login (personal use)" (`shared/claude.ts:30-32`).

**O que diz a documentação oficial (lida hoje):**
1. Legal e conformidade, "Authentication and credential use" (https://code.claude.com/docs/en/legal-and-compliance):
   - "Developers building products or services ... including those using the Agent SDK, should use API key authentication" (trecho, alvo: quem constrói produto/serviço).
   - "Anthropic does not permit third-party developers to offer Claude.ai login into their own applications" .
   - "or to route requests through Free, Pro, Max, or Ultra plan credentials on behalf of their users."
   - "developers may not collect, store, or intermediate Claude.ai credentials or session tokens".
   - Exceção explícita: "an end user from signing in to the unmodified Claude Code binary with their own Claude subscription".
   - Uso: "assume ordinary, individual usage of Claude Code and the Agent SDK" (limites dos planos Pro/Max).
2. Visão geral do Agent SDK (https://code.claude.com/docs/en/agent-sdk/overview), nota: "Unless previously approved, Anthropic does not allow third party developers to offer claude.ai login or rate limits for their products".
3. Mesma página: o SDK é "A library that runs the Claude Code binary"; para outras linguagens, "run the CLI as a subprocess".
4. Marca: não usar "Claude Code" no nome do produto; o Urus não usa.

**Veredito: UNCLEAR, inclinado a permitido para uso pessoal local.**
- A regra proíbe *oferecer* login claude.ai ou limites de plano **a terceiros** e *intermediar* credenciais. Urus é ferramenta pessoal do próprio dono, roda na máquina dele, não coleta token, não revende cota: cai fora do texto proibido.
- Mas nenhuma frase diz "SDK + login Pro/Max pessoal é permitido". A frase "developers ... including those using the Agent SDK, should use API key" é geral e pode ser lida contra. E "ordinary, individual usage": orquestrar 3 tarefas em paralelo + revisores + loop de polish pode parecer uso fora do "ordinário" e esbarrar nos limites do plano.
- Não consegui ler os Consumer Terms inteiros nesta rodada (só o link: https://www.anthropic.com/legal/consumer-terms). Ponto a conferir antes de afirmar "permitido".
- Se o Urus um dia for distribuído a outras pessoas, o modo `login` vira exatamente "offer Claude.ai login" na leitura mais dura; aí só o modo `key` é seguro. Hoje o código já tem os dois.

**Menor opção segura, em ordem:**
1. (Zero código, recomendada) manter como está para uso **pessoal**: modo `login` só com o binário não modificado, sem tocar em token, sem distribuir o app com isso ligado por padrão. Para distribuição, padrão = modo `key`.
2. Se o dono quiser aderir à regra dele ao pé da letra ("sempre o `claude` oficial como subprocesso"): trocar `query()` por `spawn('claude', ['-p','--output-format','stream-json','--input-format','stream-json','--verbose', '--permission-prompt-tool', ...])` direto. Isso **não muda o veredito jurídico** (o SDK já é um wrapper do mesmo binário), só dá controle de flags e separa do pacote SDK. Custo: reescrever `manager.ts ensureLive`, `runner.ts worker`, `helpers.ts oneShot` (~400-600 linhas), perder `canUseTool`/hooks em processo (teriam que virar `--settings` com hooks de arquivo + servidor MCP de permissão), perder `accountInfo`. Não compensa só por conformidade.
3. Se quiser certeza: perguntar ao suporte/sales da Anthropic (o próprio doc indica "contact sales" para dúvidas de autenticação) e ler os Consumer Terms.

## Resumo de riscos de código para o escritório
- Reuso alto: Task=sala, Card=passo, mold=papel, `buildDesks`, `findingLines`, `oneShot`.
- Gargalos reais: serialização por tarefa (`runner.ts pick`), `maxLive 4`, `Desk.agent` união fixa, executor único (SDK).
- Mais arriscado: executor Codex (sem hardDeny/hooks do Claude).
