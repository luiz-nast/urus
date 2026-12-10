import { mkdirSync, mkdtempSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import type { Options, PermissionResult, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { BoardService } from '../src/main/board/service'
import { plainEdit } from '../src/main/board/guard'
import { cardPrompt, ladder, ProjectRunner, type RunnerDeps } from '../src/main/board/runner'
import { settingSourcesFor } from '../src/main/claude/trust'
import { addCard, approve, sendBack, type Card } from '../src/shared/board'
import { createTask } from '../src/shared/tasks'

type Step = SDKMessage | ((o: Options) => Promise<void> | void)
interface Spec { steps: Step[]; hold?: Promise<void> }

// A fake query(): the script for a card is chosen from the card id in the prompt.
function harness(scripts: Record<string, Step[]>, overIn: Partial<RunnerDeps> | ((dir: string) => Partial<RunnerDeps>) = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'urus-run-'))
  const svc = new BoardService(dir)
  const started: string[] = []
  const calls: { prompt: string; options: Options }[] = []
  let live = 0
  let maxLive = 0
  const sessions = new Map<string, string>()
  const asks: { id: string; res: (r: PermissionResult) => void }[] = []
  const query: RunnerDeps['query'] = ({ prompt, options }) => {
    const gen = async function* () {
      live++; maxLive = Math.max(maxLive, live)
      try {
        let text = ''
        for await (const u of prompt as AsyncIterable<SDKUserMessage>) text = String((u.message as { content: unknown }).content)
        const id = /C-\d+/.exec(text)?.[0] ?? [...sessions.entries()].find(([, s]) => s === options.resume)![0]
        started.push(id)
        calls.push({ prompt: text, options })
        for (const s of scripts[id] ?? []) { if (typeof s === 'function') await s(options); else yield s }
      } finally { live-- }
    }
    const it = gen()
    return { [Symbol.asyncIterator]: () => it, interrupt: async () => { await it.return?.(undefined) }, close: () => {}, setPermissionMode: async () => {}, setModel: async () => {} } as never
  }
  const over = typeof overIn === 'function' ? overIn(dir) : overIn
  const runner = new ProjectRunner({
    slug: 's', dir, svc, query, base: () => ({}), budget: () => 2, moldNames: () => ['builder'], diffStat: async (f) => ` ${f.join(',')} | 2 +-`,
    session: { get: (c) => sessions.get(c), set: (c, i) => { sessions.set(c, i) } },
    ask: (cardId, _tool, _input, _o) => new Promise<PermissionResult>((res) => { asks.push({ id: cardId, res }) }),
    canStart: () => true, retryMs: 5, ...over,
  })
  const add = (title: string, extra: Partial<Card> = {}) => {
    svc.mutate((b) => { const c = addCard(b, { title, goal: title, agent: extra.agent }, 'orchestrator'); approve(b, [c.id]) })
  }
  const idle = async () => { for (let i = 0; i < 400 && runner.busy; i++) await new Promise((r) => setTimeout(r, 5)) }
  return { svc, runner, started, calls, asks, sessions, add, idle, maxLive: () => maxLive }
}

const tool = (id: string, name: string, input: unknown) => ({ type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'tool_use', id, name, input }] } }) as unknown as SDKMessage
const result = (o: object = {}) => ({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.25, result: 'Finished', ...o }) as unknown as SDKMessage
const toolResult = (id: string, content: string) => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content }] } }) as unknown as SDKMessage

