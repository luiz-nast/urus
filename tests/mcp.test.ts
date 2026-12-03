import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:net'
import { afterEach, describe, expect, test } from 'vitest'
import { BoardService } from '../src/main/board/service'
import { McpSettings } from '../src/main/mcp/settings'
import { authorize, McpController } from '../src/main/mcp/server'
import { mcpTools, MAX_SELECTION, type BridgeOp, type McpDeps, type Target } from '../src/main/mcp/tools'

const TOKEN = 'a'.repeat(64)
const req = (o: Partial<Parameters<typeof authorize>[0]> = {}) => ({ method: 'POST', url: '/mcp', host: '127.0.0.1:47327', authorization: `Bearer ${TOKEN}`, ...o })
const status = (o: Partial<Parameters<typeof authorize>[0]>, token = TOKEN) => { const r = authorize(req(o), 47327, token); return r.ok ? 200 : r.status }

describe('authorize', () => {
  test('a good request passes', () => {
    expect(status({})).toBe(200)
    expect(status({ host: 'localhost:47327' })).toBe(200)
    expect(status({ url: '/mcp?x=1' })).toBe(200)
  })
  test('a browser (Origin header) is refused, even with a good token', () => {
    expect(status({ origin: 'http://evil.example' })).toBe(403)
    expect(status({ origin: 'null' })).toBe(403)
  })
  test('only 127.0.0.1:<port> and localhost:<port> are accepted as Host', () => {
    for (const host of [undefined, '127.0.0.1', '127.0.0.1:1', 'evil.example:47327', 'localhost', '127.0.0.1:47327.evil.example']) expect(status({ host })).toBe(403)
  })
  test('the token must match exactly', () => {
    expect(status({ authorization: undefined })).toBe(401)
    expect(status({ authorization: 'Bearer ' })).toBe(401)
    expect(status({ authorization: `Bearer ${TOKEN}x` })).toBe(401)
    expect(status({ authorization: `Bearer ${'b'.repeat(64)}` })).toBe(401)
    expect(status({ authorization: `Basic ${TOKEN}` })).toBe(401)
    expect(status({}, '')).toBe(401) // no token set: nothing authorizes
  })
  test('only POST /mcp', () => {
    expect(status({ method: 'GET' })).toBe(405)
    expect(status({ method: 'DELETE' })).toBe(405)
    expect(status({ url: '/other' })).toBe(404)
    expect(status({ method: 'GET', authorization: undefined })).toBe(401) // the token is checked before the route
  })
})

describe('McpSettings', () => {
  const cipher = { available: () => true, encrypt: (s: string) => Buffer.from('enc:' + s), decrypt: (b: Buffer) => b.toString().slice(4) }
  const mk = (c = cipher) => new McpSettings(mkdtempSync(join(tmpdir(), 'urus-mcpset-')), c)
  test('off by default; turning it on creates a 64-hex token, stored encrypted', () => {
    const s = mk()
    expect(s.enabled).toBe(false)
    expect(s.port).toBe(47327)
    expect(s.token()).toBe('')
    s.save({ enabled: true })
    expect(s.token()).toMatch(/^[0-9a-f]{64}$/)
    expect(readFileSync(join((s as unknown as { dir: string }).dir, 'mcp.json'), 'utf8')).not.toContain(s.token())
  })
  test('the token survives a restart; New token replaces it; the port is validated', () => {
    const s = mk()
    s.save({ enabled: true, port: 50000 })
    const t = s.token()
    s.save({ enabled: false })
    s.save({ enabled: true })
    expect(s.token()).toBe(t)
    expect(s.newToken()).not.toBe(t)
    expect(() => s.save({ port: 80 })).toThrow()
    expect(() => s.save({ port: 1.5 })).toThrow()
    expect(() => s.save({ port: '47327' })).toThrow()
    expect(s.port).toBe(50000)
  })
  test('without encryption the token cannot be stored', () => {
    const s = mk({ ...cipher, available: () => false })
    expect(() => s.save({ enabled: true })).toThrow(/encryption/)
    expect(s.enabled).toBe(false) // not left "on" without a token
  })
})

