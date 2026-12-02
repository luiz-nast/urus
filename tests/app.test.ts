import { test, expect, vi } from 'vitest'
import { App, type EditorHost } from '../src/renderer/app'
import type { ReadResult, UrusApi, WriteRequest, WriteResult } from '../src/shared/api'

const ok = (path: string, text: string, extra: object = {}): ReadResult =>
  ({ kind: 'ok', path, text, eol: '\n', bom: false, mixedEol: false, mtimeMs: 100, ...extra }) as ReadResult

function setup() {
  const files = new Map<string, ReadResult>()
  const writes: WriteRequest[] = []
  const state = { writeResult: { kind: 'ok', mtimeMs: 200 } as WriteResult, dialog: null as string | null, writeThrows: null as Error | null, onWrite: null as (() => void) | null, onRead: null as (() => void) | null }
  const api = {
    files, writes, state,
    readFile: async (p: string) => { state.onRead?.(); return files.get(p) ?? ({ kind: 'missing', path: p } as ReadResult) },
    writeFile: async (r: WriteRequest) => {
      writes.push(r)
      state.onWrite?.()
      if (state.writeThrows) throw state.writeThrows
      return state.writeResult
    },
    resolvePath: async (i: string, base: string | null) => (/^[a-z]:/i.test(i) ? i : `${base ?? 'C:\\cwd'}\\${i}`),
    showOpenDialog: async () => state.dialog,
    onOpenPaths: () => {}, onCloseRequest: () => {},
    confirmClose: vi.fn(), quit: vi.fn(),
  }
  const texts = new Map<number, string>()
  const host = {
    texts,
    createDoc: vi.fn((id: number, t: string) => { texts.set(id, t) }),
    replaceDoc: vi.fn((id: number, t: string) => { texts.set(id, t) }),
    getText: (id: number) => texts.get(id) ?? '',
    show: vi.fn(), dispose: vi.fn(), render: vi.fn(),
  }
  const app = new App(api as unknown as UrusApi, host as unknown as EditorHost)
  return { api, host, app }
}

const X = 'C:\\d\\x.txt'
async function open(s: ReturnType<typeof setup>, text = 'a\nb\nc\n', extra: object = {}) {
  s.api.files.set(X, ok(X, text, extra))
  await s.app.edit(X, false)
  return s.app.store.active!
}

test(':e abre em aba nova e não duplica', async () => {
  const s = setup()
  s.api.files.set(X, ok(X, 'hi'))
  s.api.files.set('C:\\d\\y.txt', ok('C:\\d\\y.txt', 'yo'))
  await s.app.edit(X, false)
  await s.app.edit('C:\\d\\y.txt', false)
  await s.app.edit(X.toUpperCase(), false)
  expect(s.app.store.tabs.length).toBe(2)
  expect(s.app.store.active!.path).toBe(X)
  expect(s.host.createDoc).toHaveBeenCalledTimes(2)
})

test(':e de diretório só mostra mensagem', async () => {
  const s = setup()
  s.api.files.set('C:\\pasta', { kind: 'directory', path: 'C:\\pasta' })
  await s.app.edit('C:\\pasta', false)
  expect(s.app.message).toBe('"pasta" is a directory')
  expect(s.app.store.tabs.length).toBe(0)
})

test(':e de não UTF-8 só mostra mensagem', async () => {
  const s = setup()
  s.api.files.set('C:\\b.bin', { kind: 'not-utf8', path: 'C:\\b.bin' })
  await s.app.edit('C:\\b.bin', false)
  expect(s.app.message).toBe('"b.bin" is not valid UTF-8; not opened')
  expect(s.app.store.tabs.length).toBe(0)
})

test(':e de arquivo inexistente cria aba com caminho, sem arquivo em disco', async () => {
  const s = setup()
  await s.app.edit('C:\\novo.txt', false)
  expect(s.app.store.active).toMatchObject({ path: 'C:\\novo.txt', mtimeMs: null, dirty: false })
  expect(s.api.writes.length).toBe(0)
})

