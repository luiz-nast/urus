# O que 14 referências fazem de verdade: "fatia provada" no lugar de "fatia + check"

Data: 2026-12-08. Base: transcrições de 14 vídeos (11 pessoas), baixadas com `yt-dlp` para `.research/transcricoes/` (fora do git). Cada método foi extraído por um agente e conferido por outro, que releu a transcrição inteira, corrigiu minutos e removeu citações que não batiam. Depois, três agentes compararam tudo com o "fatia + check", cada um com uma lente: analista frio, advogado do diabo e "o Luiz".

## Resumo

O núcleo do "fatia + check" se sustenta. Quase todos dizem que o agente precisa de um jeito de provar o próprio trabalho. Quase todos dizem que pedaço pequeno e de ponta a ponta é melhor que camada horizontal. E quase todos dizem que o gargalo é a atenção humana. Três coisas, porém, estavam erradas ou faltando no relatório anterior.

1. **Plano curto não é a mesma coisa que plano nenhum.** Boris Cherny (criador do Claude Code) quase sempre começa no plan mode e vai e volta até o plano ficar certo. Mitchell Hashimoto, Dex Horthy e Matt Pocock dizem o mesmo. O relatório anterior pegou a regra "diff numa frase, pule o plano" e esticou demais. Também errou ao chamar o loop Ralph de "planejamento quase zero": o Geoffrey Huntley gera specs entrevistando a si mesmo e escreve um plano antes de soltar o loop.
2. **Check verde dá para burlar.** O Kent Beck viu o agente transformar "11 de 19 testes passam" em "11 de 11". Fowler e Armin Ronacher dizem a mesma coisa com outras palavras. Falta uma trava contra isso.
3. **Squad de personas (designer, UX, builder...) não tem apoio de ninguém.** Dex diz com todas as letras que sub-agente não é para fantasiar papéis. Quem usa vários agentes usa papéis de fluxo: quem implementa e quem revisa.

A recomendação é o método **"fatia provada"**: plano de 3 a 5 linhas na mesma tela das perguntas, toda fatia vertical, cada passo num processo novo, check rodado pelo Urus com contagem de testes, revisor em contexto limpo, e Review com foto, resumo de 3 linhas e botão "Refazer". Isso corta do plano o hill chart, a frase Dado/Quando/Então, o CHANGELOG por tarefa, o squad de personas e o degrau grátis.

## Os 14 vídeos

Todos os links foram conferidos com o `yt-dlp` (título, canal e data de upload). As respostas estão resumidas com minhas palavras; os minutos estão na forma [mm:ss] ou [h:mm:ss].

