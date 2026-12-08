# Plano: Urus v2, o escritório de agentes e o método "sala provada"

Data: 2026-12-08. Leia inteiro antes de mexer em código.

> **Reescrito em 2026-12-08 (Fase A do `docs/PROMPT-urus-escritorio.md`).** O que mudou em relação à versão "fatia provada":
> - **Método unificado**: agora se chama **"sala provada"** e mora em `docs/design/escritorio/METODO.md`. Este plano só aponta para ele.
> - **Desenho aprovado em 2 rodadas**: `docs/design/escritorio/vencedor/` (notas finais: UX 90, UI 86, Luiz 90). A decisão está em `docs/design/escritorio/DECISION.md`. Toda tela da Fase B copia esse desenho.
> - **Squad**: não é mais "fixo builder + revisor". O time é cérebro + builder + revisor + **0 a 2 lentes só de leitura** (design, UX, "Luiz"). Lente critica e nunca escreve código.
> - **Estados**: 4 (Trabalhando, Precisa de você, Pronto pra ver, Feito) e 4 verbos (Responder, Aprovar, Ver, Resolver). "Lapidar" e "Plantão" são rótulos de Trabalhando.
> - **Volta o Modo Lapidar** (lente "Luiz", até 3 voltas) e a **Vitrine** ganha "Agora dá pra…", área e linha do tempo. O CHANGELOG é escrito pelo Urus no Aceitar.
> - **Escada de modelos**: começa no Haiku e sobe para o Sonnet, tudo via `claude`. O Codex só entra quando a cota do Claude acaba e o Luiz confirmar o plano do ChatGPT.
> - **Timebox**: começa em 20 min, não 10 (o p90 do Armin é 14+ min).
> - **Estado dos agentes**: vem dos eventos do SDK, não dos hooks.
> - **Passos novos e menores** (B0 a B16), cada um com arquivos e check. O Passo 1 antigo (entrevista curta) já está no código, commit `6898b2b`.

## Onde está cada coisa

| O quê | Onde |
|---|---|
| Método (10 linhas + detalhes) | `docs/design/escritorio/METODO.md` |
| Desenho aprovado (abrir no navegador) | `docs/design/escritorio/vencedor/index.html#s=<tela>&t=<dark\|light>` |
| Prints de referência | `docs/design/escritorio/vencedor/shots/` |
| Por que esse desenho | `docs/design/escritorio/DECISION.md` |
| Como o código funciona hoje | `docs/design/escritorio/briefs/codigo.md` |
| Telas de hoje e o que sai | `docs/design/escritorio/briefs/telas.md` |
| Diário da Fase B | `docs/superpowers/plans/PROGRESSO.md` |

## Regras que não mudam

