# Urus Parte 1 — Núcleo do editor: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um app Electron para Windows que abre, edita com teclas do Vim e salva arquivos de texto em várias abas, sem nunca perder dados.

**Architecture:** O processo principal faz todo o acesso ao disco e controla a janela. O renderer roda o CodeMirror 6 com `@replit/codemirror-vim`. Um `preload` expõe uma API tipada (`UrusApi`) por IPC. A lógica de abas e comandos fica em módulos puros (`TabStore`, `App`), testáveis sem DOM nem Electron. Um único `EditorView` troca de `EditorState` por aba.

**Tech Stack:** Electron, TypeScript, electron-vite, Vitest, CodeMirror 6, `@replit/codemirror-vim`, pacotes `@codemirror/lang-*`.

**Spec:** `docs/superpowers/specs/2026-12-01-editor-core-design.md`

## Global Constraints

- Somente Windows. Sem instalador. Sem macOS nem Linux.
- Renderer com `contextIsolation: true`, `nodeIntegration: false` e `sandbox: true`. O renderer só fala com o disco por `window.urus` (o `UrusApi`).
- Menu padrão do Electron removido (`Menu.setApplicationMenu(null)`). Nenhum acelerador global, exceto `F12`, que abre as DevTools.
- Texto interno do editor sempre usa `\n`. O fim de linha real (`\n` ou `\r\n`) e o BOM ficam guardados por aba e voltam ao gravar.
- Leitura com `new TextDecoder('utf-8', { fatal: true })`. Bytes inválidos recusam a abertura.
- Gravação atômica: grava em `<caminho>.urus-tmp-<aleatório>` no mesmo diretório e faz `fs.rename` sobre o destino. Em caso de erro, apaga o temporário.
- Mensagens da linha de comando seguem o texto do Vim, em inglês (decisão do Claude: "usar o que já é testado"). As exatas:
  - `E37: No write since last change (add ! to override)`
  - `E32: No file name`
  - `E13: File exists (add ! to override)`
  - `WARNING: The file has been changed since reading it (add ! to override)`
  - `"<nome>" is not valid UTF-8; not opened`
  - `"<nome>" is a directory`
  - `"<nome>" <n>L written`
  - `Line endings were mixed; unified to <LF|CRLF>` (mostrada junto da gravação, só na primeira vez)
- Nenhuma dependência além das listadas no Tech Stack. Use as versões atuais no momento da instalação.

## Review Focus

1. **Gravar num diretório que não existe** (`:w C:\nao\existe\a.txt`): mostra o erro do sistema na linha de comando, a aba continua marcada como não salva, nada trava. Teste na Task 3 e na Task 5.
2. **Gravar sem permissão** (arquivo somente leitura): mesmo comportamento do item 1, e nenhum `.urus-tmp-*` sobra no diretório. Teste na Task 3.
3. **`:e` apontando para um diretório:** mostra `"<nome>" is a directory`, não cria aba. Teste na Task 3 e na Task 5.
4. **Arquivo vazio (0 bytes):** abre normalmente, com `eol` `\n`, `bom` falso. Teste na Task 2.
5. **Diálogo do `Ctrl-O` cancelado:** nada muda, nenhuma aba é criada. Teste na Task 5.

---

## Estrutura de arquivos

```
package.json, electron.vite.config.ts, tsconfig.json, vitest.config.ts, .gitignore
src/shared/codec.ts        decode/encode de bytes: UTF-8, BOM, fim de linha
src/shared/paths.ts        pathKey: chave de comparação de caminhos no Windows
src/shared/api.ts          tipos do UrusApi e dos resultados de IPC
src/main/fileio.ts         readTextFile, writeTextFile (atômico, checagem de mtime)
src/main/launch.ts         caminhos vindos da linha de comando
src/main/index.ts          janela, menu, F12, instância única, IPC, confirmação ao fechar
src/preload/index.ts       contextBridge expondo window.urus
src/renderer/index.html
src/renderer/tabs.ts       TabStore: estado puro das abas
src/renderer/app.ts        App: comandos (:w, :q, :e, gt...) sobre TabStore + UrusApi + EditorHost
src/renderer/languages.ts  languageFor(path)
src/renderer/view.ts       EditorView, abas e barra de status provisórias (implementa EditorHost)
src/renderer/vim.ts        registra defineEx / mapCommand chamando App
src/renderer/main.ts       ponto de entrada do renderer
tests/*.test.ts
```