// ---- tool handlers over fakes ----
const HOME: Target = { id: 1, slug: null, name: 'Urus', root: 'C:\\Users\\me' }
const ATLAS: Target = { id: 2, slug: 'atlas', name: 'Atlas', root: 'C:\\urus-projects\\atlas' }
const rig = (o: { windows?: Target[]; answers?: (t: Target, op: BridgeOp, args: unknown) => unknown } = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-mcp-'))
  const svc = new BoardService(dir)
  const calls: { t: Target; op: BridgeOp; args: unknown }[] = []
  const focused: Target[] = []
  const d: McpDeps = {
    windows: () => o.windows ?? [ATLAS, HOME],
    homeWindow: () => HOME,
    focus: (t) => { focused.push(t) },
    ask: async (t, op, args) => { calls.push({ t, op, args }); const r = o.answers?.(t, op, args); if (r instanceof Error) throw r; return r },
    projects: () => [{ slug: 'atlas', name: 'Atlas', shelf: 'Work', folder: ATLAS.root, open: true, needs: 1, working: 0, review: 2 }],
    board: (slug) => (slug === 'atlas' ? svc : null),
    moldExists: (_s, n) => n === 'builder',
    client: 'claude-code/2.0',
  }
  return { t: mcpTools(d), svc, calls, focused }
}
const out = (r: { content: { text: string }[] }) => r.content[0].text

