// The runner with a real temp git repo and the fake query: worktrees, checks run by Urus, retries, reset, parallel tasks, accept and merge.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'
import type { Options, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { BoardService } from '../src/main/board/service'
import { NO_COMMIT, ProjectRunner } from '../src/main/board/runner'
import { RepoGit, git } from '../src/main/board/git'
import { TaskLifecycle } from '../src/main/board/lifecycle'
import { runCheck } from '../src/main/board/checkrun'
import { addCard, approve, sendBack, type Board } from '../src/shared/board'
import { createTask, checkFailed, TIMEOUT } from '../src/shared/tasks'
import { speakerName } from '../src/shared/room'

vi.setConfig({ testTimeout: 90_000 })

type Step = SDKMessage | ((o: Options) => Promise<void> | void)
const result = (o: object = {}) => ({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.1, result: 'Finished', ...o }) as unknown as SDKMessage
const node = (code: string) => `"${process.execPath}" -e "${code}"`
const hasOk = node("process.exit(require('fs').existsSync('ok.txt')?0:1)")

async function setup(scripts: Record<string, Step[]>, o: { init?: boolean; dir?: string; parallel?: number; now?: () => number; limitMs?: number; ask?: ConstructorParameters<typeof ProjectRunner>[0]['ask'] } = {}) {
  const dir = o.dir ?? mkdtempSync(join(tmpdir(), 'urus-rg-'))
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'a.txt'), 'one\n')
  const g = new RepoGit(dir, join(mkdtempSync(join(tmpdir(), 'urus-wt-')), 'wt'))
  if (o.init !== false) await g.ensureCommit()
  const svc = new BoardService(dir)
  const calls: { prompt: string; options: Options }[] = []
  let live = 0
  let interrupts = 0
  let maxLive = 0
  const sessions = new Map<string, string>()
  const query: ConstructorParameters<typeof ProjectRunner>[0]['query'] = ({ prompt, options }) => {
    const gen = async function* () {
      live++; maxLive = Math.max(maxLive, live)
      try {
        let text = ''
        for await (const u of prompt as AsyncIterable<SDKUserMessage>) text = String((u.message as { content: unknown }).content)
        const id = /C-\d+/.exec(text)?.[0] ?? [...sessions.entries()].find(([, s]) => s === options.resume)![0]
        calls.push({ prompt: text, options })
        for (const s of scripts[id] ?? [result()]) { if (typeof s === 'function') await s(options); else yield s }
      } finally { live-- }
    }
    const it = gen()
    return { [Symbol.asyncIterator]: () => it, interrupt: async () => { interrupts++; await it.return?.(undefined) }, close: () => {}, setPermissionMode: async () => {}, setModel: async () => {} } as never
  }
  const runner = new ProjectRunner({
    slug: 's', dir, svc, query, base: () => ({}), budget: () => 5, moldNames: () => [], diffStat: async () => '',
    session: { get: (c) => sessions.get(c), set: (c, i) => { sessions.set(c, i) } },
    ask: o.ask ?? (() => new Promise(() => {})), canStart: () => true, retryMs: 5,
    git: g, runCheck: (c, cwd, x) => runCheck(c, cwd, { ...x, timeoutMs: 20_000 }), parallel: () => o.parallel ?? 1, now: o.now, limitMs: o.limitMs,
  })
  const task = (title: string, steps: { check?: string }[] = [{}]) => {
    const ids: string[] = []
    svc.mutate((b: Board) => {
      const t = createTask(b, { title, brief: `brief of ${title}`, mode: 'plan' })
      for (const s of steps) ids.push(addCard(b, { title: `${title} step`, goal: 'g', taskId: t.id, check: s.check }, 'orchestrator').id)
      approve(b, ids)
    })
    return ids
  }
  const idle = async () => { for (let i = 0; i < 6000 && runner.busy; i++) await new Promise((r) => setTimeout(r, 10)) }
  const life = new TaskLifecycle(svc, g)
  return { dir, g, svc, runner, calls, sessions, task, idle, life, maxLive: () => maxLive, interrupts: () => interrupts }
}
const write = (name: string, text = 'x') => async (o: Options) => {
  writeFileSync(join(o.cwd!, name), text)
  await o.hooks!.PostToolUse![0].hooks[0]({ tool_input: { file_path: join(o.cwd!, name) } } as never, 't', { signal: new AbortController().signal })
}