---

### Task 1: Esqueleto do projeto e codec de texto

**Files:**
- Create: `package.json`, `electron.vite.config.ts`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`
- Create: `src/shared/codec.ts`
- Test: `tests/codec.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type Eol = '\n' | '\r\n'
  export interface Decoded { text: string; eol: Eol; bom: boolean; mixedEol: boolean }
  export class NotUtf8Error extends Error {}
  export function decode(bytes: Uint8Array): Decoded   // lança NotUtf8Error
  export function encode(text: string, eol: Eol, bom: boolean): Uint8Array
  ```

- [ ] **Step 1: Inicializar o repositório e o projeto**

`git init`. Criar o projeto com electron-vite (template vanilla-ts) ou à mão com a estrutura acima. Instalar `vitest` como dev dependency. `.gitignore` com `node_modules`, `out`, `dist`.
Scripts do `package.json`:
```json
"dev": "electron-vite dev",
"build": "electron-vite build",
"start": "electron-vite build && electron .",
"test": "vitest run",
"typecheck": "tsc --noEmit"
```
`"main"` aponta para a saída do processo principal do electron-vite (`out/main/index.js`).

- [ ] **Step 2: Escrever os testes do codec**

```ts
const b = (s: string) => new TextEncoder().encode(s)
test('LF puro', () => expect(decode(b('a\nb\n'))).toEqual({ text: 'a\nb\n', eol: '\n', bom: false, mixedEol: false }))
test('CRLF puro', () => expect(decode(b('a\r\nb\r\n'))).toEqual({ text: 'a\nb\n', eol: '\r\n', bom: false, mixedEol: false }))
test('misto usa o mais frequente', () => {
  const d = decode(b('a\r\nb\r\nc\n'))
  expect(d).toEqual({ text: 'a\nb\nc\n', eol: '\r\n', bom: false, mixedEol: true })
})
test('empate no misto fica com LF', () => expect(decode(b('a\r\nb\n')).eol).toBe('\n'))
test('BOM detectado e removido do texto', () => {
  const d = decode(new Uint8Array([0xef, 0xbb, 0xbf, ...b('x')]))
  expect(d.text).toBe('x'); expect(d.bom).toBe(true)
})
test('arquivo vazio', () => expect(decode(new Uint8Array())).toEqual({ text: '', eol: '\n', bom: false, mixedEol: false }))
test('bytes inválidos', () => expect(() => decode(new Uint8Array([0xff, 0xfe, 0x00]))).toThrow(NotUtf8Error))
test('round-trip CRLF com BOM', () => {
  const src = new Uint8Array([0xef, 0xbb, 0xbf, ...b('a\r\nb')])
  const d = decode(src)
  expect(encode(d.text, d.eol, d.bom)).toEqual(src)
})
test('encode converte \\n para CRLF', () => expect(encode('a\nb', '\r\n', false)).toEqual(b('a\r\nb')))
```

- [ ] **Step 3: Rodar e ver falhar** — `npm test -- codec` → FAIL (módulo não existe).

- [ ] **Step 4: Implementar `src/shared/codec.ts`**

Contar `\r\n` e `\n` isolados antes de normalizar. `\r` solto (sem `\n`) fica como está no texto.

- [ ] **Step 5: Rodar e ver passar** — `npm test -- codec` → PASS. `npm run typecheck` → sem erros.

- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat: project skeleton and text codec"`

---

### Task 2: Chave de caminho e leitura/gravação de arquivos

**Files:**
- Create: `src/shared/paths.ts`, `src/shared/api.ts`, `src/main/fileio.ts`
- Test: `tests/paths.test.ts`, `tests/fileio.test.ts`

