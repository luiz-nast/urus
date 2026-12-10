import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import {
  accept, addCard, applyEvent, approve, buildStrip, canMove, discardPlan, emptyBoard, evidenceBadge, messageEvents, moveCard, needsCount, nextCard, newTrack, parseBoard,
  recover, resultEvents, retry, sendBack, STATUSES, type Board,
} from '../src/shared/board'
import { BoardService, boardFile } from '../src/main/board/service'
import { createTask, startNow } from '../src/shared/tasks'

const two = (): Board => {
  const b = emptyBoard()
  addCard(b, { title: 'A', goal: 'a' }, 'orchestrator')
  addCard(b, { title: 'B', goal: 'b' }, 'orchestrator')
  return b
}
const sdk = (m: unknown) => m as SDKMessage

describe('transitions', () => {
  test('only the listed moves are allowed', () => {
    const b = two()
    expect(() => moveCard(b, 'C-1', 'done')).toThrow(/Caixa de entrada/)
    expect(() => moveCard(b, 'C-1', 'doing')).toThrow()
    expect(canMove('review', 'done')).toBe(true)
    expect(canMove('done', 'doing')).toBe(false)
    for (const s of STATUSES) expect(canMove(s, s)).toBe(false)
  })

  test('approve moves chosen proposed cards to Ready; the rest stay in the Inbox as ideas', () => {
    const b = two()
    expect(b.cards.every((c) => c.proposed)).toBe(true)
    expect(approve(b, ['C-1'])).toBe(1)
    expect(b.cards.map((c) => [c.status, c.proposed])).toEqual([['ready', false], ['inbox', false]])
    expect(() => approve(b, ['C-1'])).toThrow(/já está/)
  })

  test('discarding a plan removes only proposed cards', () => {
    const b = two()
    approve(b, ['C-1'])
    addCard(b, { title: 'C', goal: 'c' }, 'orchestrator')
    expect(discardPlan(b)).toBe(1)
    expect(b.cards.map((c) => c.id)).toEqual(['C-1', 'C-2'])
  })

  test('review -> accept is Done; send back needs a note and returns to Doing with it', () => {
    const b = two()
    approve(b, ['C-1', 'C-2'])
    for (const id of ['C-1', 'C-2']) { applyEvent(b, id, { t: 'start' }); applyEvent(b, id, { t: 'review', evidence: [], summary: 'x' }) }
    expect(() => sendBack(b, 'C-2', '  ')).toThrow(/o que mudar/)
    accept(b, 'C-1')
    sendBack(b, 'C-2', 'Use tabs')
    expect(b.cards[0].status).toBe('done')
    expect(b.cards[1]).toMatchObject({ status: 'doing', sendBack: 'Use tabs' })
    expect(b.cards[1].notes).toEqual(['Você: Use tabs'])
  })

  test('a resumed run with no new evidence keeps the earlier proof, and cost is rounded', () => {
    const b = two()
    approve(b, ['C-1'])
    applyEvent(b, 'C-1', { t: 'start' })
    applyEvent(b, 'C-1', { t: 'review', evidence: [{ command: 'npm test', output: 'ok', ok: true, at: 1 }], summary: 'x' })
    sendBack(b, 'C-1', 'again')
    applyEvent(b, 'C-1', { t: 'cost', usd: 0.1 + 0.31 })
    applyEvent(b, 'C-1', { t: 'review', evidence: [], summary: 'y' })
    expect(b.cards[0].evidence).toHaveLength(1)
    expect(b.cards[0].costUsd).toBe(0.41)
  })

  test('failed -> retry puts the card back in Ready', () => {
    const b = two()
    approve(b, ['C-1'])
    applyEvent(b, 'C-1', { t: 'start' })
    applyEvent(b, 'C-1', { t: 'fail', reason: 'Boom' })
    expect(b.cards[0]).toMatchObject({ status: 'failed', reason: 'Boom' })
    retry(b, 'C-1')
    expect(b.cards[0]).toMatchObject({ status: 'ready', reason: '' })
  })
})

