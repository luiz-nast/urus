# Urus — Parte 1: núcleo do editor

Data: 2026-12-01
Fonte: `PROMPT.md` (raiz do projeto) e a conversa de brainstorming.

## Intenção

O Urus é um editor estilo Vim, de uso pessoal do autor, publicado como projeto público no GitHub.
O autor sempre usou o Vim no terminal. O Urus é a primeira vez que ele quer uma interface gráfica, e a quer bonita.

A parte 1 entrega o mínimo útil: abrir, editar com teclas do Vim e salvar arquivos, em várias abas.
As partes seguintes (navegação, terminal, banco de dados, MCP) terão documentos próprios.

## Decisões tomadas

- **Plataforma:** aplicação desktop com Electron.
  - Motivo: arquivos, shell, banco e MCP precisam de acesso local. Na web, isso exigiria escrever e proteger um servidor local, e o navegador retém atalhos como `Ctrl-W`.
  - O uso é só no PC do autor, então a vantagem da web (abrir de qualquer lugar) não vale.
- **Sistema operacional:** só Windows por enquanto.
- **Distribuição:** o app roda direto do código (modo de desenvolvimento). Sem instalador nesta parte.
- **Núcleo do editor:** CodeMirror 6 com `@replit/codemirror-vim`.
  - Motivo: o autor usa o Vim básico. Esse pacote cobre modos, motions, operators, registers e busca com pouco trabalho.
- **Linguagem:** TypeScript.

## Objetivos

1. Editar texto com os modos normal, insert, visual e command, com motions, operators, registers e busca do pacote Vim.
2. Abrir arquivos, cada um em sua própria aba, dentro da área do editor.
3. Salvar arquivos sem nunca perder ou corromper dados.
4. Garantir que os atalhos do Vim cheguem ao editor, sem serem capturados pelo Electron.

## Comportamento

### Abrir arquivos
- Pela linha de comando: `urus <arquivo>` abre o arquivo numa aba.
- `:e <caminho>` abre o arquivo numa aba nova.
- `Ctrl-O` abre o diálogo de arquivo do Windows e abre a escolha numa aba nova.
  - Isso substitui o `Ctrl-O` do Vim (voltar na lista de saltos). Se o autor sentir falta, troca-se o atalho.
- Se o arquivo já estiver aberto, o Urus vai para a aba dele em vez de abrir outra.
- `:e` com um caminho que não existe abre uma aba vazia ligada a esse caminho. O arquivo é criado no primeiro `:w`, como no Vim.

### Abas
- Cada aba contém um arquivo (ou um buffer vazio).
- `gt` vai para a aba seguinte. `gT` vai para a anterior.
- `:tabnew` abre uma aba vazia.
- Cada aba guarda seu próprio histórico de desfazer e a posição do cursor.

### Salvar e fechar
- `:w` salva a aba atual. `:w <caminho>` salva com outro nome.
- `:q` fecha a aba atual. Fechar a última aba fecha o Urus.
- `:wq` salva e fecha a aba atual. `:q!` fecha a aba descartando as alterações.
- Se a aba tem alterações não salvas, `:q` recusa e mostra uma mensagem, como no Vim.
- Fechar a janela com alterações não salvas em qualquer aba pede confirmação. O Urus nunca descarta alterações sem um pedido explícito.

### Arquivos e codificação
- Leitura e escrita em UTF-8.
- O fim de linha original (`LF` ou `CRLF`) é detectado ao abrir e preservado ao salvar. Arquivos novos usam `LF`.
- Arquivos que não são UTF-8 válido não abrem. O Urus mostra uma mensagem em vez de arriscar corrompê-los.
- O salvamento é atômico: grava num arquivo temporário e depois substitui o original, para não perder dados se algo falhar no meio.

### Teclado
- O menu padrão do Electron é removido, para que `Ctrl-W`, `Ctrl-N` e outros atalhos cheguem ao editor.

### Cores de sintaxe
- JavaScript/TypeScript, JSON, Markdown, HTML, CSS, Python e SQL, com os pacotes de linguagem do CodeMirror.
- A linguagem é escolhida pela extensão do arquivo. Extensão desconhecida abre como texto puro.

## Arquitetura

- **Processo principal (Electron):** acesso ao disco, diálogos do Windows, argumentos da linha de comando e controle da janela.
- **Interface (renderer):** CodeMirror, abas e barra de status. Sem acesso direto a Node.
- **Ponte:** um `preload` expõe só as operações necessárias por IPC (abrir, salvar, diálogo de arquivo, confirmar fechamento).
  - Isolamento de contexto ligado e `nodeIntegration` desligado no renderer.

## Interface

O layout, o visual e a UX **não** são definidos aqui. Eles saem do ciclo de design competitivo (seção 6 do `PROMPT.md`).

