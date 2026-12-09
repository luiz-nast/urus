# O método do Urus v2: "sala provada"

Data: 2026-12-08. Junta o primeiro relatório (`docs/research/2026-12-08-metodo-e-farm-de-agentes.md`), as 4 notas, a pesquisa dos vídeos (`docs/research/2026-12-08-metodologias-dos-videos.md`) e as pesquisas de 02/12 e 03/12. Os briefs de apoio estão em `briefs/`. Os conflitos entre as fontes estão na tabela de `briefs/pesquisa.md`, seção 5; abaixo, cada decisão que resolve um conflito diz qual lado venceu e por quê.

## Em 10 linhas

1. Uma ideia vira **Rápido** (cabe numa frase: vai direto) ou **Feature** (vira uma **sala**). Épico é só "várias salas".
2. Requisito obrigatório é pouco: **objetivo em uma frase** e **"pronto quando"** (até 5 linhas). Todo o resto vira **suposição** visível e editável.
3. A entrevista tem **até 3 perguntas**, cada uma já com resposta recomendada. "Começar já" pula o resto, e "Me interroga" libera mais.
4. **Sala = feature = uma branch `urus/<id>`**, criada pelo código do Urus. O cérebro nunca toca em git.
5. A sala é quebrada em **fatias verticais** (cada uma roda de ponta a ponta), feitas em sequência, cada uma num processo novo. O paralelismo é **entre salas**, no máximo 3 trabalhando.
6. O time da sala tem **dois que fazem** (builder e revisor) e **0 a 2 "lentes"** que só olham e criticam (designer, UX, "o Luiz"). A lente não escreve código.
7. **Pronto** quer dizer: check verde rodado pelo Urus, contagem de testes que não cai, revisor sem achado grave e foto, quando mexe em tela.
8. O que foi feito mora na **Vitrine**: uma ficha por feature, com a frase "agora dá pra…", a foto antes/depois, as linhas de "pronto quando" marcadas e a data. O `CHANGELOG.md` é escrito pelo Urus no Accept.
9. **Modo Lapidar**: a lente "Luiz" olha o produto rodando e pede até 3 melhorias por volta. O time faz, e isso se repete no máximo 3 voltas. Quem dá o Accept é sempre o Luiz.
10. **Time barato que não para**: fatia "besta" (pequena, com arquivos listados e check) começa no Haiku e sobe para Sonnet quando o check falha. Quando a cota do Claude acaba, o Codex continua. O grátis só entra depois de provado.

## 1. Da ideia ao trabalho

| Tamanho | Como reconhecer | O que acontece |
|---|---|---|
| **Rápido** | O diff cabe numa frase ("muda o texto do botão") | Não tem pergunta nem plano. Vira uma sala curta com uma fatia só. O cartão mostra o chip "Suposições (n)", editável. |
| **Feature** | Mexe em vários arquivos ou tem decisão que o código não responde | O cérebro lê o código em silêncio. Mostra **uma tela só**: até 3 perguntas com resposta recomendada e, embaixo, o **plano de 3 a 5 linhas** (as fatias, cada uma com o check que vai provar). "Começar já" aceita tudo. "Me interroga" libera mais perguntas. |
| **Épico** | Só se o Luiz pedir | Não tem tela própria: o cérebro propõe 2 ou mais salas, que o Luiz aprova uma por uma. |

**O que é obrigatório:** o objetivo (uma frase) e o "pronto quando" (de 1 a 5 linhas, cada uma provada por um check ou pelo olho do Luiz). **Todo o resto vira suposição.** Base: Ambig-SWE (perguntar ajuda até 74% se a pergunta vier cedo, for específica e tratar do que não está no código) e a OpenAI ("assuma e documente"). Quem decide se precisa perguntar é o cérebro, nunca um modelo barato, porque modelo barato percebe que falta informação só no nível do acaso.

*Conflito 7 (quantas perguntas):* Pocock e Huntley fazem dezenas de perguntas, e o Luiz pediu menos. O teto de 3 com "Me interroga" atende os dois lados. Isso já está no código (Passo 1, commit `6898b2b`).

## 2. Como o trabalho é quebrado

- **Sala** = feature = a `Task` de hoje = uma worktree e uma branch `urus/<id>`. É a unidade que o Luiz vê, aprova e aceita.
- **Fatia** = o `Card` de hoje = um passo vertical que roda de ponta a ponta, com seu check. As fatias de uma sala rodam **em sequência**, na mesma branch.
- **Processo novo por fatia**: cada fatia começa numa conversa limpa, que recebe o plano da sala e o resumo da fatia anterior (Dex, Huntley, Pocock: contexto limpo vale mais que conversa longa).
- **Paralelismo entre salas**, não dentro da sala (`MAX_PARALLEL = 3` já existe). Base: multiagente em código acoplado custa cerca de 15x (Anthropic). Mitchell, Armin e Simon avisam que o limite é a atenção humana.
- **Quem cria a branch:** o código do Urus. Já é assim: `ProjectRunner.workdir()` cria a worktree na primeira fatia. O cérebro só tem as ferramentas do quadro. O nome continua `urus/<id>`, e a sala mostra o título (desejo 9).

