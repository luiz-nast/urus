# Brief: referências de visualização de agentes (2026)

Pesquisa web feita em 2026-12-08. Onde algo não foi confirmado, está marcado "NÃO CONFIRMADO". Fontes são README/páginas oficiais; "elogios e reclamações" vêm de blogs e issues, não de threads de Reddit/HN (não achei os comentários).

## 1. Ferramentas, uma a uma

### Pixel Agents (pablodelucca) — a referência do Luiz
- Link: https://github.com/pablodelucca/pixel-agents | MIT (código) | ~10,6k estrelas, 1,8k forks, 45 issues abertas.
- Na tela: um escritório pixel; 1 personagem por terminal de agente. Editor de layout (piso, parede, móveis, "Areas" nomeadas onde os agentes de um diretório preferem sentar), editor de personagem, versão standalone no navegador com terminal embutido, barras de uso do plano e de contexto por agente, "rádio" 8-bit procedural.
- Estado: anda até a mesa, digita ao editar, lê ao buscar. Fonte do estado = hooks do Claude Code (padrão), com fallback heurístico lendo transcript.
- Precisa de você: balão de fala + chime opcional (pede input, pede permissão, terminou o turno).
- Sub-agentes: aparecem como personagens próprios. Conversa entre agentes: NÃO existe visual; só lista "Recent conversations" para retomar sessão.
- Elogios: charmoso, "você olha mais do que espera" (https://medium.com/@orseni/pixel-agents-standalone-monitoring-every-claude-code-session-as-pixel-art-characters-bfc5d8f4bbdc); útil com 3+ agentes em paralelo (https://baeseokjae.github.io/posts/roundtable-pixel-office-replay/); menos troca de contexto (https://dev.to/owaincodes/virtual-office-a-team-of-claude-agents-in-a-pixel-art-office-2ikl); Fast Company cobriu como solução de UX (https://www.fastcompany.com/91497413/this-charming-pixel-art-game-solves-one-of-ai-codings-most-annoying-ux-problems; página deu 403, só pelo título).
- Reclamações: "só mostra, não manda" (sem prioridade, restrição de ferramenta, override) https://ucstrategies.com/news/this-viral-ai-tool-does-nothing-but-developers-cant-stop-watching-it/ ; sem atribuição de tarefa, branch ou diff https://ai-deck.app/blog/pixel-agents/ ; "fofo, de brinquedo" https://sikkha.medium.com/pixel-agents-and-the-future-of-agentic-ai-monitoring-8810175f1d53 . Nas issues (https://github.com/pablodelucca/pixel-agents/issues): rótulos sobrepostos com agentes juntos (#272), sub-agentes "multidão" colados no pai (#379, #437), alguns sub-agentes nem aparecem (#429, #418), agentes velhos/travados nunca saem (#413), pedido de agrupar worktrees do mesmo repo (#435), alerta de permissão pouco notado (#286), dúvidas de licença/origem da arte (#355, #493, #497).
- Só Claude Code hoje.

### Agents in the Office (gukosowa)
- https://github.com/gukosowa/agents-in-the-office | MIT | 3 estrelas, "100% vibe coded", inspirado no pixel-agents.
- Tela: cena pixel com NPCs, editor de mapa com autotile, editor de personagem, mapas `.aito` compartilháveis, log de atividade, sons por sessão, modo janela compacta.
- Estado: sessão entra/sai por uma porta; ferramenta = NPC anda até objeto certo (computador = código, estante = leitura); prompt = balão de pensamento com o último prompt; fim de turno = NPC vagueia.
- Precisa de você (o mais forte da lista): câmera pula pro NPC, sinal de aviso e vinheta vermelha pulsando.
- Sub-agentes: NPC próprio com crachá e **linha ligando ao pai**. Conversa: NPCs ociosos vizinhos "podem puxar papo" (decorativo, não é conversa real entre agentes).
- Arte: personagens MetroCity (JIK-A-4); RPG Maker não vem junto (usuário traz o dele).
- Sem reviews externos; projeto minúsculo.

### Maestri (themaestri.app)
- https://themaestri.app | proprietário, freemium (Free: 1 workspace; Pro pago uma vez, R$95; trial 7 dias). Mac (15.4+ Apple Silicon), com páginas Windows/Linux/remoto.
- Tela: **canvas infinito com zoom**; cada terminal (Claude Code, Codex, OpenCode, shell) é um nó; notas adesivas que agentes escrevem; formas/diagramas; "Portals" que embutem site, emulador iOS/Android.
- Estado/precisa de você: lista "Bands" mostra quem trabalha e quem precisa de você; zoom no que precisa de atenção. "Ombro" (assistente on-device) resume o que o agente fez e sugere próximo passo.
- Conversa agente-agente: **você liga terminais com linhas** e eles delegam/perguntam/passam trabalho; dá para ver a troca no canvas. "Roles" = instruções reutilizáveis; "Bands" = grupos de terminais com "Maestros" no topo.
- Sub-agentes: o site não usa o termo.
- Opinião: Product Hunt/Setapp positivos mas poucos (https://www.producthunt.com/products/maestri/reviews); uma reclamação de sessão perdida, dev diz que há backup contínuo do canvas (https://setapp.com/apps/maestri/customer-reviews). Estabilidade é a dúvida.

### Outworked
- https://github.com/outworked/outworked | **GPL-3.0** | 395 estrelas | v0.4.3 | macOS primário; Windows/Linux "não totalmente testado".
- Tela: Pixel Office em Phaser 3; estados idle/walk/type/think; chat markdown ao vivo, navegador de arquivos, painel Git, painel de custo, gatilhos, modal de aprovação de permissão.
- Orquestrador quebra objetivo em tarefas e distribui; agentes falam por `[ASK:Nome]` e barramento de mensagens; modelo e sprite por agente.
- Licença GPL-3.0 significa que copiar código/arte dele contamina o Urus. Só inspiração de UX. Licença dos sprites bundled: NÃO CONFIRMADA.

### Claude Code Agent Teams UI (777genius/agent-teams-ai, fork visto: danielabelski)
- https://github.com/777genius/agent-teams-ai | **AGPL-3.0 + CLA** | ~2,6k estrelas.
- Tela: kanban de 5 colunas em tempo real, página "Attention" (tarefas que precisam de você + mensagens não lidas), badge distinto no cartão, log por tarefa, traço de tool-calls, custo/tokens com alerta de orçamento, terminal e editor embutidos.
- Conversa: agentes mandam DM, criam tarefas compartilhadas, comentam, até entre times; chat em grupo.
- Review: **diff com aceitar/rejeitar/comentar por hunk e desfazer**, agentes revisam entre si. Estado: ready/stuck + "nudge" para agente parado.
- Limites: dashboard HTTP sem autenticação; cap de 30 agentes; custos são estimativa. Elogios do README são autoavaliação, não de usuários.
- Parecido com o que o Urus já é (kanban + review). Lição: o Urus ganha se a sala for o lugar onde esse review/diff aparece.

### Alternativas ao pixel que o pessoal elogia
- **Agents Office, fork war-room** (https://github.com/gabriel-amyot/agents-office, MIT, 3D com Three.js): cada missão vira uma "war room"; parede do fundo tem enunciado, docs, issues e kanban **Needs you / Open / Done**. Pessoa sentada = digitando; **mão levantada + marcador âmbar + "Waiting for you"** = bloqueado; "Your turn" = terminou. Esperas viram fresh (<15 min), aging (15 min–24 h), cold (>24 h); painel lateral agrupa Needs you / Your turn / Working / Idle / Cold; "Stuck?" após 60 min sem escrita. Sub-agentes indentados com ">>", em pé perto do pai, camisa da mesma cor a 85% da altura. É o modelo mais próximo de "sala por feature com requisitos na parede".
- **Vibe Kanban** (https://ai-deck.app/blog/vibe-kanban/, https://tekai.dev/references/2026-04-11-vibe-kanban-ai-agent-management): kanban, worktree por tarefa, diff inline com feedback para agente rodando. Elogio: tira a espera. Reclamação: projeto em sunset/comunidade, bug de render duplicado no diff.
- **Conductor** (Mac, fechado): dashboard visual + review diff-first, muito citado como o mais fácil. Reclamação: só Mac, só Claude/Codex bem suportados; worktree não é fronteira de segurança.
- Comparativos: https://dev.to/stravukarl/best-tools-for-managing-parallel-ai-coding-agents-in-2026-14l8 , https://www.agentastic.dev/blog/kanban-for-coding-agents . Crítica comum: worktree isola arquivos, não portas/banco/Docker; dois dev servers colidem.
- Tool de kanban lendo `~/.claude/tasks` e `~/.claude/teams` (claude-orchestra, TeamBox, atc-claude-kanban): dependem do formato interno do Claude Code, projetos pequenos de um mantenedor só.
- Subway map / story map / hill chart: não achei ferramenta de agentes viva que use e seja elogiada. É ideia de design, não referência provada.

### Lições transversais (o que se repete)
1. O que gruda é o "olhar de relance": 1 personagem = 1 agente, estado legível sem ler texto.
2. "Precisa de você" é o recurso mais valioso e o mais mal feito (#286 pede alerta mais visível). O agents-in-the-office e o war-room acertam mais.
3. Todos os pixel são só-leitura. Quem manda (kanban, diff, review) é outra ferramenta. O Urus já tem os dois lados: é o diferencial.
4. Sub-agentes viram bagunça visual (crowd, labels sobrepostos). Precisa de regra: lugar fixo e agrupamento.
5. Conversa entre agentes real só no Maestri (linhas entre nós) e Teams UI (DM/comentário). Nos pixel é decorativa.

## 2. Arte livre para uso comercial

| Pacote | Licença exata | Link | Notas |
|---|---|---|---|
| MetroCity Free Top Down Character Pack (JIK-A-4) | Campo da página: **Creative Commons Zero v1.0 Universal**. Autor em comentário: "Yes you can also use it in a commercial project." Crédito "não necessário, mas apreciado". "No generative AI was used". | https://jik-a-4.itch.io/metrocity-free-topdown-character-pack | 3 modelos base, corrida em 4 eixos, cabelo/roupas/camisas, update 2.0 com ternos. Pequeno (~44 kB). Sem animação de cabelo fora de frente. Tamanho do frame não listado: medir ao baixar. Status "In development". |
| MetroCity External Top Down Environment | CC0 (campo da página) | https://jik-a-4.itch.io/metro | Ambiente externo (rua), pouco útil para escritório. |
| MetroCity cars | licença do campo NÃO CONFIRMADA | https://jik-a-4.itch.io/metrocity-free-top-down-cars-pack | Irrelevante. |
| 2dPig Pixel Office | CC0 ("Creative Commons Public Domain Dedication"), crédito apreciado, sem IA generativa | https://2dpig.itch.io/pixel-office | 5 humanos, 2 animais, móveis/computadores/plantas/decoração, PNG + Aseprite, 49 kB. **Não é tileset**, sem grade 16x16. Uso comercial não citado explicitamente (CC0 cobre). Bom para mobília. |
| Kenney Top-down Shooter | CC0 (OpenGameArt) | https://kenney.nl/assets/top-down-shooter | Tiles de mobília + personagens. Estilo vetorial limpo, não pixel puro. Alguns personagens só no "Game Assets 2" pago. |
| Kenney Roguelike Indoor Pack | NÃO CONFIRMADO (página deu 403; Kenney costuma ser CC0) | https://opengameart.org/content/roguelike-indoor-pack | Conferir a licença na página antes de usar. |
| Kenney Furniture Kit | CC0, mas 3D/isométrico, não pixel | https://opengameart.org/content/furniture-kit | Provavelmente não serve. |

Recomendação: personagens = MetroCity (já é a base do Pixel Agents, comunidade conhece); mobília = 2dPig Pixel Office (CC0) + peças próprias desenhadas em Aseprite. Guardar print da página de licença no repo (itch pode mudar).

### Evitar
- **Pixel Agent Desk (Mgpixelart)**: código MIT, mas arte em `public/characters/` e `public/office/` sob "Custom restrictive license", "não para redistribuição ou modificação" (https://github.com/Mgpixelart/pixel-agent-desk). Não copiar.
- **Arte do próprio Pixel Agents além dos personagens**: README só credita MetroCity; origem de móveis/tiles não é dita, e as issues #355, #493, #497 levantam dúvida de provenância. MIT cobre o código, não garante a arte. Não copiar mobília de lá. (Se o tileset de escritório é pago: NÃO CONFIRMADO.)
- **Outworked**: GPL-3.0 sobre tudo; licença própria dos sprites não declarada.
- **RPG Maker assets**: agents-in-the-office exige licença própria do usuário; não redistribuir.
- Qualquer pack itch.io "name your own price" sem campo de licença CC0 visível, ou "não comercial", ou CC-BY-SA (obriga o app inteiro a aderir; ex. LPC). Pacotes pagos tipo LimeZu/Donarg: licença de uso no jogo, mas **não redistribuir os arquivos** em repo público: evitar se o Urus for open source.

## 3. Oito ideias de design, ranqueadas para o Luiz (clean, divertido, claro)

1. **Sala = feature com "parede de requisitos"** (modelo war-room). Cada sala é um quadro pequeno; na parede: frase da feature e 3 a 5 linhas de aceite, cada uma com bolinha de estado (a fazer / fazendo / provado). É a resposta aos itens 6, 7, 12. Escritório inteiro = 1 andar com poucas salas, não todas as tarefas.
2. **Uma só cor de alerta para "precisa de você"**, e só para isso. Mão levantada + marcador âmbar + contador no andar; ao clicar, câmera vai ao agente (agents-in-the-office). Sem vinheta pulsante contínua: no máximo um pulso único. Tudo que está ok fica em tom calmo. Resolve item 3 (clean).
3. **Sala parada colapsa.** Salas Feito ou sem atividade >24h encolhem para uma porta com nome e check; esconder o que não pede nada. Adaptar "fresh/aging/cold" do war-room, mas com 3 estados visíveis no máximo.
4. **Vitrine na TV da sala.** Uma tela na parede mostra o screenshot antes/depois da feature; clicar abre a Vitrine cheia e o diff por hunk (inspirado no Teams UI). Responde item 5 ("ver o que foi feito") sem sair do escritório.
5. **Conversa real como linha + balão curto.** Quando agente A passa trabalho ao B, uma linha animada liga as mesas (Maestri) e um balão de uma frase mostra o conteúdo da mensagem real (não papo decorativo). Clique no balão abre o histórico. Atende item 13, e é diferencial: os pixel atuais só fingem conversa.
6. **Sub-agentes com regra fixa.** Ficam na mesa do pai, menores, camisa da mesma cor e linha ligando ao pai (agents-office + agents-in-the-office). Mais de 3 viram um contador "+4" para evitar o crowd da issue #379. Nome do rótulo só no hover (evita #272).
7. **Esquadrão montado na porta.** Ao abrir a sala, o time entra pela porta com o papel na camisa (designer, UX, builder, reviewer). É o item 11 virado animação curta; lúdico e explica quem está na tarefa sem tela de configuração.
8. **Zoom em três níveis em vez de menus** (Maestri): andar (salas e contadores), sala (mesas + parede), mesa (log, diff, Review). Mesmo mapa, só muda o zoom. Modo "lapidar" (item 14) como sala especial com um agente "Luiz" que senta no centro e dá nota.

Alternativa não pixel (só se a objeção valer): **canvas estilo Maestri** (nós + linhas + notas) é mais claro para conversa e dependência, mas perde a graça fofa e a vibe que o Luiz pediu. Recomendo manter o pixel nos agentes e usar o canvas só como ideia de linhas/zoom (ideias 5 e 8).
