import { expect, test } from 'vitest'
import { SessionsStore } from '../src/renderer/sessions/store'
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { askDetail, emptyChat, limitText, reduce, stopOf, toolSummary, type ChatEvent, type ChatState } from '../src/shared/chat'

// Fixtures follow the shapes in sdk.d.ts (SDKSystemMessage init, SDKPartialAssistantMessage, SDKAssistantMessage, SDKUserMessage, SDKResultSuccess/Error).
const sdk = (m: Record<string, unknown>): ChatEvent => ({ t: 'sdk', m: { uuid: 'u', session_id: 's', parent_tool_use_id: null, ...m } as unknown as SDKMessage })
const init = sdk({ type: 'system', subtype: 'init', apiKeySource: 'none', model: 'claude-opus-5', permissionMode: 'plan', cwd: 'C:\\p\\demo', tools: [], mcp_servers: [], claude_code_version: '2' })
const stream = (event: Record<string, unknown>) => sdk({ type: 'stream_event', event })
const startText = stream({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } })
const delta = (text: string) => stream({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })
const assistant = (content: unknown[], extra: Record<string, unknown> = {}) => sdk({ type: 'assistant', message: { id: 'm1', role: 'assistant', content }, ...extra })
const toolResult = (id: string, content: string, is_error = false) => sdk({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content, is_error }] } })
const result = (extra: Record<string, unknown> = {}) => sdk({ type: 'result', subtype: 'success', is_error: false, duration_ms: 1500, num_turns: 2, total_cost_usd: 0.0123, errors: [], ...extra })
const run = (events: ChatEvent[], from: ChatState = emptyChat()) => events.reduce(reduce, from)

test('init sets model, login source and mode; the user message starts a turn', () => {
  const s = run([init, { t: 'user', text: 'hi' }])
  expect(s).toMatchObject({ model: 'claude-opus-5', keySource: 'none', mode: 'plan', running: true })
  expect(s.items).toEqual([{ k: 'user', id: 'u1', text: 'hi' }])
})

test('partial text streams into one item, then the final assistant message replaces it', () => {
  let s = run([{ t: 'user', text: 'hi' }, startText, delta('rea'), delta('dy')])
  expect(s.items.at(-1)).toMatchObject({ k: 'text', text: 'ready', streaming: true })
  s = run([assistant([{ type: 'text', text: 'ready!' }])], s)
  expect(s.items.filter((i) => i.k === 'text')).toEqual([{ k: 'text', id: 't2', text: 'ready!', streaming: false }])
  expect(s.open).toBeNull()
})

test('an assistant message without streaming adds its own text item', () => {
  const s = run([assistant([{ type: 'text', text: 'hello' }])])
  expect(s.items).toEqual([{ k: 'text', id: 't1', text: 'hello', streaming: false }])
})

test('a tool call collapses to one line and finishes with its result (Bash shows the exit)', () => {
  const s = run([init, assistant([{ type: 'tool_use', id: 'tu1', name: 'Bash', input: { command: 'npm test\nmore' } }])])
  expect(s.items[0]).toMatchObject({ k: 'tool', summary: 'Ran npm test', status: 'running' })
  const ok = run([toolResult('tu1', 'all green')], s)
  expect(ok.items[0]).toMatchObject({ summary: 'Ran npm test — exit 0', status: 'ok', out: 'all green' })
  const bad = run([toolResult('tu1', 'Exit code 2\nboom', true)], s)
  expect(bad.items[0]).toMatchObject({ summary: 'Ran npm test — exit code 2', status: 'error' })
})

test('Read shows the path relative to the project; the same tool_use is not added twice', () => {
  const ev = assistant([{ type: 'tool_use', id: 'tu2', name: 'Read', input: { file_path: 'C:\\p\\demo\\src\\app.ts' } }])
  const s = run([init, ev, ev])
  expect(s.items).toHaveLength(1)
  expect(s.items[0]).toMatchObject({ summary: 'Read src/app.ts' })
})