## 3. O time de cada sala

O desejo 11 (um time inteiro por tarefa) bate com o conflito 5 (personas no código falham). A pesquisa resolve assim: **quem escreve é pouco, quem olha pode ser muitos.**

| Papel | Faz o quê | Escreve código? | Quando entra |
|---|---|---|---|
| **Chef** (Opus) | Conversa, pergunta, planeja e escolhe as lentes | Não | Nas salas de conversa; no "Faço já" não entra |
| **Dev** | Implementa a fatia | Sim | Uma vez por fatia |
| **Leitura** (outro modelo) | Lê o diff em contexto limpo | Não | Só quando a fatia é arriscada (mais de 5 arquivos ou 200 linhas), quando nenhum check rodou nela, ou quando o dono pede |
| **Lente** (designer, UX, "Luiz", segurança, texto) | Olha a fatia pronta (foto, diff, app) por um ponto de vista e escreve até 3 achados | Não | Escolhida pelo cérebro: 0 a 2 por sala, conforme o tipo (sala com tela ganha designer/UX; no Lapidar, sempre "Luiz") |

- Cada papel é um processo `claude` separado, lançado pelo Urus. As lentes são arquivos de papel em `.claude/agents/` (as "molds" que o Studio já mostra).
- *Por que lente e não persona que codifica:* especialista só tem evidência a favor em **revisão e pesquisa** (Every, pesquisa multiagente da Anthropic). Em código acoplado, Dex diz que papéis por persona falham. Assim o Luiz ganha o time inteiro na sala sem pagar o custo de 15x de código escrito a várias mãos.
- *Conflito 15 (revisor sempre ligado, e com qual modelo):* decidido na v3 (`V3-PORTA-UNICA.md`, decisão 2). **O check é quem prova.** A leitura por outro modelo deixou de ser mesa fixa: entra só na fatia arriscada, na fatia sem check rodado, ou quando o dono pede. Usa Sonnet, e Opus quando o diff é grande. Uma fatia de check vermelho não ganha leitura paga; ela já é um "Precisa de você". A política fica em Chef > Mais ajustes: Desligada, Arriscadas ou sem check (padrão), Sempre.

## 4. Como se prova que está pronto

Uma fatia fica pronta quando:
1. o **check** passa, rodado pelo Urus e não pelo agente (já é assim);
2. a **contagem de testes não cai** em relação ao `main` (trava contra trapaça; Beck viu "11 de 19" virar "11 de 11");
3. se houve leitura por outro modelo (fatia arriscada ou sem check), ela não deixou achado grave aberto;
4. se a fatia mexe em tela, tem **foto** depois (e antes, tirada do `main`).

A foto é **prova para o Luiz, não portão**: não há comparação automática por pixel (conflito 11, lado B). A IA pode olhar a foto para se corrigir (Boris), não para aprovar.

Se o check falha, o dev tenta de novo **em processo novo**, levando só o resumo do erro (conflito 17, lado B). Depois de 2 falhas, ou se passar do tempo limite, a sala vai para **"Precisa de você"**. *Conflito 18:* o tempo limite de ~10 min não tem fonte, porque o p90 do Armin é 14+ min. Começa em **20 min** e se ajusta com o que for medido.

**Estados da sala (4):** Trabalhando, Precisa de você, Pronto pra ver, Feito. Hoje são 7 estágios, 6 colunas e 8 tipos de "precisa de você" (ver `briefs/telas.md`, seção 2). Os tipos de "precisa de você" viram 4 verbos: **Responder, Aprovar, Ver, Resolver**.

## 5. Como o Luiz vê o que foi feito e entende as funcionalidades

- **Review** (Pronto pra ver): foto antes/depois, 3 linhas (o que mudou, por quê, o que supôs), as linhas de "pronto quando" marcadas e dois botões: **Accept** e **"Refazer: …"** (a nota vira uma fatia nova na mesma sala). Diff e evidência ficam dobrados.
- **Vitrine**: uma ficha por sala aceita, com a frase **"Agora dá pra …"** (escrita pelo cérebro no Accept, em linguagem de usuário), a última foto com antes/depois, as linhas de "pronto quando" ✓, a data e uma etiqueta de área do app. Fica ordenada por data, e clicar na etiqueta filtra pela área. Isso dá o "o que o produto faz hoje" sem montar um story map à mão (conflito 12, desempate pelo custo).
- **CHANGELOG.md**: o Urus escreve uma linha no `main` no Accept, a partir da frase "Agora dá pra…". Nenhuma fatia edita esse arquivo, o que evita conflito de merge (conflito 10, lado B).
- **Saem**: hill chart (repete os 4 estados; conflito 8) e Dado/Quando/Então (ninguém faz; conflito 9). O "pronto quando" cumpre o papel de requisito vivo, porque cada linha tem o seu check.

