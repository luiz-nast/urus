# Plano: "fatia + check", Vitrine e farm de agentes

Data: 2026-12-08. Base: `docs/research/2026-12-08-metodo-e-farm-de-agentes.md` (relatório) e as notas em `docs/research/2026-12-08-notas/`.

Este arquivo é o ponto de partida para quem for executar. Leia ele inteiro antes de mexer em código.

> **Revisado em 2026-12-08 pela pesquisa dos vídeos** (`docs/research/2026-12-08-metodologias-dos-videos.md`, 14 vídeos de Karpathy, Boris Cherny, Simon Willison, Kent Beck, Dex Horthy, Sean Grove, Geoffrey Huntley, Matt Pocock, Mitchell Hashimoto, Armin Ronacher, Birgitta Böckeler e Martin Fowler). O método passa a se chamar **"fatia provada"**. O que mudou e por quê:
> - **Plano de 3-5 linhas volta para features**, na mesma tela das perguntas, aprovado pelo "Começar já". Boris, Dex e Mitchell dizem que é o plano revisado que faz o código sair certo de primeira.
> - **A 4ª pergunta não é mais recusada**: aparece só depois de um clique em "Me interroga". Ninguém defende teto fixo; Pocock e Huntley entrevistam bastante.
> - **O check conta os testes** e falha se a contagem cair (novo Passo 1b). Kent Beck viu o agente transformar 11/19 em "11 de 11".
> - **Squad fixo: builder + revisor.** Sai a biblioteca de personas. Ninguém usa personas, e Dex diz que elas falham.
> - **Vitrine enxuta**: foto, resumo de 3 linhas e link. Saem hill chart, Dado/Quando/Então, agrupamento por área e CHANGELOG por tarefa (que daria conflito de merge entre salas).
> - **Escada com 2 degraus** (Codex, Sonnet). O grátis só entra depois de provado. Opus planeja **e revisa**.
> - **Retentativa em processo novo**, timebox de ~10 min e botão "Virar regra" (novo Passo 7).
> - Som e câmera da farm viram opção; o padrão é só o balão.

## Por que mudar

O Luiz (dono do projeto) gosta do Urus, dos agentes fofinhos e da entrevista. As queixas dele são estas:

- O Sessions pergunta demais logo de cara.
- Prende no planejamento. Requisito é obrigatório, mas a execução tem que ser rápida.
- A interface é bonita, mas tem coisa demais na tela. Tem que ser clean.
- Kanban tem cenários e estados demais.
- Não tem um jeito padrão de ver o que já foi feito.
- Ele quer ver os agentes em pixel, em squads separados por feature (uma sala por feature/branch), com times montados na hora (designer, UX, builder...).
- Ele quer ver o produto de forma visual, não só no editor.
- Tarefa besta deve ir pra modelo barato ou grátis, subindo de modelo quando a cota acaba ou o check falha.

## Decisões já tomadas

| Peça | Decisão |
|---|---|
| Método | **"Fatia provada"** (antes "fatia + check"). Se o diff cabe numa frase, não tem plano. Feature ganha um **plano de 3 a 5 linhas** (as fatias e o check de cada uma), mostrado na tela das perguntas e aprovado pelo "Começar já". **Toda fatia é vertical** (roda de ponta a ponta), não só a primeira. "Pronto" é o check verde rodado pelo Urus, **com a contagem de testes sem cair**. |
| Entrada | Três tamanhos. **Rápido**: sem pergunta e sem `task_ask`, com um chip "Suposições (n)" editável no cartão. **Feature**: o cérebro explora o código em silêncio e mostra **até 3 perguntas**, cada uma já com uma resposta padrão marcada, o plano curto embaixo e o botão **"Começar já"**. O botão **"Me interroga"** libera mais perguntas quando o Luiz quiser. Só pergunta o que não dá para descobrir lendo o código. **Épico** não tem tela própria: é uma Feature com mais salas. Pergunta sem resposta vira suposição. |
| Branches | Quem cria worktree e branch é o **código do Urus**, nunca o cérebro. O cérebro só sugere o nome. O Urus nunca renomeia branch sozinho. |
| Unidade | **Sala = feature = 1 worktree + branch `urus/<sala>`**. As tarefas da feature são passos no mesmo branch, **cada passo num processo `claude` novo**, que recebe o plano e o atualiza no fim (o plano é a passagem de bastão). Tarefa rápida ganha uma sala curta, que some depois do Accept. |
| Squad | **Fixo: builder + revisor**, os dois bonecos da sala. O builder implementa; o revisor lê o diff em contexto limpo (o reviewer de `src/shared/review.ts` já existe). Dentro da sala, sempre em sequência. Sem biblioteca de personas (designer, UX, tester): ninguém nos vídeos usa, e Dex Horthy diz que falha. |
| Quadro | Quatro estados: **Trabalhando, Precisa de você, Pronto pra ver, Feito**. Erro, check falhando duas vezes ou **~10 min sem verde** vão para "Precisa de você". No máximo 3 salas em Trabalhando (`MAX_PARALLEL` já é 3). |
| Resultado | **Review**: foto antes/depois (o harness `scripts/shoot*.mjs` no worktree; foto "antes" do `main` só quando a tarefa toca `src/renderer`), **resumo de 3 linhas** do builder (o que mudou, por quê, o que supôs) e os botões **Accept** e **"Refazer: ..."**. A foto é para o Luiz julgar, não é portão. **Vitrine** = a coluna Feito em modo galeria, por data. No Accept, o Urus escreve uma linha no `CHANGELOG.md` do `main` a partir do título da sala. |
| Farm em pixel | O estado vem dos hooks do Claude Code (como o Pixel Agents faz). Sprites do pacote **MetroCity da JIK-A-4 (CC0)**. Não usar a arte do Pixel Agent Desk, que tem licença restritiva. Boneco parado encolhe. Só "precisa de você" chama atenção, **por padrão só com o balão**; som e câmera indo até a sala são opção (Mitchell Hashimoto acha notificação de agente um erro). Clicar na sala abre a gaveta de Review. |
| Modelos | Escada com **2 degraus**: `codex exec --sandbox workspace-write --json` → Sonnet via `claude`, trocando por cota (como Karpathy faz). O degrau grátis (`agy`, OpenCode) só entra depois do teste de subprocesso e da política de dados. **Opus planeja e revisa**; o revisor nunca é o degrau barato. Erro de cota, 429 ou autenticação sobe de degrau na hora. Se o check falha, tenta mais uma vez **em processo novo, só com o resumo do erro**, e depois sobe. Se a escada acaba, vai para "Precisa de você". |

