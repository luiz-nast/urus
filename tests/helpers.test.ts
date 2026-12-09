import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import type { Options, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { BoardHelpers, type HelperDeps } from '../src/main/board/helpers'
import { BoardService } from '../src/main/board/service'
import { addCard, applyEvent, approve } from '../src/shared/board'

// a fake query(): replies with `reply`, remembers the options it was given
function make(reply: string | Error, over: Partial<HelperDeps> = {}, mode: 'quick' | 'plan' = 'quick') {
  const dir = mkdtempSync(join(tmpdir(), 'urus-help-'))
  const svc = new BoardService(dir)
  const calls: { prompt: string; options: Options }[] = []
  const workers: number[] = []
  const query: HelperDeps['query'] = ({ prompt, options }) => {
    const gen = async function* () {
      let text = ''
      for await (const u of prompt as AsyncIterable<SDKUserMessage>) text = String((u.message as { content: unknown }).content)
      calls.push({ prompt: text, options })
      if (reply instanceof Error) throw reply
      yield { type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.125, result: reply } as unknown as SDKMessage
    }
    const it = gen()
    return { [Symbol.asyncIterator]: () => it, interrupt: async () => {}, close: () => {}, setPermissionMode: async () => {}, setModel: async () => {} } as never
  }
  const h = new BoardHelpers({ dir, svc, query, base: () => ({}), policy: () => 'always', reviewerModel: () => '', lens: () => null, onWorkers: (n) => { workers.push(n) }, ...over })
  // one step in Review that changed `files` files
  svc.mutate((b) => {
    const c = addCard(b, { title: 'Paint', goal: 'Make it blue' }, 'human')
    approve(b, [c.id])
    applyEvent(b, c.id, { t: 'start' })
    applyEvent(b, c.id, { t: 'cost', usd: 0.5 })
    applyEvent(b, c.id, { t: 'review', evidence: [], summary: 'Done' })
    b.tasks[0].mode = mode
  })
  return { h, svc, dir, calls, workers }
}
const finding = '[{"file":"a.ts","line":3,"summary":"Misses null","severity":"high"}]'

test('the reviewer is read-only, uses the mold model or sonnet, and stores findings and cost on the card', async () => {
  const { h, svc, calls, workers } = make(finding)
  expect(await h.review('C-1')).toBe(true)
  expect(calls[0].options).toMatchObject({ model: 'sonnet', tools: ['Read', 'Grep', 'Glob'], persistSession: false })
  expect(calls[0].prompt).toContain('Make it blue')
  expect(svc.board.cards[0]).toMatchObject({ findings: [{ file: 'a.ts', line: 3, severity: 'high' }], costUsd: 0.625 })
  expect(workers).toEqual([1, -1])
  const can = calls[0].options.canUseTool!
  const sig = { signal: new AbortController().signal } as never
  expect((await can('Grep', { pattern: 'x' }, sig))?.behavior).toBe('allow')
  expect((await can('Bash', { command: 'ls' }, sig))?.behavior).toBe('deny')
  expect((await can('Read', { file_path: join(svc.dir, '..', 'x') }, sig))?.behavior).toBe('deny')
  const m = make(finding, { reviewerModel: () => 'haiku' })
  await m.h.review('C-1')
  expect(m.calls[0].options.model).toBe('haiku')
})

test('policy off never runs it; risky runs only for a big diff', async () => {
  const off = make(finding, { policy: () => 'off' })
  expect(await off.h.review('C-1')).toBe(false)
  expect(off.calls).toHaveLength(0)
  const proved = { command: 'npm test', output: '', ok: true, at: 1 }
  const small = make(finding, { policy: () => 'risky' })
  small.svc.mutate((b) => { b.cards[0].check = proved })
  expect(await small.h.review('C-1')).toBe(false)
  const big = make(finding, { policy: () => 'risky' })
  big.svc.mutate((b) => { b.cards[0].check = proved; b.cards[0].diff = ' 9 files changed, 10 insertions(+)' })
  expect(await big.h.review('C-1')).toBe(true)
})

test('a Feature is no longer read by default: the check is the proof; a step with no check is read, and readDiff forces a reading', async () => {
  const proved = { command: 'npm test', output: '', ok: true, at: 1 }
  const withCheck = make(finding, { policy: () => 'risky' }, 'plan')
  withCheck.svc.mutate((b) => { b.cards[0].check = proved })
  expect(await withCheck.h.review('C-1')).toBe(false)
  const noCheck = make(finding, { policy: () => 'risky' }, 'plan') // no check ran: nothing proves it, so it is read
  expect(await noCheck.h.review('C-1')).toBe(true)
  expect(noCheck.calls[0].options.model).toBe('sonnet')
  const unrun = make(finding, { policy: () => 'risky' }, 'plan') // a check that never ran proves nothing either
  unrun.svc.mutate((b) => { b.cards[0].check = { ...proved, ok: null } as never })
  expect(await unrun.h.review('C-1')).toBe(true)
  const red = make(finding, { policy: () => 'risky' }, 'plan') // a red check already put a need on the slice: no paid reading on top
  red.svc.mutate((b) => { b.cards[0].check = { ...proved, ok: false } })
  expect(await red.h.review('C-1')).toBe(false)
  const asked = make(finding, { policy: () => 'off' }, 'plan')
  asked.svc.mutate((b) => { b.cards[0].check = proved })
  expect(await asked.h.review('C-1')).toBe(false)
  expect(await asked.h.review('C-1', true)).toBe(true) // readDiff: the owner asks, whatever the policy
  const big = make(finding, { policy: () => 'off' }, 'plan')
  big.svc.mutate((b) => { b.cards[0].diff = ' 9 files changed, 10 insertions(+)' })
  await big.h.review('C-1', true)
  expect(big.calls[0].options.model).toBe('opus')
})

test('a failing reviewer leaves a note and never throws', async () => {
  const { h, svc } = make(new Error('rate limited'))
  expect(await h.review('C-1')).toBe(false)
  expect(svc.board.cards[0].notes.at(-1)).toContain('A leitura não rodou: rate limited')
  expect(svc.board.cards[0].status).toBe('review')
})

test('a Send back reason turns into one pending suggestion; accept appends it to CLAUDE.md, drop removes it', async () => {
  const { h, svc, dir, calls } = make('- "Always run the linter before review."')
  writeFileSync(join(dir, 'CLAUDE.md'), '# Proj\n')
  const s = await h.learn('C-1', 'You forgot lint')
  expect(s).toMatchObject({ id: 'S-1', line: 'Always run the linter before review.', cardId: 'C-1' })
  expect(calls[0].options).toMatchObject({ model: 'haiku', tools: [], maxTurns: 1 })
  expect(calls[0].prompt).toContain('You forgot lint')
  expect(await h.learn('C-1', 'again')).toBeNull() // the same line is not offered twice
  expect(h.acceptSuggestion('S-1')).toBe('Always run the linter before review.')
  expect(readFileSync(join(dir, 'CLAUDE.md'), 'utf8')).toBe('# Proj\n\n## Learned in Urus\n\n- Always run the linter before review.\n')
  expect(svc.board.suggestions).toEqual([])
  expect(svc.board.tasks[0].learned).toEqual(['Always run the linter before review.'])
  const two = make('Check the build.')
  await two.h.learn('C-1', 'r')
  two.h.dropSuggestion('S-1')
  expect(two.svc.board.suggestions).toEqual([])
  expect(() => two.h.acceptSuggestion('S-1')).toThrow(/Não existe a sugestão/)
})

test('NONE, an empty reply and a failed query offer nothing', async () => {
  expect(await make('NONE').h.learn('C-1', 'r')).toBeNull()
  expect(await make(new Error('down')).h.learn('C-1', 'r')).toBeNull()
})

test('a reviewer reply that is not a list is a note, not a clean review', async () => {
  const { h, svc } = make('Looks fine to me, see src/[id].ts')
  expect(await h.review('C-1')).toBe(false)
  expect(svc.board.cards[0].findings).toEqual([])
  expect(svc.board.cards[0].notes.join()).toContain('Não deu para ler a resposta')
})

test('a query that throws at once gives the worker slot back', async () => {
  const { h, workers } = make('x', { query: () => { throw new Error('bad options') } })
  expect(await h.review('C-1')).toBe(false)
  expect(workers.reduce((a, b) => a + b, 0)).toBe(0)
})

test('cancel stops a running reviewer and waits for it', async () => {
  let aborted = false
  const query: HelperDeps['query'] = ({ prompt, options }) => {
    const gen = async function* () {
      for await (const u of prompt as AsyncIterable<SDKUserMessage>) void u
      await new Promise<void>((r) => options.abortController!.signal.addEventListener('abort', () => { aborted = true; r() }))
      throw new Error('aborted')
    }
    const it = gen()
    return { [Symbol.asyncIterator]: () => it, interrupt: async () => {}, close: () => {}, setPermissionMode: async () => {}, setModel: async () => {} } as never
  }
  const { h, svc } = make('x', { query })
  const run = h.review('C-1')
  await new Promise((r) => setTimeout(r, 30))
  await h.cancel(svc.board.cards[0].taskId)
  expect(aborted).toBe(true)
  expect(await run).toBe(false)
})

test('a lens is read only, speaks to the brain with up to 3 points, and gates nothing', async () => {
  const many = JSON.stringify(['low', 'high', 'medium', 'low'].map((severity, i) => ({ file: 'a.css', line: 0, summary: `Point ${i}`, severity })))
  const { h, svc, calls } = make(many, { lens: (n) => (n === 'design' ? { prompt: 'Look as a designer.', model: 'inherit' } : null) })
  svc.mutate((b) => { b.tasks[0].lenses = ['design', 'gone'] })
  await h.lensReview('C-1')
  expect(calls).toHaveLength(1) // the lens that is gone does not run
  expect(calls[0].prompt).toContain('Look as a designer.')
  expect(calls[0].options.tools).toEqual(['Read', 'Grep', 'Glob'])
  const can = calls[0].options.canUseTool!
  const sig = { signal: new AbortController().signal } as never
  for (const tool of ['Edit', 'Write', 'Bash']) expect((await can(tool, { file_path: 'x', command: 'ls' }, sig))?.behavior).toBe('deny')
  const c = svc.board.cards[0]
  expect(c.findings).toEqual([]) // its points are recados, not findings
  const say = c.history[c.history.length - 1]
  expect(say).toMatchObject({ from: 'design', to: 'brain' })
  expect(say.note).toMatch(/^3 pontos: Point 1 Point 2 Point 0/)
})

test('a lens gets the photos of the slice as absolute paths, and not a photo older than the run', async () => {
  const { h, svc, dir, calls } = make('[]', { lens: () => ({ prompt: 'Look.', model: 'inherit' }) })
  svc.mutate((b) => { b.tasks[0].lenses = ['design'] })
  svc.event('C-1', { t: 'shots', shots: { before: 'a.png', after: 'b.png', at: Date.now() + 1000 } })
  await h.lensReview('C-1')
  expect(calls[0].prompt).toContain(join(dir, '.urus', 'shots', 'b.png'))
  svc.event('C-1', { t: 'shots', shots: { before: 'a.png', after: 'old.png', at: 1 } })
  await h.lensReview('C-1')
  expect(calls[1].prompt).not.toContain('old.png')
})

test('the lenses never run by themselves: nothing but the Lapidar and the owner asks them', async () => {
  const { readFileSync } = await import('node:fs')
  const wired = readFileSync(join(__dirname, '../src/main/index.ts'), 'utf8')
  expect(wired).not.toMatch(/\.lensReview\(/) // the runner's shots hook used to chain it after every slice
})

test('the triage asks Haiku with no tools and no settings; an error gives null (the caller then says conversar)', async () => {
  const ok = make('{"rota":"ja"}')
  expect(await ok.h.triage('troca o texto do botão')).toBe('{"rota":"ja"}')
  expect(ok.calls[0].options).toMatchObject({ model: 'haiku', tools: [], maxTurns: 1, settingSources: [], persistSession: false })
  expect(ok.calls[0].prompt).toContain('troca o texto do botão')
  const bad = make(new Error('quota'))
  expect(await bad.h.triage('x')).toBeNull()
  expect(bad.workers).toEqual([1, -1])
})