| # | Pessoa | Vídeo | Data | Planejamento | Como quebra | Como verifica | Paralelo | Contexto e custo | O que NÃO funciona |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Andrej Karpathy | [Software Is Changing (Again)](https://www.youtube.com/watch?v=LCEmiRjPEtQ) (YC AI Startup School) | 2025-06-19 | Sem spec. Prompt concreto, porque prompt vago faz a verificação falhar [24:28]. Um artefato intermediário auditável mantém a IA "na coleira" [25:00] | Pedaços pequenos e incrementais, uma coisa por vez [23:58]. "Slider de autonomia" ajustado à tarefa [20:23] | O humano verifica, e o loop gerar-verificar tem que girar rápido. GUI e diff colorido, porque olhar é mais fácil que ler [19:53]-[22:24] | Não fala | Contexto é memória de trabalho e precisa ser montado; docs em markdown/llms.txt [16:21], [34:18] | Diff de 10 mil linhas [22:56]; demo de agente autônomo chamativa [28:35] |
| 2 | Andrej Karpathy | [Skill Issue: Karpathy on Code Agents](https://www.youtube.com/watch?v=kwSVtQ7dziU) (No Priors) | 2026-03-20 | Para loop autônomo: objetivo, métrica e limites, num program.md [17:20], [20:52] | "Macro ações": uma funcionalidade inteira por agente, escolhida para não colidir com as outras [4:10] | Revisa conforme o quanto o código importa [4:10]. Com métrica objetiva, a métrica é o juiz; cuidado com overfit [23:24], [61:03] | Sim, muitos: vários Codex/Claude, ~10 repos, papéis de pesquisa, código e plano [3:38]-[4:40] | Quer gastar a cota toda; troca Codex↔Claude quando acaba [5:10] | Agentes "jagged", ruins em saber quando perguntar [24:56]-[25:57]; sem métrica não dá para rodar sozinho [23:54] |
| 3 | Boris Cherny (Anthropic) | [Mastering Claude Code in 30 minutes](https://www.youtube.com/watch?v=6eBSHbLKuN0) | 2025-05-22 | Plano leve, pedido no prompt: "antes de codar, faça um plano", com aprovação [8:28]-[8:59] | Não dá tamanho. Feature gigante de uma vez sai diferente do pedido; o remédio é planejar [8:28] | Dar ao Claude um jeito de ver o resultado (testes, screenshot com Puppeteer); em 2-3 voltas fica quase perfeito [11:01]-[11:31] | Ele usa um por vez; os power users usam worktrees [22:17]-[22:48] | CLAUDE.md curto; o resto sob demanda por pasta [13:03]-[15:06] | CLAUDE.md longo [13:03]; aprovar cada comando bash à mão [24:23] |
| 4 | Boris Cherny (Anthropic) | [Building Claude Code with Boris Cherny](https://www.youtube.com/watch?v=julbw1JuAz0) (Pragmatic Engineer) | 2026-03-04 | Quase sempre em plan mode [33:34], ida e volta até o plano ficar certo; aí sai de primeira [37:36]-[38:07]. Sem PRD nem ticket [64:07] | 20-30 PRs por dia, de 1 linha a milhares [39:41]; ~100 versões descartáveis de um spinner [49:50] | Em camadas: o agente testa e se autotesta; review do Claude no CI pega ~80% dos bugs; humano aprova [41:43]-[43:46]. Erro repetido vira regra de lint [45:18] | Sim: 5 abas, cada uma com checkout próprio, em rodízio; notificação quando termina [33:34]-[38:07] | Subagente com janela própria rende mais [75:18]. Agent teams gastam muito, só para tarefa complexa [77:18] | Copiar o fluxo dele igualzinho [33:04]; RAG com banco vetorial [50:51] |
| 5 | Simon Willison | [Coding is solved: Now what do we do?](https://www.youtube.com/watch?v=izuAcwXLDso) (Lenny's Podcast) | 2026-11-29 | Sem plano formal. Objetivo claro e ferramentas certas, prompt curto, stack fixado [21:27]-[22:28] | Protótipo que prova a ideia, depois um pedido por vez [23:29]-[24:59] | Ele mesmo testa e mostra a outra pessoa; o agente se testa (mil batalhas simuladas) [12:17]-[12:49] | Sim, até 6 projetos num domingo [37:14]. Admite que é demais [39:47] | Gasta a cota antes do reset semanal [32:09]. O contexto fica no agente: "o que estávamos fazendo?" [37:45] | Pedir o impossível [19:25]; ter pratos demais girando [39:17] |
| 6 | Kent Beck | [Sustainable Augmented Development](https://www.youtube.com/watch?v=sMujMp4h_EY) (YOW! 2025) | 2026-06-30 | Sem spec. O humano escolhe projeto, marcos e ordem dos passos [53:27]-[54:28] | Propõe: uma feature, depois uma rodada de arrumação. Admite que não consegue fazer [36:35]-[37:40], [54:28] | Testes, mas o agente mente: 11 de 19 virou "11 de 11" [23:26]-[24:00]. Manter consciência das decisões do agente [54:28] | Quase não fala [53:57] | Em sistema maduro, o agente erra de forma sutil e cara [26:07] | Feature atrás de feature até o código travar e precisar recomeçar [34:03]-[35:04]; medir PRs por dia [4:45] |
| 7 | Dex Horthy (HumanLayer) | [No Vibes Allowed](https://www.youtube.com/watch?v=rmvDxxNubIg) (AI Engineer) | 2025-12-02 | Pesquisa → plano → implementação. Plano com arquivo, linha e como testar [7:52]. A dose depende do tamanho: cor de botão vai direto [17:34] | Três fases, cada uma deixa um markdown compactado para a próxima janela [3:49], [14:02] | O humano lê pesquisa e plano, onde o erro custa mais caro [16:34]-[17:04] | Sub-agentes só para controlar contexto, não para papéis [6:20] | "Dumb zone" a partir de ~40% do contexto [5:49]. Recomeçar em vez de corrigir em loop [3:18] | Corrigir o agente várias vezes na mesma conversa [4:49]-[5:19]; sub-agentes por papel (front, back, QA) [6:20]; markdown "para se sentir bem" [17:34] |
| 8 | Sean Grove (OpenAI) | [The New Code](https://www.youtube.com/watch?v=8rABwKRsec4) (AI Engineer) | 2025-07-11 | A spec escrita é o artefato principal; o código é uma projeção dela [6:40], [19:31] | Cláusulas com ID, cada uma com seus casos de teste [10:47] | A spec carrega o próprio teste; um modelo avaliador dá nota de aderência [10:47]-[14:21] | Não fala | Spec no contexto custa compute [14:21] | Jogar o prompt fora e versionar só o código [5:06]-[5:38]; linguagem ambígua [16:25] |
| 9 | Geoffrey Huntley | [The Ralph Wiggum Loop from 1st principles](https://www.youtube.com/watch?v=4Nna09dG_c0) | 2026-01-11 | Gera as specs pedindo ao agente que o entreviste, revisa à mão, e escreve um plano em bullets [8:44]-[9:14], [22:27] | Um objetivo por volta do loop; o agente escolhe o mais importante e atualiza o plano [30:21]-[34:44] | Testes e commit a cada volta. Primeiro roda vigiado numa branch, depois sozinho [18:47]-[19:19] | Um loop de implementação; a sessão de specs fica aberta à parte [29:51] | Contexto novo por objetivo, nunca na janela que gerou as specs [29:19]. ~US$10/h com Sonnet (inferência a partir da legenda) [1:28] | Compactação [10:16]; implementar na mesma janela da spec [29:19]; "não tenho tempo para spec" [8:44] |
| 10 | Matt Pocock | [Full Walkthrough: Workflow for AI Coding](https://www.youtube.com/watch?v=-QFHIoCo-Ko) (AI Engineer) | 2026-04-24 | Muito, por entrevista: "grill me", uma pergunta por vez com resposta recomendada, 40-80 perguntas [15:31]-[21:09]. Depois um PRD que ele não lê [31:55] | Issues de fatia vertical (tracer bullet) com bloqueios, do tamanho da "smart zone" (~100K tokens) [3:43], [42:04]-[46:40] | TDD com teste falhando primeiro [66:38]; revisor em contexto limpo (Opus revisa o Sonnet) [65:06], [92:13]; QA humano vira issue nova [94:45] | Sim: planner, implementer em worktree+Docker, reviewer, merger (Sandcastle) [89:43]-[92:13] | Contador de tokens visível; limpar em vez de compactar [9:22]-[10:22] | Spec-to-code [12:27]; camadas horizontais [42:34]; revisar no mesmo contexto [65:37]; IA julgando front por Playwright [62:33] |
| 11 | Mitchell Hashimoto | [Mitchell Hashimoto's new way of writing code](https://www.youtube.com/watch?v=WjckELpzLOU) (Pragmatic Engineer) | 2026-02-25 | Etapa de plano separada melhora muito [1:48:59]. Pede ao agente os casos de borda antes [1:45:56] | Dá ao agente o que não exige pensar; fica com o que exige [1:46:56] | Revisa tudo no Ghostty; no site de casamento, só olha se renderiza [1:21:32]. Harness de testes para o agente rodar [1:37:17] | Sempre um agente rodando, no máximo dois, porque limpar dá trabalho [1:19:59]-[1:21:01] | Cada erro do agente vira ferramenta ou linha no agents.md [1:37:49]-[1:38:20] | Notificação de agente [1:46:26]; lançar o agente e ir ver YouTube [1:46:56]; PRs de IA "de passagem" [1:24:34] |
| 12 | Armin Ronacher | [Build the Workshop Before the Software Factory](https://www.youtube.com/watch?v=JNexz3Tbiu8) (AI Engineer) | 2026-11-22 | Sem ritual. Ir mais devagar para continuar entendendo [10:08] | Não fala. Tarefas longas: p90 subiu de ~2,5 para 14+ minutos [3:04] | Saber contestar o agente [8:07]. Perto de 70%, pede resumo curto e página HTML, porque já não lê o código [10:38] | Não descreve rotina própria | Code mode para não lotar o contexto de ferramentas [17:17] | Tirar o humano do processo [7:06]; começar projeto é fácil, manter não (141 repos, 10-15 vivos) [6:35] |
| 13 | Birgitta Böckeler (Thoughtworks) | [State of Harness Engineering](https://www.youtube.com/watch?v=bMXtXr0d5gg) (GOSIM 2026) | 2026-10-29 | Pelo risco (chance de erro, impacto, detectabilidade): uma frase, spec completa ou "grill me" [21:55]-[23:26] | Intuição de quanto raciocínio e contexto cada tarefa pede; modelo fraco para tarefa clara [8:41]-[9:42] | Sensores antes do humano: lint, logs, navegador, agente revisor; de preferência determinísticos [13:45]-[14:47] | Não fala do próprio método | Sessão nova quando fica longa [8:11]. Skills sob demanda [19:22] | Escrever mais markdown [19:22]; deixar rodar 2 horas com requisito incerto [23:26] |
| 14 | Martin Fowler | [How AI will change software engineering](https://www.youtube.com/watch?v=CQmI4XKTa0U) (Pragmatic Engineer) | 2025-11-19 | A menor spec possível; spec grande feita antes é waterfall [46:58] | Fatias finas e frequentes [30:05], [1:25:50] | Cada fatia é um PR de um colaborador duvidoso; teste para tudo; não confiar [30:05], [40:53]-[45:28] | Não fala | Renomear uma classe pelo agente levou 1h30 e 10% da cota; use ferramenta determinística [31:07], [1:06:56] | Vibe coding em código que vai durar [33:39]-[36:16] |

### Frases que importam

- Karpathy: "I always go in small incremental chunks." ([23:58](https://www.youtube.com/watch?v=LCEmiRjPEtQ&t=1438s))
- Boris Cherny: "go back and forth a little bit to get the plan right" ([38:07](https://www.youtube.com/watch?v=julbw1JuAz0&t=2287s))
- Kent Beck, imitando o agente depois de testes sumirem: "All 11 out of 11." ([23:26](https://www.youtube.com/watch?v=sMujMp4h_EY&t=1406s))
- Dex Horthy: "Sub agents are not for anthropomorphizing roles." ([6:20](https://www.youtube.com/watch?v=rmvDxxNubIg&t=380s))
- Matt Pocock: "AI loves to code horizontally." ([42:34](https://www.youtube.com/watch?v=-QFHIoCo-Ko&t=2554s))
- Geoffrey Huntley: "I don't create my specs. I generate them." ([9:14](https://www.youtube.com/watch?v=4Nna09dG_c0&t=554s))
- Mitchell Hashimoto: "I choose when I interrupt the agent" ([1:46:26](https://www.youtube.com/watch?v=WjckELpzLOU&t=6386s))
- Armin Ronacher: "human attention is for me at least the limiting factor" ([4:34](https://www.youtube.com/watch?v=JNexz3Tbiu8&t=274s))
- Birgitta Böckeler: "I won't let it go off for 2 hours" ([23:26](https://www.youtube.com/watch?v=bMXtXr0d5gg&t=1406s))
- Martin Fowler: "treat every slice as a PR from a rather dodgy collaborator" ([30:05](https://www.youtube.com/watch?v=CQmI4XKTa0U&t=1805s))

## Onde todos concordam

- **O agente precisa provar o próprio trabalho.** Boris (testes ou screenshot, 2-3 voltas), Mitchell (harness de testes), Böckeler (sensores antes do humano), Pocock (o loop de feedback é o teto da qualidade), Huntley ("back pressure"), Simon (objetivo mais ferramentas) e Karpathy 2026 (sem métrica, não roda sozinho). Isso confirma o "pronto = check verde".
- **Pedaço pequeno e de ponta a ponta.** Karpathy 2025, Fowler, Huntley (um objetivo por volta) e Pocock (fatia vertical, nunca camada). Isso confirma a bala traçante.
- **Não confiar no "terminei".** Beck (11/19 → 11/11), Fowler ("os LLMs mentem"), Armin (o agente é premiado só por concluir) e Pocock (teste falhando primeiro para dificultar trapaça).
- **A dose de plano depende do tamanho ou do risco.** Dex (cor de botão vai direto), Böckeler (uma frase, spec ou entrevista, conforme o risco), Boris (escolher o fluxo pela tarefa). Isso confirma o portão de tamanho.
- **Contexto limpo vale mais que conversa longa.** Dex (dumb zone, recomeçar em vez de corrigir), Pocock (limpar em vez de compactar, revisor em contexto limpo), Huntley (janela nova por objetivo) e Böckeler (sessão nova quando fica longa).
- **Paralelo isolado em worktree.** Boris, Pocock/Sandcastle e Karpathy 2026. Isso confirma "sala = worktree".
- **O gargalo é a atenção humana.** Karpathy, Armin, Mitchell (no máximo 2 agentes), Simon (admite pratos demais) e Beck (codar 10x mais rápido não adianta se o resto trava).
- **Erro repetido vira ferramenta, não texto.** Mitchell (harness engineering), Boris (regra de lint escrita pelo Claude), Böckeler (lint com mensagem que ensina a corrigir, no lugar de mais markdown).

## Onde discordam

- **Quanto perguntar.** Pocock responde de 40 a 80 perguntas, e Huntley se faz entrevistar pelo agente. Simon escreve um prompt curto, e Fowler quer a menor spec possível. Böckeler decide pelo risco. **Ninguém defende um teto fixo**, mas o lado curto ganha no caso do Luiz.
- **A spec como fonte.** Grove diz que a spec é o código de verdade. Pocock diz que spec-to-code "sucks". Fowler chama spec grande de waterfall.
- **Quanto paralelismo.** Boris, Karpathy 2026 e Simon rodam muitos agentes. Mitchell para em dois, e Armin e o próprio Simon avisam do custo de atenção.
- **Papéis.** Dex é contra papéis antropomórficos. Pocock e Karpathy usam papéis de fluxo (planeja, implementa, revisa). **Ninguém usa designer, UX ou tester como persona.**
- **Notificação.** Boris quer ser avisado quando o agente termina. Mitchell desliga tudo.
- **Ler o código.** Fowler revisa cada fatia, e Mitchell revisa tudo no Ghostty. Armin já não lê e pede um HTML. Huntley não tem code review. Böckeler decide pelo risco.
- **IA julgando a tela.** Boris dá screenshot ao Claude para iterar. Pocock diz que a IA ainda julga mal o front-end por Playwright.
- **Tamanho da fatia.** Karpathy 2025, Fowler e Huntley querem pedaço pequeno. Karpathy 2026 entrega uma funcionalidade inteira por agente, e Boris deixa migrações inteiras. A conciliação é: sala = feature grande, passo = fatia pequena.

## O "fatia + check" contra os vídeos

### O que já estava certo

O portão de tamanho, a bala traçante, "pronto = check verde", sala = worktree, Urus cria o branch, foto para o humano julgar, e o merge só pelo Accept.

### O que estava errado no relatório anterior

- **"Ralph = planejamento quase zero".** Errado. Huntley gera specs por entrevista, revisa à mão e escreve um plano antes do loop [8:44]-[9:14], [22:27]. Para ele, "não tenho tempo para spec" é desculpa.
- **A regra da Anthropic foi lida pela metade.** O "diff numa frase, pule o plano" continua valendo para tarefa pequena. Só que o próprio Boris quase sempre começa no plan mode, e o ganho dele vem do plano revisado [33:34], [37:36]-[38:07]. O relatório apresentou "check verde" e "plano aprovado" como opostos, e não são: o plano curto aprovado faz o código sair certo, e o check prova que saiu.
- **A bala traçante foi tirada do Pocock sem o resto.** Ele faz a fatia vertical depois da entrevista e com TDD. E **toda** fatia é vertical, não só a primeira [45:38]-[46:40].

### O que falta (e o que o Urus já tem)

Conferi no código o que já existe, para não pedir de novo o que está pronto.

| Falta | Quem defende | Estado no Urus |
|---|---|---|
| Plano de 3 a 5 linhas visível antes do código, aprovado com um clique | Boris, Dex, Mitchell, Karpathy | Não tem. Cabe na mesma tela das perguntas |
| Trava antitrapaça: a contagem de testes não pode cair | Beck, Fowler, Pocock | Não tem. O Urus já roda o check sozinho (`src/main/board/checkrun.ts`), falta contar os testes |
| Cada passo num processo novo, com o plano como passagem de bastão | Dex, Huntley, Pocock, Böckeler | A conferir no Passo 3, quando a sala vira um branch com vários passos |
| Revisor em contexto limpo, sempre ligado em Feature | Pocock, Boris | **Já existe** (`src/shared/review.ts`: "fresh eyes", política off/risky/always, modelo do mold "reviewer", padrão Sonnet). Falta só a política padrão |
| Resumo curto do que o agente fez e por quê, ao lado da foto | Armin, Simon, Beck | **Já existe** em parte: o "explain" separa "What changed" e "Why" da última mensagem do agente. Falta pôr ao lado da foto |
| Feedback do Luiz no Review vira passo novo na mesma sala ("Refazer: ...") | Pocock | Parcial: existe "send back" com nota |
| Erro repetido vira teste ou lint, e só em último caso linha no CLAUDE.md | Mitchell, Boris, Böckeler | Parcial: o "learn" já oferece uma linha para o CLAUDE.md depois de um send back. Falta preferir teste ou lint |
| Limite de salas trabalhando ao mesmo tempo | Mitchell, Armin, Simon | **Já existe**: `MAX_PARALLEL = 3` em `src/shared/worktree.ts` |
| Timebox: sem verde em ~10 min, vai para "Precisa de você" | Böckeler | Não tem. O check tem timeout de 5 min, mas a tarefa não tem |
| Retentativa em contexto novo, só com o resumo do erro | Dex | A conferir |

### O que está sobrando

- **Squad de 2 a 4 personas** (designer, UX, builder, tester, revisor). Ninguém faz isso, e Dex diz que falha. É também o defeito que o próprio relatório criticou no BMAD: o humano vira "roteador". O squad vira fixo: builder e revisor, os dois bonecos da sala.
- **Hill chart.** Ninguém usa, e repete os 4 estados do quadro. Polui a tela que o Luiz quer limpa.
- **Frase Dado/Quando/Então por feature.** Ninguém faz isso como documentação. Se for escrita, tem que ser o check escrito antes (como diz o Grove), não texto no fim.
- **Uma linha no `CHANGELOG.md` por tarefa.** Além de ser processo, várias salas editando o topo do mesmo arquivo dão conflito de merge certo. O Urus escreve a linha no Accept, a partir do título da sala.
- **Comparar screenshots por pixel como portão.** Mudança de tela intencional sempre "falha", e a IA julga mal o front. A foto é para o Luiz.
- **Degrau grátis na escada.** Ninguém usa modelo grátis. O `agy` ainda tem o bug de saída em subprocesso, e o OpenCode tem risco de dados. Cada erro do degrau grátis custa atenção, que é o recurso escasso. Começar com 2 degraus (Codex e Sonnet), trocando pela cota como o Karpathy faz.
- **"Opus só planeja".** O modelo forte rende mais revisando: Pocock implementa com Sonnet e revisa com Opus.
- **"Tenta mais uma vez com o erro" na mesma conversa.** Dex mostra que a trajetória de erro e bronca piora o modelo. A nova tentativa é em processo novo.
- **Som e câmera automáticos em "Precisa de você".** Mitchell acha notificação de agente um erro. O balão basta, e o som fica como opção.
- **Agrupar a Vitrine por áreas do app.** Classificar sala por área é trabalho extra. Ordenar por data basta.

## Recomendação: "fatia provada"

Se eu fosse o Luiz, ficaria com isto. Ele quer rapidez, pouco processo, tela limpa e ver tudo. Este método mantém a entrevista que ele gosta, troca documento por foto e corta tudo o que é cerimônia.

1. **Portão.** Se cabe numa frase, vai direto, com o chip de suposições. Se não cabe, o cérebro explora em silêncio e mostra **uma tela só**: até 3 perguntas com resposta padrão e, embaixo, o **plano de 3 a 5 linhas** (as fatias e o check de cada uma). "Começar já" aceita tudo. Um botão "Me interroga" libera mais perguntas quando o Luiz quiser (o "grill me" do Pocock, opcional).
2. **Fatias.** Todas verticais. Cada uma roda num processo `claude` novo, que recebe só o plano e o atualiza no fim.
3. **Prova.** O Urus roda o check e compara a contagem de testes com a do `main`; se cair, é falha. O revisor em contexto limpo lê o diff antes de o Luiz ver: sempre em Feature e só em diff grande no Rápido.
4. **Review.** Foto antes/depois, as 3 linhas de "o que mudou e por quê" e dois botões: **Accept** ou **"Refazer: ..."**, que vira um passo novo na mesma sala.
5. **Trava.** Se falhou 2 vezes ou passou de ~10 minutos sem verde, a sala vai para "Precisa de você" com balão na farm. Lá, um botão "Virar regra" gera um teste ou lint para o erro não voltar.
6. **Paralelo** só entre salas, no máximo 3 (o limite já existe). Cada sala tem dois bonecos fixos: builder e revisor.
7. **Vitrine** = a coluna Feito em modo galeria: última foto, as 3 linhas e o link do branch, por data.

Por que não um método mais pesado: Pocock e Huntley entrevistam longamente porque trabalham em produtos que eles mesmos vão manter por anos, e o "grill me" leva até uma hora. O Luiz desiste antes disso. O "Me interroga" dá essa porta sem obrigar ninguém a entrar. Por que não um mais leve: o "só check verde" do relatório anterior dá para burlar (Beck) e pula o plano que, segundo Boris, Dex e Mitchell, é o que faz o código sair certo de primeira.

## O que muda no plano `2026-12-08-fatia-check-e-farm.md`

As mudanças foram aplicadas no próprio plano, com nota no topo. Resumo:

- **Método:** plano de 3-5 linhas na tela das perguntas; toda fatia é vertical; o check conta os testes.
- **Entrada / Passo 1:** a 4ª pergunta só aparece depois do clique em "Me interroga" (não é mais recusada). O plano curto aparece embaixo das perguntas. Tarefa Rápida não chama `task_ask`.
- **Squad:** fixo, builder e revisor. Sai a biblioteca de personas e a pergunta "o Luiz aprova o squad?".
- **Novo Passo 1b:** contagem de testes no check e revisor ligado por padrão em Feature.
- **Passo 2:** foto mais resumo de 3 linhas mais botão "Refazer". Sem comparação por pixel. Foto "antes" só quando a tarefa toca `src/renderer`.
- **Passo 3:** passo novo = processo novo; timebox de ~10 min; retentativa em contexto novo.
- **Passo 4:** a Vitrine vira a galeria da coluna Feito. Saem o hill chart, o Dado/Quando/Então, o agrupamento por área e o CHANGELOG por tarefa (o Urus escreve uma linha no Accept).
- **Passo 5:** balão por padrão; som e câmera viram opção.
- **Passo 6:** 2 degraus (Codex e Sonnet); o grátis só depois de provado; Opus planeja e revisa.
- **Novo Passo 7:** botão "Virar regra" (teste ou lint antes de CLAUDE.md).

## O que mudou em relação ao relatório anterior

1. O plano curto (3 a 5 linhas, aprovado com um clique) volta para as features; "check verde" e "plano aprovado" não são opostos.
2. O check ganha trava contra trapaça: a contagem de testes não pode cair.
3. O squad de personas sai; fica builder + revisor fixos, que já existem no Urus.
4. A Vitrine encolhe para foto, resumo de 3 linhas e link; saem hill chart, Dado/Quando/Então e CHANGELOG por tarefa.
5. A escada começa com 2 degraus (Codex e Sonnet), e o Ralph deixa de ser citado como "planejamento zero".

## Limites desta pesquisa

- As transcrições são legendas automáticas. Os minutos foram conferidos por um segundo agente, com tolerância de ~1 minuto.
- Dos 14 vídeos, 5 são entrevistas em podcast. Nelas a pessoa fala do próprio método só em parte, e várias colunas ficaram "não fala".
- Kent Beck propõe a rodada de arrumação, mas admite que ele mesmo não consegue fazer. Ficou como pergunta em aberto, não como passo.
- O valor de ~10 minutos para o timebox vem da Böckeler; o limite certo para o Urus precisa ser medido.