test('permission ask lifecycle: pending, then allowed, always or denied', () => {
  const ask: ChatEvent = { t: 'ask', id: 'ask1', tool: 'Bash', title: 'Claude wants to run echo hi', detail: 'echo hi' }
  const s = run([ask])
  expect(s.items[0]).toMatchObject({ k: 'ask', status: 'pending', detail: 'echo hi' })
  expect(run([{ t: 'askDone', id: 'ask1', status: 'allowed' }], s).items[0]).toMatchObject({ status: 'allowed' })
  expect(run([{ t: 'askDone', id: 'ask1', status: 'always' }], s).items[0]).toMatchObject({ status: 'always' })
  expect(run([{ t: 'askDone', id: 'ask1', status: 'denied' }], s).items[0]).toMatchObject({ status: 'denied' })
})

test('result: cost is the latest cumulative total (not summed), turns and time are kept, the turn ends', () => {
  let s = run([{ t: 'user', text: 'a' }, result({ total_cost_usd: 0.02 })])
  expect(s).toMatchObject({ running: false, cost: 0.02 })
  s = run([{ t: 'user', text: 'b' }, result({ total_cost_usd: 0.05 })], s)
  expect(s.cost).toBe(0.05)
  expect(s.items.at(-1)).toMatchObject({ k: 'result', ok: true, cost: 0.05, turns: 2, ms: 1500, text: '' })
})

test('error results say why; Stop is reported as stopped by you', () => {
  const budget = run([{ t: 'user', text: 'a' }, result({ subtype: 'error_max_budget_usd', is_error: true })])
  expect(budget.items.at(-1)).toMatchObject({ ok: false, text: 'O orçamento desta sessão acabou.' })
  const stopped = run([{ t: 'user', text: 'a' }, { t: 'stopping' }, result({ subtype: 'error_during_execution', is_error: true })])
  expect(stopped.items.at(-1)).toMatchObject({ ok: false, text: 'Parado por você.' })
  expect(stopped.stopping).toBe(false)
})

test('a sign-in failure shows the clear hint instead of the raw text', () => {
  const s = run([{ t: 'user', text: 'a' }, assistant([{ type: 'text', text: 'Not logged in' }], { error: 'authentication_failed' })])
  expect(s.items.some((i) => i.k === 'text')).toBe(false)
  expect(s.items.at(-1)).toMatchObject({ k: 'notice', level: 'error' })
  expect((s.items.at(-1) as { text: string }).text).toContain('Rode `claude` num terminal e entre de novo')
})

test('subagent messages are left to the Agents tab; plan-limit events set the rate note', () => {
  const s = run([assistant([{ type: 'text', text: 'inner' }], { parent_tool_use_id: 'toolu_x' })])
  expect(s.items).toHaveLength(0)
  expect(run([sdk({ type: 'rate_limit_event', rate_limit_info: { status: 'allowed_warning' } })]).rate).toBe('perto do limite do plano')
  expect(run([sdk({ type: 'rate_limit_event', rate_limit_info: { status: 'allowed' } })]).rate).toBe('')
})

test('the reducer does not mutate the previous state', () => {
  const a = run([{ t: 'user', text: 'x' }])
  const frozen = JSON.stringify(a)
  reduce(a, { t: 'user', text: 'y' })
  expect(JSON.stringify(a)).toBe(frozen)
})

test('summaries and ask details', () => {
  expect(toolSummary('Edit', { file_path: 'C:\\p\\demo\\a.ts' }, 'C:\\p\\demo')).toBe('Edited a.ts')
  expect(toolSummary('Grep', { pattern: 'foo' }, '')).toBe('Searched for foo')
  expect(toolSummary('mcp__urus_board__task_ask', { question: 'Which db?' }, '')).toBe('Asked: Which db?')
  expect(toolSummary('Mystery', {}, '')).toBe('Mystery')
  expect(askDetail('Bash', { command: 'echo hi' })).toBe('echo hi')
  expect(askDetail('PowerShell', { command: 'Get-ChildItem' })).toBe('Get-ChildItem')
  expect(askDetail('Grep', { pattern: 'x', path: 'src' })).toBe('x  em src')
  expect(askDetail('ExitPlanMode', { plan: '1. do it' })).toBe('1. do it')
  expect(askDetail('Write', { file_path: 'x.txt', content: 'secret' })).toBe('x.txt')
})