**Interfaces:**
- Consumes: `decode`, `encode`, `NotUtf8Error`, `Eol` (Task 1)
- Produces:
  ```ts
  // paths.ts
  export function pathKey(absPath: string): string
  // api.ts
  export type ReadResult =
    | { kind: 'ok'; path: string; text: string; eol: Eol; bom: boolean; mixedEol: boolean; mtimeMs: number }
    | { kind: 'missing'; path: string }
    | { kind: 'directory'; path: string }
    | { kind: 'not-utf8'; path: string }
  export interface WriteRequest { path: string; text: string; eol: Eol; bom: boolean; expectedMtimeMs: number | null; force: boolean; mustNotExist: boolean }
  export type WriteResult =
    | { kind: 'ok'; mtimeMs: number }
    | { kind: 'changed-on-disk' }
    | { kind: 'exists' }
    | { kind: 'error'; message: string }
  export interface UrusApi {
    readFile(path: string): Promise<ReadResult>
    writeFile(req: WriteRequest): Promise<WriteResult>
    resolvePath(input: string, baseDir: string | null): Promise<string>
    showOpenDialog(): Promise<string | null>
    onOpenPaths(cb: (paths: string[]) => void): void
    onCloseRequest(cb: () => void): void
    confirmClose(dirtyNames: string[]): void   // main pergunta se a lista não for vazia; fecha se confirmado
    quit(): void                               // fecha sem perguntar
  }
  // fileio.ts
  export function readTextFile(path: string): Promise<ReadResult>
  export function writeTextFile(req: WriteRequest): Promise<WriteResult>
  ```

- [ ] **Step 1: Testes de `pathKey`**

```ts
expect(pathKey('C:/Users/A/x.txt')).toBe(pathKey('c:\\users\\a\\X.TXT'))
expect(pathKey('C:\\a\\b\\')).toBe(pathKey('C:\\a\\b'))
expect(pathKey('C:\\')).toBe('c:\\')
```

- [ ] **Step 2: Testes de `fileio`** (usam um diretório temporário de `fs.mkdtemp(os.tmpdir())`)

```ts
test('lê arquivo existente com mtime', ...)        // kind 'ok', text e eol corretos, mtimeMs === fs.stat().mtimeMs
test('arquivo inexistente', ...)                    // kind 'missing'
test('diretório', ...)                              // kind 'directory'
test('não UTF-8', ...)                              // kind 'not-utf8'
test('grava e devolve novo mtime', ...)             // conteúdo em disco === encode(...); kind 'ok'
test('recusa se mtime mudou', ...)                  // expectedMtimeMs antigo, force false → 'changed-on-disk'; arquivo intacto
test('force ignora mtime', ...)                     // mesma situação com force true → 'ok'
test('expectedMtimeMs null grava arquivo novo', ...)
test('mustNotExist com arquivo existente', ...)     // → 'exists'; arquivo intacto
test('diretório pai inexistente', ...)              // → 'error', message não vazia
test('somente leitura não deixa temporário', ...)   // fs.chmod 0o444; → 'error'; readdir sem '.urus-tmp-'
```

- [ ] **Step 3: Rodar e ver falhar** — `npm test -- paths fileio` → FAIL.

- [ ] **Step 4: Implementar `paths.ts`, `api.ts` e `fileio.ts`**