- Direção estética dada pelo autor: **"vibe zen"**, calma, limpa e sem poluição visual. Qualidade de referência: bonita como uma interface da Apple, clara como uma da Google.
- Ferramentas, por regra do autor: o Hallmark define o visual; o design-better cuida das heurísticas de UX. Não usar impeccable, frontend-design nem ui-ux-pro-max.
- O ciclo de design roda **em paralelo** com a construção da parte 1 e desenha o Urus inteiro em mockups (abas, navegação, terminal, banco), para o visual ser coerente desde o início.
- Enquanto o design não fica pronto, a parte 1 usa uma aparência neutra e provisória. Ela precisa mostrar, no mínimo: as abas, o modo atual do Vim, o caminho do arquivo, uma marca de não salvo, a posição do cursor e a linha de comando com suas mensagens.
- Quando o design vencedor sair, ele é aplicado por cima da parte 1.

## Detalhes decididos pelo Claude (revisar)

Decididos após a revisão do documento. A regra geral é seguir o comportamento do Vim.

- **Abrir pela linha de comando:** nesta parte, `npm start -- <arquivo>`. Um comando `urus` de verdade vem com o instalador.
- **Uma janela só:** se o Urus já estiver aberto, abrir outro arquivo pela linha de comando cria uma aba na janela existente.
- **Arquivo alterado fora do Urus:** `:w` recusa e avisa, como no Vim. `:w!` grava mesmo assim. `:e!` recarrega do disco e descarta as alterações.
- **Comandos aceitos:** `:w`, `:w!`, `:w <caminho>`, `:q`, `:q!`, `:wq`, `:x`, `:e <caminho>`, `:e!` e `:tabnew`. `:e` sem argumento numa aba com alterações recusa, como no Vim.
- **Mensagens:** aparecem na linha de comando, como no Vim, e não em diálogos. A única exceção é a confirmação ao fechar a janela.
- **`Ctrl-O`:** abre o diálogo só no modo normal. No modo insert, mantém a função do Vim (executar um comando normal).
- **Atalhos de desenvolvimento:** só `F12` abre as ferramentas de desenvolvedor. `Ctrl-R` continua sendo o refazer do Vim.
- **Fechar:** a confirmação de alterações não salvas fica no processo principal. Ele pergunta à interface quais abas estão alteradas. `:q!` na última aba fecha sem perguntar, pois é um pedido explícito.
- **BOM do UTF-8:** detectado ao abrir e preservado ao salvar.
- **Fins de linha misturados:** o Urus usa o estilo que aparece mais no arquivo, como o Vim. Na primeira gravação, ele avisa na linha de comando que os fins de linha serão unificados.
- **Tamanho:** sem limite nesta parte.
- **Arquivo já aberto:** a comparação usa o caminho absoluto resolvido, sem diferenciar maiúsculas de minúsculas e tratando `/` e `\` como iguais.

## Fora do escopo (não objetivos)

- Navegação de arquivos (netrw e árvore lateral): parte 2.
- Terminal integrado, `Ctrl-j`, `Shift-y` e `Shift-p`: parte 3.
- Conexões de banco de dados: parte 5.
- Servidor MCP: parte 6.
- Janelas divididas (`:split`, `:vsplit`).
- Instalador, macOS e Linux.
- Plugins, `vimrc` e configuração do usuário.
- Comandos Vim além do que `@replit/codemirror-vim` oferece.

## Anti-objetivos

Falharia mesmo funcionando se:
- perder ou corromper o conteúdo de um arquivo;
- o Electron capturar teclas do Vim que deveriam chegar ao editor;
- a interface provisória virar a definitiva sem passar pelo ciclo de design.

## Abordagens consideradas

### Plataforma
| Opção | Prós | Contras | Escolha |
|---|---|---|---|
| Electron | Acesso direto a disco, shell e banco em Node; todas as teclas disponíveis | Instalador grande (adiado) | **Escolhida** |
| Web + servidor local | Sem empacotamento | Servidor local a escrever e proteger; o navegador retém atalhos | Rejeitada |
| Tauri | App leve | Backend em Rust para manter | Rejeitada |

### Núcleo do editor
| Opção | Prós | Contras | Escolha |
|---|---|---|---|
| CodeMirror 6 + `@replit/codemirror-vim` | Vim básico pronto, fácil de estilizar | Não é o Vim completo | **Escolhida** |
| Neovim embutido | Vim real | Exige Neovim instalado e desenhar a tela | Rejeitada |
| Monaco + `monaco-vim` | Recursos do VS Code | Mais pesado, difícil de personalizar | Rejeitada |

## Riscos conhecidos

- O terminal da parte 3 provavelmente usa `node-pty`, que precisa compilar no Windows. Testar isso cedo.
- Nenhuma biblioteca foi testada ainda. A cobertura real do `@replit/codemirror-vim` deve ser conferida no começo da construção.

## A cargo do construtor

- Ferramenta de build e estrutura de pastas.
- Como as abas se integram ao CodeMirror (um `EditorView` por aba ou um só com troca de `EditorState`), desde que cada aba mantenha desfazer e cursor próprios.
- Testes, desde que cubram leitura e escrita de arquivos (UTF-8, fim de linha, salvamento atômico) e a proteção contra perda de alterações.
