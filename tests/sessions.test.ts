import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { BoardService } from '../src/main/board/service'
import { buildSnap } from '../src/main/board/snap'
import { boardTools } from '../src/main/board/tools'
import { addCard, applyEvent, emptyBoard, type Board } from '../src/shared/board'
import type { Item } from '../src/shared/chat'
import { isBrainOpening, brainOpening, briefFromChat, buildDesks, buildViews, checkState, claudeMdView, findingLines, needVerb, roomState, spentToday, verdictOf, workLabel } from '../src/shared/sessions'
import { buildAndar, nextText, readyText, seatsOf } from '../src/shared/andar'
import { buildMesa, buildRoom, msgOf, statFiles } from '../src/shared/room'
import { roomHTML } from '../src/renderer/sessions/room'
import { buildNeeds, createTask, markConflict, setAsk, setSession, startNow, taskOfSession } from '../src/shared/tasks'

const money = (n: number) => `$${n.toFixed(2)}`
const views = (b: Board) => buildViews(b, [], { worktreeReady: () => false })
const planOf = (b: Board, n: number, check = 'npm test') => {
  const t = createTask(b, { title: 'Dark mode', brief: 'add it', mode: 'plan' })
  for (let i = 0; i < n; i++) addCard(b, { title: `S${i + 1}`, goal: 'g', taskId: t.id, check: i < n - 1 || check ? check : undefined }, 'orchestrator')
  return t
}

describe('task views', () => {
  test('a plan that waits shows its proposed steps, the estimate and the plan need', () => {
    const b = emptyBoard()
    const t = planOf(b, 3)
    const v = views(b)
    expect(v.views[t.id]).toMatchObject({ stage: 'shaping', estimate: 0.45, progress: { done: 0, total: 0 }, since: expect.any(Number) })
    expect(v.views[t.id].steps).toHaveLength(3)
    expect(v.needs.map((n) => n.kind)).toEqual(['plan'])
  })
  test('check state: none, pending, running, passed, failed', () => {
    const base = { status: 'doing' as const, now: '' }
    expect(checkState({ ...base, check: null })).toBe('none')
    expect(checkState({ ...base, check: { command: 'x', output: '', ok: null, at: 0 } })).toBe('pending')
    expect(checkState({ status: 'doing', now: 'Running check: npm test', check: { command: 'x', output: '', ok: null, at: 0 } })).toBe('running')
    expect(checkState({ ...base, check: { command: 'x', output: '', ok: true, at: 0 } })).toBe('passed')
    expect(checkState({ ...base, check: { command: 'x', output: '', ok: false, at: 0 } })).toBe('failed')
  })
  test('rollup: two of three steps proven reads partial, a failure beats everything', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'T', brief: 'b', mode: 'quick', check: 'npm test' })
    addCard(b, { title: 'B', goal: 'g', taskId: t.id, check: 'npm test' }, 'human')
    addCard(b, { title: 'C', goal: 'g', taskId: t.id }, 'human')
    for (const c of b.cards) { c.status = 'ready'; if (c.check) c.check.ok = true }
    expect(views(b).views[t.id].check).toBe('partial')
    expect(views(b).views[t.id].checks).toMatchObject({ steps: 3, withCheck: 2, passed: 2 })
    b.cards[0].check!.ok = false
    expect(views(b).views[t.id].check).toBe('failed')
  })
  test('the live one-liner and the agent come from the step that works; a worktree counts only when ready', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'T', brief: 'b', mode: 'quick' })
    b.cards[0].agent = 'builder'
    applyEvent(b, 'C-1', { t: 'start' })
    applyEvent(b, 'C-1', { t: 'now', text: 'Editing src/a.ts' })
    t.worktree = 'x/T-1'
    const v = buildViews(b, [], { worktreeReady: () => true }).views[t.id]
    expect(v).toMatchObject({ stage: 'running', running: true, now: 'Editing src/a.ts', agent: 'builder', worktreeReady: true })
  })
  test('a merge conflict puts the task in Needs you and keeps its files', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'T', brief: 'b', mode: 'quick' })
    for (const c of b.cards) { applyEvent(b, c.id, { t: 'start' }); applyEvent(b, c.id, { t: 'review', evidence: [], summary: '' }); c.status = 'done' }
    markConflict(b, t.id, 'stopped', 5, ['a.ts', 'b.ts'])
    expect(views(b).views[t.id]).toMatchObject({ stage: 'needs', group: 'review' })
    expect(t.conflictFiles).toEqual(['a.ts', 'b.ts'])
  })
})

