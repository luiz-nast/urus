# Urus v3: uma porta só, o chef e só o escritório

Data: 2026-12-09. Revisada no mesmo dia, depois de três críticas. Esta página substitui as partes do `DECISION.md` (e do `METODO.md` §3 e §4, item 3) que falam da Entrada com Feature e Rápido, da tela antiga da tarefa, do Time e do revisor sempre presente.

## O que o Luiz disse (palavra dele)

- "A interface da forma antiga estava muito poluída." A tela antiga da tarefa (Etapas, Fatias, Plano) ainda aparece quando a sala tem problema. Ela precisa sumir.
- "A gente continua com a porra de um cérebro, builder, revisor, nada parece ter mudado." Os papéis e o fluxo parecem os mesmos da v1.
- "Fiquei confuso com os hiperparâmetros. Eu quero um painel do cook chief, mas esse agora está raso e confuso."
- "Dá preferência ao escritório de pixel."
- "A maioria das demandas eu vou descobrindo como fazer e o que fazer junto com o modelo. A interface tem uma porta de entrada, sem tipo de projeto."
- O caso que ele mais vai usar: "só tacando ideia e esperando ver execução na hora".
- Bug que ele viu: projeto novo sem commit, e a fatia falhou com "This project has no git commit yet…", em inglês, na tela antiga.

O Luiz mandou eu decidir. As decisões estão abaixo.

## Decisões

### 1. Uma porta só: o balcão do chef

O Andar, o escritório de pixel, tem embaixo um balcão sempre visível: "Fala com o chef". Não existe escolha de Feature ou Rápido.

**O balcão não pode custar o escritório.**
- É uma linha só, de 48 a 56 px, na largura da grade, embaixo das salas.
- O texto de exemplo diz o projeto: "Fala com o chef sobre recipe-box…". A dica `n` em damasco fica dentro dele.
- Enter manda. Shift+Enter faz nova linha.
- O botão "Nova feature" do cabeçalho sai. A porta é uma só.

**Teclado.**
- O balcão nunca ganha foco sozinho ao abrir.
- `n`, de qualquer tela de Sessions, vai para o Andar e foca o balcão.
- Esc sai do balcão e devolve o foco à grade de salas, e h/j/k/l voltam a andar.
- Com o balcão focado, a barra de status diz "Esc sai do balcão".

**O que acontece no Enter.**
- Em menos de 400 ms a sala nova aparece no Andar, com a placa e o chef na porta lendo ("O chef está lendo o pedido…"). Isso vem antes da triagem responder. Assim o dono vê que a ideia entrou e não aperta Enter de novo.
- O balcão limpa e continua focado, pronto para a próxima ideia. O dono fica no Andar: nada navega sozinho.
- A triagem e a criação da cópia da sala (`ensureCommit` e a worktree) rodam ao mesmo tempo. A cópia nunca é desperdício: a conversa também precisa dela.
- A linha "Agora:" da sala mostra a rota e o motivo. Por exemplo: "Faço já: é só trocar um texto." ou "Vamos conversar: tem uma escolha sua (quem pode entrar)." É assim que o dono vê uma triagem errada e usa a troca.
- O mural da sala ganha uma linha com os tempos: "Do Enter ao dev: 7,2 s (triagem 2,1 s, cópia 1,4 s)." Sem ela, ninguém sabe se a meta de 10 s vale.

**A triagem: uma pergunta curta ao Haiku, sem ferramentas.**
- `oneShot` com `model: 'haiku'`, `tools: []`, `maxTurns: 1`, `settingSources: []`, orçamento mínimo e prazo de 8 s. Sem ferramentas, nenhum arquivo do repositório decide a rota. Ler o código é trabalho do chef.
- Recebe o texto do dono. Devolve texto JSON, lido por um parser estrito em `shared` (como o `parseShowcase`), sem o `outputFormat` do SDK: ele termina numa volta de ferramenta e o `oneShot` não lê `structured_output`.
- A saída é só `{rota: 'ja' | 'conversar', titulo (até 60 caracteres), motivo, pronto}`. `pronto` é uma linha "pronto quando…". Campos a mais são ignorados.
- "Faço já" só quando `pronto` é concreto. `pronto` vazio vira "conversar". O Haiku não sente falta de informação; uma linha de pronto obrigatória é o jeito barato de forçar isso.
- Parse falho, prazo estourado, erro de cota ou cancelamento: a rota é "conversar", e o título é o `shortTitle(texto)`.
- A triagem nunca devolve check, comando ou brief reescrito. `pronto` é texto mostrado ao dono e ao dev; nunca roda.