test('runs Ready cards one at a time, in order, and each ends in Review with evidence, files and cost', async () => {
  const h = harness({
    'C-1': [tool('b1', 'Bash', { command: 'npm test' }), toolResult('b1', '3 passed'), async (o) => { await o.hooks!.PostToolUse![0].hooks[0]({ tool_input: { file_path: join(h0dir(), 'src', 'a.ts') } } as never, 't', { signal: new AbortController().signal }) }, result()],
    'C-2': [result({ total_cost_usd: 0.1 })],
  })
  function h0dir() { return h.svc.dir }
  h.add('First'); h.add('Second')
  h.runner.kick()
  await h.idle()
  expect(h.started).toEqual(['C-1', 'C-2'])
  expect(h.maxLive()).toBe(1)
  const [a, b] = h.svc.board.cards
  expect(a).toMatchObject({ status: 'review', costUsd: 0.25, files: ['src/a.ts'], summary: 'Finished', diff: expect.stringContaining('src/a.ts') })
  expect(a.evidence).toMatchObject([{ command: 'npm test', output: '3 passed', ok: true }])
  expect(b).toMatchObject({ status: 'review', costUsd: 0.1 })
  expect(h.calls[0].options).toMatchObject({ permissionMode: 'default', maxBudgetUsd: 2, cwd: h.svc.dir, agentProgressSummaries: true })
})

test('a permission request moves the card to Needs you and back to Doing once answered', async () => {
  const h = harness({ 'C-1': [async (o) => { await o.canUseTool!('Bash', { command: 'rm x' }, { signal: new AbortController().signal, title: 'Wants to run rm x' } as never) }, result()] })
  h.add('Needs a command')
  h.runner.kick()
  await new Promise((r) => setTimeout(r, 40))
  expect(h.svc.board.cards[0]).toMatchObject({ status: 'needs', now: 'Quer rodar rm x' })
  h.asks[0].res({ behavior: 'allow' })
  await h.idle()
  expect(h.svc.board.cards[0].status).toBe('review')
  expect(h.svc.board.cards[0].history.filter((x) => x.from !== 'brain').map((x) => x.status)).toEqual(['inbox', 'ready', 'doing', 'needs', 'doing', 'review'])
})

test('read-only tools inside the project never ask; outside it, they do', async () => {
  const seen: string[] = []
  const h0 = { get svc() { return h.svc } }
  const h = harness({ 'C-1': [async (o) => {
    const sig = { signal: new AbortController().signal } as never
    seen.push(String((await o.canUseTool!('Grep', { pattern: 'x' }, sig))?.behavior), String((await o.canUseTool!('Read', { file_path: join(h0.svc.dir, 'a.ts') }, sig))?.behavior))
    void o.canUseTool!('Read', { file_path: join(h0.svc.dir, '..', 'secret') }, sig)
  }, result()] })
  h.add('Reads')
  h.runner.kick()
  await new Promise((r) => setTimeout(r, 40))
  expect(seen).toEqual(['allow', 'allow'])
  expect(h.asks).toHaveLength(1) // only the read outside the folder
  h.asks[0].res({ behavior: 'deny', message: 'no' })
  await h.idle()
})

test('two asks at once keep the card in Needs you until both are answered', async () => {
  const h = harness({ 'C-1': [async (o) => {
    const sig = { signal: new AbortController().signal } as never
    await Promise.all([o.canUseTool!('Bash', { command: 'a' }, sig), o.canUseTool!('Bash', { command: 'b' }, sig)])
  }, result()] })
  h.add('Two')
  h.runner.kick()
  await new Promise((r) => setTimeout(r, 40))
  h.asks[0].res({ behavior: 'allow' })
  await new Promise((r) => setTimeout(r, 20))
  expect(h.svc.board.cards[0].status).toBe('needs')
  h.asks[1].res({ behavior: 'allow' })
  await h.idle()
  expect(h.svc.board.cards[0].history.filter((x) => x.from !== 'brain').map((x) => x.status)).toEqual(['inbox', 'ready', 'doing', 'needs', 'needs', 'doing', 'review'])
})

test('budget exhaustion and a missing agent fail the card with a reason', async () => {
  const h = harness({ 'C-1': [result({ subtype: 'error_max_budget_usd', total_cost_usd: 2.05 })] })
  h.add('Costly'); h.add('Ghost', { agent: 'nobody' })
  h.runner.kick()
  await h.idle()
  expect(h.svc.board.cards[0]).toMatchObject({ status: 'failed', reason: 'O orçamento desta fatia ($2) acabou.', costUsd: 2.05 })
  expect(h.svc.board.cards[1]).toMatchObject({ status: 'failed' })
  expect(h.svc.board.cards[1].reason).toMatch(/nobody/)
  expect(h.started).toEqual(['C-1'])
})