test('a task runs in its own worktree on urus/<task>; Urus runs the check there and records it as evidence', async () => {
  const h = await setup({ 'C-1': [write('ok.txt'), result()] })
  const [c] = h.task('Dark mode', [{ check: hasOk }])
  h.runner.kick()
  await h.idle()
  const t = h.svc.board.tasks[0]
  expect(t).toMatchObject({ branch: 'urus/T-1', worktree: h.g.worktreePath('T-1') })
  expect(t.base).toBe(await h.g.branch())
  expect(h.calls[0].options.cwd).toBe(t.worktree)
  expect(existsSync(join(h.dir, 'ok.txt'))).toBe(false) // the owner's checkout is never touched
  const card = h.svc.board.cards.find((x) => x.id === c)!
  expect(card.status).toBe('review')
  expect(card.check).toMatchObject({ ok: true, command: hasOk })
  expect(card.evidence.at(-1)).toMatchObject({ command: hasOk, ok: true })
  expect(card.diff).toContain('ok.txt')
})

test('each passed slice is its own commit, and the next slice builds on it (live run: one commit swallowed three slices)', async () => {
  const h = await setup({ 'C-1': [write('ok.txt'), result()], 'C-2': [write('b.txt'), result()] })
  const [, c2] = h.task('Game', [{ check: hasOk }, { check: hasOk }])
  h.svc.mutate((b) => { b.cards.find((x) => x.id === c2)!.dependsOn = ['C-1'] })
  h.runner.kick()
  await h.idle()
  expect(h.svc.board.cards.map((c) => c.status)).toEqual(['review', 'review'])
  const wt = h.svc.board.tasks[0].worktree
  const log = (await git(wt, ['log', '--format=%s', '--name-only'])).out.split(/\r?\n/).filter(Boolean)
  expect(log.slice(0, 4)).toEqual(['C-2: Game step', 'b.txt', 'C-1: Game step', 'ok.txt'])
})

test('a failing check starts a new worker with the error summary, which then passes it', async () => {
  let n = 0
  const h = await setup({ 'C-1': [(o) => { if (n++ === 1) writeFileSync(join(o.cwd!, 'ok.txt'), 'x') }, result()] })
  h.task('Fixes', [{ check: hasOk }])
  h.runner.kick()
  await h.idle()
  expect(h.calls).toHaveLength(2)
  expect(h.calls[1].options.resume).toBeUndefined() // a new process, not a resume
  expect(h.calls[1].options.sessionId).not.toBe(h.calls[0].options.sessionId)
  expect(h.calls[1].prompt).toContain('the check')
  expect(h.calls[1].prompt).toContain(hasOk)
  const c = h.svc.board.cards[0]
  expect(c).toMatchObject({ status: 'review', check: { ok: true } })
  expect(c.costUsd).toBeCloseTo(0.2)
  expect(c.evidence.map((e) => e.ok)).toEqual([false, true])
})

test('a check that keeps failing gets two more rounds, then Review marked check failed', async () => {
  const h = await setup({})
  h.task('Stubborn', [{ check: node('console.error(\'nope\'); process.exit(1)') }])
  h.runner.kick()
  await h.idle()
  expect(h.calls).toHaveLength(3)
  const c = h.svc.board.cards[0]
  expect(c.status).toBe('review')
  expect(checkFailed(c)).toBe(true)
  expect(c.check!.output).toContain('nope')
})

test('a retry after a red check keeps the owner note of the Send back that started the run', async () => {
  let n = 0
  const h = await setup({ 'C-1': [(o) => { if (n++ === 0) writeFileSync(join(o.cwd!, 'ok.txt'), 'x'); else rmSync(join(o.cwd!, 'ok.txt'), { force: true }) }, result()] })
  h.task('Notes', [{ check: hasOk }])
  h.runner.kick(); await h.idle()
  expect(h.svc.board.cards[0].status).toBe('review')
  h.svc.mutate((b) => { sendBack(b, 'C-1', 'use tabs in C-1') }) // the id lets the fake query find the card
  h.runner.kick(); await h.idle()
  expect(h.calls.length).toBeGreaterThanOrEqual(3)
  expect(h.calls[1].prompt).toContain('use tabs')
  expect(h.calls[2].options.resume).toBeUndefined()
  expect(h.calls[2].prompt).toContain('use tabs') // the retry is built from the run's own prompt, not only the card
  expect(h.calls[2].prompt).toContain('earlier attempt')
  expect(h.calls[2].prompt).toContain('Goal:')
  expect(h.calls[2].prompt.split('## What changed').length).toBe(2) // EXPLAIN_ASK once
})

