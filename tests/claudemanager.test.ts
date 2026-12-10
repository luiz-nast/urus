import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import type { Options, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { InputQueue, SessionManager, type QueryLike, type SdkFns } from '../src/main/claude/manager'
import { readBudget, writeBudget } from '../src/main/claude/meta'

// A fake query(): a scripted conversation. Every user message gets "pong" plus a result; a message "ASK" first asks permission.
class Fake implements QueryLike {
  out: SDKMessage[] = []
  waiter: (() => void) | null = null
  closed = false
  interrupted = 0
  modes: string[] = []
  models: (string | undefined)[] = []
  ends = false
  release: (() => void) | null = null
  constructor(public prompt: AsyncIterable<SDKUserMessage>, public options: Options) {
    void this.consume()
  }
  private emit(m: unknown) { this.out.push(m as SDKMessage); this.waiter?.() }
  private async consume() {
    this.emit({ type: 'system', subtype: 'init', apiKeySource: 'none', model: 'haiku', permissionMode: this.options.permissionMode, cwd: this.options.cwd })
    for await (const u of this.prompt) {
      const text = String((u.message as { content: unknown }).content)
      if (text === 'HOLD') await new Promise<void>((res) => { this.release = res })
      else if (text === 'EXIT') {
        const r = await this.options.canUseTool!('ExitPlanMode', { plan: 'x' }, { signal: new AbortController().signal, suggestions: undefined, toolUseID: 't2' } as never)
        this.emit({ type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'text', text: r?.behavior }] } })
      } else if (text === 'ASK') {
        const r = await this.options.canUseTool!('Bash', { command: 'echo hi' }, { signal: new AbortController().signal, suggestions: undefined, toolUseID: 't1' } as never)
        this.emit({ type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'text', text: r?.behavior }] } })
      } else this.emit({ type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'text', text: 'pong' }] } })
      this.emit({ type: 'result', subtype: 'success', is_error: false, duration_ms: 5, num_turns: 1, total_cost_usd: 0.01, errors: [] })
    }
    this.ends = true
    this.waiter?.()
  }
  async *[Symbol.asyncIterator]() {
    let i = 0
    while (!this.closed) {
      if (i < this.out.length) { yield this.out[i++]; continue }
      if (this.ends) return
      await new Promise<void>((r) => { this.waiter = r })
    }
  }
  async interrupt() { this.interrupted++; this.release?.() }
  close() { this.closed = true; this.waiter?.() }
  async setPermissionMode(m: string) { this.modes.push(m) }
  async setModel(m?: string) { this.models.push(m) }
}

function setup(over: { maxLive?: number; windowOpen?: boolean; trusted?: boolean; brain?: boolean } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'urus-cm-'))
  const fakes: Fake[] = []
  const pushes: { slug: string; ch: string; payload: unknown }[] = []
  const sdk: SdkFns = { listSessions: async () => [], renameSession: async () => {}, archiveSession: async () => {}, getSessionMessages: async () => [] }
  const m = new SessionManager({
    query: ({ prompt, options }) => { const f = new Fake(prompt, options); fakes.push(f); return f },
    sdk, dirOf: () => dir, trusted: () => over.trusted ?? true, env: () => ({ X: '1' }), windowOpen: () => over.windowOpen ?? true,
    push: (slug, ch, payload) => pushes.push({ slug, ch, payload }), budget: () => 5, maxLive: over.maxLive, throttleMs: 0,
    ...(over.brain ? { board: { server: () => ({}) as never, allowed: [], disallowed: () => [], prompt: '' } } : {}),
  })
  return { m, dir, fakes, pushes }
}
test('an untrusted project starts with the user settings only', async () => {
  const { m, fakes } = setup({ trusted: false })
  const id = m.create('p', { model: 'haiku', effort: 'low' })
  await m.send('p', id, 'hi')
  expect(fakes[0].options.settingSources).toEqual(['user'])
})
const until = async (f: () => boolean) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 5)); expect(f()).toBe(true) }
const snapOf = (m: SessionManager, id: string) => m.snap('p', id)