`pathKey`: troca `/` por `\`, minúsculas, remove `\` final exceto na raiz do drive. Não resolve caminhos relativos (o main resolve antes).
`writeTextFile`: se `!force && expectedMtimeMs !== null`, compara com `fs.stat().mtimeMs` (arquivo sumido conta como mudado). Erros de `fs` viram `{ kind: 'error', message: err.message }`.

- [ ] **Step 5: Rodar e ver passar** — `npm test` → PASS.

- [ ] **Step 6: Commit** — `git commit -am "feat: path keys and atomic file io"` (com `git add` dos arquivos novos).

---

### Task 3: Processo principal, preload e janela

**Files:**
- Create: `src/main/launch.ts`, `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/index.html`, `src/renderer/main.ts` (provisório: mostra "Urus")
- Test: `tests/launch.test.ts`

**Interfaces:**
- Consumes: `readTextFile`, `writeTextFile`, `UrusApi` (Task 2)
- Produces:
  ```ts
  // launch.ts
  export function pathsFromArgv(argv: string[], isPackaged: boolean, cwd: string): string[]
  ```
  `window.urus: UrusApi` disponível no renderer.

- [ ] **Step 1: Testes de `pathsFromArgv`**

```ts
expect(pathsFromArgv(['electron.exe', '.', 'a.txt'], false, 'C:\\p')).toEqual(['C:\\p\\a.txt'])
expect(pathsFromArgv(['urus.exe', 'D:\\x.md'], true, 'C:\\p')).toEqual(['D:\\x.md'])
expect(pathsFromArgv(['electron.exe', '.', '--inspect', 'a.txt'], false, 'C:\\p')).toEqual(['C:\\p\\a.txt'])
expect(pathsFromArgv(['electron.exe', '.'], false, 'C:\\p')).toEqual([])
```
(ignora argumentos que começam com `-`; resolve com `path.win32.resolve(cwd, arg)`)

- [ ] **Step 2: Rodar e ver falhar**, implementar `launch.ts`, rodar e ver passar.

- [ ] **Step 3: Implementar `src/main/index.ts`**

- `cwd` = `process.env.INIT_CWD ?? process.cwd()` (o `npm start` roda na pasta do projeto; `INIT_CWD` guarda a pasta de onde o usuário chamou).
- Instância única: resolver os caminhos **antes** e chamar `app.requestSingleInstanceLock({ paths })`. Sem a trava, `app.quit()`. No evento `second-instance`, ler `additionalData.paths`, enviar `open-paths` ao renderer e focar a janela.
- `Menu.setApplicationMenu(null)`. Em `webContents.on('before-input-event')`, `F12` sem modificadores alterna as DevTools; nenhum outro atalho é tratado.
- Janela com as webPreferences das Global Constraints.
- Caminhos iniciais: enviados como `open-paths` após `did-finish-load`. Sem caminhos, o renderer abre uma aba vazia.
- IPC (`ipcMain.handle`): `readFile`, `writeFile`, `resolvePath` (`path.win32.resolve(baseDir ?? cwd, input)`), `showOpenDialog` (`dialog.showOpenDialog` com `openFile`; cancelado → `null`).
- Fechar: no evento `close` da janela, se ainda não autorizado, `preventDefault()` e enviar `close-request`. `confirmClose(names)`: lista vazia → fecha; senão `dialog.showMessageBoxSync` com botões `Discard and close` / `Cancel` e a lista de nomes; confirmado → fecha. `quit` → fecha sem perguntar.

- [ ] **Step 4: Implementar `src/preload/index.ts`** — `contextBridge.exposeInMainWorld('urus', api)` com exatamente os métodos de `UrusApi`.

- [ ] **Step 5: Verificação manual**

Run: `npm start -- package.json`
Expected: abre uma janela sem menu; `F12` abre as DevTools; no console, `await urus.readFile(<caminho absoluto do package.json>)` retorna `kind: 'ok'`. Rodar o mesmo comando de novo em outro terminal não abre segunda janela (a primeira recebe o foco).

- [ ] **Step 6: Commit** — `git commit -m "feat: electron main process, preload and window"`

---

### Task 4: Estado das abas (`TabStore`)

**Files:**
- Create: `src/renderer/tabs.ts`
- Test: `tests/tabs.test.ts`

**Interfaces:**
- Consumes: `pathKey` (Task 2), `Eol` (Task 1)
- Produces:
  ```ts
  export interface Tab {
    id: number; path: string | null; eol: Eol; bom: boolean
    mtimeMs: number | null; dirty: boolean; mixedEol: boolean
  }
  export class TabStore {
    readonly tabs: readonly Tab[]
    activeId: number | null
    get active(): Tab | null
    add(init: Partial<Omit<Tab, 'id'>>): Tab        // adiciona depois da ativa e ativa a nova
    findByPath(path: string): Tab | undefined       // compara com pathKey
    activate(id: number): void
    next(): void; prev(): void                      // circulares
    close(id: number): void                         // ativa a aba à direita; se não houver, a da esquerda; se nenhuma, activeId = null
    update(id: number, patch: Partial<Omit<Tab, 'id'>>): void
    dirtyTabs(): Tab[]
  }
  ```
  Padrões de `add`: `path null`, `eol '\n'`, `bom false`, `mtimeMs null`, `dirty false`, `mixedEol false`.

- [ ] **Step 1: Testes** — `add` ativa a nova e insere após a ativa; `findByPath('C:/A/x.txt')` acha a aba com `C:\a\X.txt`; `next`/`prev` dão a volta; `close` da ativa no meio ativa a da direita, da última ativa a da esquerda, da única deixa `activeId === null`; `dirtyTabs` só retorna as `dirty`.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar `tabs.ts`.**
- [ ] **Step 4: Rodar e ver passar** — `npm test -- tabs` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat: tab store"`

---

### Task 5: Comandos do editor (`App`)

**Files:**
- Create: `src/renderer/app.ts`
- Test: `tests/app.test.ts`