test('Stop interrupts the worker and the card fails with "Parado por você"', async () => {
  const h = harness({ 'C-1': [async () => { await new Promise((r) => setTimeout(r, 500)) }, result()] })
  h.add('Long')
  h.runner.kick()
  await new Promise((r) => setTimeout(r, 40))
  expect(h.runner.running).toBe('C-1')
  expect(await h.runner.stop('C-1')).toBe(true)
  await h.idle()
  expect(h.svc.board.cards[0]).toMatchObject({ status: 'failed', reason: 'Parado por você.' })
  expect(await h.runner.stop('C-1')).toBe(false)
})

test('Send back resumes that card\'s worker session with the note', async () => {
  const h = harness({ 'C-1': [result()] })
  h.add('Thing')
  h.runner.kick()
  await h.idle()
  const sid = h.calls[0].options.sessionId
  expect(sid).toBeTruthy()
  h.svc.mutate((b) => { sendBack(b, 'C-1', 'Use tabs, not spaces') })
  h.runner.kick()
  await h.idle()
  expect(h.calls[1].options.resume).toBe(sid)
  expect(h.calls[1].prompt).toContain('Use tabs, not spaces')
  expect(h.svc.board.cards[0].status).toBe('review')
  expect(h.svc.board.cards[0].costUsd).toBeCloseTo(0.5)
})

test('waits for a free slot when the app-wide cap is full, then runs', async () => {
  let free = false
  const h = harness({ 'C-1': [result()] }, { canStart: () => free })
  h.add('Waits')
  h.runner.kick()
  await new Promise((r) => setTimeout(r, 30))
  expect(h.started).toEqual([])
  expect(h.svc.board.cards[0]).toMatchObject({ status: 'ready', now: 'Esperando uma vaga livre' })
  free = true
  await new Promise((r) => setTimeout(r, 60))
  await h.idle()
  expect(h.svc.board.cards[0].status).toBe('review')
})

test('a card whose dependency is not Done is skipped', async () => {
  const h = harness({ 'C-1': [result()], 'C-2': [result()] })
  h.svc.mutate((b) => { addCard(b, { title: 'A', goal: 'a' }, 'orchestrator'); addCard(b, { title: 'B', goal: 'b', dependsOn: ['C-1'] }, 'orchestrator'); approve(b, ['C-2']) })
  h.runner.kick()
  await h.idle()
  expect(h.started).toEqual([])
  expect(h.svc.board.cards[1].status).toBe('ready')
})

test('the card budget is per card: Send back runs with what is left, and an empty budget fails the card', async () => {
  const h = harness({ 'C-1': [result({ total_cost_usd: 1.5 })] })
  h.add('Thing')
  h.runner.kick()
  await h.idle()
  h.svc.mutate((b) => { sendBack(b, 'C-1', 'again') })
  h.runner.kick()
  await h.idle()
  expect(h.calls[1].options.maxBudgetUsd).toBeCloseTo(0.5)
  h.svc.mutate((b) => { b.cards[0].costUsd = 2; sendBack(b, 'C-1', 'more') })
  h.runner.kick()
  await h.idle()
  expect(h.calls).toHaveLength(2)
  expect(h.svc.board.cards[0]).toMatchObject({ status: 'failed', reason: 'O orçamento desta fatia ($2) acabou.' })
})

test('a throw in setup frees the worker slot and fails the card; a failing save does not kill the loop', async () => {
  const workers: number[] = []
  const h = harness({ 'C-1': [result()] }, { onWorkers: (n) => workers.push(n) })
  h.sessions.set = () => { throw new Error('EPERM') }
  h.add('Thing')
  h.runner.kick()
  await h.idle()
  expect(workers).toEqual([1, -1])
  expect(h.runner.running).toBeNull()
  expect(h.svc.board.cards[0]).toMatchObject({ status: 'failed' })
})