describe('verdict', () => {
  const step = (o: Partial<{ check: { command: string; output: string; ok: boolean | null; at: number } | null; findings: { file: string; line: number; summary: string; severity: 'high' | 'medium' | 'low' }[] }>) => ({ status: 'review' as const, check: { command: 'npm test', output: '', ok: true, at: 0 }, findings: [], ...o })
  test('everything passed: Accept is the primary', () => {
    expect(verdictOf([step({})])).toMatchObject({ line: 'Todos os checks passaram', primary: 'accept' })
  })
  test('an open important finding makes Send back the primary; a low one does not', () => {
    const f = (severity: 'high' | 'medium' | 'low') => ({ file: 'a', line: 1, summary: 's', severity })
    expect(verdictOf([step({ findings: [f('medium')] })])).toMatchObject({ open: 1, primary: 'sendback', line: '1 achado aberto' })
    expect(verdictOf([step({ findings: [f('low')] })])).toMatchObject({ open: 0, primary: 'accept' })
  })
  test('a step without a check is said out loud and does not change the primary', () => {
    expect(verdictOf([step({}), step({ check: null })])).toMatchObject({ noCheck: 1, primary: 'accept', line: '1 fatia sem check' })
  })
  test('a failed check wins', () => {
    expect(verdictOf([step({ check: { command: 'x', output: '', ok: false, at: 0 } })])).toMatchObject({ failed: 1, primary: 'sendback', line: '1 check falhou' })
  })
})

describe('floor', () => {
  test('brain waits for a plan, builders follow the running steps, idle desks fill the parallel slots', () => {
    const b = emptyBoard()
    planOf(b, 2)
    const q = createTask(b, { title: 'Q', brief: 'q', mode: 'quick' })
    applyEvent(b, b.cards.find((c) => c.taskId === q.id)!.id, { t: 'start' })
    const needs = views(b).needs
    const d = buildDesks(b, needs, { parallel: 2, brainWorking: '', reviewing: [], askWorking: false })
    expect(d.map((x) => [x.key, x.state])).toEqual([['brain', 'waiting'], ['builder0', 'working'], ['builder1', 'idle']]) // no reading desk and no plantão while they do nothing
    expect(d[0].line).toBe('Espera você: um plano')
    expect(d[1].name).toBe('dev')
    expect(d[2].name).toBe('dev 2')
  })
  test('a reviewer at work and the brain writing a plan', () => {
    const d = buildDesks({ tasks: [], cards: [] }, [], { parallel: 1, brainWorking: 'T-3', reviewing: ['T-7'], askWorking: true })
    expect(d.map((x) => x.state)).toEqual(['working', 'idle', 'working', 'working'])
    expect(d[2].taskId).toBe('T-7')
  })
})

describe('spend', () => {
  test('spent today counts cards touched since local midnight', () => {
    const b = emptyBoard()
    createTask(b, { title: 'a', brief: 'a', mode: 'quick' })
    createTask(b, { title: 'b', brief: 'b', mode: 'quick' })
    const now = new Date(2026, 11, 4, 15).getTime()
    b.cards[0].costUsd = 0.4; b.cards[0].updated = now - 3600_000
    b.cards[1].costUsd = 9; b.cards[1].updated = now - 3 * 86400_000
    expect(spentToday(b, now)).toBeCloseTo(0.4)
    expect(spentToday(b, now, 0.11)).toBeCloseTo(0.51) // chats add to it
  })
})

describe('CLAUDE.md view', () => {
  const md = '# Atlas\n\nRules.\n\n## Learned in Urus\n\n- Keep routes thin\n- Run lint first\n\n## Other\n\n- not learned\n'
  test('marks the learned items, links them to their task and says where the next one lands', () => {
    const v = claudeMdView(md, [{ id: 'T-4', learned: ['Run lint first'] }])
    expect(v.lines.filter((l) => l.learned).map((l) => [l.n, l.taskId])).toEqual([[7, ''], [8, 'T-4']])
    expect(v.landsAt).toBe(9)
    expect(v.lines.find((l) => l.text === '- not learned')?.learned).toBe(false)
  })
  test('no file, and a file without the section', () => {
    expect(claudeMdView(null, [])).toMatchObject({ exists: false, lines: [], landsAt: 1 })
    expect(claudeMdView('# A\n', []).landsAt).toBe(5)
  })
})