test('time spent waiting for the owner does not count toward the limit', async () => {
  let t = 0
  const h = await setup({ 'C-1': [async (o) => {
    await o.canUseTool!('Bash', { command: 'echo hi' }, { signal: new AbortController().signal, title: 'Run echo' } as never)
  }, result()] }, { now: () => t, limitMs: 100, ask: () => new Promise((r) => setTimeout(() => { t = 60_000; r({ behavior: 'allow', updatedInput: {} }) }, 300)) })
  h.task('Waits')
  h.runner.kick()
  await h.idle()
  expect(h.interrupts()).toBe(0)
  expect(h.svc.board.cards[0].status).toBe('review')
})

test('past the 20 minute limit a red check is not retried: the card fails with Tempo limite (Precisa de você)', async () => {
  let t = 0
  // the fake clock jumps past the limit while the first worker runs
  const h2 = await setup({ 'C-1': [() => { t = 21 * 60_000 }, result()] }, { now: () => t, limitMs: 20 * 60_000 })
  h2.task('Slow', [{ check: node('process.exit(1)') }])
  h2.runner.kick()
  await h2.idle()
  expect(h2.calls).toHaveLength(1)
  expect(h2.svc.board.cards[0]).toMatchObject({ status: 'failed', reason: TIMEOUT })
})

test('a worker that never ends is stopped at the limit and the card fails with Tempo limite', async () => {
  const h = await setup({ 'C-1': [() => new Promise((r) => setTimeout(r, 300))] }, { limitMs: 50 })
  h.task('Hangs')
  h.runner.kick()
  await h.idle()
  expect(h.interrupts()).toBe(1)
  expect(h.svc.board.cards[0]).toMatchObject({ status: 'failed', reason: expect.stringContaining('Tempo limite') })
})

const counts = (n: number) => node(`console.log('      Tests  ${n} passed (${n})')`)

test('a check whose passed count falls below the base of the room fails, even with exit 0', async () => {
  const h = await setup({})
  const CMD = counts(3)
  h.task('Sneaky', [{ check: CMD }])
  h.svc.mutate((b) => { b.tasks[0].tests = { [CMD]: 5 } })
  h.runner.kick()
  await h.idle()
  const c = h.svc.board.cards[0]
  expect(checkFailed(c)).toBe(true)
  expect(c.check!.output).toContain('3 tests passed, the room had 5')
  expect(h.svc.board.tasks[0].tests[CMD]).toBe(5)
})

test('a check with the same count passes; a higher count raises the base; an unreadable output is not judged', async () => {
  const same = await setup({})
  const CMDS = counts(5)
  same.task('Same', [{ check: CMDS }])
  same.svc.mutate((b) => { b.tasks[0].tests = { [CMDS]: 5 } })
  same.runner.kick()
  await same.idle()
  expect(same.svc.board.cards[0].check).toMatchObject({ ok: true })
  const more = await setup({})
  const CMDM = counts(8)
  more.task('More', [{ check: CMDM }])
  more.svc.mutate((b) => { b.tasks[0].tests = { [CMDM]: 5 } })
  more.runner.kick()
  await more.idle()
  expect(more.svc.board.tasks[0].tests[CMDM]).toBe(8)
  const blind = await setup({})
  const CMDB = node("console.log('fine')")
  blind.task('Blind', [{ check: CMDB }])
  blind.svc.mutate((b) => { b.tasks[0].tests = { [CMDB]: 5 } })
  blind.runner.kick()
  await blind.idle()
  expect(blind.svc.board.cards[0].check).toMatchObject({ ok: true })
})

test('two steps with different check commands keep their own base', async () => {
  const h = await setup({})
  const a = counts(9)
  const b = counts(4)
  h.task('Two', [{ check: a }, { check: b }])
  h.runner.kick()
  await h.idle()
  expect(h.svc.board.cards.map((c) => c.check?.ok)).toEqual([true, true])
  expect(h.svc.board.tasks[0].tests).toEqual({ [a]: 9, [b]: 4 })
})

test('a step without a check goes straight to Review', async () => {
  const h = await setup({})
  h.task('Plain')
  h.runner.kick()
  await h.idle()
  expect(h.svc.board.cards[0]).toMatchObject({ status: 'review', check: null })
})