test(':e sem argumento com alterações → E37', async () => {
  const s = setup()
  const t = await open(s)
  s.app.markDirty(t.id)
  await s.app.edit(null, false)
  expect(s.app.message).toBe('E37: No write since last change (add ! to override)')
  expect(s.host.replaceDoc).not.toHaveBeenCalled()
})

test(':e sem argumento sem alterações relê', async () => {
  const s = setup()
  await open(s)
  s.api.files.set(X, ok(X, 'novo', { mtimeMs: 300 }))
  await s.app.edit(null, false)
  expect(s.host.replaceDoc).toHaveBeenCalledWith(s.app.store.active!.id, 'novo')
  expect(s.app.store.active!.mtimeMs).toBe(300)
})

test(':e! relê e limpa dirty', async () => {
  const s = setup()
  const t = await open(s)
  s.app.markDirty(t.id)
  s.api.files.set(X, ok(X, 'disco'))
  await s.app.edit(null, true)
  expect(s.host.replaceDoc).toHaveBeenCalledWith(t.id, 'disco')
  expect(s.app.store.active!.dirty).toBe(false)
})

test(':e sem argumento em aba sem nome → E32', async () => {
  const s = setup()
  s.app.tabNew()
  await s.app.edit(null, false)
  expect(s.app.message).toBe('E32: No file name')
  await s.app.edit(null, true)
  expect(s.app.message).toBe('E32: No file name')
})

test(':w sem nome → E32', async () => {
  const s = setup()
  s.app.tabNew()
  expect(await s.app.write(null, false)).toBe(false)
  expect(s.app.message).toBe('E32: No file name')
})

test(':w grava com eol, bom e mtime da aba', async () => {
  const s = setup()
  const t = await open(s, 'a\nb\nc\n', { eol: '\r\n', bom: true })
  s.app.markDirty(t.id)
  expect(await s.app.write(null, false)).toBe(true)
  expect(s.api.writes[0]).toEqual({ path: X, text: 'a\nb\nc\n', eol: '\r\n', bom: true, expectedMtimeMs: 100, force: false, mustNotExist: false })
  expect(s.app.store.active).toMatchObject({ dirty: false, mtimeMs: 200 })
  expect(s.app.message).toBe('"x.txt" 3L written')
})

test(':w com arquivo alterado no disco → WARNING, segue dirty', async () => {
  const s = setup()
  const t = await open(s)
  s.app.markDirty(t.id)
  s.api.state.writeResult = { kind: 'changed-on-disk' }
  expect(await s.app.write(null, false)).toBe(false)
  expect(s.app.message).toBe('WARNING: The file has been changed since reading it (add ! to override)')
  expect(s.app.store.active!.dirty).toBe(true)
})

test(':w! envia force true', async () => {
  const s = setup()
  await open(s)
  await s.app.write(null, true)
  expect(s.api.writes[0].force).toBe(true)
})

test(':w outro caminho existente → E13; :w! grava a cópia; aba não muda de path', async () => {
  const s = setup()
  const t = await open(s)
  s.app.markDirty(t.id)
  s.api.state.writeResult = { kind: 'exists' }
  expect(await s.app.write('other.txt', false)).toBe(false)
  expect(s.app.message).toBe('E13: File exists (add ! to override)')
  expect(s.api.writes[0]).toMatchObject({ path: 'C:\\d\\other.txt', mustNotExist: true, expectedMtimeMs: null })
  s.api.state.writeResult = { kind: 'ok', mtimeMs: 5 }
  expect(await s.app.write('other.txt', true)).toBe(true)
  expect(s.api.writes[1].mustNotExist).toBe(false)
  expect(s.app.store.active).toMatchObject({ path: X, dirty: true, mtimeMs: 100 })
})

