# Prompt: o Urus v2, com escritório de agentes e refatoração do Sessions

Leia este arquivo inteiro antes de fazer qualquer coisa. É um trabalho longo, de vários dias, e isso é esperado. Não tente terminar rápido: termine bem. Escreva tudo em português.

## 1. Quem é o dono e o que ele sente

O Urus é do Luiz. É um editor estilo Vim para Windows (Electron e CodeMirror) com terminal, aba de bancos (DuckDB), servidor MCP e o módulo **Sessions**: um kanban de desenvolvimento com IA. No Sessions, cada tarefa vira uma git worktree com a branch `urus/<tarefa>`. A entrada é Quick, Plan ou Interview. O cérebro (Opus) planeja, o builder (Sonnet) executa e o reviewer revisa. Cada passo tem um check (um comando) que o Urus roda, e as telas são Review, Accept e Send back. Tem ainda as abas Studio, Memory e Ask.

Tudo o que o Luiz já disse sobre o Urus. Leve cada item em conta:

1. O Urus já está muito bom. Ele **adora os agentes fofinhos** e **gostou muito da entrevista**.
2. Mas o Urus **começa fazendo pergunta demais** e **prende no planejamento**. Requisito é obrigatório, mas a execução tem que ser rápida.
3. A interface é bonita e mostra a intenção, mas **tem coisa demais na tela, tem que ser clean**. Ele "não entende muita coisa naquela parada". Ele gosta quando a interface orienta.
4. O kanban tem **cenários demais**.
5. **Não existe um padrão para ver o que já foi feito.** "A gente fala muito de desenvolvimento, mas depois para ver a merda que foi feita é foda."
6. Ele quer **ver o resultado do projeto de forma visual**, não só no editor.
7. Ele quer **uma metodologia para entender as funcionalidades** do que está sendo produzido, e que não seja chata.
8. "Não adianta tacar tudo em cima do cérebro para ele saber fazer na hora." A questão não é só organizar, é **saber como organizar**. Ele não precisa de um padrão perfeito de desenvolvimento.
9. Ele não sabe se é justo o cérebro ficar criando as branches.
10. Ele quer **organização entre as tarefas**, um planejamento bem definido, **paralelismo**, e **ver os agentes trabalhando**.
11. Não quer só cérebro, builder e reviewer. Muitas tarefas pedem **um time inteiro** (designers, UI, UX...), montado para aquela tarefa.
12. Ele sonha com **uma sala de escritório por feature**, e essa feature pode ser uma branch. Ele se inspirou no **Pixel Agents** e no **Maestri**. A vibe de **pixel** ele adora, mas só faz sentido se o Urus seguir com a ideia de multiagente.
13. Ele quer **ver as salas de agentes conversando**.
14. Às vezes ele só quer "uma merda pronta": um time que **se coloca no lugar dele** ("deixa eu vestir a roupa de Luiz e ver se ele gosta disso") e fica **lapidando um produto até sair pronto**, olhando a vida dele de vários pontos de vista.
15. Ele quer um **time barato que não para**: tarefas bestas e bem específicas vão para modelos baratos ou grátis e sobem de modelo quando a cota acaba. Os agentes podem ser simples e "burros", um por tarefa.
16. Quer metodologia que **não seja chata**. "Muitas vezes eu não tenho paciência nenhuma para essas merdas."

## 2. O que já existe para você ler (leia tudo)

- `docs/research/2026-12-08-metodo-e-farm-de-agentes.md`: o relatório da primeira pesquisa, com o método "fatia + check", a Vitrine, o pixel e a escada de modelos.
- `docs/research/2026-12-08-notas/`: as 4 notas com as fontes (metodologias, ferramentas de orquestração, visualização do produto, UX e roteamento).
- A **pesquisa dos vídeos** (Karpathy e outros) que outra sessão já fez a partir de `docs/research/PROMPT-pesquisa-videos.md`. O resultado está em `docs/research/2026-12-08-metodologias-dos-videos.md`. Veja também se ela mudou o plano.
- `docs/superpowers/plans/2026-12-08-fatia-check-e-farm.md`: o plano atual.
- `docs/research/2026-12-02-agent-teams.md` e `docs/research/2026-12-03-efficient-claude-workflow.md`: pesquisas anteriores.
- `docs/design/` (rodadas de design com times concorrentes e avaliadores, `DECISION.md`, `eval-owner-persona.md`) e `docs/superpowers/specs/`.
- `PROMPT.md`, o prompt original do projeto, com princípios e o processo de design competitivo.
- `.shots/`: screenshots de todas as telas atuais. O harness é `scripts/shoot.mjs` e `scripts/shoot-sessions.mjs`.
- O código em `src/`, principalmente `src/shared/tasks.ts`, `src/shared/sessions.ts`, `src/main/board/*`, `src/main/claude/*` e `src/renderer/sessions/*`.