test('a project with no commit gets one from Urus, says so on the wall and leaves .env out', async () => {
  const h = await setup({}, { init: false })
  writeFileSync(join(h.dir, '.env'), 'SECRET=1\n')
  h.task('Early')
  h.runner.kick()
  await h.idle()
  expect(h.calls).toHaveLength(1)
  expect(h.svc.board.cards[0].status).toBe('review')
  const say = h.svc.board.cards[0].history.find((e) => e.from === 'urus')
  expect(say).toMatchObject({ to: 'you' })
  expect(say!.note).toContain('deixei .env de fora')
  expect((await git(h.dir, ['ls-files'])).out).not.toContain('.env\n')
  expect(speakerName('urus')).toBe('urus')
})

test('a folder inside another repository is never git-inited: the card fails with the reason', async () => {
  const outer = mkdtempSync(join(tmpdir(), 'urus-outer-'))
  await git(outer, ['init'])
  const h = await setup({}, { init: false, dir: join(outer, 'sub') })
  h.task('Nested')
  h.runner.kick()
  await h.idle()
  expect(h.calls).toHaveLength(0)
  expect(h.svc.board.cards[0]).toMatchObject({ status: 'failed', reason: NO_COMMIT })
  expect(existsSync(join(h.dir, '.git'))).toBe(false)
})

test('two rooms starting together make one commit', async () => {
  const h = await setup({}, { init: false, parallel: 2 })
  h.task('One')
  h.task('Two')
  h.runner.kick()
  await h.idle()
  expect((await git(h.dir, ['rev-list', '--count', 'HEAD'])).out.trim()).toBe('1')
  expect(h.svc.board.cards.flatMap((c) => c.history).filter((e) => e.from === 'urus')).toHaveLength(1)
})

test('the second Send back starts a fresh worker with the brief and both reasons; the first resumes', async () => {
  const h = await setup({})
  h.task('Twice')
  h.runner.kick(); await h.idle()
  h.svc.mutate((b) => { sendBack(b, 'C-1', 'use tabs') })
  h.runner.kick(); await h.idle()
  expect(h.calls[1].options.resume).toBe(h.calls[0].options.sessionId)
  h.svc.mutate((b) => { sendBack(b, 'C-1', 'and rename it') })
  h.runner.kick(); await h.idle()
  const third = h.calls[2]
  expect(third.options.resume).toBeUndefined()
  expect(third.options.sessionId).not.toBe(h.calls[0].options.sessionId)
  expect(third.prompt).toContain('brief of Twice')
  expect(third.prompt).toContain('1. use tabs')
  expect(third.prompt).toContain('2. and rename it')
  expect(h.sessions.get('C-1')).toBe(third.options.sessionId)
})

test('parallel tasks: 1 runs one at a time, 2 runs two at once; steps of one task never overlap', async () => {
  const short: Step[] = [async () => { await new Promise((r) => setTimeout(r, 100)) }, result()]
  const one = await setup({ 'C-1': short, 'C-2': short }, { parallel: 1 })
  one.task('A'); one.task('B')
  one.runner.kick(); await one.idle()
  expect(one.maxLive()).toBe(1)
  let inside = 0 // each worker waits (up to 8 s) until another one is inside too
  const slow: Step[] = [async () => { inside++; for (let i = 0; i < 800 && inside < 2; i++) await new Promise((r) => setTimeout(r, 10)) }, result()]
  const two = await setup({ 'C-1': slow, 'C-2': slow, 'C-3': slow }, { parallel: 2 })
  two.task('A'); two.task('B', [{}, {}])
  two.runner.kick(); await two.idle()
  expect(two.maxLive()).toBe(2)
  expect(two.svc.board.cards.every((c) => c.status === 'review')).toBe(true)
  expect(two.svc.board.tasks.map((t) => t.worktree).every(Boolean)).toBe(true)
})

