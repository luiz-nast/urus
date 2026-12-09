# Urus v3: uma porta só, o chef e só o escritório

Data: 2026-12-09. Esta página substitui as partes do `DECISION.md` que falam da Entrada com Feature e Rápido, da tela antiga da tarefa e do Time.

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

O Andar, o escritório de pixel, tem embaixo um balcão sempre visível: "Fala com o chef". É uma caixa de texto que manda com Enter. Não existe escolha de Feature ou Rápido. A tecla `n` foca o balcão.

O chef decide a rota. A primeira resposta tem que ser rápida, então a triagem é uma pergunta curta e só leitura, no Haiku. Ela devolve uma de duas rotas.

**Faço já** (pequeno e claro, uma fatia dá conta):
- O Urus abre a sala na hora e um dev começa a fatia em segundos. É a escada Haiku → Sonnet que já existe no Rápido.
- O dono vê a sala aparecer no escritório e o dev digitando.
- A meta: menos de 10 s entre o Enter e o dev aparecer trabalhando.

**Vamos conversar** (vago, grande ou com escolha que só o dono pode fazer):
- Abre a conversa com o chef dentro da sala de pixel.
- O chef pergunta em cartões, com a resposta recomendada marcada, como no `pedido.ts` do V7. Não há limite de 3 perguntas: o dono descobre junto com o modelo.
- Quando o chef sabe o bastante, ele mostra o plano em fatias, cada uma com a prova.
- Há um botão principal, "Pode fazer". Ele aprova; o check novo ainda precisa do OK, como na regra de segurança.
- O dono pode a qualquer hora escrever "faz assim mesmo", e o chef planeja com o que tem.

Se a triagem tiver dúvida, a rota é "vamos conversar". A triagem também pode errar, e o dono corrige: na sala de "faço já", "Na verdade, vamos conversar" vira conversa, e na conversa, "Faz já" vira uma fatia.

### 2. Os papéis: chef e devs, e quem prova é o check

O fluxo por baixo muda, não só o nome. A pesquisa do método (`docs/design/escritorio/METODO.md`, "sala provada") diz que o fluxo mais eficiente com o Claude é este: entender → planejar → fazer em fatias → provar com teste. Revisão por outro modelo só quando há risco.

**Chef** (era o "cérebro", Opus):
- Conversa com o dono, lê o código e planeja.
- É o único com quem o dono fala.

**Devs** (eram os "builders", Sonnet, ou Haiku no "faço já"):
- Cada fatia roda num processo novo e termina com a prova.

**A prova é o check, rodado pelo Urus.** O "revisor" deixa de ser um personagem fixo:
- A leitura por outro modelo acontece só quando a fatia é arriscada (`isRisky`) ou quando o dono pede.
- Aparece como um recado no mural ("li a diff: …"), não como uma mesa sempre ocupada.
- As lentes e o Lapidar continuam como botão na Review, não como personagem.

No escritório:
- A sala mostra o chef e os devs.
- Uma mesa de revisão aparece só enquanto alguém lê.
- O texto da interface diz "chef" e "dev". Não aparecem "cérebro", "builder" nem "revisor".

### 3. Só o escritório: a tela antiga da tarefa morre

Todo estado de sala acontece na Sala de pixel ou nas telas novas: pedido, Review, Lapidar e Mesa. Isso inclui:
- check falhou;
- tempo limite;
- erro do dev;
- conflito de merge;
- achado grave;
- pedido de permissão;
- sala parada;
- sem commit.

O problema aparece na faixa "Agora:", num cartão sobre a cena, com as ações (Tentar de novo, Mandar recado, Ver o que falhou, Aceitar mesmo assim, Resolver o conflito). Tudo em pt-BR, com teclas.

A rota `task:` some. O código da tela antiga (`task.ts` e as partes de `states.ts` que só ela usa) sai do bundle, e os testes da tela antiga saem junto com ela.

### 4. Painel do chef no lugar dos hiperparâmetros