Ela devolve uma de duas rotas.

**Faço já** (pequeno e claro, uma fatia dá conta):
- O Urus abre a sala na hora e um dev começa a fatia em segundos, pelo caminho do Rápido.
- A escada: Haiku primeiro, e Sonnet depois de 1 check falho (não 2). O dono está assistindo ao vivo; um segundo Haiku custa minutos de falha visível para poupar centavos. O plantão continua com `LADDER_FAILS = 2`.
- O check é o que o Urus detectou sozinho (`defaultCheck`, só em projeto confiável). Se não houver check, uma leitura por outro modelo entra no lugar (decisão 2).
- O dono vê a sala aparecer no escritório e o dev digitando.
- A meta: menos de 10 s entre o Enter e o dev aparecer trabalhando.
- **Fila.** Um "faço já" pode usar uma vaga além de "Quantos ao mesmo tempo", uma só de cada vez. Um segundo "faço já" com tudo ocupado espera, e a sala diz em "Agora:": "Na fila: começa quando <sala> terminar." O dono sempre vê a espera.

**Vamos conversar** (vago, grande ou com escolha que só o dono pode fazer):
- O balcão acende o "!" da sala e ela vai para "Precisa de você". Não puxa o dono para dentro.
- A conversa com o chef acontece dentro da sala de pixel, numa sessão do SDK por sala (`claude.send` com resume, como hoje), no Opus.
- O chef pergunta em cartões, com a resposta recomendada marcada, como no `pedido.ts` do V7. Não há limite de perguntas: o dono descobre junto com o modelo. Cada volta mostra de 1 a 3 cartões.
- "Faz assim mesmo" fica sempre visível. Ele é o mesmo ato que o dono escrever "faz assim mesmo": o chef planeja com o que tem.
- Quando o chef sabe o bastante, ele mostra o plano em fatias, cada uma com a prova.
- O botão principal é "Pode fazer" (Enter ou `a`). Ele aprova; o check novo ainda precisa do OK, como na regra de segurança.
- **Tamanho da fatia, regra do plano.** Cada fatia cabe numa rodada de dev dentro de `LIMIT_MS` (20 min) e fica abaixo de `isRisky` (até 5 arquivos, até 200 linhas). Se o chef sabe que uma fatia vai passar disso, ele a marca arriscada de saída, e a leitura entra. Um plano com mais de umas 5 fatias vira uma segunda sala.

**Um nome por ação** no `pedido.ts`:
- "Começar já" vira "Faz assim mesmo".
- "Me interroga" e o limite de 3 perguntas (`ASK_CAP`) saem. Toda conversa nasce com `deep`, e o cabeçalho perde o "de 3".
- "Aprovar e abrir a sala" vira "Pode fazer".
- "Mandar ao cérebro" e "o cérebro escreveu" viram chef.

**As trocas de rota.** A triagem pode errar, e o dono corrige:
- Na sala de "faço já": "Na verdade, vamos conversar" (`c`). Para o dev, não junta nada, manda as fatias não terminadas de volta, liga a conversa (`mode` interview, `deep`, estado shaping), mantém a worktree e a branch, e dá ao chef o pedido e a diff parcial do dev como contexto.
- Na conversa: "Faz já" (`f`). É o mesmo `startNow` mais `openRoom` de hoje: o chef planeja com o que tem. Não cria um cartão rápido novo, que perderia a conversa. O `autoApprove.safe()` continua barrando um check que o chef escreveu.
- `c` e `f` não colidem com as teclas da Sala (h/l, 1-4, Enter, Esc, t).