test('accept step commits on the task branch; accept task merges --no-ff, removes the worktree and branch', async () => {
  const h = await setup({ 'C-1': [write('b.txt', 'new\n'), result()], 'C-2': [write('c.txt', 'more\n'), result()] })
  const base = await h.g.branch()
  h.task('Two steps', [{}, {}])
  h.runner.kick(); await h.idle()
  await expect(h.life.acceptTask('T-1')).rejects.toThrow(/precisa ser aceita/)
  await h.life.acceptStep('C-1')
  await h.life.acceptStep('C-2')
  const wt = h.svc.board.tasks[0].worktree
  expect((await git(wt, ['log', '--format=%s', '-3'])).out.trim().split('\n')).toEqual(['C-2: Two steps step', 'C-1: Two steps step', 'Initial commit'])
  expect(existsSync(join(h.dir, 'b.txt'))).toBe(false) // not merged yet
  expect(await h.life.acceptTask('T-1')).toEqual({ kind: 'merged' })
  expect(readFileSync(join(h.dir, 'c.txt'), 'utf8')).toBe('more\n')
  expect(await h.g.branch()).toBe(base)
  expect((await git(h.dir, ['log', '--merges', '--format=%s'])).out.trim()).toMatch(/Merge urus\/T-1/)
  expect(existsSync(wt)).toBe(false)
  expect((await git(h.dir, ['branch', '--list', 'urus/*'])).out.trim()).toBe('')
  expect(h.svc.board.tasks[0]).toMatchObject({ state: 'merged', worktree: '', branch: '' })
})

test('a merge conflict puts the task in Needs you; abort clears it; resolving by hand and accepting again finishes', async () => {
  const h = await setup({ 'C-1': [write('a.txt', 'theirs\n'), result()] })
  h.task('Clash')
  h.runner.kick(); await h.idle()
  await h.life.acceptStep('C-1')
  writeFileSync(join(h.dir, 'a.txt'), 'mine\n')
  await git(h.dir, ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-am', 'mine'])
  const r = await h.life.acceptTask('T-1')
  expect(r).toEqual({ kind: 'conflict', files: ['a.txt'] })
  expect(h.svc.board.tasks[0].conflict).toMatch(/a\.txt/)
  await h.life.abortMerge('T-1')
  expect(h.svc.board.tasks[0].conflict).toBe('')
  expect(readFileSync(join(h.dir, 'a.txt'), 'utf8')).toBe('mine\n')
  await h.life.acceptTask('T-1') // conflict again
  writeFileSync(join(h.dir, 'a.txt'), 'both\n')
  await git(h.dir, ['add', 'a.txt'])
  await git(h.dir, ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--no-edit'])
  expect(await h.life.acceptTask('T-1')).toEqual({ kind: 'merged' })
  expect(h.svc.board.tasks[0]).toMatchObject({ state: 'merged', conflict: '' })
})

test('discard removes the worktree, the branch and the task, never the project node_modules; a running task cannot be discarded', async () => {
  let release!: () => void
  const held = new Promise<void>((r) => { release = r })
  const h = await setup({ 'C-1': [async () => { await held }, result()] })
  const nm = join(h.dir, 'node_modules')
  const { mkdirSync } = await import('node:fs')
  mkdirSync(nm); writeFileSync(join(nm, 'k'), '1')
  h.task('Doomed')
  h.runner.kick()
  for (let i = 0; i < 600 && h.svc.board.cards[0].status !== 'doing' ; i++) await new Promise((r) => setTimeout(r, 10))
  await new Promise((r) => setTimeout(r, 1500)) // the worktree is made, the worker waits
  expect(h.svc.board.cards[0].status).toBe('doing')
  await expect(h.life.discardTask('T-1')).rejects.toThrow(/em andamento/)
  release()
  await h.idle()
  const wt = h.svc.board.tasks[0].worktree
  expect(existsSync(wt)).toBe(true)
  await h.life.discardTask('T-1')
  expect(existsSync(wt)).toBe(false)
  expect(h.svc.board.tasks).toHaveLength(0)
  expect(existsSync(join(nm, 'k'))).toBe(true)
  expect((await git(h.dir, ['branch', '--list', 'urus/*'])).out.trim()).toBe('')
})

test('a Run pressed while a halted loop is still waiting for its workers is not lost', async () => {
  let release!: () => void
  const gate = new Promise<void>((r) => { release = r })
  const h = await setup({ 'C-1': [async () => { await gate }, result()], 'C-2': [result()] }, { parallel: 1 })
  h.task('slow', [{}])
  h.runner.kick()
  await new Promise((r) => setTimeout(r, 1500))
  h.runner.halt() // the loop now waits for the worker
  h.task('later', [{}])
  h.runner.kick() // pressed inside that window
  release()
  await h.idle()
  expect(h.svc.board.cards.find((c) => c.id === 'C-2')?.status).toBe('review')
})
