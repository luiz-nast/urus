import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import type { McpSdkServerConfigWithInstance, Options } from '@anthropic-ai/claude-agent-sdk'
import { SessionManager, type QueryLike } from '../src/main/claude/manager'

const sdk = { listSessions: async () => [], renameSession: async () => {}, archiveSession: async () => {}, getSessionMessages: async () => [] }
function make(over: { workers?: number; maxLive?: number } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'urus-bw-'))
  const seen: Options[] = []
  const query = ({ options }: { options: Options }) => {
    seen.push(options)
    return { [Symbol.asyncIterator]: () => ({ next: () => new Promise<never>(() => {}) }), interrupt: async () => {}, close: () => {}, setPermissionMode: async () => {}, setModel: async () => {} } as unknown as QueryLike
  }
  const server = { type: 'sdk', name: 'urus_board', instance: {} } as unknown as McpSdkServerConfigWithInstance
  const m = new SessionManager({
    query, sdk, dirOf: () => dir, trusted: () => true, env: () => ({}), windowOpen: () => true, push: () => {}, budget: () => 5, throttleMs: 0, maxLive: over.maxLive,
    board: { server: () => server, allowed: ['mcp__urus_board__card_create'], disallowed: () => ['Agent(off-mold)'], prompt: 'board prompt' },
    workers: () => over.workers ?? 0,
  })
  return { m, seen }
}

test('a chat (orchestrator) session gets the board server, its allowed tools, the disabled molds and the board prompt', async () => {
  const { m, seen } = make()
  const id = m.create('s')
  await m.send('s', id, 'plan it')
  expect(seen[0].mcpServers).toHaveProperty('urus_board')
  expect(seen[0].allowedTools).toEqual(['mcp__urus_board__card_create'])
  expect(seen[0].disallowedTools).toEqual(['Agent(off-mold)'])
  expect(seen[0].systemPrompt).toMatchObject({ type: 'preset', append: 'board prompt' })
})

test('a worker ask waits in the registry with its card id and is answered like any other', async () => {
  const { m } = make()
  const p = m.workerAsk('s', 'C-1', 'Bash', { command: 'ls' }, { signal: new AbortController().signal, title: 'Wants to run ls' })
  expect(m.asks.list('s')).toMatchObject([{ cardId: 'C-1', sessionId: 'card:C-1', title: 'Quer rodar ls' }])
  expect(m.answer('s', m.asks.list('s')[0].id, 'allow')).toBe(true)
  expect(await p).toMatchObject({ behavior: 'allow' })
})

test('a worker ask is refused when the window is closed, and aborting cancels it', async () => {
  const { m } = make()
  const ac = new AbortController()
  const p = m.workerAsk('s', 'C-1', 'Bash', {}, { signal: ac.signal })
  ac.abort()
  expect(await p).toMatchObject({ behavior: 'deny' })
  expect(m.asks.list('s')).toHaveLength(0)
})

test('live worker processes count against the app-wide cap of Claude processes', async () => {
  const { m } = make({ workers: 1, maxLive: 2 })
  const a = m.create('s'); const b = m.create('s')
  await m.send('s', a, 'one')
  expect(m.hasSlot()).toBe(false) // one chat + one worker = 2
  m.asks.add({ slug: 's', sessionId: a, tool: 'Bash', title: 't', detail: '', input: {} }) // the chat waits for an answer, so it cannot be recycled
  await expect(m.send('s', b, 'two')).rejects.toThrow(/already working/)
})

test('board tools in the allowed list never ask, whatever the mode; agent_propose still does', async () => {
  const { m, seen } = make()
  const id = m.create('s')
  await m.send('s', id, 'plan it')
  const sig = { signal: new AbortController().signal } as never
  expect(await seen[0].canUseTool!('mcp__urus_board__card_create', { title: 't' }, sig)).toMatchObject({ behavior: 'allow' })
  expect(m.asks.list('s')).toHaveLength(0)
  void seen[0].canUseTool!('mcp__urus_board__agent_propose', {}, sig)
  expect(m.asks.list('s')).toHaveLength(1)
})