### 2. Os papéis: chef e devs, e quem prova é o check

O fluxo por baixo muda, não só o nome. O fluxo mais eficiente com o Claude é: entender → planejar → fazer em fatias → provar com teste.

**Chef** (era o "cérebro", Opus):
- Conversa com o dono, lê o código e planeja.
- É o único com quem o dono fala.
- O prompt do chef diz para ele falar "chef" e "dev".

**Devs** (eram os "builders", Sonnet, ou Haiku no "faço já"):
- Cada fatia roda num processo novo, só com o plano, e termina com a prova.

**A prova é o check, rodado pelo Urus.** O "revisor" deixa de ser um personagem fixo. A leitura por outro modelo (Sonnet, ou Opus quando arriscada pelo tamanho, como `helpers.ts` faz hoje) acontece só quando:
- a fatia é arriscada (`isRisky`, ou marcada pelo chef);
- nenhum check rodou na fatia;
- o dono pede (ato novo `readDiff`, que roda `helpers.review(id)` forçado).

Isso é uma decisão, não algo que a pesquisa prova. O `METODO.md` §3 diz "Revisor: sempre em Feature". Este texto passa por cima disso: a sobrescrita "Feature sempre tem revisor" (`helpers.ts`) sai, e o `reviewDue` passa a depender só da política e do risco. Os testes do `reviewDue` mudam; não são apagados. O motivo é custo: um revisor mandado achar problema sempre acha algo, e a prova de verdade é o check. O risco é que uma mudança de lógica que passa num check raso só seja vista pelo dono na Review.

A leitura aparece como um recado no mural ("li a diff: …"), não como uma mesa sempre ocupada.

**Lentes e Lapidar.** A `lensReview` deixa de rodar sozinha em cada fatia que chega à Review. As lentes rodam só pelo botão na Review e no Lapidar. Lentes e rodadas do Lapidar são recados no mural, nunca mesas.

**No escritório, o elenco é este e só este:**
- o chef, quando o chef está envolvido;
- os devs;
- a mesa de leitura, só enquanto uma leitura roda.

A sala de "faço já" mostra uma mesa de dev, com a placa "Faço já". "Plantão, noite" nunca aparece de dia numa sala de "faço já". Não há mesas de lente.

**O texto da interface diz "chef" e "dev".** Não aparecem "cérebro", "builder" nem "revisor". Os nomes no código (`brain`, `builder`, `reviewer`) ficam. Histórico salvo no board ("Builder começou") é traduzido na hora de mostrar; o `board.json` não é reescrito.

**O texto do sistema é pt-BR.** Títulos dos pedidos, barra de status ("dev 2: rodando o check: npm run typecheck"), linhas de permissão ("Quer rodar git rm -r…"), descrições do elenco e erros do processo principal passam por um mapa pt-BR. O texto que os agentes escrevem fica como veio.

### 3. Só o escritório: a tela antiga da tarefa morre

Todo estado de sala acontece na Sala de pixel ou nas telas novas: pedido, Review, Lapidar e Mesa.

**O cartão de problema não cobre a cena.** Ele fica na faixa de baixo, no lugar de "Agora:/E agora?" ou estendendo essa faixa, como a sala-parada de hoje. Nunca em cima das mesas. O personagem travado mantém o "!": a cena é a explicação de quem travou.

**Um problema por vez.** O cartão mostra o pedido mais urgente da sala (o `RANK` do `buildNeeds`), respeita a fatia selecionada e mostra "+N outro". `p` passa para o próximo.

**O botão principal e a tecla de cada tipo:**

| Tipo | Principal (damasco) | Outras ações |
|---|---|---|
| check falhou | Tentar de novo (`t`) | Mandar recado (`r`), Ver o que falhou (`s`), Editar o check (`e`), Aceitar mesmo assim (só fatia em review, pede confirmação) |
| tempo limite, erro do dev | Tentar de novo (`t`) | Editar o check (`e`), Descartar sala |
| sala parada, sem commit | Tentar de novo (`t`) | Descartar sala |
| conflito de merge | Resolver o conflito (`o`) | as de hoje do `mountConflict` (`m`, `x`, com a confirmação de duas teclas) |
| achado grave | Mandar recado (`r`) | Ver na Review, Dispensar o achado |
| permissão | Deixar uma vez (`y`) | Sempre neste projeto (`s`), Não deixar (`x`) |
| pasta dentro de outro repositório | Criar repositório aqui | — |

