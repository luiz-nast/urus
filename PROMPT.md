# Urus — Prompt do projeto

## 1. Visão geral
Urus é um editor de código baseado no Vim, com as principais key bindings do Vim. Será um projeto público no GitHub, chamado `urus`.

## 2. Princípios
- **Começar simples:** sem overhead inicial. Entregar o mínimo funcional e evoluir aos poucos.
- **Usar o que já é testado:** o que já provou ser bom (Vim, modos, motions) não fica longe da linha de pesquisa. Não reinventar.
- **Ir direto à execução:** priorizar andar rápido a ficar planejando.

## 3. Decisão pendente: plataforma
Decidir entre **aplicação web** e **aplicação desktop**, escolhendo a que gerar menos trabalho.
- Inclinação atual: **aplicação web**.
- Avaliar o custo de cada opção (acesso a arquivos, empacotamento, manutenção) e recomendar uma, com justificativa curta.

## 4. Componentes
1. **Editor** — núcleo estilo Vim: modos (normal, insert, visual, command), motions, operators, registers, search e as key bindings principais.
2. **Servidor MCP** — uma aplicação MCP faz parte do projeto, junto do editor.

## 5. Funcionalidades

### 5.1 Navegação de arquivos
- Navegar pelos arquivos do computador.
- Dois estilos de navegação: **netrw** (do Vim) e **file explorer** (árvore lateral).
- Como combinar os dois, ou se vira um switch alternando entre eles, fica a cargo do design.

### 5.2 Conectores de banco de dados
- Uma **aba no topo** para conexões com bancos de dados.
- Visual para salvar e gerenciar conexões, como o DBeaver, mas **bem mais simples**, só com o que importa.
- Construção incremental: começar pelo básico e ampliar aos poucos.

### 5.3 Terminal integrado
- Terminal real embutido no editor, acionável de dentro do editor de texto de duas formas: **botão** na interface ou `Ctrl-j`.
- **Sem sessão de terminal ativa:** `Ctrl-j` (ou o botão) abre o terminal e inicia uma sessão.
- **Com sessão ativa, no modo visual (inclusive visual line):** `Ctrl-j` envia a seleção direto para o terminal.
  - Cada linha selecionada é enviada ao terminal e **executada lá**: o envio termina sempre com uma quebra de linha (`LF`, ou `CRLF` se a plataforma exigir), para que o comando rode.
  - O envio é direto, sem etapas intermediárias, e a sessão continua ativa depois.
- A sessão é persistente: dura enquanto o editor estiver aberto.
- Dá para clicar no terminal e digitar nele normalmente. É uma sessão de terminal comum, interativa.

### 5.4 Key bindings extras
Além das key bindings padrão do Vim:
- `Shift-y`: copiar para o clipboard do sistema.
- `Shift-p`: colar do clipboard do sistema.

## 6. Processo de design (mockups)
Antes de implementar a interface, ela passa por um ciclo competitivo de design.
1. **Times de designers:** vários times, cada um com agentes qualificados para montar um design. O modelo decide como montar cada time (papéis e quantidade de agentes).
2. **Mockups:** cada time produz o seu mockup.
3. **Competição:** os times competem entre si.
4. **Avaliação:** um time de avaliadores escolhe o melhor design entre os times.
5. **Iteração:** o ciclo se repete quantas vezes forem necessárias.
- **Critério de saída:** interface realmente funcional e bonita como uma interface da Apple, e tão funcional e clara quanto uma da Google.

## 7. Estratégia de modelos
- **Opus:** só planeja. Pensa e define a melhor estratégia.
- **Sonnet:** executa o trabalho, **sem raciocínio estendido**.
- **Haiku:** executa as tarefas simples.
- Meta: a maior parte das chamadas vai para Sonnet, e Opus entra só nas decisões de estratégia.
- Vale para o desenvolvimento do Urus e para os times de design da seção 6.

## 8. Decisões de design em aberto
- Netrw + file explorer: combinados ou com switch.
- Layout da aba de conectores de banco de dados.
- Web ou desktop (seção 3). Observação: o terminal integrado precisa de acesso a um shell real da máquina, o que pesa nessa decisão (em web exigiria um servidor local).

## 9. Próximos passos
1. Definir a plataforma (web ou desktop).
2. Montar o esqueleto do projeto e publicar o repositório `urus` no GitHub.
3. Implementar o núcleo do editor com os modos e motions básicos.
4. Adicionar a navegação de arquivos.
5. Adicionar o terminal integrado, com o `Ctrl-j` no modo visual, e os bindings `Shift-y` e `Shift-p`.
6. Rodar o ciclo de design (seção 6) para definir a interface.
7. Adicionar a aba de conectores de banco de dados, de forma incremental.
8. Expor o servidor MCP.