test('first send starts a process with the project rules, streams a reply and records the cost', async () => {
  const { m, dir, fakes } = setup()
  const id = m.create('p', { model: 'haiku', effort: 'low' })
  await m.send('p', id, 'Reply with the single word: ready')
  const o = fakes[0].options
  expect(o).toMatchObject({ cwd: dir, model: 'haiku', effort: 'low', permissionMode: 'plan', settingSources: ['user', 'project', 'local'], maxBudgetUsd: 5, includePartialMessages: true, sessionId: id, env: { X: '1' } })
  expect(o.resume).toBeUndefined()
  await until(() => !fakes[0].ends && fakes[0].out.length >= 3)
  await until(() => (m as unknown as { states: Map<string, { running: boolean }> }).states.get(`p/${id}`)?.running === false)
  const s = await snapOf(m, id)
  expect(s.state.items.map((i) => i.k)).toEqual(['user', 'text', 'result'])
  expect(s.state).toMatchObject({ cost: 0.01, keySource: 'none' })
  expect(s.title).toBe('Reply with the single word: ready')
  expect(s.started).toBe(true)
  expect(JSON.parse(readFileSync(join(dir, '.urus', 'sessions.json'), 'utf8')).sessions[id]).toMatchObject({ started: true, model: 'haiku' })
})

test('a started session is resumed, not recreated, after its process was closed', async () => {
  const { m, fakes } = setup()
  const id = m.create('p')
  await m.send('p', id, 'one')
  await until(() => fakes[0].out.length >= 3)
  await until(() => !(m as unknown as { states: Map<string, { running: boolean }> }).states.get(`p/${id}`)!.running)
  m.closeAll()
  expect(m.liveCount()).toBe(0)
  await m.send('p', id, 'two')
  expect(fakes[1].options.resume).toBe(id)
  expect(fakes[1].options.sessionId).toBeUndefined()
})

test('at most maxLive processes: the least recently used idle one is closed; busy ones are never evicted', async () => {
  const { m, fakes } = setup({ maxLive: 2 })
  const [a, b, c] = [m.create('p'), m.create('p'), m.create('p')]
  await m.send('p', a, 'x'); await until(() => fakes[0].out.length >= 3)
  await m.send('p', b, 'x'); await until(() => fakes[1].out.length >= 3)
  const st = (m as unknown as { states: Map<string, { running: boolean }> }).states
  await until(() => !st.get(`p/${a}`)!.running && !st.get(`p/${b}`)!.running)
  await m.send('p', c, 'x')
  expect(fakes[0].closed).toBe(true) // a was the oldest idle one
  expect(fakes[1].closed).toBe(false)
  expect(m.liveCount()).toBe(2)
  // now b is idle but c is busy; ask for a fourth while both b and c count: b goes, c stays
  const d = m.create('p')
  await until(() => !st.get(`p/${c}`)!.running)
  await m.send('p', d, 'ASK') // d waits on a permission ask: it is busy
  await until(() => m.asks.count('p') === 1)
  const e = m.create('p')
  await expect(m.send('p', e, 'x')).resolves.toBeUndefined() // evicts an idle one (b or c), never d
  expect(fakes[3].closed).toBe(false)
})

test('every live session busy: a new one is refused with a clear message', async () => {
  const { m } = setup({ maxLive: 1 })
  const a = m.create('p'); const b = m.create('p')
  await m.send('p', a, 'ASK')
  await until(() => m.asks.count('p') === 1)
  await expect(m.send('p', b, 'x')).rejects.toThrow(/already working/)
})

