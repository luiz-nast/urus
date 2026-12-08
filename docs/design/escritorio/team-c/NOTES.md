# Team C (Objeção): "O mapa de linhas"

## Direção em 5 linhas

1. O escritório pixel cai. Entra um **mapa de linhas de metrô**: cada feature é uma linha, cada fatia é uma estação, e a `main` é o tronco onde todas desembocam. Branch já é uma linha no git, então o desenho é literal, não metáfora.
2. Os 4 agentes fofos (e as 2 lentes) continuam como são, só que **viajam pelas linhas**: ficam em cima da estação onde estão trabalhando.
3. A sala vira um **canvas de mesas ligadas por linhas** (à la Maestri): a conversa real é um balão na linha entre duas mesas, e o mural guarda tudo.
4. A Vitrine é a própria `main` vista de lado: uma linha do tempo com uma parada por feature aceita. O Lapidar é uma linha que dá voltas (1, 2, 3).
5. Uma cor só significa "você": o damasco (anel, botão, "Precisa de você"). As linhas usam as outras cores do Urus.

Arquivo: `index.html` (1440x900, dark e light, sem rede, tudo inline). Hash `#s=<tela>&t=<dark|light>`. Telas: `andar, sala, mesa, entrada, review, vitrine, lapidar` (extras: `entrada` com `&k=r` mostra o Rápido). Caminho clicável: mapa → sala → mesa; mapa → Ver → Review → Aceitar → Vitrine (com a ficha nova); Nova feature → perguntas → Começar já → sala. `Esc` volta um nível, `w` abre o que precisa de você.

## Lado a lado: escritório pixel clássico x mapa de linhas

| Critério | Escritório pixel clássico | O mapa de linhas |
|---|---|---|
| **Beleza** | Fofo, mas é um cenário: mesas, piso, plantas. Pixel em 1440x900 vira papel de parede e briga com o resto do app, que é vetorial e suave. | Vetorial, limpo, com a cara do Urus (mesmos tokens e mesmos agentes). Pontos, linhas e cartões: parece um mapa de cidade bonito, não um jogo de 2005. Dark e light saem iguais de bons. |
| **Clareza** | Para saber "onde está a feature X" é preciso achar a sala, achar a mesa, ler um post-it. Progresso é decoração (o agente "anda"). 5 salas lado a lado já viram um quebra-cabeça. | Progresso **é** o desenho: estação cheia = feita, tracejada = falta, anel = entra na main. Uma linha por feature, lida da esquerda pra direita em 2 segundos. Quem espera você tem o anel damasco e um botão, e nada mais na tela é damasco. |
| **Diversão** | Ver bonequinhos andando é divertido uma vez. Depois é ruído, e o Pixel Agents mostra que a conversa entre agentes não existe, é só decoração. | O que diverte é acompanhar: o builder digitando em cima da estação 2, o balão que sobe na linha entre cérebro e builder, a lente de design esperando de lado, o scout coelho no plantão da noite. O "jogo" é ver a linha se completar até a `main`. |
| **Os 16 desejos** | Cumpre 1, 12 e parte do 10. Falha 3 e 4 (mais coisa na tela), 5 e 6 (não tem onde ver o feito) e depende de arte pixel que o Urus não tem (CC0 e tempo). | Cumpre todos; ver abaixo. Nenhum asset externo. |

## Os 16 desejos

1. **Agentes fofinhos e entrevista**: os 4 rostos do `kit.ts` foram portados sem mudar; entrevista mantida (pergunta, resposta recomendada, "Começar já", "Me interroga").
2. **Menos pergunta, rápido**: máximo 3 perguntas, já respondidas. O Rápido não tem pergunta nem plano (tela `entrada&k=r`).
3. **Clean**: o mapa tem 1 linha por feature e 1 botão por tela. Salas paradas ficam numa linha recolhida.
4. **Cenários demais**: 4 estados (Trabalhando, Precisa de você, Pronto pra ver, Feito). Sem kanban.
5. **Ver o feito**: a Vitrine.
6. **Resultado visual**: fotos antes/depois no Review e na Vitrine, e uma "tela da sala ao vivo" no canvas.
7. **Metodologia entendida**: "Pronto quando" visível na sala, no Review e na Vitrine, as 3 linhas (o que mudou, por quê, o que supus).
8. **Saber organizar**: a linha da sala mostra o plano em fatias; o cérebro não toca em git (o nome da branch só aparece num chip).
9. **Branches**: chip `urus/T-21` em todo cartão, e o título da feature é o que manda.
10. **Organização e paralelismo**: o mapa mostra todas as features lado a lado, quem trabalha em quê e em qual estação.
11. **Time inteiro**: lente de design e lente Luiz como personagens próprios (não escrevem código, só olham).
12. **Sala por feature**: cada linha tem sua sala (canvas) com o time.
13. **Ver as salas conversando**: balão de uma frase na linha entre duas mesas, mais o mural da sala com o diálogo completo e quem falou com quem.
14. **Lapidar**: tela própria, volta 2 de 3, lente Luiz "vestindo a roupa do Luiz" com 3 pontos, fotos de cada volta e as 4 condições de parada visíveis.
15. **Time barato**: o plantão da noite (scout coelho, Haiku, fila de 3) fica sempre embaixo do mapa.
16. **Não ser chato**: a metodologia aparece como desenho (estações), não como formulário.

## O que saiu da interface

Kanban inteiro, parede "Needs you", headline com 3 números, chips de estágio (8 viraram 0: o estado é a cor e a posição na linha), trilho "Stages", rodapé de atalhos, custo por linha e por cartão (sobrou **um** número, "Hoje US$ 4,37", na barra de abas), Peek de 5 blocos (viraram log + 3 dobras), as 3 cópias do seletor Quick/Plan/Interview, mini chão e strip.

## Com o que eu não tenho certeza

- Com 10+ salas o mapa passa de uma tela. Pensei em recolher as paradas e rolar, mas não desenhei.
- A estação com o agente em cima e o balão na mesma linha pode apertar quando há 3 agentes na mesma fatia.
- O mapa conta bem o progresso e mal o "tempo parado": quem espera há 50 min parece igual a quem espera há 1.
- Perdi a graça de ver o agente andar de mesa em mesa. Uma versão híbrida poderia trazer isso de volta na sala.
- `prefers-reduced-motion` é respeitado, mas não testei com leitor de tela.
- Não usei a skill Hallmark nem o design-better de forma formal: segui os tokens do app e as heurísticas do brief na mão.
