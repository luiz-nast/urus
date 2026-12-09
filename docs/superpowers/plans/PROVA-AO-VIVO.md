# Prova ao vivo do Urus v2

A Fase B passou nos testes e nos prints com dados de exemplo. Esta prova roda o Urus de verdade, com o Claude de verdade, num projeto pequeno.

O harness fica em `scripts/live4/`:
- `start.mjs` sobe o app num projeto temporário "Receitas", uma página web com testes `node --test` e um preview em `node serve.js`.
- `do.mjs` roda um trecho no app.
- `watch.mjs` acompanha o quadro.

Quando roda com dinheiro de verdade, o achado vai para cá, vira um passo V e é consertado.

## Achados da primeira rodada (2026-12-09)

A conta bateu no limite semanal do Claude (Opus, Sonnet e Haiku) logo no primeiro plano. A volta é às 04:00. O que se viu até ali:

1. O cérebro parou com erro de limite e a sala continuou "Trabalhando / planejando". O Andar não mostrou nada em "Precisa de você". A tela pulou sozinha da Sala para a tela antiga da tarefa.
2. O erro apareceu em inglês: "Claude's plan limit is reached (plan limit reached (seven day), resets qui., 04:00). Try again after it resets, or add an API key in Settings." A barra "Semana 41% usada (há 23 h)" seguiu dizendo 41%.
3. O título da sala é o pedido cortado no meio: "Busca por ingrediente: uma caixa de texto no topo da página filtra a lista e…". Na Sala ele vira "…filtra a lista e...".
4. O toast "T-1 criada." fica em cima da faixa "Agora / E agora?" da Sala.
5. A tela de primeiro uso (projeto sem sala) ainda é a antiga: a faixa de mesas no topo e o texto "Nada muda até você aprovar o plano.". O cartão Feature diz "mostra um plano para você aprovar", o que contradiz o Começar já.

## Passos

Cada passo segue a mesma regra da Fase B:
- vitest passa e a contagem não cai (base: 554);
- typecheck limpo;
- o shoot roda sem erro de console;
- os prints são vistos nos dois temas;
- um commit por passo, sem push.

### V1: sala parada pelo cérebro vira "Precisa de você"

**O quê:**
- Uma sala cujo cérebro parou sem plano é um pedido para o dono, com o verbo Resolver. Isso vale para erro de limite, de login, de processo ou parada manual.
- Ela entra em `buildNeeds` com um tipo próprio (ex.: `stopped`) e aparece no painel "Precisa de você" do Andar.
- A plaquinha da sala mostra "Precisa de você", não "Trabalhando".
- A Sala mostra o problema na faixa "Agora:", em pt-BR, com o botão "Tentar de novo" (tecla `t`), que já existe na tela antiga.
- A tela não pula mais para a vista antiga da tarefa (hoje `src/renderer/sessions/index.ts:143-152`, `brainStopOf`): a Sala mostra a parada.

**Limite do Claude:**
- Diga em pt-BR quando volta. Exemplo: "Sua conta do Claude bateu no limite da semana. Volta qui., 04:00. A sala espera e continua sozinha quando der."
- Se for simples e seguro, a sala tenta de novo sozinha depois da hora de volta. O `resetsAt` vem em `rate_limit_info`, `src/shared/chat.ts:139`. Se não for simples, fica só o "Tentar de novo".
- A barra de uso semanal no cabeçalho mostra "Limite da semana até qui., 04:00" quando o último erro foi de limite, não um número velho.

**Textos em pt-BR:**
- Os avisos que o motor de chat (`src/shared/chat.ts:176`, `SIGN_IN_HINT`) mostra dentro do Sessions saem em pt-BR. Escolha o caminho mais simples: o Sessions traduz pelo tipo do erro, ou o chat ganha os textos em pt-BR e as outras telas também. O app todo fala com o mesmo dono brasileiro, então pt-BR em todo lugar é aceitável.

**Testes:**
- `buildNeeds` com o cérebro parado;
- o `roomState` da sala parada;
- o texto do limite com a hora de volta.

**Prints:** uma cena nova do shoot, `sala-parada`, com a sala parada por limite, nos dois temas, mais o Andar com o pedido.

### V2: título curto da sala e toast

- O título nasce curto: até a primeira pontuação forte (":", ".", "!", "?", " - ") ou cerca de 6 palavras, sem cortar palavra no meio. O pedido inteiro fica no brief.
- Se o cérebro pode mudar o título por `task_update`, deixe isso dito no prompt dele: "dê um título curto de até 5 palavras". Se a ferramenta não aceita título, acrescente com validação (até 60 caracteres).
- O toast do Sessions não pode cobrir a faixa "Agora / E agora?" da Sala nem os botões da Review. Suba-o, ou ponha-o num canto que fique livre em todas as telas novas.
- Testes do título curto.

### V3: tela de primeiro uso no desenho novo

- Um projeto sem nenhuma sala mostra o Andar vazio no estilo novo, não a faixa de mesas antiga:
  - uma sala vazia em pixel, ou o piso sem salas;
  - o chamado "Nova feature" (tecla `n`) como a única ação principal;
  - as três linhas de pronto (git, checks, login), se ainda fizerem sentido.