test('permission ask: pending in the chat, Allow once resumes the turn, the badge says need you', async () => {
  const { m } = setup()
  const id = m.create('p')
  await m.send('p', id, 'ASK')
  await until(() => m.asks.count('p') === 1)
  const mid = await snapOf(m, id)
  expect(mid.badge).toBe('need')
  const ask = mid.state.items.find((i) => i.k === 'ask')!
  expect(ask).toMatchObject({ status: 'pending', tool: 'Bash', detail: 'echo hi', title: 'Quer rodar um comando' })
  expect(m.answer('p', ask.id, 'allow')).toBe(true)
  await until(() => (m as unknown as { states: Map<string, { items: { k: string; status?: string }[] }> }).states.get(`p/${id}`)!.items.some((i) => i.k === 'ask' && i.status === 'allowed'))
  const after = await snapOf(m, id)
  expect(after.state.items.find((i) => i.k === 'text')).toMatchObject({ text: 'allow' })
})

test('closing the project window denies the pending ask with a message', async () => {
  const { m } = setup()
  const id = m.create('p')
  await m.send('p', id, 'ASK')
  await until(() => m.asks.count('p') === 1)
  m.windowClosed('p')
  await until(() => m.asks.count('p') === 0)
  await until(() => (m as unknown as { states: Map<string, { items: { k: string; text?: string }[] }> }).states.get(`p/${id}`)!.items.some((i) => i.k === 'text' && i.text === 'deny'))
})

test('an ask while no window is open is denied at once and never queued', async () => {
  const { m } = setup({ windowOpen: false })
  const id = m.create('p')
  await m.send('p', id, 'ASK')
  await until(() => (m as unknown as { states: Map<string, { items: { k: string; text?: string }[] }> }).states.get(`p/${id}`)!.items.some((i) => i.k === 'text' && i.text === 'deny'))
  expect(m.asks.count('p')).toBe(0)
})

test('controls: Stop interrupts, bypassPermissions is refused, mode and model change live, effort is locked once started', async () => {
  const { m, fakes } = setup()
  const id = m.create('p')
  await m.send('p', id, 'x')
  await m.stop('p', id)
  expect(fakes[0].interrupted).toBe(1)
  await expect(m.setMode('p', id, 'bypassPermissions')).rejects.toThrow(/not available/)
  await m.setMode('p', id, 'acceptEdits')
  expect(fakes[0].modes).toEqual(['acceptEdits'])
  await m.setModel('p', id, 'sonnet', 'low')
  expect(fakes[0].models).toEqual(['sonnet'])
  const s = await snapOf(m, id)
  expect(s).toMatchObject({ mode: 'acceptEdits', model: 'sonnet', effort: 'high' })
})

test('only one message at a time while Claude replies; empty messages are refused', async () => {
  const { m } = setup()
  const id = m.create('p')
  await expect(m.send('p', id, '   ')).rejects.toThrow(/message/)
  await m.send('p', id, 'ASK')
  await until(() => m.asks.count('p') === 1)
  await expect(m.send('p', id, 'again')).rejects.toThrow(/still replying/)
})

test('rename and archive are kept in .urus/sessions.json and show in the list', async () => {
  const { m } = setup()
  const id = m.create('p')
  await m.rename('p', id, '  Plan the board  ')
  await m.archive('p', id, true)
  const rows = await m.list('p')
  expect(rows).toEqual([expect.objectContaining({ id, title: 'Plan the board', archived: true })])
  await expect(m.rename('p', id, ' ')).rejects.toThrow()
})

test('InputQueue hands over messages in order and ends when closed', async () => {
  const q = new InputQueue()
  const it = q[Symbol.asyncIterator]()
  const a = it.next()
  q.push({ type: 'user', message: { role: 'user', content: '1' }, parent_tool_use_id: null })
  q.push({ type: 'user', message: { role: 'user', content: '2' }, parent_tool_use_id: null })
  expect(((await a).value as SDKUserMessage).message.content).toBe('1')
  expect(((await it.next()).value as SDKUserMessage).message.content).toBe('2')
  const end = it.next()
  q.close()
  expect((await end).done).toBe(true)
})