describe('events to card state', () => {
  test('start, one-liners, files, ask and answer, cost, review', () => {
    const b = two()
    approve(b, ['C-1'])
    applyEvent(b, 'C-1', { t: 'start' }, 100)
    expect(b.cards[0]).toMatchObject({ status: 'doing', started: 100 })
    applyEvent(b, 'C-1', { t: 'now', text: 'Edited a.ts' })
    applyEvent(b, 'C-1', { t: 'file', path: 'a.ts' })
    applyEvent(b, 'C-1', { t: 'file', path: 'a.ts' })
    expect(b.cards[0]).toMatchObject({ now: 'Edited a.ts', files: ['a.ts'] })
    applyEvent(b, 'C-1', { t: 'ask', title: 'Run npm test' })
    expect(b.cards[0].status).toBe('needs')
    applyEvent(b, 'C-1', { t: 'now', text: 'ignored while waiting' })
    expect(b.cards[0].now).toBe('Run npm test')
    applyEvent(b, 'C-1', { t: 'answered', ok: true })
    expect(b.cards[0].status).toBe('doing')
    applyEvent(b, 'C-1', { t: 'cost', usd: 0.12 })
    applyEvent(b, 'C-1', { t: 'review', evidence: [{ command: 'npm test', output: 'ok', ok: true, at: 1 }], summary: 'done' })
    expect(b.cards[0]).toMatchObject({ status: 'review', costUsd: 0.12, summary: 'done', started: 0 })
    expect(evidenceBadge(b.cards[0])).toBe('tests')
  })

  test('a failure from Doing or Needs you is Failed with the reason; elsewhere it is ignored', () => {
    const b = two()
    approve(b, ['C-1'])
    applyEvent(b, 'C-1', { t: 'fail', reason: 'x' })
    expect(b.cards[0].status).toBe('ready')
    applyEvent(b, 'C-1', { t: 'start' })
    applyEvent(b, 'C-1', { t: 'ask', title: 't' })
    applyEvent(b, 'C-1', { t: 'fail', reason: 'Stopped' })
    expect(b.cards[0]).toMatchObject({ status: 'failed', reason: 'Stopped' })
  })

  test('recover resumes a card that was running once, then fails it if it happens again', () => {
    const b = two()
    approve(b, ['C-1', 'C-2'])
    applyEvent(b, 'C-1', { t: 'start' })
    expect(recover(b)).toBe(1)
    expect(b.cards.map((c) => c.status)).toEqual(['ready', 'ready'])
    expect(b.cards[0]).toMatchObject({ now: '', started: 0 })
    expect(b.cards[0].history.at(-1)?.note).toBe('Retomada depois de reiniciar')
    applyEvent(b, 'C-1', { t: 'start' })
    expect(recover(b)).toBe(1)
    expect(b.cards[0].status).toBe('failed')
  })

  test('messages: tool use becomes a one-liner, Bash output becomes evidence, result decides', () => {
    const t = newTrack()
    const ev = messageEvents(sdk({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'b1', name: 'Bash', input: { command: 'npm test' } }] } }), t, 'C:/p')
    expect(ev).toEqual([{ t: 'now', text: 'Ran npm test' }])
    messageEvents(sdk({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'b1', content: '3 passed' }] } }), t, 'C:/p')
    expect(t.evidence).toMatchObject([{ command: 'npm test', output: '3 passed', ok: true }])
    expect(messageEvents(sdk({ type: 'system', subtype: 'task_progress', summary: 'Writing the parser' }), t, '')).toEqual([{ t: 'now', text: 'Writing the parser' }])
    const ok = resultEvents(sdk({ type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.3, result: 'All done' }), t, { stopped: false, cap: 2 })
    expect(ok.map((e) => e.t)).toEqual(['cost', 'review'])
    const budget = resultEvents(sdk({ type: 'result', subtype: 'error_max_budget_usd', total_cost_usd: 2.1 }), t, { stopped: false, cap: 2 })
    expect(budget[1]).toEqual({ t: 'fail', reason: 'O orçamento desta fatia ($2) acabou.' })
    expect(resultEvents(sdk({ type: 'result', subtype: 'success', total_cost_usd: 0 }), t, { stopped: true, cap: 2 })[1]).toEqual({ t: 'fail', reason: 'Parado por você.' })
  })

  test('a failed command makes the evidence badge say so', () => {
    expect(evidenceBadge({ evidence: [] })).toBe('none')
    expect(evidenceBadge({ evidence: [{ command: 'ls', output: '', ok: true, at: 0 }] })).toBe('proof')
    expect(evidenceBadge({ evidence: [{ command: 'npm test', output: '', ok: false, at: 0 }] })).toBe('fail')
  })

  test('Tests passed needs a test run and every test run ok; other commands do not decide it', () => {
    const e = (command: string, ok: boolean) => ({ command, output: '', ok, at: 0 })
    expect(evidenceBadge({ evidence: [e('npm test', false), e('npm run build', true)] })).toBe('fail') // last command ok, tests failed
    expect(evidenceBadge({ evidence: [e('npx vitest run', true), e('grep x y', false)] })).toBe('tests')
    expect(evidenceBadge({ evidence: [e('npm run build', true)] })).toBe('proof')
    expect(evidenceBadge({ evidence: [e('npm run typecheck', false)] })).toBe('proof')
    expect(evidenceBadge({ evidence: [e('go test ./...', true), e('pytest -q', false)] })).toBe('fail')
  })

  test('a second ask while one waits stays in Needs you until the last is answered; the order matches nextCard', () => {
    const b = emptyBoard()
    addCard(b, { title: 'a', goal: 'a' }, 'orchestrator'); approve(b, ['C-1'])
    applyEvent(b, 'C-1', { t: 'start' })
    applyEvent(b, 'C-1', { t: 'ask', title: 'Run a' })
    applyEvent(b, 'C-1', { t: 'ask', title: 'Run b' })
    applyEvent(b, 'C-1', { t: 'answered', ok: true, left: 1 })
    expect(b.cards[0]).toMatchObject({ status: 'needs', now: 'Run b' })
    applyEvent(b, 'C-1', { t: 'answered', ok: true, left: 0 })
    expect(b.cards[0].status).toBe('doing')
    expect(b.cards[0].history.filter((h) => h.status === 'needs').map((h) => h.note)).toEqual(['Run a', 'Run b'])
    addCard(b, { title: 'c', goal: 'c' }, 'orchestrator'); approve(b, ['C-2'])
    expect(nextCard(b.cards)?.id).toBe('C-2')
  })
})