describe('Ask to task', () => {
  const items: Item[] = [
    { k: 'user', id: 'u1', text: 'Where do we keep sessions?' },
    { k: 'tool', id: 't1', name: 'Read', summary: 'Read src/auth/session.ts', detail: '', status: 'ok', out: '' },
    { k: 'tool', id: 't2', name: 'Read', summary: 'Read src/auth/session.ts', detail: '', status: 'ok', out: '' },
    { k: 'text', id: 'a1', text: 'In memory, in a Map.', streaming: false },
  ]
  test('title from the first question, brief from the chat, files once', () => {
    const r = briefFromChat(items)
    expect(r.title).toBe('Where do we keep sessions')
    expect(r.files).toEqual(['src/auth/session.ts'])
    expect(r.brief).toContain('In memory, in a Map.')
    expect(r.asked).toBe(1)
  })
  test('an empty chat gives an empty brief', () => {
    expect(briefFromChat([])).toEqual({ title: '', brief: '', files: [], asked: 0 })
  })
})

describe('send back and the brain', () => {
  test('ticked findings become lines for the worker, bad indexes are ignored', () => {
    const fs = [{ file: 'a.ts', line: 3, summary: 'x', severity: 'high' as const }, { file: 'b.ts', line: 0, summary: 'y', severity: 'low' as const }]
    expect(findingLines(fs, [1, 0, 0, 9, -1])).toBe('- b.ts y\n- a.ts:3 x')
    expect(findingLines(fs, [])).toBe('')
  })
  test('the opening names the task; an interview tells the brain to ask with task_ask', () => {
    const t = { id: 'T-5', title: 'Cache rates', brief: 'for an hour', mode: 'plan' as const }
    expect(brainOpening(t)).toContain('Task T-5: Cache rates')
    expect(brainOpening(t)).toContain('card_create')
    expect(isBrainOpening(brainOpening(t))).toBe(true)
    expect(isBrainOpening('Task T-5: how are you')).toBe(false)
    const iv = brainOpening({ ...t, mode: 'interview' })
    expect(iv).toContain('task_ask')
    expect(iv).toContain('recommended')
    expect(iv).toContain('assumptions')
    expect(iv).toContain('at most 3 questions')
    expect(iv).not.toContain('as many questions')
  })
})

describe('brain thread of a task', () => {
  const setup = () => {
    const svc = new BoardService(mkdtempSync(join(tmpdir(), 'urus-brain-')))
    const t = svc.mutate((b) => createTask(b, { title: 'T', brief: 'b', mode: 'plan' }))
    svc.mutate((b) => { setSession(b, t.id, 'sess-1') })
    return { svc, t, tools: boardTools(svc, { moldExists: () => false, taskFor: () => taskOfSession(svc.board, 'sess-1')?.id }) }
  }
  test('card_create from the linked thread attaches the card to its task', () => {
    const { svc, t, tools } = setup()
    expect(tools.card_create({ title: 'Step', goal: 'g' }).isError).toBeUndefined()
    expect(svc.board.cards[0]).toMatchObject({ taskId: t.id, proposed: true })
    expect(svc.board.tasks).toHaveLength(1) // no "Trabalho anterior" task was made
  })
  test('task_ask stores the question; bad options are refused; a thread without a task cannot ask', () => {
    const { svc, t, tools } = setup()
    expect(tools.task_ask({ question: 'Which store?', options: ['one'], recommended: 0 }).isError).toBe(true)
    expect(tools.task_ask({ question: 'Which store?', options: ['Redis', 'Postgres'], recommended: 1 }).isError).toBeUndefined()
    expect(svc.board.tasks[0].ask).toEqual({ text: 'Which store?', options: ['Redis', 'Postgres'], n: 1, pick: 1 })
    expect(t.id).toBe('T-1')
    const loose = boardTools(svc, { moldExists: () => false })
    expect(loose.task_ask({ question: 'Q', options: ['a', 'b'], recommended: 0 }).isError).toBe(true)
  })
  test('task_ask refuses a recommended outside the options; task_update stores assumptions; startNow blocks later questions', () => {
    const { svc, tools } = setup()
    expect(tools.task_ask({ question: 'Q', options: ['a', 'b'], recommended: 2 }).isError).toBe(true)
    expect(tools.task_ask({ question: 'Q', options: ['a', 'b'] }).isError).toBe(true)
    expect(tools.task_update({ assumptions: ['one db'] }).isError).toBeUndefined()
    expect(svc.board.tasks[0].assumptions).toEqual(['one db'])
    svc.mutate((b) => { startNow(b, 'T-1') })
    expect(tools.task_ask({ question: 'Q', options: ['a', 'b'], recommended: 0 }).isError).toBe(true)
  })
  test('the question survives a save and load', () => {
    const { svc } = setup()
    svc.mutate((b) => { setAsk(b, 'T-1', { text: 'Q?', options: ['a', 'b'], pick: 0 }) })
    expect(new BoardService(svc.dir).board.tasks[0].ask?.text).toBe('Q?')
  })
})