Se houver conflito entre a pesquisa dos vídeos e o relatório, não escolha no chute: diga qual é o conflito e qual lado tem mais evidência.

## 3. Fase A: decidir o método e a forma (sem código do app)

### A1. Unificar o método

Junte o relatório, as notas e a pesquisa dos vídeos num método só. Ele tem que responder:

- Como uma ideia do Luiz vira trabalho: o que é obrigatório de requisito e o que vira suposição.
- Como o trabalho é quebrado: feature, sala, tarefa, passo.
- Quem cria as branches. A recomendação atual é que seja o código do Urus, não o cérebro.
- Como o time de cada sala é montado.
- Como se prova que está pronto.
- Como o Luiz vê o que foi feito e entende as funcionalidades.
- Como funciona o modo "time que se coloca no lugar do Luiz e lapida até ficar pronto" (item 14).
- Como funciona o time barato que não para (item 15).

### A2. Desenhar o escritório (ou algo melhor)

O Luiz **não tem preferência** de como o escritório é feito. Você decide, e decide bem. Perguntas que o desenho tem que responder:

- Como o andar é dividido: uma sala por feature/branch? E como cada mesa ou time aparece dentro da sala?
- **Como os requisitos aparecem visualmente.** Por exemplo: um quadro na parede da sala com as linhas de aceite e o estado de cada uma, um hill chart, um story map. Escolha e justifique.
- Como os agentes **conversam** e como isso aparece (balões, mural, linha entre mesas).
- Como mostrar "precisa de você" sem virar barulho, e como esconder o que está parado.
- Como se navega: andar → sala → mesa → log, diff, Review ou Vitrine.
- Onde o produto aparece de forma visual (a Vitrine com screenshot antes/depois, uma tela na parede da sala, etc.).
- Como a tela fica **clean**: o que sai da interface atual.

**Regra da objeção.** O escritório em pixel não é sagrado. Se a pesquisa ou o teu julgamento acharem uma objeção séria, você pode propor jogar fora e fazer outra coisa. Mas o que você propuser tem que ser **claramente mais foda que o escritório**: mais bonito, mais claro, e mais divertido de acompanhar. Explique por que, lado a lado. O pixel só faz sentido se o Urus seguir multiagente. Se o método mudar isso, o pixel pode cair junto, mas aí a alternativa precisa entregar a mesma vibe.

### A3. Processo de design competitivo

Use o processo do `PROMPT.md` (seção 6) e de `docs/design/`:

1. Monte **3 times de design**. Cada um faz um mockup HTML navegável do escritório e do fluxo novo (entrada → sala → review → Vitrine), em dark e light.
2. Monte **avaliadores**: heurísticas de UX, acabamento de UI e um avaliador que **veste a roupa do Luiz**, usando os 16 itens da seção 1 como critério.
3. Rode quantas rodadas forem precisas. O critério de saída é: funcional e bonito como uma interface da Apple, claro como uma da Google, e com a vibe de pixel.
4. Salve tudo em `docs/design/escritorio/` (`team-a`, `team-b`, `team-c`, `eval-*.md`, `DECISION.md`, `shots/`).

Estratégia de modelos para esse trabalho: Opus só planeja e decide, Sonnet executa, Haiku faz o simples.

### A4. Atualizar o plano

Reescreva `docs/superpowers/plans/2026-12-08-fatia-check-e-farm.md` com o método unificado e o desenho escolhido. Edite o próprio arquivo, não crie outro, e marque no topo o que mudou. O plano tem que ter **passos pequenos**, cada um com os arquivos que mexe e o check que prova que terminou.

**Checkpoint com o Luiz.** Ao terminar a Fase A, mostre a ele:

- os prints do desenho vencedor;
- o resumo do método em 10 linhas;
- o plano.

Espere o OK antes da Fase B. É o único lugar onde você para obrigatoriamente.

## 4. Fase B: construir (vários dias)

Execute o plano do começo ao fim. Ele deve cobrir, no mínimo (ajuste a ordem se o plano disser outra):