describe('mcp tools', () => {
  test('context maps the focused window and the renderer answer; the selection is capped', async () => {
    const { t, calls } = rig({ answers: () => ({ view: 'editor', active: { path: 'C:\\urus-projects\\atlas\\a.ts', line: 3, col: 1, mode: 'normal', dirty: true }, selection: { text: 'x'.repeat(MAX_SELECTION + 50), startLine: 3, endLine: 9 }, tabs: [{ path: 'C:\\urus-projects\\atlas\\a.ts', dirty: true }] }) })
    const r = JSON.parse(out(await t.context()))
    expect(calls[0]).toMatchObject({ t: ATLAS, op: 'context' })
    expect(r).toMatchObject({ window: 'project', project: { slug: 'atlas', name: 'Atlas', root: ATLAS.root }, workspace: ATLAS.root, view: 'editor', active: { line: 3, dirty: true } })
    expect(r.selection.text).toHaveLength(MAX_SELECTION)
    expect(r.tabs).toHaveLength(1)
  })
  test('context in the home window has no project; no window is an error', async () => {
    const r = JSON.parse(out(await rig({ windows: [HOME], answers: () => ({ view: 'projects', active: null, selection: null, tabs: [] }) }).t.context()))
    expect(r).toMatchObject({ window: 'home', project: null, active: null, selection: null })
    expect((await rig({ windows: [] }).t.context()).isError).toBe(true)
  })
  test('a renderer that does not answer becomes a tool error', async () => {
    const r = await rig({ answers: () => new Error('Urus did not answer') }).t.context()
    expect(r).toMatchObject({ isError: true })
    expect(out(r)).toBe('Urus did not answer')
  })

  test('read_buffer returns only buffers that are open in some window, unsaved edits included', async () => {
    const path = 'C:\\urus-projects\\atlas\\a.ts'
    const { t, calls } = rig({ answers: (w, _op, a) => (w.id === 1 && (a as { path: string }).path === path ? { open: true, text: 'edited', dirty: true } : { open: false }) })
    expect(JSON.parse(out(await t.read_buffer({ path })))).toEqual({ path, text: 'edited', dirty: true })
    expect(calls.map((c) => c.t.id)).toEqual([2, 1]) // asked the focused window first, then the next
    const miss = await rig({ answers: () => ({ open: false }) }).t.read_buffer({ path })
    expect(miss.isError).toBe(true)
    expect(out(miss)).toBe('Not open in Urus. Read it from disk.')
  })
  test('read_buffer and open_file refuse relative and malformed paths without asking a window', async () => {
    const { t, calls } = rig()
    for (const path of ['a.ts', '..\\a.ts', '/etc/passwd', '\\\\host\\share\\a.txt', '//host/share/a.txt', '\\\\?\\C:\\a.txt', '', 5, undefined, 'C:\\a\0b']) {
      expect((await t.read_buffer({ path })).isError).toBe(true)
      expect((await t.open_file({ path })).isError).toBe(true)
    }
    expect((await t.read_buffer(null)).isError).toBe(true)
    expect((await t.open_file({ path: 'C:\\a.ts', line: 0 })).isError).toBe(true)
    expect((await t.open_file({ path: 'C:\\a.ts', col: 1.5 })).isError).toBe(true)
    expect(calls).toHaveLength(0)
  })

  test('open_file goes to the open project window whose folder holds the file, nowhere else', async () => {
    const a = rig({ answers: () => ({ opened: true }) })
    expect(out(await a.t.open_file({ path: 'c:\\URUS-projects\\atlas\\src\\a.ts', line: 3 }))).toContain('Atlas')
    expect(a.focused).toEqual([ATLAS])
    expect(a.calls[0]).toMatchObject({ t: ATLAS, op: 'open', args: { path: 'c:\\URUS-projects\\atlas\\src\\a.ts', line: 3, client: 'claude-code/2.0' } })
    // outside every open project is refused: open_file + read_buffer would otherwise read any file on disk
    const b = rig({ answers: () => ({ opened: true }) })
    expect((await b.t.open_file({ path: 'C:\\urus-projects\\atlas-old\\a.ts' })).isError).toBe(true) // a sibling folder with the same prefix is not inside
    expect((await b.t.open_file({ path: 'D:\\elsewhere\\a.ts' })).isError).toBe(true)
    expect(b.calls).toHaveLength(0)
    const closed = rig({ windows: [HOME], answers: () => ({ opened: true }) }) // atlas window not open
    expect((await closed.t.open_file({ path: 'C:\\urus-projects\\atlas\\a.ts' })).isError).toBe(true)
  })
  test('open_file reports why a file did not open', async () => {
    const r = await rig({ answers: () => ({ opened: false, message: 'That file does not exist' }) }).t.open_file({ path: 'c:\\URUS-projects\\atlas\\x.ts' })
    expect(r.isError).toBe(true)
    expect(out(r)).toBe('That file does not exist')
  })

  test('projects and board read from the same sources as Urus', async () => {
    const { t, svc } = rig()
    expect(JSON.parse(out(await t.projects()))[0]).toMatchObject({ slug: 'atlas', needs: 1, review: 2, open: true })
    svc.mutate((b) => { b.cards.push({ id: 'C-1', title: 'T', status: 'doing', agent: 'builder', costUsd: 0.5, now: 'working', notes: [], reason: '' } as never) })
    expect(JSON.parse(out(await t.board({ project: 'atlas' })))).toEqual([{ id: 'C-1', title: 'T', status: 'doing', agent: 'builder', cost: 0.5, note: 'working' }])
    expect((await t.board({ project: 'nope' })).isError).toBe(true)
    expect((await t.board({ project: '../etc' })).isError).toBe(true)
    expect((await t.board({})).isError).toBe(true)
  })

  test('card_propose lands in the Inbox as a proposed plan card and never starts work', async () => {
    const { t, svc } = rig()
    const r = await t.card_propose({ project: 'atlas', title: 'Add retries', goal: 'Retry failed calls', acceptance: ['tests pass'] })
    expect(r.isError).toBeUndefined()
    expect(svc.board.cards).toHaveLength(1)
    expect(svc.board.cards[0]).toMatchObject({ title: 'Add retries', status: 'inbox', proposed: true, acceptance: ['tests pass'] })
  })
  test('card_propose checks its input and the project', async () => {
    const { t, svc } = rig()
    expect((await t.card_propose({ project: 'atlas', title: '', goal: 'g' })).isError).toBe(true)
    expect((await t.card_propose({ project: 'atlas', title: 'T', goal: 'g', acceptance: [1] })).isError).toBe(true)
    expect((await t.card_propose({ project: 'nope', title: 'T', goal: 'g' })).isError).toBe(true)
    expect((await t.card_propose({ project: 'A/B', title: 'T', goal: 'g' })).isError).toBe(true)
    expect((await t.card_propose('x')).isError).toBe(true)
    expect(svc.board.cards).toHaveLength(0)
  })
})