test('a disk error on saving an event is retried, then kept in memory, so the card still leaves Doing', async () => {
  const h = harness({ 'C-1': [result()] })
  const real = h.svc.event.bind(h.svc)
  h.svc.event = (id, e) => { if (e.t === 'cost' || e.t === 'review') throw Object.assign(new Error('EPERM'), { code: 'EPERM' }); real(id, e) }
  h.add('Thing')
  h.runner.kick()
  await h.idle()
  expect(h.svc.board.cards[0].status).toBe('review')
  expect(h.runner.busy).toBe(false)
})

test('a card worker takes settingSources from base(), read at each start (trust can change in between)', async () => {
  let trusted = false
  const h = harness({ 'C-1': [result()], 'C-2': [result()] }, { base: () => ({ settingSources: settingSourcesFor(trusted) }) })
  h.add('one'); h.runner.kick(); await h.idle()
  trusted = true
  h.add('two'); h.runner.kick(); await h.idle()
  expect(h.calls.map((c) => c.options.settingSources)).toEqual([['user'], ['user', 'project', 'local']])
})

test('autonomy edits keeps permissionMode default; push and changes outside the folder are refused in canUseTool and the hook, never asked', async () => {
  const seen: string[] = []
  let hook = ''
  const h = harness({ 'C-1': [async (o) => {
    const sig = { signal: new AbortController().signal } as never
    for (const [t, i] of [['Bash', { command: 'git push origin main' }], ['Write', { file_path: join(h.svc.dir, '..', 'x.txt') }]] as const) seen.push(String((await o.canUseTool!(t, { ...i }, sig))?.behavior))
    const pre = (await o.hooks!.PreToolUse![0].hooks[0]({ tool_name: 'Bash', tool_input: { command: 'git push' } } as never, 't', { signal: new AbortController().signal })) as { hookSpecificOutput?: { permissionDecision?: string } }
    hook = String(pre.hookSpecificOutput?.permissionDecision)
  }, result()] }, { autonomy: () => 'edits' })
  h.add('Pushy')
  h.runner.kick()
  await h.idle()
  expect(h.calls[0].options.permissionMode).toBe('default')
  expect(seen).toEqual(['deny', 'deny'])
  expect(hook).toBe('deny')
  expect(h.asks).toHaveLength(0)
})