## 6. Modo Lapidar (desejo 14)

O Luiz liga numa sala o modo "Lapidar até ficar bom". Depois que as fatias do plano passam:

1. O Urus roda o app do worktree e tira as fotos (o harness `shoot*.mjs`).
2. A **lente "Luiz"** recebe as fotos, o objetivo, o "pronto quando" e o **perfil do Luiz**. O perfil tem os 16 desejos do `PROMPT-urus-escritorio.md` e os critérios de `docs/design/*/eval-owner-persona.md`. Ela responde: "vestindo a roupa do Luiz, o que ele não ia gostar?", com no máximo 3 itens, cada um com um motivo e um "pronto quando".
3. As outras lentes da sala (designer, UX) fazem o mesmo, cada uma do seu ângulo.
4. O cérebro junta tudo, descarta o que contradiz o objetivo e cria até 3 fatias novas. Builder, check e revisor fazem o resto.
5. **Para** quando: chega a **3 voltas** (o Bugbot Autofix também para em 3), ou nenhuma lente acha item "importante", ou o orçamento da sala acaba, ou o Luiz aperta "Chega".
6. O resultado vai para "Pronto pra ver" com o histórico das voltas (foto de cada volta). **O Accept é sempre do Luiz.**

Honestidade: nenhum estudo mede uma persona do dono como juiz. A evidência é indireta: revisor em contexto limpo funciona, e o Boris itera com screenshot. Os riscos são o loop sem métrica objetiva (Karpathy), a IA julgar mal o front-end (Pocock) e o avaliador sempre achar problema. Os controles são o teto de 3 voltas, o "pronto quando" como critério e o Accept humano.

## 7. Time barato que não para (desejo 15)

- **Fatia besta** é a que o cérebro marca assim: pequena, com os arquivos listados e com check. Só ela desce para modelo barato. O cérebro já resolveu as dúvidas antes, porque modelo barato não percebe que falta informação.
- **Escada:** degrau 1 é **Haiku**, via o mesmo `claude`, dentro da cota Max (custo de construir: cerca de 40 linhas). Degrau 2 é **Sonnet**. Quando a cota Claude acaba (429 ou mensagem de limite), entra o **Codex** (`codex exec --sandbox workspace-write --json`), se o Luiz tiver plano do ChatGPT. O degrau **grátis** (`agy -p`, OpenCode sem retenção) só entra depois de um teste isolado que prove a saída em subprocesso e a política de dados (conflito 13, lado B).
- **Sobe de degrau** quando o check falha duas vezes (em processo novo) ou a cota acaba. Quando a escada acaba, a sala vai para "Precisa de você".
- **"Não para"**: a fila de fatias bestas roda sozinha enquanto houver cota, salas livres (no máximo 3) e checks verdes. Ela aparece como o **plantão** no escritório (ver o desenho).
- O código de trabalho do Luiz nunca vai para modelo que treina com os dados.

## 8. Como os agentes conversam (desejo 13)

A conversa mostrada é **real**, não decoração. São as passagens de bastão que já existem ou vão existir:

- do cérebro para o builder: o resumo da fatia;
- do builder para o revisor: "terminei, mudou X";
- do revisor para o builder: os achados, quando manda de volta;
- de uma lente para o cérebro: a crítica;
- do cérebro para o Luiz: a pergunta.

Cada mensagem vira **um balão de uma frase** numa linha entre as duas mesas e fica guardada no **mural da sala**, onde dá para ler tudo. Não existe conversa inventada entre NPCs, que é a crítica que o Agents in the Office recebe.

## 9. Decisões técnicas que o Luiz precisa saber

- **Login:** o Urus roda os agentes pelo Agent SDK, que lança o binário oficial `claude` com o login do próprio Luiz, e não lê nem copia token (`settings.ts`). A documentação oficial proíbe **oferecer** o login claude.ai para outras pessoas e **rotear** credencial de assinatura em nome de usuários. Para uso pessoal, o veredito é **incerto, mais para permitido** (`briefs/codigo.md`, item 5). Trocar o SDK por `spawn('claude -p')` custa de 400 a 600 linhas e não muda o veredito, porque é o mesmo binário. Decisão: **manter o SDK**, nunca tocar em token e, se o Urus for distribuído, usar chave de API por padrão.
- **Estado dos agentes:** o prompt pede os hooks do Claude Code (como o Pixel Agents faz). O Urus já recebe estado mais rico pelos eventos do SDK dos processos que ele mesmo lança. Os hooks via `settings.json` só serviriam para mostrar sessões `claude` abertas fora do Urus. Decisão: **eventos do SDK para as salas**; hooks ficam para uma "sala de visitas" opcional, depois.
- **Branch:** já é criada pelo código. O desenho só precisa mostrar o nome.