// ---- the real SDK over real HTTP ----
// a port the OS says is free: random picks hit Windows' reserved port ranges (EACCES)
const freePort = () => new Promise<number>((resolve) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = (s.address() as { port: number }).port; s.close(() => resolve(p)) }) })
describe('McpController over HTTP', () => {
  let ctl: McpController | null = null
  afterEach(async () => { await ctl?.stop(); ctl = null })
  const call = (port: number, body: unknown, headers: Record<string, string> = {}) => fetch(`http://127.0.0.1:${port}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${TOKEN}`, ...headers }, body: JSON.stringify(body) })
  const start = async () => {
    const { t, svc } = rig({ answers: () => ({ view: 'editor', active: null, selection: null, tabs: [] }) })
    void t
    const used: string[] = []
    const deps: McpDeps = {
      windows: () => [HOME], homeWindow: () => HOME, focus: () => {}, ask: async () => ({ view: 'projects', active: null, selection: null, tabs: [] }),
      projects: () => [], board: (s) => (s === 'atlas' ? svc : null), moldExists: () => false, client: '',
    }
    ctl = new McpController(() => deps, (c) => used.push(c))
    const port = await freePort()
    await ctl.start(port, TOKEN)
    expect(ctl.error).toBeNull()
    return { port, used, svc }
  }

  test('lists the six tools and runs one; wrong token is 401, an Origin header 403, GET 405', async () => {
    const { port, used } = await start()
    const list = await (await call(port, { jsonrpc: '2.0', id: 1, method: 'tools/list' })).json() as { result: { tools: { name: string }[] } }
    expect(list.result.tools.map((x) => x.name).sort()).toEqual(['board', 'card_propose', 'context', 'open_file', 'projects', 'read_buffer'])
    const r = await (await call(port, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'context', arguments: {} } }, { 'user-agent': 'claude-code/2.0 (cli)' })).json() as { result: { content: { text: string }[] } }
    expect(JSON.parse(r.result.content[0].text)).toMatchObject({ window: 'home', view: 'projects' })
    expect(used.at(-1)).toBe('claude-code/2.0')
    expect((await call(port, { jsonrpc: '2.0', id: 3, method: 'tools/list' }, { authorization: 'Bearer nope' })).status).toBe(401)
    expect((await call(port, { jsonrpc: '2.0', id: 3, method: 'tools/list' }, { origin: 'http://evil.example' })).status).toBe(403)
    expect((await fetch(`http://127.0.0.1:${port}/mcp`, { headers: { authorization: `Bearer ${TOKEN}` } })).status).toBe(405)
  })
  test('a body over 1 MB is refused, and restarting on a new port frees the old one', async () => {
    const { port } = await start()
    expect((await call(port, { pad: 'x'.repeat(1 << 20) })).status).toBe(413)
    const next = await freePort()
    await ctl!.start(next, TOKEN)
    await expect(fetch(`http://127.0.0.1:${port}/mcp`, { method: 'POST' })).rejects.toThrow()
    expect((await call(next, { jsonrpc: '2.0', id: 1, method: 'tools/list' })).status).toBe(200)
  })
  test('a busy port is reported, and the report goes away when the server is stopped', async () => {
    const { port } = await start()
    const other = new McpController(() => ({}) as McpDeps, () => {})
    await other.start(port, TOKEN)
    expect(other.error).toMatch(/already in use/)
    expect(other.running).toBe(false)
    await other.stop()
    expect(other.error).toBeNull()
  })
  test('stop() while still listening does not leave start() hanging', async () => {
    const c = new McpController(() => ({}) as McpDeps, () => {})
    const p = c.start(await freePort(), TOKEN)
    await c.stop()
    await p
    expect(c.running).toBe(false)
  })
})