describe('snapshot', () => {
  const input = (board: Board, over = {}) => ({ board, corrupt: null, asks: [], running: null, queued: 0, cardCap: 5, parallel: 2, reviewer: 'risky' as const, autonomy: 'ask' as const, trusted: true, commits: true, reviewing: [], shooting: [], hasPreview: false, worktreeReady: () => false, files: { 'package.json': '{"scripts":{"test":"vitest run","typecheck":"tsc"}}' }, claudeMd: '# A\n', demo: null, ...over })
  test('carries the views, the queue, the detected checks and CLAUDE.md', () => {
    const b = emptyBoard()
    planOf(b, 2)
    const s = buildSnap(input(b))
    expect(Object.keys(s.views)).toEqual(['T-1'])
    expect(s.needs).toHaveLength(1)
    expect(s.checks.map((c) => c.kind)).toEqual(['test', 'typecheck'])
    expect(s.claudeMd.exists).toBe(true)
    expect(s.parallel).toBe(2)
  })
  test('the demo overlay shows a running step and a waiting permission without touching the board', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'T', brief: 'b', mode: 'quick' })
    const s = buildSnap(input(b, { demo: { cards: { 'C-1': { status: 'needs', now: 'Editing a.ts', started: 9 } }, asks: [{ id: 'ask9', sessionId: 'card:C-1', cardId: 'C-1', tool: 'Bash', title: 'Run it', detail: '', at: 1 }], running: 'C-1', reviewing: ['T-7'], worktrees: [t.id], brain: '' } }))
    expect(s.views[t.id]).toMatchObject({ stage: 'needs', group: 'running', now: 'Editing a.ts' })
    expect(s.running).toBe('C-1')
    expect(s.reviewing).toEqual(['T-7'])
    expect(b.cards[0].status).toBe('ready') // the real board is untouched
    expect(s.needs[0]).toMatchObject({ kind: 'permission', askId: 'ask9' })
  })
})

describe('four states and four verbs', () => {
  const k = (kind: string) => [{ kind }] as never
  test('every stage lands in a state', () => {
    const want = { shaping: 'working', ready: 'working', running: 'working', needs: 'needs', review: 'ready', done: 'done', parked: 'done' }
    for (const [stage, room] of Object.entries(want)) expect(roomState(stage as never, []), stage).toBe(room)
  })
  test('a need moves the state: review is ready to see, the rest need you', () => {
    expect(roomState('running', k('review'))).toBe('ready')
    for (const kind of ['permission', 'plan', 'failure', 'conflict', 'mold', 'chat', 'question', 'stopped']) expect(roomState('running', k(kind)), kind).toBe('needs')
    expect(roomState('review', k('failure'))).toBe('needs')
  })
  test('every old need kind falls on one verb', () => {
    const want = { question: 'Responder', chat: 'Responder', permission: 'Responder', plan: 'Aprovar', mold: 'Aprovar', review: 'Ver', failure: 'Ver', conflict: 'Resolver' }
    for (const [kind, verb] of Object.entries(want)) expect(needVerb(kind as never), kind).toBe(verb)
  })
  test('the view carries room and verb', () => {
    const b = emptyBoard()
    const t = planOf(b, 2)
    expect(views(b).views[t.id]).toMatchObject({ room: 'needs', verb: 'Aprovar' })
    const q = createTask(b, { title: 'Q', brief: 'b', mode: 'quick' })
    expect(views(b).views[q.id]).toMatchObject({ room: 'working', verb: null })
  })
  test('lap and night are labels of Working', () => {
    expect(workLabel({ lap: { n: 2, of: 3 } })).toBe('Lapidar, volta 2 de 3')
    expect(workLabel({ night: true })).toBe('Plantão, noite')
    expect(workLabel({})).toBe('Trabalhando')
  })
})