- **Agentes rodam pelo binário oficial `claude`, lançado pelo Urus** (hoje via Agent SDK, que lança esse binário), com o login do Luiz. Nunca ler, copiar ou reaproveitar o token OAuth da assinatura. Veja a nota de conformidade em `METODO.md`, seção 9.
- Agente de sala nunca dá push. O merge na `main` só acontece pelo **Aceitar**.
- Código do trabalho do Luiz nunca vai para modelo grátis que pode treinar com os dados. No OpenCode, só modelos sem retenção, conferidos na documentação antes.
- O Gemini CLI não é mais grátis com login Google (desde 18/06/2026). O caminho grátis do Google é o `agy -p`, que precisa de teste em subprocesso do Electron no Windows antes (issue #76). O degrau barato firme é `codex exec --sandbox workspace-write --json`.
- Quem cria worktree e branch é o código do Urus (`ProjectRunner.workdir()`), nunca o cérebro.

## Como executar a Fase B

- Tudo na branch **`refactor/urus-v2`**, **um commit por passo**, **nunca push**.
- Um passo por vez. Mantenha o estilo do código que já existe. Mudança pequena. Pode quebrar arquivo gigante (`task.ts` tem 660 linhas) **só onde o passo mexe**.
- **Check de todo passo** (além do check próprio de cada um):
  1. `npm test` passa e a contagem de testes não cai;
  2. `npm run typecheck` passa;
  3. `node scripts/shoot-sessions.mjs` roda sem erro de console;
  4. olhar os prints (claro e escuro) e comparar com `vencedor/shots/`; corrigir antes de seguir.
- Ao fim de cada passo, uma linha no `PROGRESSO.md`: data, passo, commit, testes, o que ficou de fora.
- Parar e perguntar ao Luiz só quando: a ação for irreversível, a decisão mudar o desenho aprovado ou um teste não tiver como passar.
- O texto da interface do Sessions passa a ser **pt-BR**, como no desenho. Os nomes no código continuam em inglês (`accept`, `task`, `card`).

## Os passos

### B0: branch e diário
- O quê: `git switch -c refactor/urus-v2`; criar `docs/superpowers/plans/PROGRESSO.md` com o cabeçalho e a linha do Passo 1 (`6898b2b`, já feito).
- Arquivos: `docs/superpowers/plans/PROGRESSO.md`.
- Check: `git branch --show-current` mostra `refactor/urus-v2`.

### B1: quatro estados e quatro verbos (só regra, sem tela)
- O quê: uma função pura `roomState(task)` que devolve `working | needs | ready | done`, e `needVerb(need)` que devolve Responder, Aprovar, Ver ou Resolver. Os 7 estágios e os 8 tipos de pendência de hoje viram esses 4 e 4. Rótulos "Lapidar, volta n de 3" e "Plantão, noite" para Trabalhando.
- Arquivos: `src/shared/sessions.ts` (`TaskView` ganha `room` e `verb`), `src/shared/tasks.ts` (o `STAGE_LABEL` de hoje fica só onde ainda é usado).
- Check: teste novo em `tests/sessions.test.ts` cobre cada estágio e cada tipo de pendência antigo caindo no estado e no verbo certo.

### B2: o Andar (troca o quadro kanban)
- O quê: a aba Escritório abre o andar. Cada sala mostra a placa (título, `urus/T-n`, estado), os bonecos da sala, os pips de "Pronto quando" (com ✓, ponto ou vazio), uma linha "Agora:" e o anel damasco com "!" quando precisa do Luiz. À direita fica o painel "Precisa de você" (o primeiro item com botão damasco, o resto com contorno), o "E agora?", as salas fechadas hoje e a dica "Tecla w". A sala aceita vira porta fechada. Sem quadro e sem TV no andar.
- Arquivos: `src/renderer/sessions/floor.ts` (reusa `av()` de `src/renderer/kit.ts`), novo `src/renderer/sessions/andar.ts` + `andar.css`, `src/renderer/sessions/index.ts` (aba), `src/renderer/sessions/tasks.ts` (a parte de kanban sai do caminho).
- Check: `shoot-sessions.mjs` ganha a cena `andar` (claro e escuro) com os dados do recipe-box do brief. O print bate com `vencedor/shots/andar-*.png`. A tecla `w` leva para a primeira sala que precisa do Luiz.

### B3: a Sala
- O quê: clicar numa sala abre a cena. Em cima: o quadro "Pronto quando" (linha, estado e pips), a TV com a última foto (placeholder "sem sinal" até o B8) e o mural. Embaixo: as mesas por papel, com "Abrir mesa", a fila de fatias (feita, agora, depois) e as linhas "Agora:" e "E agora?".
- Arquivos: novo `src/renderer/sessions/room.ts` + `room.css`. Tirar de `task.ts` as partes que a sala substitui. As peças de pergunta e de plano de `task.ts` continuam.
- Check: cenas `sala` e `sala-login` no shoot. O mural lê o `history` que já existe (até o B7 trazer os recados de verdade).

### B4: a Mesa
- O quê: abrir uma mesa mostra o boneco falando (balão), o que ele está fazendo agora, o log curto, o custo, o "E agora?", o "Entrega pra:" e o "Mandar recado".
- Arquivos: `src/renderer/sessions/room.ts` (painel da mesa); reusa `thread.ts` para o log.
- Check: cena `mesa` no shoot e foco por teclado visível na mesa (`sala-foco`).

### B5: a Entrada (Feature / Rápido)
- O quê: os dois cartões no topo, sem pular quando troca de um para o outro. **Feature**: objetivo, até 3 perguntas com a recomendada marcada, o plano em fatias com a prova de cada uma, e os botões "Começar já" (damasco) e "Me interroga". "Começar já" entra direto na sala nova. **Rápido**: só a frase, as suposições abertas, o aviso de que vai para o plantão no Haiku e "Mudar pra Feature".
- Arquivos: `src/renderer/sessions/intake.ts`, `src/renderer/sessions/task.ts` (`questionHTML` e `planHTML`), `src/main/index.ts` (o `startNow` abre a sala).
- Check: cenas `entrada` e `entrada-rapido`. O teste de `startNow` continua passando.

### B6: "pronto" que não dá pra burlar
- O quê: (a) o check guarda quantos testes passaram e **falha se a contagem cair** em relação à base da sala; (b) em Feature o revisor roda sempre (Sonnet; Opus se o diff for grande, pela regra `risky`); (c) achado `high` do revisor deixa a fatia em "Precisa de você" com o verbo Resolver.
- Arquivos: `src/main/board/checkrun.ts` (ler a contagem da saída do vitest/jest/pytest; se não souber ler, não trava), `src/main/board/helpers.ts` (`reviewDue`), `src/main/board/runner.ts`.
- Check: testes novos: a contagem cai e o check falha; a contagem fica igual e o check passa; achado grave muda o estado.

### B7: os recados de verdade (mural e balões)
- O quê: um evento novo `say {from, to, text}` no `history` da sala. O Urus grava as passagens de bastão: cérebro → builder (o resumo da fatia), builder → revisor ("terminei, mudou X"), revisor → builder (os achados), lente → cérebro (a crítica) e cérebro → Luiz (a pergunta). **Cada fatia roda num processo novo**, que recebe o plano da sala e o resumo da fatia anterior.
- Arquivos: `src/shared/board.ts` (o evento e o `applyEvent`), `src/main/board/runner.ts` (`cardPrompt` recebe o resumo anterior e o worker grava o `say`), `src/main/board/helpers.ts` (o revisor grava o `say`).
- Check: teste do reducer com `say`; no shoot, o mural mostra hora, "de → para" e o texto, e o balão tracejado aparece entre as duas mesas.

### B8: fotos da sala
- O quê: a sala sabe subir o app do projeto (`preview: {command, url}`, sugerido pelo cérebro em `task_update` ou lido de `project.json`). Depois do check verde de uma fatia que mexe em tela, o Urus sobe o app na worktree, tira a foto **depois** e, uma vez por sala, a foto **antes** na base. As fotos ficam fora do git, em `<worktree>/.urus/shots/`. Sem `preview`, não tem foto e nada trava.
- Arquivos: novo `src/main/board/shots.ts` (sobe e derruba o app como o `checkrun.ts` faz; captura com `puppeteer-core`, que já é dependência), `src/shared/board.ts` (`Task.preview`, `Card.shots`), `src/main/board/tools.ts` e `mcp.ts` (`preview` no `task_update`).
- Check: teste com um servidor HTML local de fixture gera os 2 PNGs; a TV da sala mostra a última foto.

### B9: a Review (Pronto pra ver)
- O quê: Antes e Depois lado a lado (com recorte numa linha inteira), 3 cartões (o que mudou, por quê, o que supus), "Pronto quando" marcado, a linha do revisor, e o diff e a evidência dobrados. **Aceitar** (damasco) mostra a consequência: "Junta `urus/T-n` na `main` e põe na Vitrine. Dá pra desfazer." Depois do clique vem o toast **Desfazer**, por 18 s (pausa com hover ou foco). **O merge só roda quando o toast some**, então desfazer é só cancelar. **Refazer com nota** abre uma linha, e a nota vira uma fatia nova na mesma sala. **Descartar** pede confirmação e guarda a branch por 7 dias.
- Arquivos: novo `src/renderer/sessions/review.ts` (sai de `task.ts`), `src/main/board/lifecycle.ts` (`acceptTask` com atraso cancelável), `src/main/index.ts` (IPC desfazer).
- Check: cenas `review`, `review-refazer` e `review-descartar`; teste: aceitar e desfazer antes do prazo não faz merge; depois do prazo, faz.

### B10: Vitrine e CHANGELOG
- O quê: no Aceitar, um `oneShot` barato (Haiku, como o `draftLine`) escreve a frase "Agora dá pra…" e a área (a etiqueta). O Urus põe uma linha no `CHANGELOG.md` **no mesmo commit do merge**. A aba Vitrine mostra a linha do tempo da `main`: data, Antes e Depois, "Agora dá pra…", as linhas ✓, a área (que filtra) e, no topo, o aviso de sala esperando o Luiz.
- Arquivos: `src/main/board/lifecycle.ts`, `src/main/board/helpers.ts`, `src/shared/board.ts` (`Task.showcase: {line, area, at}`; as salas aceitas ficam guardadas), novo `src/renderer/sessions/vitrine.ts` + `vitrine.css`.
- Check: teste de que o merge do Aceitar inclui a linha do CHANGELOG; cenas `vitrine` e `vitrine-aceito`.

### B11: lentes no time da sala
- O quê: `Task.lenses` (0 a 2), escolhidas pelo cérebro em `task_update` dentre as molds de `.claude/agents` (design, UX, "luiz"). Depois de cada fatia, cada lente roda um `oneShot` **só leitura** com a foto, o diff e o "pronto quando", e devolve até 3 achados. O achado vira `say` para o cérebro. As mesas da sala saem do time (`Desk.agent` vira string), com no máximo 4 por sala.
- Arquivos: `src/shared/board.ts`, `src/main/board/tools.ts` + `mcp.ts`, `src/main/board/helpers.ts` (`lensReview`, reusa `reviewerPrompt` e `parseFindings`), `src/shared/sessions.ts` (`buildDesks`), mold `luiz.md` com os 16 desejos e os critérios de `eval-owner-persona.md`.
- Check: testes: o cérebro não consegue pôr 3 lentes; a lente não tem ferramenta de escrita; as mesas mostram as lentes.

### B12: Modo Lapidar
- O quê: o botão "Lapidar até ficar bom" na sala. Depois das fatias do plano, a volta é: foto (B8) → lente "Luiz" e as outras lentes → o cérebro cria até 3 fatias → builder, check e revisor. Para quando chega a 3 voltas, nenhuma lente acha item importante, o orçamento da sala acaba ou o Luiz aperta **"Chega, tá bom assim"**. A tela mostra as voltas com foto, o que mudou, os 3 pontos da lente e as condições de parada. O Aceitar é sempre do Luiz.
- Arquivos: novo `src/main/board/polish.ts`, `src/shared/board.ts` (`Task.polish: {round, max, stop}`), novo `src/renderer/sessions/lapidar.ts`.
- Check: teste do laço com lente falsa: para em 3 voltas; para com 0 achados; para com "Chega". Cena `lapidar`.

### B13: tempo limite e nova tentativa em processo novo
- O quê: uma fatia com **20 min sem verde** vai para "Precisa de você" (Resolver). Check falhou: a nova tentativa é **num processo novo**, só com o resumo do erro (troca o `resume` de hoje). Depois de 2 falhas, sobe de degrau (B14) ou vai para o Luiz.
- Arquivos: `src/main/board/runner.ts` (`rounds`, `MAX_FIX_ROUNDS`), `src/shared/board.ts` (`Card.startedAt` já existe como `started`).
- Check: teste com relógio falso: passou de 20 min e o estado muda; o retry começa sem `resume`.

### B14: plantão barato (escada Haiku → Sonnet)
- O quê: o cérebro marca uma fatia como **besta** (pequena, com arquivos listados e check). Fatia besta e Rápido começam no **Haiku**. Depois de 2 falhas ou de erro de cota, sobem para o **Sonnet**. Quando a escada acaba, vai para o Luiz. A fila aparece como a sala do **plantão**. O Codex (`codex exec`) é um passo à parte e só entra **depois que o Luiz confirmar o plano do ChatGPT**. O grátis só entra depois de teste isolado.
- Arquivos: `src/main/board/runner.ts` (`ladder(card)`), `src/shared/board.ts` (`Card.cheap`), `src/main/board/tools.ts` (o cérebro marca `cheap`), `src/shared/chat.ts` (`AUTH_ERRORS` para detectar a cota).
- Check: teste: fatia besta começa no Haiku; 2 falhas sobem para o Sonnet; erro de cota sobe na hora.

### B15: limpar a interface
- O quê: tirar o que o desenho tirou e ainda sobrou: colunas do kanban, hill chart, Dado/Quando/Então, chips de filtro extras, parede fixa, headline, números do loop, damasco fora do "você", gradiente e sombra deslocada em botão. As abas Time e Pergunte ficam como estão.
- Arquivos: `src/renderer/sessions/*.ts` e `*.css` (só remoção), `scripts/shoot-sessions.mjs` (tirar as cenas mortas).
- Check: `grep` não acha os nomes removidos; nenhum teste apagado sem motivo escrito no `PROGRESSO.md`; os prints de todas as telas batem com o vencedor.

### B16: fecho
- O quê: rodar tudo de novo, refazer todos os prints, atualizar o `README.md` (o novo Sessions) e escrever o resumo final de 10 linhas no `PROGRESSO.md`.
- Check: os 4 checks de todo passo verdes; `git log` com um commit por passo; nada enviado com push.

## Ainda em aberto (perguntar ao Luiz quando chegar lá)

- **B7 adiado**: recado cérebro→Luiz (a pergunta, Task.ask) precisa de lugar no nível da sala que o buildRoom leia; nenhum passo B8 a B15 o pega ainda. Decidir o passo (B9 é a Review, não a pergunta).
- **B14**: ele tem plano do ChatGPT para o Codex, ou o Codex fica de fora?
- **B9**: a porta fechada fica no andar até o fim do dia e depois só na Vitrine. Serve?
- Depois de cada feature aceita, o cérebro oferece uma fatia opcional de arrumação? (Kent Beck propõe isso.)