test('a rejected plan limit is explained, with its window and reset time', () => {
  const s = run([{ t: 'user', text: 'a' }, sdk({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', rateLimitType: 'five_hour', resetsAt: 1900000000 } }), assistant([{ type: 'text', text: 'x' }], { error: 'rate_limit' })])
  expect(s.rate).toBe('limite das 5 horas atingido')
  expect(s.resetsAt).toBe(1900000000 * 1000)
  expect((s.items.at(-1) as { text: string }).text).toMatch(/^Sua conta do Claude bateu no limite das 5 horas\. Volta .*:\d\d\./)
})

test('a brain that hit the weekly limit stops with the return time and waits on its own', () => {
  const at = Date.parse('2026-12-10T07:00:00Z')
  const s = run([{ t: 'user', text: 'a' }, sdk({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', rateLimitType: 'seven_day', resetsAt: at / 1000 } }), assistant([], { error: 'rate_limit' }), result({ subtype: 'error_during_execution', is_error: true })])
  const stop = stopOf(s)
  expect(stop).toMatchObject({ why: 'limit', resetsAt: at })
  expect(stop!.text).toMatch(/^Sua conta do Claude bateu no limite da semana\. Volta .*\. A sala espera e continua sozinha quando der\.$/)
  expect(limitText('da semana', 0)).toBe('Sua conta do Claude bateu no limite da semana.')
})

test('store.limitUntil and limitName come from a brain thread stopped by a limit', () => {
  const at = Date.now() + 3_600_000
  const state = run([{ t: 'user', text: 'a' }, sdk({ type: 'rate_limit_event', rate_limit_info: { status: 'rejected', rateLimitType: 'seven_day', resetsAt: at / 1000 } }), assistant([], { error: 'rate_limit' }), result({ subtype: 'error_during_execution', is_error: true })])
  const store = new SessionsStore({} as never, 'p', {} as never)
  expect(store.limitUntil()).toBe(0)
  store.threads.set('s1', { id: 's1', state } as never)
  expect(store.limitUntil()).toBe(at)
  expect(store.limitName()).toBe('da semana')
})

test('stopOf: running or no failure after the last word is not a stop; login and other errors are told in pt-BR', () => {
  expect(stopOf(run([{ t: 'user', text: 'a' }]))).toBeNull()
  expect(stopOf(run([{ t: 'user', text: 'a' }, { t: 'running', on: true }, assistant([{ type: 'text', text: 'x' }])]))).toBeNull() // still replying
  expect(stopOf(run([{ t: 'user', text: 'a' }, assistant([{ type: 'text', text: 'Not logged in' }], { error: 'authentication_failed' }), result({ is_error: true })]))).toMatchObject({ why: 'login' })
  expect(stopOf(run([{ t: 'user', text: 'a' }, result({ subtype: 'error_during_execution', is_error: true })]))?.text).toBe('O chef parou: Parou por um erro.')
  // a brain that only talked about login or rate limits stopped for no such cause
  const talked = (text: string) => stopOf(run([{ t: 'user', text: 'a' }, assistant([{ type: 'text', text }]), result({})]))
  expect(talked('Você prefere o login com Google via OAuth ou NextAuth?')).toMatchObject({ why: 'other' })
  expect(talked('Add rate limits to the public API: bateu no limite do plano?')).toMatchObject({ why: 'other' })
  // an old failure before the owner's retry is not today's stop
  expect(stopOf(run([{ t: 'user', text: 'a' }, result({ subtype: 'error_during_execution', is_error: true }), { t: 'user', text: 'de novo' }, result({})]))?.text).toBe('O chef parou sem escrever o plano.')
})