describe('edits autonomy lets the dev edit files in the room copy only', () => {
  const sig = () => ({ signal: new AbortController().signal }) as never
  const withGit = { hasCommits: async () => true, ensureCommit: async () => ({ made: false, files: 0, left: [], nested: false }), branch: async () => 'main', worktreePath: (id: string) => join(tmpdir(), 'urus-wt-x', id), addWorktree: async () => {}, diffStat: async () => '', linked: () => ['node_modules'] } as unknown as RunnerDeps['git']
  const run = async (over: Partial<RunnerDeps> | ((dir: string) => Partial<RunnerDeps>), tryTools: (cwd: string, can: NonNullable<Options['canUseTool']>) => Promise<string[]>) => {
    let got: string[] = []
    const h = harness({ 'C-1': [async (o) => { got = await tryTools(o.cwd!, o.canUseTool!) }, result()] }, over)
    h.add('Edits')
    h.runner.kick()
    await new Promise((r) => setTimeout(r, 80)) // a pending ask would hold the worker: answer it below
    for (const a of h.asks) a.res({ behavior: 'deny', message: 'no' })
    await h.idle()
    return { got, h }
  }
  const call = (can: NonNullable<Options['canUseTool']>, t: string, i: Record<string, unknown>) => can(t, i, sig()).then((r) => r?.behavior)

  test('with git: Edit and Write inside pass; hard denies still hold; a Bash mkdir still asks', async () => {
    const { got, h } = await run({ git: withGit, autonomy: () => 'edits' }, async (_cwd, can) => {
      const out: string[] = []
      for (const [t, i] of [
        // relative paths: the temp dir of this machine may itself hold an 8.3 name (LUIZ~1), which the guard refuses by design
        ['Write', { file_path: 'a.txt' }], ['Edit', { file_path: 'src/b.ts' }],
        ['Write', { file_path: '../x.txt' }], ['Write', { file_path: 'C:\\Windows\\x.txt' }], ['Write', { file_path: '~/x.txt' }],
        ['Write', { file_path: 'GIT~1/config' }], ['Write', { file_path: 'a.txt::$DATA' }],
        ['Write', { file_path: '.GIT/config' }], ['Write', { file_path: 'NODE_MODULES/x.js' }],
      ] as const) out.push(String(await call(can, t, { ...i })))
      return out
    })
    expect(got).toEqual(['allow', 'allow', 'deny', 'deny', 'deny', 'deny', 'deny', 'deny', 'deny'])
    expect(h.asks).toHaveLength(0)
    const r = await run({ git: withGit, autonomy: () => 'edits' }, async (_c, can) => { void call(can, 'Bash', { command: 'mkdir x' }); return [] })
    expect(r.h.asks).toHaveLength(1)
    expect(r.h.calls[0].options.permissionMode).toBe('default')
  })

  test('settings the CLI loads, nested shared junctions and symlinks never pass without asking', async () => {
    const { got, h } = await run({ git: { ...withGit, linked: () => ['packages/a/node_modules'] } as never, autonomy: () => 'edits' }, async (_cwd, can) => {
      const out: string[] = []
      for (const p of ['packages/a/node_modules/x.js', 'Packages\\A\\Node_Modules\\x.js']) out.push(String(await call(can, 'Write', { file_path: p })))
      for (const p of ['.claude/settings.local.json', '.CLAUDE/settings.local.json', '.claude\\settings.json', './.claude/../.claude/settings.json', '.claude./settings.json', '.mcp.json', 'sub/.MCP.json', '.vscode/settings.json', 'CLAUDE~1/settings.json']) void call(can, 'Write', { file_path: p }) // asks hold the worker: not awaited
      return out
    })
    expect(got).toEqual(['deny', 'deny']) // nested junction: a hard deny, never an ask
    expect(h.asks).toHaveLength(8) // CLAUDE~1 is a hard deny: 9 paths, 8 asks
  })

  test('a room copy path that resolves into another folder through a symlink asks', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'urus-pe-'))
    const out = mkdtempSync(join(tmpdir(), 'urus-pe-out-'))
    mkdirSync(join(cwd, '.claude'))
    let linked = true
    try { symlinkSync(out, join(cwd, 'link'), 'junction'); symlinkSync(join(cwd, '.claude'), join(cwd, 'alias'), 'junction') } catch { linked = false }
    if (!linked) return
    expect(plainEdit(cwd, { file_path: 'link/x.txt' })).toBe(false)
    expect(plainEdit(cwd, { file_path: 'alias/settings.json' })).toBe(false)
    expect(plainEdit(cwd, { file_path: 'ok.txt' })).toBe(true)
  })

  test('with the owner folder as cwd (no room copy yet) a Write asks even with git', async () => {
    const r = await run((d) => ({ git: { ...withGit, worktreePath: () => d } as never, autonomy: () => 'edits' as const }), async (_c, can) => { void call(can, 'Write', { file_path: 'a.txt' }); return [] })
    expect(r.h.asks).toHaveLength(1)
  })

  test('without git, or with autonomy ask, a Write asks', async () => {
    for (const over of [{ autonomy: () => 'edits' as const }, { git: withGit, autonomy: () => 'ask' as const }]) {
      const r = await run(over, async (_c, can) => { void call(can, 'Write', { file_path: 'a.txt' }); return [] })
      expect(r.h.asks).toHaveLength(1)
    }
  })
})