describe('recados (say)', () => {
  test('say, review and findings leave recados in the history, and they survive a save', () => {
    const b = emptyBoard()
    addCard(b, { title: 'a', goal: 'a' }, 'orchestrator'); approve(b, ['C-1'])
    applyEvent(b, 'C-1', { t: 'start' })
    applyEvent(b, 'C-1', { t: 'say', from: 'brain', to: 'builder', text: 'Fatia 1: a.' })
    applyEvent(b, 'C-1', { t: 'review', evidence: [], summary: 'Mudei a busca.\nDetalhe.' })
    applyEvent(b, 'C-1', { t: 'findings', findings: [{ file: 'x.ts', line: 1, summary: 'Falta teste', severity: 'medium' }], usd: 0 })
    applyEvent(b, 'C-1', { t: 'findings', findings: [], usd: 0 })
    const says = b.cards[0].history.filter((h) => h.from).map((h) => `${h.from}>${h.to}: ${h.note}`)
    expect(says).toEqual(['brain>builder: Fatia 1: a.', 'builder>you: Terminei: Mudei a busca.', 'reviewer>builder: Um ponto: Falta teste', 'reviewer>builder: Li a diff. Nada a apontar.'])
    const r = parseBoard(JSON.stringify(b))
    expect(r.ok && r.board.cards[0].history.filter((h) => h.from).length).toBe(4)
  })
})