A aba "Time" vira **Chef**. Tem três controles, em português simples:

| Controle | Opções | O que mexe por baixo |
|---|---|---|
| Quanto gastar por pedido | Pouco, Normal, Muito (com o valor em US$ ao lado) | orçamento do cartão e da sala |
| Quantos ao mesmo tempo | 1, 2 ou 3 salas | parallel |
| Quanto me perguntar | Só o essencial, Me mostra o plano, Me pergunta tudo | autonomia, aprovação do plano, conversa antes |

Abaixo dos controles:
- **Na cozinha agora:** cada sala com o que o chef e os devs estão fazendo, numa linha.
- **Gasto:** hoje e na semana, com a barra do plano do Claude.
- **Mais ajustes:** fechado por padrão. Ali ficam o resto (modelos, revisor, molds e lentes), com uma frase cada, em pt-BR.

O painel "Precisa de você" do Andar continua onde está.

### 5. Projeto sem commit nunca trava

Na primeira sala de um projeto sem commit, o Urus faz sozinho o primeiro commit com o que já existe. Se não houver arquivo nenhum, ele faz um commit vazio. Nada aparece para o dono, a não ser um recado no mural: "Fiz o primeiro commit do projeto pra sala ter a própria cópia."

A sala que já falhou por isso ganha "Tentar de novo", que faz o commit e roda.

## Passos de construção

Cada passo segue as regras da Fase B:
- vitest passa e a contagem não cai, exceto pelos testes da tela antiga removida (diga quantos e por quê);
- typecheck limpo;
- o shoot roda sem erro de console;
- os prints são vistos nos dois temas;
- um commit por passo, sem push.

### P1: sem commit não trava

Faça a decisão 5:
- `git.ts:75` já tem o código que cria o repositório e o primeiro commit. Chame esse código sozinho, antes de criar a worktree, quando o projeto não tem commit.
- Mensagem em pt-BR no mural.
- Testes.

### P2: só o escritório

Faça a decisão 3:
- Todo estado de sala vai para a Sala ou as telas novas.
- Faça o cartão de problema na Sala para cada tipo de pedido do `buildNeeds`.
- Tire a rota `task:` e a tela antiga.
- Cenas novas no shoot: `sala-check-falhou`, `sala-conflito`, `sala-achado` e `sala-permissao`, nos dois temas.

### P3: chef e devs

Faça a decisão 2:
- Renomeie na interface: o texto diz chef e dev.
- O revisor sai do elenco fixo. A leitura por outro modelo fica só para fatia arriscada ou quando o dono pede, e vira recado no mural.
- Atualize `buildAndar` e `buildRoom` (as mesas), o Andar, a Sala, a Mesa e os textos.
- Atualize as cenas.

### P4: o balcão do chef

Faça a decisão 1:
- O balcão no Andar, sempre visível, com a tecla `n`.
- A triagem é uma pergunta só leitura, no Haiku, com saída estruturada {rota, título curto, motivo}. Se falhar, a rota é conversar.
- A rota "faço já" usa o caminho do Rápido.
- A rota "conversar" usa a conversa do chef com os cartões do `pedido.ts`, sem limite de 3 perguntas, e "Pode fazer".
- Na sala, as trocas "Na verdade, vamos conversar" e "Faz já".
- A Entrada antiga, com a escolha de tamanho, sai.
- Testes da triagem: o parse da resposta, a falha virar conversa e o título.
- Cenas `balcao`, `balcao-conversa` e `sala-faco-ja`.

### P5: painel do chef

Faça a decisão 4:
- A aba Chef no lugar de Time, com os 3 controles mapeados para o que existe.
- "Na cozinha agora", o gasto e "Mais ajustes" fechado.
- Testes do mapeamento dos 3 controles para os valores de baixo.
- Cena `chef`, nos dois temas.

### P6: fecho

- O README e o PROGRESSO.
- O shoot completo, com os prints vistos.
- O instalador: `npm run dist`. Não instale; quem instala é o Claude principal.