test(':w arg em aba sem nome adota o caminho', async () => {
  const s = setup()
  s.app.tabNew()
  expect(await s.app.write('C:\\n.txt', false)).toBe(true)
  expect(s.app.store.active).toMatchObject({ path: 'C:\\n.txt', mtimeMs: 200, dirty: false })
})

test(':w com erro do sistema mostra a mensagem e segue dirty', async () => {
  const s = setup()
  const t = await open(s)
  s.app.markDirty(t.id)
  s.api.state.writeResult = { kind: 'error', message: 'EACCES' }
  expect(await s.app.write(null, false)).toBe(false)
  expect(s.app.message).toBe('EACCES')
  expect(s.app.store.active!.dirty).toBe(true)
})

test(':w com writeFile rejeitado mostra a mensagem e segue dirty', async () => {
  const s = setup()
  const t = await open(s)
  s.app.markDirty(t.id)
  s.api.state.writeThrows = new Error('boom')
  expect(await s.app.write(null, false)).toBe(false)
  expect(s.app.message).toBe('boom')
  expect(s.app.store.active!.dirty).toBe(true)
})

test('primeira gravação de fins mistos avisa uma vez', async () => {
  const s = setup()
  await open(s, 'a\nb\n', { mixedEol: true, eol: '\r\n' })
  await s.app.write(null, false)
  expect(s.app.message).toBe('"x.txt" 2L written; Line endings were mixed; unified to CRLF')
  await s.app.write(null, false)
  expect(s.app.message).toBe('"x.txt" 2L written')
})

test(':q com alterações → E37; :q! fecha', async () => {
  const s = setup()
  const t = await open(s)
  s.app.tabNew()
  s.app.prevTab()
  s.app.markDirty(t.id)
  s.app.quit(false)
  expect(s.app.message).toBe('E37: No write since last change (add ! to override)')
  expect(s.app.store.tabs.length).toBe(2)
  s.app.quit(true)
  expect(s.app.store.tabs.length).toBe(1)
  expect(s.host.dispose).toHaveBeenCalledWith(t.id)
  expect(s.api.quit).not.toHaveBeenCalled()
})

test(':q na última aba chama api.quit', async () => {
  const s = setup()
  await open(s)
  s.app.quit(false)
  expect(s.api.quit).toHaveBeenCalled()
})

test(':wq não fecha se a gravação falhou', async () => {
  const s = setup()
  const t = await open(s)
  s.app.markDirty(t.id)
  s.api.state.writeResult = { kind: 'error', message: 'nope' }
  await s.app.writeQuit()
  expect(s.api.quit).not.toHaveBeenCalled()
  expect(s.app.store.tabs.length).toBe(1)
  s.api.state.writeResult = { kind: 'ok', mtimeMs: 9 }
  await s.app.writeQuit()
  expect(s.api.quit).toHaveBeenCalled()
})

test(':x sem alterações fecha sem gravar', async () => {
  const s = setup()
  await open(s)
  await s.app.exit()
  expect(s.api.writes.length).toBe(0)
  expect(s.api.quit).toHaveBeenCalled()
})

test('Ctrl-O cancelado não muda nada', async () => {
  const s = setup()
  s.app.tabNew()
  await s.app.openDialog()
  expect(s.app.store.tabs.length).toBe(1)
})

test('openPaths([]) cria aba vazia', async () => {
  const s = setup()
  await s.app.openPaths([])
  expect(s.app.store.tabs.length).toBe(1)
})

test('pedido de fechar janela envia nomes das abas dirty', async () => {
  const s = setup()
  const t = await open(s)
  s.app.tabNew()
  s.app.markDirty(t.id)
  s.app.handleCloseRequest()
  expect(s.api.confirmClose).toHaveBeenCalledWith(['x.txt'])
  s.app.store.update(t.id, { dirty: false })
  s.app.handleCloseRequest()
  expect(s.api.confirmClose).toHaveBeenLastCalledWith([])
})