describe('o Andar', () => {
  const snapOf = (b: Board, reviewing: string[] = []) => { const v = views(b); return { tasks: b.tasks, cards: b.cards, views: v.views, needs: v.needs, reviewing } }
  test('a plan that waits: brain asks, builder waits, three empty pips, the owner is called', () => {
    const b = emptyBoard()
    const t = planOf(b, 3)
    const a = buildAndar(snapOf(b))
    expect(a.rooms).toHaveLength(1)
    expect(a.rooms[0]).toMatchObject({ id: t.id, room: 'needs', you: true, ready: '0 de 3', branch: `urus/${t.id}`, pips: ['todo', 'todo', 'todo'] })
    expect(a.rooms[0].seats.map((s) => [s.agent, s.state])).toEqual([['brain', 'waiting'], ['builder', 'idle']])
    expect(a.needs).toMatchObject([{ taskId: t.id, verb: 'Aprovar', agent: 'brain' }])
    expect(a.next).toBe(`Aprove ${t.title}.`)
  })
  test('a quick task has no chef seat: one dev desk with the "faço já" plate, never the plantão', () => {
    const b = emptyBoard()
    createTask(b, { title: 'Q', brief: 'q', mode: 'quick' })
    expect(buildAndar(snapOf(b)).rooms[0].seats.map((s) => s.agent)).toEqual(['builder'])
    const r = buildAndar(snapOf(b)).rooms[0]
    expect(r.seats[0].name).toBe('dev · faço já')
    expect(r.label).not.toMatch(/Plantão/)
  })
  test('the plantão room has one scout desk and lists the cheap slices that wait', () => {
    const b = emptyBoard()
    const q = createTask(b, { title: 'Q', brief: 'q', mode: 'plan' })
    const q2 = createTask(b, { title: 'R', brief: 'r', mode: 'plan' })
    b.cards.length = 0 // createTask proposes its own card
    addCard(b, { title: 'Acento', goal: 'g', taskId: q.id, cheap: true }, 'orchestrator')
    addCard(b, { title: 'Ordenar tags', goal: 'g', taskId: q2.id, cheap: true }, 'orchestrator')
    addCard(b, { title: 'Sem licença', goal: 'g', taskId: q2.id, cheap: true }, 'orchestrator') // inbox: not approved, never queued
    for (const c of b.cards.slice(0, 2)) c.status = 'ready'
    b.cards[0].status = 'doing' // the slice at the desk is not in the queue
    const rooms = buildAndar(snapOf(b)).rooms
    const r = rooms.find((x) => x.id === q.id)!
    expect(r.label).toBe('Plantão, noite')
    expect(r.seats.map((s) => s.agent)).toEqual(['scout'])
    expect(r.queue).toEqual(['Ordenar tags']) // other rooms only, approved only
    expect(rooms.find((x) => x.id === q2.id)!.queue).toEqual([])
  })
  test('the Mesa of the scout desk keeps the stop button and shows the model of the ladder', () => {
    const b = emptyBoard()
    const q = createTask(b, { title: 'Q', brief: 'q', mode: 'plan' })
    const c = addCard(b, { title: 'Acento', goal: 'g', taskId: q.id, cheap: true }, 'orchestrator')
    c.status = 'doing'
    const s = snapOf(b)
    s.views[q.id].running = true
    const m = buildMesa(s, q.id, 'scout')
    expect(m).toMatchObject({ canStop: true, cardId: c.id })
    expect(m?.chips.map((x) => x.text)).toEqual(expect.arrayContaining(['Haiku']))
    c.history.push({ at: 1, status: 'doing', note: 'Plantão: sobe para o Sonnet', from: 'scout', to: 'all' })
    expect(buildMesa(s, q.id, 'scout')?.chips.map((x) => x.text)).toContain('Sonnet')
  })
  test('the cast is the chef, the devs and the reading desk only while a reading runs: no lens desks', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Q', brief: 'q', mode: 'quick' })
    t.lenses = ['design', 'luiz']
    expect(buildAndar(snapOf(b)).rooms[0].seats.map((s) => s.agent)).toEqual(['builder'])
    const p = createTask(b, { title: 'P', brief: 'p', mode: 'plan' })
    p.lenses = ['design', 'luiz']
    const v = { stage: 'ready', needs: [], running: false, verdict: null } as never
    expect(seatsOf(p, v, [], false).map((x) => x.agent)).toEqual(['brain', 'builder'])
    expect(seatsOf(p, v, [], true).map((x) => x.agent)).toEqual(['brain', 'builder', 'reviewer']) // the reading desk, while it reads
  })
  test('a lens has no desk and no Mesa', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Q', brief: 'q', mode: 'quick' })
    t.lenses = ['design']
    expect(buildMesa(snapOf(b), t.id, 'design')).toBeNull()
  })
  test('a closed task leaves the floor: only today is a door; a shelved one is not on the floor', () => {
    const b = emptyBoard()
    const day = 86_400_000
    const now = new Date(2026, 11, 8, 15).getTime()
    const mk = (title: string, state: 'merged' | 'parked', accepted: number) => { const t = createTask(b, { title, brief: 'b', mode: 'quick', check: 'npm test' }); t.state = state; t.accepted = accepted; return t }
    mk('hoje', 'merged', now - 60_000); mk('ontem', 'merged', now - day); mk('guardada', 'parked', 0)
    const a = buildAndar(snapOf(b), now)
    expect(a.rooms).toEqual([])
    expect(a.closed.map((c) => c.title)).toEqual(['hoje'])
    expect(a.next).toBe('Abra uma feature nova quando quiser.')
  })
  test('a question comes before a review; two molds are two needs', () => {
    const b = emptyBoard()
    const t = planOf(b, 3)
    const base = snapOf(b)
    const review = { kind: 'review' as const, taskId: 'T-r', cardId: '', askId: '', title: 'Rev', detail: '', at: 0 }
    const mold = (title: string) => ({ kind: 'mold' as const, taskId: '', cardId: '', askId: '', title, detail: '', at: 0 })
    const a = buildAndar({ ...base, needs: [review, ...base.needs, mold('A'), mold('B')] })
    expect(a.needs.map((n) => n.kind)).toEqual(['plan', 'review', 'mold', 'mold'])
    expect(a.needs[0].taskId).toBe(t.id)
  })
  test('E agora?: two needs, the rest walks alone', () => {
    expect(nextText([{ title: 'Login', verb: 'Responder' }, { title: 'Modo escuro', verb: 'Ver' }], 1)).toBe('Responda Login e dê o OK em Modo escuro. O resto anda sozinho.')
    expect(nextText([{ title: 'A', verb: 'Resolver' }], 0)).toBe('Resolva A.')
  })
})

