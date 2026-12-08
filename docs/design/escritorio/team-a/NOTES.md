# Team A: Andar em pixel

## Direcao (5 linhas)
1. O escritorio e um andar visto de cima, em pixel art, com as paredes e as mesas desenhadas por nos (SVG, sem asset externo).
2. Uma sala por feature: placa na porta (feature + branch), quadro branco com o "pronto quando", TV com a ultima foto do app, mesas com os agentes.
3. Zoom em tres niveis: andar, sala, mesa. O clique faz um zoom de transform e opacity; Esc volta um nivel.
4. So o apricot significa "voce": sala com contorno e "!" no andar, e os botoes primarios. O resto e calmo.
5. Os 4 bonecos (cerebro roxo com antena, builder com capacete, revisor verde de oculos, coelho rosa) viraram pixel. Novos: lente design (boina) e lente Luiz (de moletom apricot).

## Desejos 1 a 16
1. Agentes fofos e entrevista ficam: sprites pixel animados (digitar, piscar, zzz, "!") e a tela de entrada com 3 perguntas.
2. Entrada em uma tela: 3 perguntas ja respondidas, plano de 4 linhas, "Comecar ja" primario; "Me interroga" so abre mais 2.
3. Clean: sem headline de contagem, sem rodape de atalhos, o gasto do dia e um numero so (barra de abas).
4. Quatro estados por sala (Trabalhando, Precisa de voce, Pronto pra ver, Feito); sem colunas de kanban.
5. Vitrine: uma ficha por feature, com antes/depois, "Agora da pra...", linhas marcadas, data e area (filtra).
6. Resultado visual: TV na parede de cada sala, foto antes/depois no Review, galeria na Vitrine.
7. Metodo sem ser chato: "pronto quando" no quadro e fatias numa trilha ("Fatias 1, 2, 3").
8. A sala diz "Agora" e "Depois" em palavras simples; o cerebro so planeja.
9. Branch aparece na placa da porta (urus/T-21); quem cria e o Urus (nota no mural).
10. Paralelismo: 5 salas lado a lado, cada uma com os agentes trabalhando.
11. Time por tarefa: cerebro, builder, revisor e lentes (design, Luiz) escolhidas por sala.
12. Uma sala de escritorio por feature, em pixel.
13. Conversa: linha tracejada entre duas mesas com um balao de uma linha; o mural da parede guarda a troca inteira.
14. Lapidar: tela com 3 voltas, foto de cada volta, lente Luiz com 3 pontos e as condicoes de parada.
15. Plantao: mesa de canto com abajur e o coelho (Haiku), fila de 3 papeizinhos.
16. Sem paciencia: um clique primario por tela, "Comecar ja", "Accept".

## O que saiu
Headline "7 coisas precisam de voce", parede "Needs you" fixa, 7 estagios e 6 colunas, 8 tipos de need (viram Responder / Ver), rodape de atalhos, texto de ajuda sobre ajuda, hill chart, kbd em todo botao (so em "Nova feature"), barra de gasto grande.

## Atalhos
Esc volta um nivel, `w` vai pro que precisa de voce, `n` nova feature. Salas e mesas tem foco por teclado (Enter abre).

## Incertezas
- Texto das TVs e dos quadros no andar tem 11 a 12 px: legivel, mas e o limite.
- Salas paradas deveriam fechar (porta), mas a demo nao tem nenhuma; nao ficou desenhado.
- Em "Comecar ja" o clique volta ao andar com a sala nova trabalhando, nao entra na sala (so a Busca tem sala completa).
- Sprite 16x20 com cabeca grande perde detalhe no zoom de andar.
- Telas Time e Pergunte sao so esbocos.