- "Aceitar mesmo assim" junta código vermelho, então é secundário e pede confirmação. Só funciona com a fatia em review (`acceptStep` exige status review).
- **Permissão:** a tecla só arma o botão; Enter responde; Esc cancela. É a regra do `task.ts` hoje. Um "y" perdido nunca dá ferramenta a ninguém.
- `n` não é mais "negar": `n` é o balcão.

**Reaproveitar, não reescrever.** `mountCheckFailed`, `mountConflict`, `failNote`, `restartNotice` e `confirmDiscard` (de `states.ts`) ficam e passam a montar dentro do cartão da Sala. Eles já têm as teclas, a confirmação de duas teclas do merge e o formulário de editar o check.

**Para onde vai cada coisa da tela antiga:**

| Ação do `task.ts` | Casa nova |
|---|---|
| Ver o que falhou | Mesa do dev, aberta na saída do check (sem tela nova) |
| Editar o check | Cartão de problema (`e`) |
| Diff | Review |
| Estacionar, Descartar sala | Menu no cabeçalho da Sala |
| Devolver com uma nota, devolver com achados escolhidos | Mandar recado (`r`), com os achados marcáveis |
| Linha para o CLAUDE.md (learnDraft) | Review, junto do recado |
| Dispensar achado | Cartão de achado e Review |
| Aceitar por fatia | Review |
| Parar | Menu no cabeçalho da Sala |
| Descartar plano | pedido ("Começar de novo") |
| Permissão por fatia | Cartão de permissão |
| Pedidos de mold (sem sala) | "Precisa de você" e Chef > Mais ajustes |

**Estados que hoje caem no `task:` e precisam de casa:**
- sala pronta para review cujas fatias não têm check (`verdict.noCheck`): Review, com "sem prova: o teste é você". É o caso normal de um "faço já" em projeto novo;
- achados abertos não graves (`verdict.open`): Review;
- mistura de fatias com falha e em review: Sala, com o cartão do pedido mais urgente;
- sala feita ou juntada, aberta pela Memória, Vitrine ou Andar: Sala só de leitura;
- sala estacionada: Sala só de leitura, com "Retomar".

**A rota vira uma função total e testada.** O ramo `task` do `screenKey` (renderer `index.ts`) vira uma função pura em `shared`: `routeOf(snap, id)` → `'room' | 'pedido' | 'review' | 'lapidar' | 'mesa'`. Um teste passa por todo Room × tipo de pedido × etapa, inclusive estacionada e juntada, e garante que nada cai num fallback.

A rota `task:` some. O código da tela antiga (`task.ts`, `task.css`, a variante `strip` do `floor.ts`, `TASK_HINTS` e a notificação "Abra a tarefa" do processo principal) sai do bundle. O `task.ts` não tem teste de unidade, então a contagem não cai por ele; qualquer teste removido é listado no passo.

### 4. Painel do chef no lugar dos hiperparâmetros

A aba "Time" vira **Chef**. Abre com uma frase que resume o estado: "Hoje: até US$ 2 por pedido, 2 salas juntas, te mostro o plano antes."

Tem três controles. Cada um é um controle segmentado, com as teclas 1/2/3 e as setas.

| Controle | Opções | O que mexe por baixo |
|---|---|---|
| Quanto gastar por pedido | Pouco, Normal, Muito (com o valor em US$ ao lado) | orçamento do cartão e da sala |
| Quantos ao mesmo tempo | 1, 2 ou 3 salas | parallel |
| Quanto me perguntar | Só o essencial, Me mostra o plano, Me pergunta tudo | rota, aprovação do plano, autonomia |

**Valores de "Quanto gastar"** (cartão / sala, em US$):