describe('a sala de uma fatia não repete a fatia', () => {
  const snapOf = (b: Board) => { const v = views(b); return { tasks: b.tasks, cards: b.cards, views: v.views, needs: v.needs, reviewing: [] as string[] } }
  const running = (n: number) => { const b = emptyBoard(); const t = createTask(b, { title: 'Login', brief: 'b', mode: 'plan' }); for (let i = 0; i < n; i++) addCard(b, { title: `S${i + 1}`, goal: 'g', taskId: t.id, check: 'npm test' }, 'orchestrator'); for (const c of b.cards) { c.proposed = false; c.status = 'ready' }; b.cards[0].status = 'doing'; b.cards[0].started = 1000; t.state = 'open'; return { b, t } }
  test('Andar: "2 de 5" and "0 de 1", never "fatia N de M"', () => {
    expect(readyText(['ok', 'ok', 'run', 'todo', 'todo'])).toBe('2 de 5')
    expect(readyText(['run'])).toBe('0 de 1')
  })
  test('1 slice: no "fatia 1 de 1" in the header or the desk, no Fatias strip, singular line', () => {
    const { b, t } = running(1)
    const r = buildRoom(snapOf(b), t.id)!
    expect(r.pips).toEqual(['run'])
    expect(r.sub).toBe('')
    expect(buildMesa(snapOf(b), t.id, 'builder', b.cards[0].id)!.chips.map((c) => c.text)).not.toContain('fatia 1 de 1')
    const html = roomHTML(r)
    expect(html).not.toContain('rm-sl')
    expect(html).toContain('0 de 1 linha pronta<')
  })
  test('3 slices: header "fatia 1 de 3", the strip and plural lines', () => {
    const { b, t } = running(3)
    const r = buildRoom(snapOf(b), t.id)!
    expect(r.sub).toBe('fatia 1 de 3')
    const html = roomHTML(r)
    expect(html).toContain('rm-sl')
    expect(html).toContain('0 de 3 linhas prontas<')
  })
})
describe('a Sala', () => {
  const snapOf = (b: Board) => { const v = views(b); return { tasks: b.tasks, cards: b.cards, views: v.views, needs: v.needs, reviewing: [] as string[] } }
  test('a brain that still reads has no slices: three coming ones and a calm "E agora?"', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Login', brief: 'b', mode: 'plan' })
    const r = buildRoom(snapOf(b), t.id)!
    expect(r.slices.map((s) => [s.title, s.tag])).toEqual([['Ler o código', 'agora'], ['Plano em fatias', 'depois'], ['Primeira fatia', 'depois']])
    expect(r.sub).toBe('planejando')
    expect(r.next).toMatch(/^Quando o chef terminar o plano/)
    expect(r.mural).toMatchObject([{ from: 'you', to: 'brain', text: 'b', hl: true }])
    expect(r.balloon).toBeNull()
  })
  test('the brain question and its assumptions are notes to you on the mural, once', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Login', brief: 'b', mode: 'interview' })
    t.state = 'shaping'; t.updated = t.created + 10; t.ask = { text: 'Quem pode entrar?', options: ['A', 'B'], n: 1, pick: 0 }; t.assumptions = ['Só web.', 'Sem SSO.']
    const r = buildRoom(snapOf(b), t.id)!
    expect(r.mural.map((m) => [m.from, m.to, m.text, m.hl])).toEqual([['brain', 'you', 'Quem pode entrar?', true], ['brain', 'you', 'Assumi: Só web. Sem SSO.', false], ['you', 'brain', 'b', false]])
    const c = addCard(b, { taskId: t.id, title: 'S', goal: 'g' }, 'orchestrator'); c.history.push({ at: t.created + 5, status: 'inbox', note: 'Quem pode entrar?', from: 'brain', to: 'you' })
    expect(buildRoom(snapOf(b), t.id)!.mural.filter((m) => m.text === 'Quem pode entrar?')).toHaveLength(1)
  })
  test('a brain that stopped without a plan: the room needs you, says why and offers Tentar de novo', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Login', brief: 'b', mode: 'plan' })
    const line = 'Sua conta do Claude bateu no limite da semana. Volta qui., 04:00. A sala espera e continua sozinha quando der.'
    const v = buildViews(b, [], { worktreeReady: () => false }, { [t.id]: line })
    expect(v.needs).toMatchObject([{ kind: 'stopped', taskId: t.id, detail: line }])
    expect(v.views[t.id]).toMatchObject({ room: 'needs', verb: 'Resolver' })
    expect(buildNeeds(b, [], { [t.id]: line })).toHaveLength(1)
    expect(buildNeeds(b, [])).toEqual([]) // no stop, no need
    const r = buildRoom({ tasks: b.tasks, cards: b.cards, views: v.views, reviewing: [] }, t.id)!
    expect(r).toMatchObject({ label: 'Precisa de você', retry: true, now: line })
    expect(r.next).toMatch(/volta sozinha/)
    expect(r.sub).toBe('parou')
    expect(buildMesa({ tasks: b.tasks, cards: b.cards, views: v.views, reviewing: [] }, t.id, 'brain')!.chips[0].text).toBe('parou')
    expect(r.seats[0]).toMatchObject({ agent: 'brain', state: 'waiting', line: 'parou' })
    expect(buildAndar({ tasks: b.tasks, cards: b.cards, views: v.views, needs: v.needs, reviewing: [] }).needs).toMatchObject([{ kind: 'stopped', verb: 'Resolver', agent: 'brain' }])
  })
  test('slices say feita, agora, depois; the mural is newest first and the balloon sits between two seated agents', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Busca', brief: 'b', mode: 'quick', check: 'npm test' })
    const c = b.cards.find((x) => x.taskId === t.id)!
    c.status = 'review'; c.history.push({ at: c.created + 5, status: 'review', note: '' })
    const r = buildRoom(snapOf(b), t.id)!
    expect(r.slices[0]).toMatchObject({ n: 1, st: 'ok', tag: 'feita' })
    expect(r.mural[0]).toMatchObject({ from: 'builder', to: 'urus', hl: true }) // a quick room has no chef
    expect(msgOf({ title: 'S' }, { at: 1, status: 'ready', note: '' }, 1, 'urus')).toMatchObject({ from: 'urus', to: 'builder' })
  })
  test('a history entry becomes one pt-BR line; the board notes in English are not shown', () => {
    expect(msgOf({ title: 'Chips' }, { at: 1, status: 'doing', note: 'Started' }, 2)).toMatchObject({ from: 'builder', to: 'brain', text: 'Começo a fatia 2.' })
    expect(msgOf({ title: 'Chips' }, { at: 1, status: 'inbox', note: 'Created by you' }, 1)).toMatchObject({ from: 'you', to: 'brain', text: 'Chips' })
  })
  test('a Mesa: the builder reads the slice that runs, its files come from the diff stat; a desk the room does not have is null', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Busca', brief: 'b', mode: 'plan' })
    const c = addCard(b, { title: 'Chips', goal: 'g', taskId: t.id, check: 'npm test' }, 'orchestrator')
    c.proposed = false; c.status = 'doing'; c.started = 1000; c.diff = ' src/a.ts | 12 ++++++---\n 1 file changed, 6 insertions(+), 3 deletions(-)'
    t.state = 'open'
    const m = buildMesa(snapOf(b), t.id, 'builder')!
    expect(m.files).toEqual([{ path: 'src/a.ts', add: 6, del: 3, note: 'editando' }])
    expect(m.chips[0].text).toBe('digitando') // one slice: no "fatia 1 de 1"
    expect(m.cardId).toBe(c.id)
    expect(m.canStop && !m.canNote).toBe(true)
    expect(buildMesa(snapOf(b), t.id, 'reviewer')).toBeNull() // the reading desk sits only while a reading runs
    expect(buildMesa(snapOf(b), 'T-404', 'builder')).toBeNull()
  })
  test('the Mesa wall shows the line of the slice that runs; the brain note is off while it replies', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Busca', brief: 'b', mode: 'plan' })
    const c1 = addCard(b, { title: 'Um', goal: 'g', taskId: t.id, check: 'npm test' }, 'orchestrator')
    const c2 = addCard(b, { title: 'Dois', goal: 'g', taskId: t.id, check: 'npm test' }, 'orchestrator')
    for (const c of [c1, c2]) c.proposed = false
    c1.status = 'done'; c2.status = 'doing'; c2.started = 1000; t.state = 'open'
    expect(buildMesa(snapOf(b), t.id, 'builder')!.req?.text).toBe('Dois')
  })
  test('the brain Mesa counts the lines the brain wrote, not the placeholders; the note needs a session', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Busca', brief: 'b', mode: 'plan' })
    t.state = 'shaping'; t.sessionId = 's1'
    const w = buildMesa(snapOf(b), t.id, 'brain')!
    expect(w.state).toBe('working')
    expect(w.canNote).toBe(true) // the seat says working because no plan came yet; the Mesa turns the note off only while the thread runs
    expect(w.files[0].note).toBe('ainda não')
    expect(w.files[1].note).toBe('ainda não')
    t.ask = { text: 'Quem lê?', options: ['a', 'b'], n: 1, pick: 0 }
    const q = buildMesa(snapOf(b), t.id, 'brain')!
    expect(q.state).toBe('waiting')
    expect(q.canNote).toBe(true)
    t.sessionId = ''
    expect(buildMesa(snapOf(b), t.id, 'brain')!.canNote).toBe(false)
  })
  test('Stop goes to the slice that works even when a needs slice comes before it', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Busca', brief: 'b', mode: 'plan' })
    const c1 = addCard(b, { title: 'Um', goal: 'g', taskId: t.id, check: 'npm test' }, 'orchestrator')
    const c2 = addCard(b, { title: 'Dois', goal: 'g', taskId: t.id, check: 'npm test' }, 'orchestrator')
    for (const c of [c1, c2]) c.proposed = false
    c1.status = 'needs'; c2.status = 'doing'; c2.started = 1000; t.state = 'open'
    expect(buildMesa(snapOf(b), t.id, 'builder')!.cardId).toBe(c2.id)
  })
  test('statFiles drops the summary line', () => {
    expect(statFiles(' a.ts | 3 +++\n b.ts | 1 -\n 2 files changed')).toMatchObject([{ path: 'a.ts', add: 3, del: 0 }, { path: 'b.ts', add: 0, del: 1 }])
  })
})