describe('schema check and strip', () => {
  test('parseBoard drops the names of the team from the lenses', () => {
    const b = emptyBoard()
    createTask(b, { title: 'Q', brief: 'q', mode: 'plan' }).lenses = ['design', 'brain', 'reviewer', 'you']
    const r = parseBoard(JSON.stringify(b))
    expect(r.ok && r.board.tasks[0].lenses).toEqual(['design'])
  })
  test('parseBoard: an interview room saved before the cap went away keeps asking; a quick one does not', () => {
    const b = emptyBoard()
    const a = createTask(b, { title: 'A', brief: 'a', mode: 'interview' }); a.deep = false
    const q = createTask(b, { title: 'Q', brief: 'q', mode: 'quick' })
    const old = JSON.parse(JSON.stringify(b)) // an old file has no "triage" key at all
    for (const t of old.tasks) delete t.triage
    const r = parseBoard(JSON.stringify(old))
    expect(r.ok && r.board.tasks.map((t) => t.deep)).toEqual([true, false])
    void q
  })
  test('parseBoard: a room stopped with "Faz assim mesmo" stays stopped after a reload', () => {
    const b = emptyBoard()
    createTask(b, { title: 'A', brief: 'a', mode: 'interview' })
    startNow(b, 'T-1')
    const r = parseBoard(JSON.stringify(b))
    expect(r.ok && r.board.tasks[0].deep).toBe(false)
  })
  test('parseBoard accepts what it wrote and refuses anything else', () => {
    const b = two()
    const r = parseBoard(JSON.stringify(b))
    expect(r.ok && r.board.cards.length).toBe(2)
    expect(parseBoard('{nope').ok).toBe(false)
    expect(parseBoard('{"v":2,"cards":[]}').ok).toBe(false)
    expect(parseBoard(JSON.stringify({ v: 1, cards: [{ id: 'x', title: 't', status: 'inbox' }] })).ok).toBe(false)
    expect(parseBoard(JSON.stringify({ v: 1, cards: [{ id: 'C-1', title: 't', status: 'flying' }] })).ok).toBe(false)
  })

  test('a branch or work folder in the file that Urus would not have made is dropped', () => {
    const task = { id: 'T-1', title: 't', branch: 'develop', worktree: 'C:/Users/x/Documents', base: 'main' }
    const r = parseBoard(JSON.stringify({ v: 2, tasks: [task], cards: [] }))
    if (!r.ok) throw new Error(r.message)
    expect(r.board.tasks[0]).toMatchObject({ branch: '', worktree: '', base: 'main' })
  })

  test('a work folder Urus made survives a restart, with Windows backslashes too (live run: the room tried to make it again)', () => {
    for (const worktree of ['C:\\Users\\x\\projects\\.urus\\worktrees\\app\\T-1', 'C:/Users/x/projects/.urus/worktrees/app/T-1']) {
      const r = parseBoard(JSON.stringify({ v: 2, tasks: [{ id: 'T-1', title: 't', branch: 'urus/T-1', worktree, base: 'main' }], cards: [] }))
      if (!r.ok) throw new Error(r.message)
      expect(r.board.tasks[0]).toMatchObject({ branch: 'urus/T-1', worktree })
    }
  })

  test('needsCount counts asks, waiting cards without an ask, the plan and proposed molds', () => {
    const b = two()
    expect(needsCount(b, [])).toBe(1) // the plan
    expect(needsCount(b, [], [b.cards.find((c) => c.proposed)!.taskId ?? ''])).toBe(0) // its chef is still writing it
    approve(b, ['C-1', 'C-2'])
    applyEvent(b, 'C-1', { t: 'start' })
    applyEvent(b, 'C-1', { t: 'ask', title: 'Bash' })
    expect(needsCount(b, [])).toBe(1)
    expect(needsCount(b, [{ id: 'ask1', sessionId: 'card:C-1', cardId: 'C-1', tool: 'Bash', title: 'x', detail: '', at: 0 }, { id: 'ask2', sessionId: 's', cardId: null, tool: 'Bash', title: 'y', detail: '', at: 0 }])).toBe(2)
    b.molds.push({ name: 'm', description: 'd', tools: [], model: 'haiku', prompt: 'p', at: 0 })
    expect(needsCount(b, [])).toBe(2)
  })

  test('buildStrip aggregates needs and doing across projects, with live asks', () => {
    const a = two()
    approve(a, ['C-1'])
    applyEvent(a, 'C-1', { t: 'start' })
    applyEvent(a, 'C-1', { t: 'cost', usd: 0.5 })
    const c = two()
    approve(c, ['C-1', 'C-2'])
    applyEvent(c, 'C-2', { t: 'start' })
    applyEvent(c, 'C-2', { t: 'ask', title: 'Bash' })
    const s = buildStrip([
      { slug: 'one', name: 'One', board: a, asks: [] },
      { slug: 'two', name: 'Two', board: c, asks: [{ id: 'ask7', sessionId: 'card:C-2', cardId: 'C-2', tool: 'Bash', title: 'Run npm test', detail: '', at: 1 }] },
      { slug: 'three', name: 'Three', board: null, asks: [{ id: 'ask8', sessionId: 'chat', cardId: null, tool: 'Write', title: 'Write a file', detail: '', at: 1 }] },
    ])
    expect(s.working.map((r) => [r.slug, r.card, r.cost])).toEqual([['one', 'C-1', 0.5]])
    expect(s.needs.filter((r) => r.slug === 'two').map((r) => [r.kind, r.askId])).toEqual([['permission', 'ask7']])
    expect(s.needs.find((r) => r.slug === 'one')).toBeUndefined() // an approved plan no longer waits
    expect(s.needs.find((r) => r.slug === 'three')).toMatchObject({ kind: 'chat', askId: 'ask8' })
  })
})

