# Decisão do desenho: o escritório do Urus v2

Data: 2026-12-08. Decidido por Opus, depois de 2 rodadas com 3 times e 3 juízes.

## Vencedor

**`vencedor/index.html`**: a base do time A ("Andar em pixel"), refeita na rodada 2 com enxertos do C e do B.
Abra com `#s=<tela>&t=<dark|light>`. Telas: `andar, sala, mesa, entrada, review, vitrine, lapidar` e os extras `sala-login, entrada-rapido`.
Prints: `vencedor/shots/` (30 PNGs, claro e escuro). Notas do time: `vencedor/NOTES.md`.

## Notas dos juízes (0 a 100, absolutas)

| Rodada | UX (heurísticas) | UI (acabamento) | Luiz (persona, 16 desejos) |
|---|---|---|---|
| 1: time A | 79 | 70 | **84** |
| 1: time B | 72 | 57 | 70 |
| 1: time C | **84** | **79** | 75 |
| 2: vencedor | 87 | 81 (2 bloqueios) | 87 |
| 2: polimento 1 | 88 | 84 | 89 |
| 2: polimento 2 | **90** | **86** | **90** |

Critério de saída: os 3 juízes com 85 ou mais e nenhum bloqueio. Ele foi cumprido no polimento 2.

## Por que A e não C (a regra da objeção)

Na rodada 1, o C ganhou em UX e UI, e o A ganhou no juiz Luiz. Pela regra da objeção, troca-se a base só quando a outra é **claramente melhor** em beleza, clareza e diversão juntas. O C era mais claro, mas perdia o escritório em pixel, que é o desejo mais forte do Luiz (agentes fofinhos, uma sala por feature, salas conversando). A base A ficou com o pixel, e o C entrou com o que tinha de mais claro:
- do C: a Vitrine em linha do tempo com Antes e Depois, as voltas do Lapidar com as condições de parada e "Chega, tá bom assim", o mural com hora e "quem para quem", o "E agora?" e a entrada Rápido;
- do B: o texto que diz a consequência ("Aceitar junta `urus/T-19` na `main` e põe na Vitrine. Dá pra desfazer."), o toast Desfazer e o painel "Precisa de você".

## Regras de desenho que valem para a Fase B

1. O pixel fica **só dentro das cenas**: andar, salas, mesas, quadro, TV, mural e placas. O resto é a superfície normal do app: borda de 1 px, raio suave e a fonte do app.
2. **Damasco quer dizer "você"** e nada mais: o anel e o "!" na sala que precisa do Luiz e o único botão principal da tela. A cor é chapada, sem gradiente.
3. O andar é calmo. Cada sala mostra a placa (nome, branch e estado), os bonecos, os pips de "Pronto quando" e uma linha "Agora:". O quadro e a TV aparecem só dentro da sala.
4. Toda tela diz o que está acontecendo (**Agora:**) e o que vem depois (**E agora?**), em português curto. O texto tem 13 px ou mais.
5. Os pips de estado têm símbolo (✓, ponto, vazio) além da cor.
6. Uma ação primária por tela. Ação perigosa diz a consequência e tem desfazer ou confirmação.
7. O tema claro e o escuro valem igual: os dois saem prontos em toda tela.

## Conflitos com o método, e como ficaram

- **Estados**: o método tem 4 (Trabalhando, Precisa de você, Pronto pra ver, Feito). O desenho mostra "Lapidar, volta 2 de 3" e "Plantão, noite" na placa. Esses dois são **rótulos de Trabalhando**, não estados novos. "Feito" é a porta fechada no andar mais a Vitrine.
- **"Aceitar" ou "Accept"**: na interface fica **"Aceitar"** (pt-BR). No código o nome continua `accept`.
- **Squad fixo ou lentes**: o método final tem cérebro, builder e revisor, mais 0 a 2 **lentes só de leitura** (design, Luiz). O desenho mostra isso. Não volta a biblioteca de personas.
- **Time e Pergunte**: as abas foram só reestilizadas, não redesenhadas. Na Fase B, elas ficam como estão hoje (Pergunte = chat Ask, Time = molds) até ganharem desenho próprio.

## O que sai da interface

Kanban de colunas, hill chart, Dado/Quando/Então, os 7 estágios e os 8 tipos de pendência (viram 4 e 4), os chips de filtro extras, a parede fixa, o headline, os números do loop, o quadro e a TV no andar, o gradiente e a sombra deslocada nos botões, e o damasco em placas, pills e banners.

## Dúvidas que ficam para a Fase B

- Quanto tempo a porta fechada fica no andar. Proposta: até o fim do dia, depois só na Vitrine.
- A sala cabe 4 bonecos lado a lado. Um 5º papel pede sala de 2 linhas.
- As fotos reais de cada projeto têm proporção própria. A Review precisa recortar numa linha inteira.