1. **Entrada curta.**
   - Tarefa pequena vai sem pergunta, com as suposições editáveis no cartão.
   - Feature leva no máximo 3 perguntas, cada uma com resposta padrão, e um botão "Começar já".
   - Arquivos: `src/main/board/tools.ts` (`task_ask` e prompt do cérebro), `src/main/board/mcp.ts`, `src/renderer/sessions/intake.ts` e `src/shared/tasks.ts`.
2. **Sala = feature = branch**, criada pelo código do Urus.
3. **Estados enxutos.** Trabalhando, Precisa de você, Pronto pra ver, Feito, ou o que o desenho decidir.
4. **Screenshots no Review e Vitrine** com antes/depois, a frase da feature, o estado e uma linha no `CHANGELOG.md`.
5. **Squads dinâmicos por sala**: uma biblioteca pequena de papéis, e cada papel é um processo `claude` separado.
6. **O escritório** (ou a alternativa vencedora):
   - O estado dos agentes vem dos hooks do Claude Code.
   - Sprites **MetroCity da JIK-A-4 (CC0)**, ou arte própria.
   - Não use arte com licença restritiva, como a do Pixel Agent Desk.
7. **Modo "lapidar"** (item 14).
8. **Escada de modelos** (item 15): grátis → Codex → Sonnet, subindo quando a cota acaba ou o check falha.
9. **Limpar a interface**: tirar o que o desenho mandou tirar.
   - Se mexer em arquivos gigantes como `src/main/index.ts` (~52 KB) e `src/renderer/sessions/task.ts` (~52 KB), pode quebrar em módulos menores. Só faça isso onde já estiver mexendo.

Regras da Fase B:

- **Um passo de cada vez.** Ao fim de cada passo:
  - rode `npm test`, `npm run typecheck` e `node scripts/shoot-sessions.mjs`;
  - olhe os prints você mesmo;
  - corrija o que estiver feio ou quebrado antes de seguir.
- **Quem testa é você, não o Luiz.** Nunca diga que terminou sem teste verde e prints.
- Mantenha o padrão de código que já existe. Mudanças pequenas; não reescreva do teu jeito.
- **Branch `refactor/urus-v2`, um commit por passo. Nunca dê push.**
- Mantenha um diário em `docs/superpowers/plans/PROGRESSO.md`. Em cada passo, anote o que fez, o resultado dos testes, o caminho dos prints e o que ficou pendente. É por ele que o Luiz acompanha. Se a sessão cair, retome por ele.
- Não precisa esperar o OK do Luiz entre os passos da Fase B. Pare só se:
  - for algo irreversível;
  - uma decisão mudar o desenho aprovado;
  - um teste não passar de jeito nenhum.

## 5. Regras que nunca mudam

- **Sempre o CLI oficial `claude` como subprocesso**, com o login do Luiz. Nunca leia, copie ou reaproveite o token OAuth da assinatura: os termos da Anthropic proíbem desde fev/2026.
- **O Gemini CLI não é mais grátis com login Google** desde 18/06/2026. O caminho grátis do Google é o Antigravity CLI (`agy -p`). Antes de depender dele, teste se ele devolve a saída como subprocesso do Electron no Windows (a issue #76 relata que perde a saída). O degrau barato mais firme hoje é o `codex exec --sandbox workspace-write --json`.
- Código do trabalho do Luiz nunca vai para modelo grátis que pode treinar com os dados. No OpenCode, use só os modelos sem retenção e confira na documentação antes.
- Agente de sala nunca dá push. O merge é só pelo Accept.

## 6. Jeito do Luiz

- No chat: curto, direto, em português, como um amigo que manja. O detalhe vai pros arquivos.
- Dê a tua opinião e UMA recomendação. Se estiver dividido de verdade, diga qual escolheria.
- Não faça enquete. Pergunte em texto, uma pergunta por vez, e só quando travar.
- Solução simples. Ele não aceita código complexo sem necessidade.

## 7. Como saber que acabou

- A Fase A foi aprovada pelo Luiz.
- Todos os passos do plano estão feitos, com testes verdes e prints em `PROGRESSO.md`.
- Abrindo o Urus, o Luiz vê:
  - o escritório (ou a alternativa) com as salas e os agentes trabalhando e conversando;
  - os requisitos visíveis na sala;
  - a Vitrine com o que foi feito;
  - uma entrada que não pergunta demais.
- Um resumo final em 10 linhas, mostrando o que mudou e o que ficou de fora e por quê.