test('the worker is asked for What changed and Why, the runner stores both, and the reviewer starts once the step is in Review', async () => {
  const reviewed: string[] = []
  const h = harness({ 'C-1': [result({ result: 'Done.\n## What changed\nThe button is blue.\n## Why\nThe brand asks for it.' })] }, { review: async (id) => { reviewed.push(id + ':' + h.svc.board.cards[0].status) } })
  h.add('Paint')
  h.runner.kick()
  await h.idle()
  expect(h.calls[0].prompt).toContain('O que mudou')
  expect(h.svc.board.cards[0]).toMatchObject({ status: 'review', changed: 'The button is blue.', why: 'The brand asks for it.' })
  expect(reviewed).toEqual(['C-1:review'])
})

test('a fresh start writes the brain recado, a resume does not, and the prompt carries the handover', async () => {
  const h = harness({ 'C-1': [result({ result: 'Did the first slice' })], 'C-2': [result()] })
  h.add('First'); h.add('Second')
  h.svc.mutate((b) => { b.tasks[0].summary = 'The plan of everything' })
  h.runner.kick()
  await h.idle()
  const says = (i: number) => h.svc.board.cards[i].history.filter((e) => e.from === 'brain' && e.to === 'builder')
  expect(says(0)).toHaveLength(1)
  expect(says(0)[0].note).toBe('Fatia 1: First.')
  h.svc.mutate((b) => { sendBack(b, 'C-1', 'again') })
  h.runner.kick()
  await h.idle()
  expect(says(0)).toHaveLength(1)
  expect(h.calls.find((c) => c.prompt.includes('C-2'))?.prompt).toMatch(/The plan of everything[\s\S]*"First"/)
})

test('plantão: a cheap card starts on Haiku, 2 failed checks climb to Sonnet, a Rápido card is cheap too', async () => {
  const outs = [false, false, true]
  const h = harness({ 'C-1': [result()] }, { runCheck: async () => ({ ok: outs.shift() ?? true, output: 'x', timedOut: false }) })
  h.svc.mutate((b) => { const c = addCard(b, { title: 'small', goal: 'small', check: 'npm test', cheap: true }, 'orchestrator'); approve(b, [c.id]) })
  h.runner.kick()
  await h.idle()
  expect(h.calls.map((c) => c.options.model)).toEqual(['haiku', 'haiku', 'sonnet'])
  expect(ladder({ cheap: false, model: '' }, { mode: 'quick' }, 0, false)).toBe('haiku')
  expect(ladder({ cheap: false, model: '' }, { mode: 'plan' }, 5, true)).toBe('')
  expect(ladder({ cheap: true, model: 'opus' }, undefined, 0, false)).toBe('opus')
})

test('plantão: a quota error on Haiku climbs to Sonnet at once and does not spend a fix round', async () => {
  const nows: string[] = [] // the Agora line the card shows while each rung runs
  const h = harness({ 'C-1': [async () => { nows.push(h.svc.board.cards[0].now) }, result({ is_error: true, result: 'Usage limit reached' })] })
  h.svc.mutate((b) => { const c = addCard(b, { title: 'small', goal: 'small', cheap: true }, 'orchestrator'); approve(b, [c.id]) })
  h.runner.kick()
  await h.idle()
  expect(h.calls.map((c) => c.options.model)).toEqual(['haiku', 'sonnet'])
  expect(h.svc.board.cards[0].status).toBe('failed')
  expect(nows).toEqual(['começa no Haiku', 'limite no Haiku, sobe para o Sonnet'])
})

test('Faço já: a quick room climbs to Sonnet after 1 failed check, a plan room still needs 2', async () => {
  const outs = [false, true]
  const h = harness({ 'C-1': [result()] }, { runCheck: async () => ({ ok: outs.shift() ?? true, output: 'x', timedOut: false }) })
  h.svc.mutate((b) => { createTask(b, { title: 'Troca o texto', brief: 'troca', mode: 'quick', check: 'npm test' }) })
  h.runner.kick()
  await h.idle()
  expect(h.calls.map((c) => c.options.model)).toEqual(['haiku', 'sonnet'])
  expect(ladder({ cheap: false, model: '' }, { mode: 'quick' }, 1, false)).toBe('sonnet')
  expect(ladder({ cheap: true, model: '' }, { mode: 'plan' }, 1, false)).toBe('haiku')
})