**Interfaces:**
- Consumes: `TabStore`, `Tab` (Task 4), `UrusApi`, `ReadResult`, `WriteResult` (Task 2)
- Produces:
  ```ts
  export interface EditorHost {
    createDoc(tabId: number, text: string, path: string | null): void   // cria o EditorState da aba
    replaceDoc(tabId: number, text: string): void                       // :e! (zera o desfazer)
    getText(tabId: number): string
    show(tabId: number): void
    dispose(tabId: number): void
    render(): void                                                      // redesenha abas e barra de status
  }
  export class App {
    constructor(api: UrusApi, host: EditorHost)
    readonly store: TabStore
    message: string                       // última mensagem da linha de comando
    openPaths(paths: string[]): Promise<void>
    edit(arg: string | null, bang: boolean): Promise<void>      // :e
    write(arg: string | null, bang: boolean): Promise<boolean>  // :w ; true se gravou
    quit(bang: boolean): void                                   // :q
    writeQuit(): Promise<void>                                  // :wq
    exit(): Promise<void>                                       // :x (grava só se dirty)
    tabNew(): void
    nextTab(): void; prevTab(): void
    openDialog(): Promise<void>                                 // Ctrl-O
    markDirty(tabId: number): void
    handleCloseRequest(): void                                  // chama api.confirmClose com os nomes das abas dirty
  }
  ```

Regras (decididas no spec, Vim como referência):
- `edit(path)`: resolve com `api.resolvePath(path, dirname da aba ativa ou null)`. Já aberto → ativa a aba. `missing` → aba vazia com esse caminho. `directory` / `not-utf8` → só mensagem. `ok` → aba nova com `eol`, `bom`, `mtimeMs`, `mixedEol`.
- `edit(null, false)` com aba dirty → `E37`. `edit(null, true)` → relê do disco com `replaceDoc` e limpa `dirty`. `edit(null, false)` sem alterações → relê.
- `write(null)` sem `path` → `E32`. `write(null, bang)` → grava a aba com `expectedMtimeMs` dela e `force: bang`.
- `write(arg)` em aba sem `path` → grava e adota o caminho. Em aba com `path` diferente → grava uma cópia com `mustNotExist: !bang`, sem mudar a aba. Igual ao `path` da aba → mesmo que `write(null)`.
- Resultado `ok` → `dirty false`, novo `mtimeMs`, mensagem `"<nome>" <n>L written` (+ aviso de fins de linha mistos na primeira vez, depois `mixedEol false`). `changed-on-disk` → `WARNING...`. `exists` → `E13`. `error` → a mensagem do sistema; a aba segue dirty.
- `quit(false)` com aba ativa dirty → `E37`. Senão fecha a aba (`dispose`); se não sobrou nenhuma, `api.quit()`.
- `writeQuit`: só fecha se `write` retornou `true`.
- Na inicialização (`openPaths([])`) cria uma aba vazia.

- [ ] **Step 1: Testes com `api` e `host` falsos** (objetos em memória; `fakeApi.files: Map<string, ReadResult>` e um registro das chamadas de `writeFile`)

```ts
test(':e abre em aba nova e não duplica')               // edit duas vezes → 1 aba; ativa a existente
test(':e de diretório só mostra mensagem')             // message === '"pasta" is a directory', tabs.length inalterado
test(':e de não UTF-8 só mostra mensagem')
test(':e de arquivo inexistente cria aba com caminho, sem arquivo em disco')
test(':e sem argumento com alterações → E37')
test(':e! relê e limpa dirty')                         // replaceDoc chamado com o texto do disco
test(':w sem nome → E32')
test(':w grava com eol, bom e mtime da aba')           // WriteRequest esperado; dirty false; message '"x.txt" 3L written'
test(':w com arquivo alterado no disco → WARNING, segue dirty')
test(':w! envia force true')
test(':w outro caminho existente → E13; :w! grava a cópia; aba não muda de path')
test(':w com erro do sistema mostra a mensagem e segue dirty')
test('primeira gravação de fins mistos avisa uma vez')
test(':q com alterações → E37; :q! fecha')
test(':q na última aba chama api.quit')
test(':wq não fecha se a gravação falhou')
test(':x sem alterações fecha sem gravar')
test('Ctrl-O cancelado não muda nada')                 // showOpenDialog → null
test('pedido de fechar janela envia nomes das abas dirty')
```

- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar `app.ts`.** Nome exibido = parte final do caminho, ou `[No Name]`. Linhas em `<n>L` = número de linhas do texto (`text.split('\n').length`, descontando a linha vazia final).
- [ ] **Step 4: Rodar e ver passar** — `npm test` → PASS.
- [ ] **Step 5: Commit** — `git commit -m "feat: editor commands"`

---

### Task 6: Editor visível, linguagens e Vim

**Files:**
- Create: `src/renderer/languages.ts`, `src/renderer/view.ts`, `src/renderer/vim.ts`
- Modify: `src/renderer/main.ts`, `src/renderer/index.html`
- Test: `tests/languages.test.ts`

**Interfaces:**
- Consumes: `App`, `EditorHost` (Task 5), `window.urus` (Task 3)
- Produces: `languageFor(path: string | null): Extension | null` e `class View implements EditorHost`.

- [ ] **Step 1: Testes de `languageFor`** — retorna não nulo para `.js .mjs .cjs .jsx .ts .tsx .json .md .markdown .html .htm .css .py .sql` (maiúsculas também: `A.JSON`); `null` para `.txt`, sem extensão e `null`.
- [ ] **Step 2: Rodar e ver falhar, implementar, rodar e ver passar.** Usa `@codemirror/lang-javascript` (com `jsx`/`typescript` conforme a extensão), `lang-json`, `lang-markdown`, `lang-html`, `lang-css`, `lang-python`, `lang-sql`.

- [ ] **Step 3: Implementar `View`**

- Um `EditorView`. Um `EditorState` por aba, guardado num `Map<number, EditorState>`; `show` guarda o estado atual do view e aplica o da aba (cursor e desfazer ficam por aba).
- Extensões de cada estado: `vim()` **primeiro**, `basicSetup` (de `codemirror`), `lineNumbers`, a linguagem de `languageFor` e um `updateListener` que chama `app.markDirty(id)` em `docChanged`.
- Aparência provisória e neutra (sem trabalho de design): uma faixa de abas no topo (nome + `●` se dirty, ativa destacada, clique ativa), o editor no meio e uma barra embaixo com modo do Vim, caminho, `[+]` se dirty e `linha:coluna`, mais uma linha com `app.message`. O modo vem do evento `vim-mode-change` do `@replit/codemirror-vim` (`getCM(view)`).

- [ ] **Step 4: Implementar `vim.ts`** com a API `Vim` do `@replit/codemirror-vim`

- `Vim.defineEx` para `write`/`w`, `quit`/`q`, `wq`, `xit`/`x`, `edit`/`e`, `tabnew`. O `!` chega como `params.argString` ou nome com `!`: confirmar na biblioteca e repassar `bang`. Comandos já embutidos com o mesmo nome são substituídos.
- `Vim.defineAction` + `Vim.mapCommand` para `gt` → `nextTab`, `gT` → `prevTab` e `<C-o>` → `openDialog`, só no contexto `normal`. O `<C-o>` do modo insert continua o do Vim.

- [ ] **Step 5: Ligar tudo em `main.ts`** — cria `View` e `App`; `urus.onOpenPaths(p => app.openPaths(p))`; `urus.onCloseRequest(() => app.handleCloseRequest())`.

- [ ] **Step 6: Verificação manual** (`npm start -- README.md`, criando um `README.md` de teste se não existir)

Conferir, um por um:
- `i`, digitar, `Esc`, `dd`, `u`, `Ctrl-R`, `v` + `y`, `p`, `/texto`, `n` funcionam.
- `:e src\main\index.ts` abre em aba nova com cores; `gt`/`gT` alternam e cada aba guarda cursor e desfazer.
- `Ctrl-O` abre o diálogo; cancelar não muda nada. `Ctrl-W` não fecha a janela.
- Editar, `:q` → `E37`; `:w` → `"README.md" ...L written`; `:q` na última aba fecha o app.
- Editar e clicar no X da janela → pergunta; `Cancel` mantém tudo.
- Um arquivo CRLF editado e salvo continua CRLF (`git diff` ou um editor hexadecimal).

- [ ] **Step 7: Commit** — `git commit -m "feat: codemirror vim editor with tabs"`

---

## Fora deste plano

- Publicar o repositório `urus` no GitHub: ação externa, fica para quando o usuário pedir.
- O ciclo de design competitivo roda em paralelo e tem plano próprio. A aparência da Task 6 é provisória por decisão do spec.