test('edição durante a gravação mantém dirty', async () => {
  const s = setup()
  const t = await open(s)
  s.host.texts.set(t.id, 'abc')
  s.app.markDirty(t.id)
  s.api.state.onWrite = () => { s.host.texts.set(t.id, 'novo'); s.app.markDirty(t.id) }
  expect(await s.app.write(null, false)).toBe(true)
  expect(s.app.store.active).toMatchObject({ dirty: true, mtimeMs: 200 })
})

test(':wq fecha a aba gravada, não a ativa depois; e não fecha se ficou dirty', async () => {
  const s = setup()
  const a = await open(s)
  s.app.tabNew()
  const b = s.app.store.active!
  s.app.store.activate(a.id)
  s.app.markDirty(a.id)
  s.api.state.onWrite = () => s.app.store.activate(b.id)
  await s.app.writeQuit()
  expect(s.app.store.tabs.map((t) => t.id)).toEqual([b.id])
  // segunda: editada durante a gravação -> E37, aba fica
  const s2 = setup()
  const c = await open(s2)
  s2.host.texts.set(c.id, 'x')
  s2.app.markDirty(c.id)
  s2.api.state.onWrite = () => { s2.host.texts.set(c.id, 'y'); s2.app.markDirty(c.id) }
  await s2.app.writeQuit()
  expect(s2.app.message).toBe('E37: No write since last change (add ! to override)')
  expect(s2.app.store.tabs.length).toBe(1)
  expect(s2.api.quit).not.toHaveBeenCalled()
})

test(':e sem ! não sobrescreve edição feita durante a releitura', async () => {
  const s = setup()
  const t = await open(s)
  s.api.state.onRead = () => s.app.markDirty(t.id)
  await s.app.edit(null, false)
  expect(s.app.message).toBe('E37: No write since last change (add ! to override)')
  expect(s.host.replaceDoc).not.toHaveBeenCalled()
})

test(':e sem argumento: aba fechada durante a releitura não recebe replaceDoc', async () => {
  const s = setup()
  const t = await open(s)
  s.app.tabNew()
  s.app.store.activate(t.id)
  s.api.state.onRead = () => s.app.quit(true)
  await s.app.edit(null, false)
  expect(s.host.replaceDoc).not.toHaveBeenCalled()
})

test(':w em aba de arquivo inexistente usa mustNotExist; :w! sobrescreve', async () => {
  const s = setup()
  await s.app.edit('C:/d/novo.txt', false)
  await s.app.write(null, false)
  expect(s.api.writes[0]).toMatchObject({ expectedMtimeMs: null, mustNotExist: true })
  await s.app.write(null, true)
  expect(s.api.writes[1].mustNotExist).toBe(false)
})

// ---- netrw ----
function withDirs(s: ReturnType<typeof setup>, dirs: Record<string, { name: string; isDir: boolean }[]>) {
  Object.assign(s.api, {
    listDir: async (p: string) => (dirs[p] ? { kind: 'ok', entries: dirs[p] } : { kind: 'error', message: 'Cannot read: EACCES' }),
  })
}
const DIRS = {
  'C:\\d': [{ name: 'sub', isDir: true }, { name: 'x.txt', isDir: false }],
  'C:\\d\\sub': [{ name: 'z.txt', isDir: false }],
  'C:\\': [{ name: 'd', isDir: true }],
}

test('netrw lists ../ first, preselects the current file, reuses one tab', async () => {
  const s = setup()
  withDirs(s, DIRS)
  await open(s)
  await s.app.openNetrw()
  const t = s.app.store.active!
  expect(t.kind).toBe('netrw')
  expect(t.dir).toBe('C:\\d')
  expect(t.entries.map((e) => e.name)).toEqual(['../', 'sub', 'x.txt'])
  expect(t.sel).toBe(2)
  await s.app.openNetrw('C:\\d\\sub')
  expect(s.app.store.tabs.filter((x) => x.kind === 'netrw').length).toBe(1)
  expect(s.app.store.active!.dir).toBe('C:\\d\\sub')
})