describe('BoardService file', () => {
  const dir = () => mkdtempSync(join(tmpdir(), 'urus-board-'))

  test('writes atomically and reloads; running cards are recovered on load', () => {
    const d = dir()
    const s = new BoardService(d)
    s.mutate((b) => { addCard(b, { title: 'A', goal: 'g' }, 'human'); approve(b, ['C-1']) })
    s.event('C-1', { t: 'start' })
    const again = new BoardService(d)
    expect(again.board.cards[0]).toMatchObject({ id: 'C-1', status: 'ready' })
    expect(JSON.parse(readFileSync(boardFile(d), 'utf8')).cards[0].status).toBe('ready')
  })

  test('a damaged file is reported and never overwritten', () => {
    const d = dir()
    mkdirSync(join(d, '.urus'))
    writeFileSync(boardFile(d), '{ "v": 1, "cards": [ oops')
    const s = new BoardService(d)
    expect(s.corrupt).toMatch(/not valid JSON/)
    expect(() => s.mutate((b) => { addCard(b, { title: 'x', goal: 'y' }, 'human') })).toThrow(/não vai escrever por cima/)
    expect(readFileSync(boardFile(d), 'utf8')).toBe('{ "v": 1, "cards": [ oops')
  })

  test('a failing mutation changes nothing', () => {
    const s = new BoardService(dir())
    s.mutate((b) => { addCard(b, { title: 'A', goal: 'g' }, 'human') })
    expect(() => s.mutate((b) => { addCard(b, { title: 'B', goal: 'g' }, 'human'); moveCard(b, 'C-1', 'done') })).toThrow()
    expect(s.board.cards).toHaveLength(1)
  })
})