| Pouco | Normal (padrão) | Muito |
|---|---|---|
| 1 / 3 | 2 / 5 | 5 / 15 |

Um valor salvo que não é nenhum dos três aparece como "Personalizado". O orçamento também limita a conversa do chef, não só os cartões.

**"Quanto me perguntar"** é uma configuração nova do projeto, no padrão `readX/writeX` de `claude/meta.ts`:

| Nível | Triagem | Rota | Plano | Autonomia |
|---|---|---|---|---|
| Me pergunta tudo | não roda | sempre conversar | "Pode fazer" | como está |
| Me mostra o plano (padrão) | roda | a da triagem | "Pode fazer" | edits na worktree, se confiável |
| Só o essencial | roda e prefere "faço já" quando `pronto` é concreto | a da triagem | "Pode fazer"; o chef recomenda e segue | edits na worktree, se confiável |

- A configuração ganha da triagem: "Me pergunta tudo" com uma ideia pequena ainda vai para conversar.
- "Pode fazer" existe em todo nível. Nenhum nível aprova sozinho um check novo nem um comando escrito por agente: o portão do `autoApprove.safe()` não muda.
- Projeto não confiável fica em "ask" em qualquer nível (o servidor já recusa). O controle mostra por quê.
- Edits na worktree da sala não tocam a pasta do dono; desfazer é não aceitar.

Abaixo dos controles:
- **Na cozinha agora:** cada sala com o que o chef e os devs estão fazendo, numa linha. Enter abre a sala.
- **Gasto:** hoje e na semana, com a barra do plano do Claude.
- **Mais ajustes:** fechado por padrão. Ali ficam o resto (modelos, leitura por outro modelo off/risky/always, molds, lentes e "Checks encontrados" com o "Usar em N fatias"), com uma frase cada, em pt-BR. "Checks encontrados" é o portão humano dos comandos que os agentes rodam; ele não pode sumir.

O painel "Precisa de você" do Andar continua onde está.

### 5. Projeto sem commit nunca trava

Na primeira sala de um projeto sem commit, o Urus faz sozinho o primeiro commit com o que já existe. Se não houver arquivo nenhum, ele faz um commit vazio.

**Só quando é seguro:**
- quando não há repositório nenhum (`git rev-parse --show-toplevel` falha), ou quando o topo do repositório é a pasta do projeto e o HEAD ainda não nasceu;
- se a pasta está dentro de outro repositório, nada é feito sozinho. Aparece o cartão "Esta pasta está dentro de outro repositório", com um botão explícito.

**Sem segredo e sem lixo.** Se a pasta não tem `.gitignore`, o Urus escreve um mínimo antes: `.env*`, `*.pem`, `*.key`, `node_modules`, `dist`, `build`, `.venv`, `__pycache__`.

Nada aparece para o dono, a não ser um recado do Urus no mural: "Fiz o primeiro commit do projeto (N arquivos; deixei .env de fora) pra sala ter a própria cópia." O recado diz o que ficou de fora.

A sala que já falhou por isso usa o "Tentar de novo" que já existe: o ato `retry` põe a fatia em ready, e a nova abertura faz o commit. Não há um segundo caminho de commit.

## Rejeitado e por quê

- **Campo `sala` na triagem, para juntar uma ideia a uma sala aberta.** Uma ideia ligada à sala errada é pior que uma sala a mais. Para continuar uma sala, o dono usa o recado dentro dela. O conflito de merge, se vier, tem cartão próprio. Rever depois da prova ao vivo.
- **Campo `arquivos` na triagem.** Ninguém usa. A triagem não lê código.
- **"Faço já" fora do limite, sem teto.** Várias ideias seguidas abririam salas sem fim e estourariam a cota. Fica uma vaga extra, e o resto mostra a fila.
- **Prazo da triagem de 12 s ou de 6 s.** Fica 8 s: 12 s come a meta de 10 s, e 6 s corta Haiku em partida fria no Windows.
- **Botão "Nova feature" que só foca o balcão.** Duas portas para a mesma coisa. Sai.
- **Refazer os sprites no estilo blocado do vencedor.** Fora do escopo desta v3. Fica como risco anotado.