test('Faço já: one place past the cap, only for quick rooms; the room that waits says so', async () => {
  let open!: () => void
  const gate = new Promise<void>((r) => { open = r })
  const h = harness({ 'C-1': [async () => { await gate }, result()], 'C-2': [async () => { await gate }, result()], 'C-3': [result()] }, { parallel: () => 1 })
  h.svc.mutate((b) => { for (const n of ['Um', 'Dois', 'Tres']) createTask(b, { title: n, brief: n, mode: 'quick' }) })
  h.runner.kick()
  await new Promise((r) => setTimeout(r, 80))
  expect(h.started).toEqual(['C-1', 'C-2'])
  expect(h.svc.board.cards[2]).toMatchObject({ status: 'ready', now: 'Na fila: começa quando Um terminar.' })
  open()
  await h.idle()
  expect(h.started).toEqual(['C-1', 'C-2', 'C-3'])
  expect(h.maxLive()).toBe(2)
})

test('a plan room never takes the place past the cap', async () => {
  let open!: () => void
  const gate = new Promise<void>((r) => { open = r })
  const h = harness({ 'C-1': [async () => { await gate }, result()], 'C-2': [result()] }, { parallel: () => 1 })
  h.svc.mutate((b) => { createTask(b, { title: 'Um', brief: 'um', mode: 'quick' }); const t = createTask(b, { title: 'Dois', brief: 'dois', mode: 'plan' }); const c = addCard(b, { title: 'Dois', goal: 'dois', taskId: t.id }, 'orchestrator'); approve(b, [c.id]) })
  h.runner.kick()
  await new Promise((r) => setTimeout(r, 60))
  expect(h.started).toEqual(['C-1'])
  open()
  await h.idle()
  expect(h.started).toEqual(['C-1', 'C-2'])
})

test('the counter prepares the worktree before any card: the first card joins it (one copy) and carries the first-commit recado', async () => {
  let adds = 0
  const git = { hasCommits: async () => false, ensureCommit: async () => ({ made: true, files: 3, left: [], nested: false }), branch: async () => 'main', worktreePath: (id: string) => join(tmpdir(), 'urus-wt-x', id), addWorktree: async () => { adds++; await new Promise((r) => setTimeout(r, 20)) }, diffStat: async () => '', linked: async () => [] } as unknown as RunnerDeps['git']
  const h = harness({ 'C-1': [result()] }, { git })
  let id = ''
  h.svc.mutate((b) => { id = createTask(b, { title: 'Um', brief: 'um', mode: 'plan' }).id })
  const early = h.runner.worktree(id) // the counter, before the triage answers
  h.svc.mutate((b) => { const c = addCard(b, { title: 'Um', goal: 'um', taskId: id }, 'orchestrator'); approve(b, [c.id]) })
  h.runner.kick()
  await early
  await h.idle()
  expect(adds).toBe(1)
  expect(JSON.stringify(h.svc.board.cards[0].history)).toContain('Fiz o primeiro commit do projeto (3 arquivos)')
})

// live run 2026-12-10: the dev read with a shell for-loop and proved with node -e, two asks a faço já never needed
test('the card prompt steers the dev to what never asks: Read for reading, the card\'s own check for proof', () => {
  const c = { id: 'C-1', title: 'Jogo', goal: 'g', acceptance: [], check: { command: 'npm test' } } as never
  expect(cardPrompt(c)).toContain('Read files with the Read, Grep and Glob tools')
  expect(cardPrompt(c)).toContain('`npm test`')
  expect(cardPrompt({ id: 'C-2', title: 'x', goal: 'g', acceptance: [] } as never)).not.toContain('The check Urus runs')
})