- Siga a linguagem do `vencedor` (`docs/design/escritorio/vencedor/index.html`): pixel só dentro da cena, damasco só no "você" e na ação principal.
- O texto segue o método atual: Feature quer dizer até 3 perguntas já respondidas, e o Começar já abre a sala sozinho. Saem "Nada muda até você aprovar o plano" e "mostra um plano para você aprovar". Fica a garantia que vale: nada chega aos seus arquivos até você aceitar.
- Atualize a cena `first-run` do shoot, nos dois temas.

### V4: tempo limite vira "Precisa de você"

- Hoje, quando passa dos 20 min com check vermelho, a fatia vai para a Review marcada "check falhou", com o verbo Ver.
- O plano manda: o tempo limite é um pedido de Resolver.
- Faça a fatia ficar como "Precisa de você", do tipo `timeout`, que já existe em `NEED_AGENT`, com o texto "Tempo limite: 20 min sem verde." e as ações que a falha de check já tem.
- Ajuste os testes de `runnergit` que esperam "Review marcada check failed" depois do limite.

### V5: Aceitar não se perde se o app fechar

- O Aceitar espera 18 s para dar chance ao Desfazer.
- Se o app fecha nesse tempo, o merge pendente roda no `before-quit` antes de sair, e o app espera o merge acabar (com limite de tempo).
- Também vale: se o app cair, ao abrir o projeto de novo a sala que estava em "aceitando" junta ou volta para "Pronto pra ver". Escolha o caminho seguro e explique.
- Teste em `tests/acceptlater.test.ts`.

### V6: recado do cérebro para você no mural

- A pergunta do cérebro (`Task.ask`) e a hipótese que ele assumiu (`Task.assumptions`) aparecem no mural da Sala como recado "cérebro → você".
- Elas precisam de um lugar no nível da sala que o `buildRoom` leia, porque hoje o recado mora no histórico da fatia e a pergunta nasce antes de existir fatia.
- Recado repetido não aparece duas vezes.
- Testes em `buildRoom`. Atualize a cena do shoot que tem pergunta (Login com Google).

### V7: Responder e Aprovar no desenho novo

**Hoje:**
- "Me interroga" e os pedidos "Responder" (pergunta do cérebro) e "Aprovar" (plano com check novo) caem na tela antiga da tarefa.
- O desenho aprovado (`vencedor`, telas `entrada` e `sala-login`, prints `docs/design/escritorio/vencedor/shots/entrada-dark.png`) mostra outra coisa. As perguntas vêm como cartões, cada uma com a resposta recomendada já marcada ("Recomendada"), as outras opções e "Outra coisa" (texto livre). Abaixo vem "O plano, em N fatias", uma linha por fatia com a "prova:" à direita, e um único botão principal.

**O quê:**
- Uma tela nova no desenho da Entrada (pode reaproveitar o layout e o CSS da Entrada) para a sala que espera o dono antes de abrir: pergunta do cérebro (`Task.ask`) ou plano a aprovar.
  - **Perguntas:** cartões como no print. A recomendada vem marcada. Escolher uma opção, ou escrever em "Outra coisa", responde pela mesma ação que a tela antiga usa hoje: reaproveite o act/IPC existente, sem caminho novo no main. Mostre "Pergunta N de 3" quando houver contagem (`Task.asked`).
  - **Plano:** "O plano, em N fatias", com o título de cada cartão proposto e a prova (o comando do check, curto). Um check novo, que o Urus não detectou, aparece marcado como novo, com o comando inteiro visível. O botão principal é "Aprovar e abrir a sala", que chama o mesmo approve de hoje. "Mudar o plano" manda um recado ao cérebro pelo chat que existe.
  - "Agora:" e "E agora?" como nas outras telas novas.
  - Teclas: `1` `2` `3` escolhem a opção da pergunta em foco, `Enter` confirma, `a` aprova, `Esc` volta ao Andar. Tudo funciona com o foco no body.
- **Rotas:** "Responder" e "Aprovar" do Andar, o "Me interroga" da Entrada e a abertura da sala enquanto ela espera o dono vão para essa tela. A tela antiga fica só para o que ainda não tem tela nova (conflito, por exemplo).
- **Cenas novas do shoot** (dados de demo com pergunta e com plano), nos dois temas, comparadas com `entrada-dark.png`/`entrada-light.png`: `responder` e `aprovar`.
- **Testes** da função pura que monta a vista (pergunta, opções, recomendada, plano com check novo).

### V8: do Enter ao dev num projeto novo (v3)

Para rodar quando o limite do Claude voltar. Projeto novo, sem nenhum commit, no Windows (`LIVE4_SEED=velha node scripts/live4/start.mjs`). No balcão, um pedido pequeno e claro ("faz o tabuleiro do jogo da velha com 9 casas clicáveis").

- Medir do Enter até um dev aparecer trabalhando na sala. A meta é menos de 10 s.
- Conferir a linha "Do Enter ao dev" que o Urus escreve no mural.
- Conferir o recado do primeiro commit automático.
- Anotar aqui se a meta de 10 s vale, e o tempo medido.

Depois, um pedido vago ("quero um jogo da velha bonito, com placar") pela conversa: o chef pergunta em cartões, mostra o plano, "Pode fazer", e o jogo funciona no navegador (ganhar, empatar, recomeçar).