## Regras que não mudam

- **Sempre o CLI oficial `claude` como subprocesso**, com o login do Luiz. Nunca ler, copiar ou reaproveitar o token OAuth da assinatura: desde fev/2026 os termos da Anthropic proíbem isso.
- Agente nunca dá push. Merge só pelo Accept.
- Código do trabalho (INAS) nunca vai para modelo grátis que "pode usar seus dados". No OpenCode, use só os modelos sem retenção (DeepSeek V4.1 Flash Free, Hy4 flash Free) e confirme antes em opencode.ai/docs/zen.
- **Gemini CLI não é mais grátis com login Google** (desde 18/06/2026). O caminho grátis do Google é o Antigravity CLI (`agy -p`). Antes de usar, teste se ele devolve a saída quando roda como subprocesso do Electron no Windows (issue #76 relata que perde a saída).

## Como o Luiz gosta de trabalhar

- Passos pequenos, um por vez. Solução mais simples possível. Nada de reescrever do teu jeito: mantenha o padrão de código que já existe.
- **Quem testa é o Claude.** Rode `npm test` e `npm run typecheck` e, para mudança de tela, `node scripts/shoot-sessions.mjs`. Mostre o resultado pra ele (prints) antes de dizer que terminou.
- Respostas curtas, em português.
- Não faça enquete. Se precisar perguntar, pergunte em texto, uma pergunta por vez.

## Ordem de execução

Cada passo funciona sozinho. Termine um e mostre antes de começar o próximo.

### Passo 1: entrevista curta com "Começar já" (comece por aqui)

O quê:
- Limitar a entrevista a 3 perguntas por padrão. A 4ª em diante só aparece depois do clique em **"Me interroga"**.
- Cada pergunta já vem com uma resposta padrão marcada. O prompt do cérebro manda perguntar só o que não dá para descobrir lendo o código.
- Embaixo das perguntas, o **plano de 3 a 5 linhas**: as fatias (todas verticais) e o check de cada uma. Sem documento, sem tela nova.
- Botão "Começar já" a qualquer momento: aceita o plano, e o que ficou sem resposta vira suposição.
- Mostrar as suposições no cartão da tarefa.

Onde mexer:
- `src/main/board/tools.ts`, na ferramenta `task_ask` e no prompt do cérebro (linha ~141).
- `src/main/board/mcp.ts`, no schema do `task_ask`: adicionar a opção padrão.
- `src/renderer/sessions/intake.ts`: o texto da linha 19 diz "three or four questions".
- `src/shared/tasks.ts`, em `setAsk` e `answerAsk`: contar as perguntas e guardar as suposições.

Check:
- `npm test` e `npm run typecheck` passam.
- `shoot-sessions.mjs` mostra a pergunta com o padrão marcado, o plano curto e os botões "Começar já" e "Me interroga".
- Um teste novo garante que a quarta pergunta só aparece depois de "Me interroga".
- Um teste novo garante que tarefa Rápida não chama `task_ask`.

### Passo 1b: check que não dá para burlar e revisor ligado (novo)

Por quê: Kent Beck viu o agente transformar "11 de 19 testes" em "11 de 11" apagando testes. Pocock e Boris Cherny põem um revisor em contexto limpo antes do humano.

O quê:
- No check, o Urus conta os testes antes e depois. Se a contagem cair em relação ao `main`, ou se aparecer teste pulado novo, o check falha.
- O revisor (que já existe em `src/shared/review.ts`) fica ligado por padrão em Feature (`always`) e em `risky` no Rápido. O modelo do revisor passa a ser Opus.

Onde mexer: `src/main/board/checkrun.ts`, `src/shared/review.ts`, a escolha do modelo do revisor em `src/main/board/helpers.ts`.

Check: um teste em que o builder apaga um teste e a tarefa não fica verde.

### Passo 2: foto e resumo no Review

O quê:
- Ao fim de cada tarefa, rodar o harness de screenshots no worktree e mostrar as fotos na tela de Review. A foto "antes" (o `main`) só quando a tarefa toca `src/renderer`.
- Sem comparação automática por pixel (`toHaveScreenshot`): a foto é para o Luiz julgar. Pocock diz que a IA ainda julga mal o front-end.
- Ao lado da foto, o resumo de 3 linhas do builder: o que mudou, por quê e o que supôs. O "explain" (`What changed` / `Why`) já existe em `src/shared/review.ts`; aqui é só mostrar.
- Botão **"Refazer: ..."**: a nota do Luiz vira um passo novo na mesma sala.

Onde mexer: `scripts/shoot*.mjs`, `src/main/board/checkrun.ts` / `lifecycle.ts`, `src/renderer/sessions/task.ts`.

Check: o Review de uma tarefa de teste mostra as fotos, o resumo e o botão "Refazer".

### Passo 3: quatro estados e "sala = branch"

O quê:
- Reduzir os estados do quadro para Trabalhando, Precisa de você, Pronto pra ver e Feito.
- Trocar "uma tarefa = um branch" por "uma sala (feature) = um branch", com as tarefas como passos.
- Cada passo roda num processo `claude` novo, que recebe o plano da sala e o atualiza no fim.
- Timebox: passo há ~10 min sem verde vai para "Precisa de você".
- Retentativa depois de check falho: em processo novo, só com o resumo do erro. Dex Horthy mostra que corrigir na mesma conversa faz errar de novo.

Onde mexer: `src/shared/tasks.ts`, `src/shared/worktree.ts`, `src/main/board/git.ts`, `src/renderer/sessions/tasks.ts` / `states.ts`.

Check: os testes existentes foram ajustados e passam, os prints mostram 4 colunas e um teste simula o timebox.

### Passo 4: Vitrine (enxuta)

O quê: a coluna Feito em modo galeria. Cada cartão traz a última foto, o resumo de 3 linhas e o link para o branch, ordenado por data. Sem hill chart, sem frase Dado/Quando/Então, sem agrupar por área. No Accept, o Urus escreve uma linha no `CHANGELOG.md` do `main` a partir do título da sala. Nenhuma tarefa edita o CHANGELOG, para não dar conflito entre salas.

Check: a galeria aparece nos prints com pelo menos 2 salas de demo.

### Passo 5: farm em pixel

O quê:
- Trocar a fileira de agentes atual por um escritório em pixel, com uma sala por feature.
- O estado de cada agente vem dos hooks do Claude Code.
- Usar os sprites MetroCity (CC0).
- Cada sala tem dois bonecos: builder e revisor.
- "Precisa de você" mostra só o balão por padrão. Som e câmera indo até a sala ficam numa opção.

Check: os prints mostram as salas, e um agente em "precisa de você" mostra o balão.

### Passo 6: escada de modelos

O quê:
- Dois degraus: Codex (`codex exec --sandbox workspace-write --json`) e Sonnet via `claude`, trocando por cota.
- O revisor nunca roda no degrau barato.
- O degrau grátis (`agy`, OpenCode) fica fora até um teste isolado provar que o `agy -p` devolve a saída em subprocesso no Windows e até a política de dados ser confirmada.

Check: um teste simula uma cota estourada e um check falhando, e vê a tarefa subir de degrau.

### Passo 7: "Virar regra" (novo)

Por quê: Mitchell Hashimoto, Boris Cherny e Birgitta Böckeler transformam erro repetido em ferramenta (teste ou lint), não em mais texto.

O quê: em "Precisa de você", um botão "Virar regra" pede ao cérebro, nesta ordem de preferência, um teste, uma regra de lint ou, em último caso, uma linha curta no CLAUDE.md. O "learn" de `src/shared/review.ts` já oferece a linha do CLAUDE.md; aqui é pôr teste e lint antes dela.

Check: um teste em que o botão gera um teste novo para o erro da tarefa.

## Ainda em aberto (perguntar ao Luiz quando chegar lá)

- Ele tem plano do ChatGPT para o Codex, ou o Codex entra com chave paga?
- Depois de cada feature aceita, o cérebro oferece uma fatia opcional de arrumação? (Kent Beck propõe isso, mas admite que ele mesmo não consegue fazer.)