## Passos de construção

Cada passo segue as regras da Fase B:
- vitest passa e a contagem não cai, exceto por testes de recurso removido (diga quantos e por quê);
- typecheck limpo;
- o shoot roda sem erro de console;
- os prints são vistos nos dois temas;
- toda cena prepara o próprio estado e não depende da ordem;
- todo texto novo, desde o P1, diz chef e dev e é pt-BR;
- um commit por passo, sem push.

### P1: sem commit não trava

O quê:
- Decisão 5. Em `runner.workdir` (`runner.ts`), troque `throw new BoardError(NO_COMMIT)` por `await git.ensureCommit()` e um recado `say` do `'urus'`. Ponha `ensureCommit` no `Pick` de `RunnerDeps.git`.
- `ensureCommit` ganha as guardas: só sem repositório ou com o topo igual à pasta e HEAD não nascido; `.gitignore` mínimo quando falta; devolve quantos arquivos e o que ficou de fora.
- Pasta dentro de outro repositório: `NO_COMMIT` vira o motivo do cartão "Esta pasta está dentro de outro repositório". `NO_COMMIT` fica só para esse caminho de falha.
- Confira que `av()` e o mural mostram quem fala `'urus'`.

Check:
- `tests/runnergit.test.ts` ("no commit fails the card") é reescrito, não apagado: afirma o commit sozinho e o recado.
- Testes novos: pasta aninhada não faz `git init`; sem `.gitignore` o `.env` fica de fora; duas salas juntas fazem um commit só.
- Os quatro checks da Fase B.

### P2a: o cartão de problema na Sala

O quê:
- Decisão 3, sem apagar nada. A tela antiga ainda compila, mas nenhuma rota chega nela.
- `routeOf(snap, id)` em `shared`, usada pelo `screenKey`.
- O cartão na faixa de baixo da Sala para cada tipo do `buildNeeds`, com `mountCheckFailed`, `mountConflict`, `failNote`, `restartNotice` e `confirmDiscard` montados nele. Teclas da tabela, "+N outro" com `p`, permissão arma e Enter responde.
- As casas novas da tabela "Para onde vai cada coisa", inclusive o menu do cabeçalho da Sala, a Sala só de leitura e o "sem prova: o teste é você" na Review.
- Mapa pt-BR para títulos dos pedidos e linhas de permissão.

Check:
- Teste do `routeOf` com todo Room × tipo × etapa, sem fallback.
- Cenas novas: `sala-check-falhou`, `sala-tempo-limite`, `sala-sem-commit`, `sala-conflito`, `sala-achado`, `sala-permissao` e `sala-dois-pedidos`, nos dois temas. A cena `keys` aperta `t`, `p` e a permissão (`y` e Enter) a partir do body.
- Os quatro checks.

### P2b: a tela antiga sai

O quê:
- Apague a rota `task:`, `task.ts`, `task.css`, a variante `strip` do `floor.ts`, `TASK_HINTS` e a notificação "Abra a tarefa" (`index.ts` do main).
- Apague de `states.ts` só o que ninguém mais usa depois do P2a.
- Reescreva as cenas do shoot que abriam a tela antiga.

Check:
- Liste os testes removidos e por quê (o `task.ts` não tem teste de unidade).
- `grep` por `task:` e por `tk-` no renderer volta vazio.
- Os quatro checks, com o shoot completo.

### P3: chef e devs

O quê:
- Decisão 2. Troque o texto antigo da interface por chef e dev (uns 27 arquivos de `src`, e os testes em `chat.test.ts` e `sessions.test.ts`). Os identificadores ficam.
- Histórico salvo ("Builder começou") traduzido na hora de mostrar.
- Elenco: `buildAndar` e `buildRoom` mostram só chef, devs e a mesa de leitura enquanto lê. Sem plantão de dia em "faço já", sem mesas de lente.
- O `reviewDue` sem a sobrescrita de Feature; a leitura entra por risco, por falta de check ou pelo ato `readDiff`. Vira recado no mural.
- A `lensReview` deixa de rodar sozinha.
- O prompt do chef fala chef e dev. Barra de status, descrições do elenco e erros do processo principal passam pelo mapa pt-BR.