test('netrw: j/k clamp, Enter enters folders, - goes up and preselects the folder we left', async () => {
  const s = setup()
  withDirs(s, DIRS)
  await s.app.openNetrw('C:\\d')
  s.app.netrwMove(-5)
  expect(s.app.store.active!.sel).toBe(0)
  s.app.netrwMove(1) // sub
  await s.app.netrwEnter()
  expect(s.app.store.active!.dir).toBe('C:\\d\\sub')
  await s.app.netrwUp()
  expect(s.app.store.active!.dir).toBe('C:\\d')
  expect(s.app.store.active!.entries[s.app.store.active!.sel].name).toBe('sub')
  s.app.netrwMove(99)
  expect(s.app.store.active!.sel).toBe(2)
})

test('netrw: Enter on a file goes through the shared open path (no duplicate tab)', async () => {
  const s = setup()
  withDirs(s, DIRS)
  const x = 'C:\\d\\x.txt'
  s.api.files.set(x, ok(x, 'hi'))
  await s.app.openNetrw('C:\\d')
  s.app.netrwMove(2)
  await s.app.netrwEnter()
  await s.app.openNetrw('C:\\d')
  s.app.netrwMove(2)
  await s.app.netrwEnter()
  expect(s.app.store.tabs.filter((t) => t.path === x).length).toBe(1)
  expect(s.app.store.active!.path).toBe(x)
})

test('netrw: :w gives E382, :q closes it without the dirty check', async () => {
  const s = setup()
  withDirs(s, DIRS)
  await open(s)
  await s.app.openNetrw()
  expect(await s.app.write(null, false)).toBe(false)
  expect(s.app.message).toBe("E382: Cannot write, 'buftype' option is set")
  expect(s.api.writes.length).toBe(0)
  s.app.quit(false)
  expect(s.app.store.tabs.map((t) => t.kind)).toEqual(['file'])
})

test('netrw: listing errors become a message, no tab', async () => {
  const s = setup()
  withDirs(s, DIRS)
  await s.app.openNetrw('C:\\nope')
  expect(s.app.message).toBe('Cannot read: EACCES')
  expect(s.app.store.tabs.length).toBe(0)
})

test('netrw search: / jumps after the selection, n/N repeat, wraps, E486 on a miss', async () => {
  const s = setup()
  withDirs(s, { 'C:\\d': [{ name: 'a.txt', isDir: false }, { name: 'b.md', isDir: false }, { name: 'ab.txt', isDir: false }] })
  await open(s)
  await s.app.openNetrw('C:\\d')
  const t = { get sel() { return s.app.store.active!.sel } }
  expect(t.sel).toBe(0) // ../
  expect(s.app.netrwFind('A', 1)).toBe(true)
  expect(t.sel).toBe(1)
  s.app.netrwRepeat(false)
  expect(t.sel).toBe(3) // ab.txt
  s.app.netrwRepeat(false)
  expect(t.sel).toBe(1) // wrapped
  s.app.netrwRepeat(true)
  expect(t.sel).toBe(3) // N goes backwards
  expect(s.app.netrwFind('zzz', 1)).toBe(false)
  expect(s.app.message).toBe('E486: Pattern not found: zzz')
  expect(t.sel).toBe(3)
  s.app.netrwFind('b.', -1) // ? searches backwards, and n then keeps going backwards
  expect(t.sel).toBe(2)
})

test('netrw search: n before any search says E35', async () => {
  const s = setup()
  withDirs(s, DIRS)
  await s.app.openNetrw('C:\\d')
  s.app.netrwRepeat(false)
  expect(s.app.message).toMatch(/^E35/)
})