test('project budget is stored beside the other project settings without losing them', () => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-bud-'))
  expect(readBudget(dir)).toBeNull()
  writeBudget(dir, 7.5)
  expect(readBudget(dir)).toBe(7.5)
  writeBudget(dir, null)
  expect(readBudget(dir)).toBeNull()
})

test('a first send whose process fails before init does not mark the session started', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-cm-'))
  const sdk: SdkFns = { listSessions: async () => [], renameSession: async () => {}, archiveSession: async () => {}, getSessionMessages: async () => [] }
  const opts: Options[] = []
  const m = new SessionManager({
    query: ({ options }) => { opts.push(options); return { async *[Symbol.asyncIterator]() { throw new Error('not signed in') }, interrupt: async () => {}, close: () => {}, setPermissionMode: async () => {}, setModel: async () => {} } as never },
    sdk, dirOf: () => dir, trusted: () => true, env: () => ({}), windowOpen: () => true, push: () => {}, budget: () => 5, throttleMs: 0,
  })
  const id = m.create('p')
  await m.send('p', id, 'hi')
  await until(() => m.liveCount() === 0)
  expect((await m.snap('p', id)).started).toBe(false)
  await m.send('p', id, 'again')
  expect(opts[1].resume).toBeUndefined()
  expect(opts[1].sessionId).toBe(id)
})

test('hasSlot (the card runner) evicts an idle chat process when the cap is full', async () => {
  const { m, fakes } = setup({ maxLive: 1 })
  const a = m.create('p')
  await m.send('p', a, 'x'); await until(() => fakes[0].out.length >= 3)
  const st = (m as unknown as { states: Map<string, { running: boolean }> }).states
  await until(() => !st.get(`p/${a}`)!.running)
  expect(m.hasSlot()).toBe(true)
  expect(fakes[0].closed).toBe(true)
})

test('the chat list time follows the last message, not creation', async () => {
  const { m } = setup()
  const id = m.create('p')
  const before = (await m.list('p'))[0].modified
  await new Promise((r) => setTimeout(r, 5))
  await m.send('p', id, 'hello')
  expect((await m.list('p'))[0].modified).toBeGreaterThan(before)
})

test('the brain thread never waits on ExitPlanMode: it is denied at once and no ask is queued', async () => {
  const { m } = setup({ brain: true })
  const id = m.create('p')
  await m.send('p', id, 'EXIT')
  await until(() => (m as unknown as { states: Map<string, { items: { k: string; text?: string }[] }> }).states.get(`p/${id}`)!.items.some((i) => i.k === 'text' && i.text === 'deny'))
  expect(m.asks.count('p')).toBe(0)
})

test('an ordinary chat still asks for ExitPlanMode', async () => {
  const { m } = setup()
  const id = m.create('p')
  await m.send('p', id, 'EXIT')
  await until(() => m.asks.count('p') === 1)
})

test('send with interrupt stops a running turn first; a plain send is refused while it runs', async () => {
  const { m, fakes } = setup()
  const id = m.create('p')
  await m.send('p', id, 'HOLD')
  await until(() => (m as unknown as { states: Map<string, { running: boolean }> }).states.get(`p/${id}`)!.running)
  await expect(m.send('p', id, 'again')).rejects.toThrow(/still replying/)
  await m.send('p', id, 'answer', { interrupt: true })
  expect(fakes[0].interrupted).toBe(1)
})

test('the cost of a chat is kept in its meta and counted in the project total, once per process total', async () => {
  const { m } = setup()
  const id = m.create('p')
  await m.send('p', id, 'hi')
  await until(() => m.spentSince('p', 0) > 0)
  expect(m.spentSince('p', 0)).toBeCloseTo(0.01, 5)
  expect(m.spentSince('p', Date.now() + 60_000)).toBe(0)
})