Check:
- Testes do `reviewDue` atualizados, com o caso "sem check, lê"; teste de que a lente não roda sozinha; teste do `readDiff`.
- `grep -ri "cérebro\|builder\|revisor"` nas strings do renderer volta vazio.
- Os quatro checks, com `andar`, `sala` e `mesa` comparados ao vencedor.

### P4a: a triagem por baixo

O quê:
- O parser estrito em `shared` e o ato `balcao` no main: sala otimista na hora, triagem e worktree em paralelo, linha de tempos no mural.
- `createTask` aceita `mode` e `deep`; toda conversa nasce `deep`, e `ASK_CAP` sai.
- "Faço já": escada Haiku → Sonnet depois de 1 falha só na sala rápida; uma vaga extra e o "Na fila: começa quando <sala> terminar".
- A conversão "Na verdade, vamos conversar" numa função de `shared`, com testes próprios.
- "Me pergunta tudo" pula a triagem (o mapeamento completo é do P5; aqui só a leitura da configuração, com padrão "Me mostra o plano").

Check:
- Testes da triagem: parse ok, lixo, campos a mais ignorados, prazo estourado vira conversar, `pronto` vazio vira conversar, título cortado e título de reserva.
- Testes da fila e da escada.
- Testes da conversão (fatias voltam, worktree e branch ficam, o chef recebe a diff).
- Os quatro checks.

### P4b: o balcão na tela

O quê:
- O balcão no Andar, com o layout, o teclado e a dica da decisão 1. A sala otimista e a rota em "Agora:".
- As trocas `c` e `f` na Sala; "Faz já" é `startNow` mais `openRoom`.
- O `pedido.ts` com um nome por ação: "Faz assim mesmo", "Pode fazer" (Enter ou `a`), sem "Me interroga" e sem "de 3".
- A Entrada antiga sai, com tudo o que dependia dela: o "Virar sala" do `ask.ts` vai para a conversa com o resumo; o botão de primeira vez em `states.ts`; `#sx-new` e a dica "n nova feature"; as entradas da paleta de comandos.
- Em `tests/intake.test.ts` saem só os 2 testes de `suggest()`; os de `shortTitle` são movidos.

Check:
- Cenas: `balcao` (aperta `n` do body, digita, Enter, Esc, `l`), `balcao-conversa`, `balcao-fila` e `sala-faco-ja`, nos dois temas. O rascunho do balcão é fixo por cena e limpo no início dela.
- Os quatro checks. O balcão não tem print aprovado; ele é julgado do zero nos dois temas, contra o resto do vencedor.

### P5: painel do chef

O quê:
- Decisão 4: a aba Chef no lugar de Time, com a frase de resumo, os 3 controles segmentados (1/2/3 e setas) e as tabelas de valores.
- "Quanto me perguntar" salvo no padrão `readX/writeX`, ligado à rota, ao plano e à autonomia. Controle travado com o motivo em projeto não confiável.
- "Na cozinha agora" (Enter abre a sala), o gasto e "Mais ajustes" fechado, com "Checks encontrados" dentro.

Check:
- Testes do mapeamento puro: cada nível × rota → (TaskMode, deep, autoApprove, autonomia); valor salvo fora dos três vira "Personalizado"; "Me pergunta tudo" ganha de "faço já"; nenhum nível libera check novo.
- Cena `chef`, nos dois temas.
- Os quatro checks.

### P6: fecho

O quê:
- O `METODO.md` §3 e §4 atualizados com a decisão do revisor.
- O README e o PROGRESSO.
- Na `PROVA-AO-VIVO.md`, uma prova nova: medir o Enter → dev num projeto novo, sem commit, no Windows, e anotar se a meta de 10 s vale.
- O instalador: `npm run dist`. Não instale; quem instala é o Claude principal.

Check:
- O shoot completo, com os prints vistos nos dois temas.
- Os quatro checks.
