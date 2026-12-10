import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { accept, addCard, applyEvent, approve, emptyBoard, nextCard, parseBoard, sendBack, type Board } from '../src/shared/board'
import { defaultCheck, detectChecks } from '../src/shared/checks'
import { acceptTask, addLearned, answerAsk, approvePlan, askMore, startNow, buildNeeds, createTask, discardTask, loopNumbers, markConflict, needKey, parkTask, roomsWaiting, resetDue, setAsk, setCheck, setTaskFields, taskProgress, taskStage } from '../src/shared/tasks'
import { pipsOf } from '../src/shared/andar'
import { buildViews } from '../src/shared/sessions'
import { BoardService, boardFile } from '../src/main/board/service'
import { boardTools } from '../src/main/board/tools'

const plan = (b: Board, n = 2) => {
  const t = createTask(b, { title: 'Dark mode', brief: 'add it', mode: 'plan' })
  for (let i = 0; i < n; i++) addCard(b, { title: `S${i + 1}`, goal: 'g', taskId: t.id, check: 'npm test' }, 'orchestrator')
  return t
}
const finish = (b: Board, id: string) => { applyEvent(b, id, { t: 'start' }); applyEvent(b, id, { t: 'review', evidence: [], summary: 's' }) }

describe('migration', () => {
  test('a v1 board gets one "Trabalho anterior" task holding every card', () => {
    const v1 = { v: 1, next: 3, cards: [{ id: 'C-1', title: 'a', status: 'done', created: 5, updated: 9 }, { id: 'C-2', title: 'b', status: 'review', created: 7, updated: 8 }], molds: [] }
    const r = parseBoard(JSON.stringify(v1))
    if (!r.ok) throw new Error(r.message)
    expect(r.board.v).toBe(2)
    expect(r.board.tasks).toHaveLength(1)
    expect(r.board.tasks[0]).toMatchObject({ id: 'T-1', title: 'Trabalho anterior', state: 'open', created: 5 })
    expect(r.board.cards.every((c) => c.taskId === 'T-1' && c.check === null && c.sendBacks.length === 0)).toBe(true)
    expect(r.board.nextTask).toBe(2)
  })
  test('old work that was all accepted counts as merged; an empty v1 board makes no task', () => {
    const done = parseBoard(JSON.stringify({ v: 1, cards: [{ id: 'C-1', title: 'a', status: 'done', updated: 9 }] }))
    expect(done.ok && done.board.tasks[0]).toMatchObject({ state: 'merged', accepted: 9 })
    const none = parseBoard(JSON.stringify({ v: 1, cards: [] }))
    expect(none.ok && none.board.tasks).toEqual([])
  })
  test('a v2 board round-trips, a v2 board without tasks or with a bad task is refused', () => {
    const b = emptyBoard()
    plan(b)
    const r = parseBoard(JSON.stringify(b))
    expect(r.ok && r.board).toEqual(b)
    expect(parseBoard('{"v":2,"cards":[]}').ok).toBe(false)
    expect(parseBoard(JSON.stringify({ v: 2, cards: [], tasks: [{ id: 'x', title: 't' }] })).ok).toBe(false)
  })
  test('a card of a v2 board whose task is gone is adopted by Trabalho anterior', () => {
    const r = parseBoard(JSON.stringify({ v: 2, cards: [{ id: 'C-1', title: 'a', status: 'inbox', taskId: 'T-9' }], tasks: [] }))
    expect(r.ok && r.board.cards[0].taskId).toBe('T-1')
  })
  test('the service loads a v1 file as v2 and saves v2', () => {
    const d = mkdtempSync(join(tmpdir(), 'urus-task-'))
    mkdirSync(join(d, '.urus'))
    writeFileSync(boardFile(d), JSON.stringify({ v: 1, cards: [{ id: 'C-1', title: 'a', status: 'inbox' }] }))
    const s = new BoardService(d)
    expect(s.board.tasks[0].title).toBe('Trabalho anterior')
    s.mutate((b) => { addCard(b, { title: 'n', goal: 'g' }, 'human') })
    const saved = JSON.parse(readFileSync(boardFile(d), 'utf8'))
    expect(saved.v).toBe(2)
    expect(saved.tasks).toHaveLength(1) // the new card joined the same open task
  })
})

describe('task lifecycle', () => {
  test('quick makes an open task with one Ready step carrying the check', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: '', brief: 'fix the typo in the footer', mode: 'quick', check: 'npm test' })
    expect(t).toMatchObject({ state: 'open', title: 'fix the typo in the footer' })
    expect(b.cards).toHaveLength(1)
    expect(b.cards[0]).toMatchObject({ taskId: t.id, status: 'ready', proposed: false, check: { command: 'npm test', ok: null } })
    expect(taskStage(b, t)).toBe('ready')
    expect(() => createTask(b, { title: ' ', brief: ' ', mode: 'plan' })).toThrow(/o que você quer/)
  })
  test('plan and interview start shaping; approving opens the task and readies the chosen steps only', () => {
    const b = emptyBoard()
    const t = plan(b, 3)
    expect(taskStage(b, t)).toBe('shaping')
    expect(() => approvePlan(b, t.id, [])).toThrow(/ao menos uma/)
    expect(approvePlan(b, t.id, ['C-1', 'C-2'])).toBe(2)
    expect(t.state).toBe('open')
    expect(b.cards.map((c) => [c.status, c.proposed])).toEqual([['ready', false], ['ready', false], ['inbox', false]])
    expect(() => approvePlan(b, t.id, ['C-1'])).toThrow(/não tem plano esperando/)
  })
  test('approving one task leaves another task plan alone', () => {
    const b = emptyBoard()
    const a = plan(b, 1)
    const c = plan(b, 1)
    approvePlan(b, a.id, ['C-1'])
    expect(b.cards[1]).toMatchObject({ taskId: c.id, proposed: true })
    expect(() => approvePlan(b, c.id, ['C-1'])).toThrow(/não é uma fatia/)
  })
  test('stage follows the steps', () => {
    const b = emptyBoard()
    const t = plan(b, 2)
    approvePlan(b, t.id, ['C-1', 'C-2'])
    expect(taskStage(b, t)).toBe('ready')
    applyEvent(b, 'C-1', { t: 'start' })
    expect(taskStage(b, t)).toBe('running')
    applyEvent(b, 'C-1', { t: 'ask', title: 'Bash' })
    expect(taskStage(b, t)).toBe('needs')
    applyEvent(b, 'C-1', { t: 'answered', ok: true })
    applyEvent(b, 'C-1', { t: 'review', evidence: [], summary: '' })
    expect(taskStage(b, t)).toBe('review')
    accept(b, 'C-1')
    expect(taskStage(b, t)).toBe('ready')
    expect(taskProgress(b, t)).toEqual({ done: 1, total: 2 })
    finish(b, 'C-2')
    accept(b, 'C-2')
    expect(taskStage(b, t)).toBe('review') // all steps accepted: the task waits for Accept
    markConflict(b, t.id, 'conflict in a.ts')
    expect(taskStage(b, t)).toBe('needs')
    acceptTask(b, t.id)
    expect(taskStage(b, t)).toBe('done')
    expect(t).toMatchObject({ conflict: '', state: 'merged' })
  })
  test('a step with a green check lets the next one start; the owner sees the room once, at the end (sala provada)', () => {
    const b = emptyBoard()
    const t = plan(b, 3)
    b.cards[1].dependsOn = ['C-1']
    b.cards[2].dependsOn = ['C-1', 'C-2']
    approvePlan(b, t.id, ['C-1', 'C-2', 'C-3'])
    const green = (id: string) => { applyEvent(b, id, { t: 'start' }); applyEvent(b, id, { t: 'check', ok: true, output: 'ok' }); applyEvent(b, id, { t: 'review', evidence: [], summary: 's' }) }
    green('C-1')
    expect(nextCard(b.cards)?.id).toBe('C-2')
    expect(taskStage(b, t)).toBe('running')
    expect(buildNeeds(b, []).filter((n) => n.kind === 'review')).toEqual([])
    expect(pipsOf(buildViews(b, [], { worktreeReady: () => true }).views[t.id])).toEqual(['ok', 'todo', 'todo']) // proved reads feita, not depois
    green('C-2')
    green('C-3')
    expect(taskStage(b, t)).toBe('review')
    const rv = buildNeeds(b, []).filter((n) => n.kind === 'review')
    expect(rv.map((n) => [n.cardId, n.title])).toEqual([['', `${t.title}: 3 fatias prontas pra ver`]]) // one request per room
  })
  test('a ready room is one request with a stable key; a red check stays apart', () => {
    const b = emptyBoard()
    const t = plan(b, 3)
    approvePlan(b, t.id, ['C-1', 'C-2', 'C-3'])
    const green = (id: string) => { applyEvent(b, id, { t: 'start' }); applyEvent(b, id, { t: 'check', ok: true, output: 'ok' }); applyEvent(b, id, { t: 'review', evidence: [], summary: 's' }) }
    green('C-1'); green('C-2'); green('C-3')
    const three = buildNeeds(b, []).filter((n) => n.kind === 'review')
    expect(three.map((n) => n.title)).toEqual([`${t.title}: 3 fatias prontas pra ver`])
    expect(needKey(three[0])).toBe(`review:${t.id}::`) // one key per room: the notice rings once
    b.cards[2].check = { command: 'x', ok: false, output: 'boom', at: 1 }
    expect(buildNeeds(b, []).map((n) => n.kind).sort()).toEqual(['failure', 'review'])
    expect(buildNeeds(b, []).find((n) => n.kind === 'review')?.title).toContain('2 fatias prontas')
    b.cards[1].check = { command: 'x', ok: false, output: 'boom', at: 1 }
    expect(buildNeeds(b, []).filter((n) => n.taskId === t.id).length).toBe(3) // 2 red checks + 1 ready slice
    expect(roomsWaiting(buildNeeds(b, []))).toBe(1) // ...but one room
    expect(roomsWaiting([...buildNeeds(b, []), { kind: 'mold', taskId: '', cardId: '', askId: '', title: 'm', detail: '', at: 1 }])).toBe(2) // a mold has no room: counts once
    expect(roomsWaiting([])).toBe(0)
  })
  test('a step that nothing proved, or with a red check, still holds the next one for the owner', () => {
    const b = emptyBoard()
    const t = plan(b, 2)
    b.cards[1].dependsOn = ['C-1']
    approvePlan(b, t.id, ['C-1', 'C-2'])
    finish(b, 'C-1') // no check ran
    expect(nextCard(b.cards)).toBeUndefined()
    expect(taskStage(b, t)).toBe('review')
    expect(buildNeeds(b, []).map((n) => n.kind)).toContain('review')
    applyEvent(b, 'C-1', { t: 'check', ok: false, output: 'fail' })
    expect(nextCard(b.cards)).toBeUndefined()
  })
  test('a failed step puts the task in Needs you', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'q', brief: 'q', mode: 'quick' })
    applyEvent(b, 'C-1', { t: 'start' })
    applyEvent(b, 'C-1', { t: 'fail', reason: 'x' })
    expect(taskStage(b, t)).toBe('needs')
  })
  test('accept task needs every step accepted; discard and park refuse running work', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'q', brief: 'q', mode: 'quick' })
    expect(() => acceptTask(b, t.id)).toThrow(/precisa ser aceita/)
    applyEvent(b, 'C-1', { t: 'start' })
    expect(() => discardTask(b, t.id)).toThrow(/em andamento/)
    expect(() => parkTask(b, t.id, true)).toThrow(/em andamento/)
    applyEvent(b, 'C-1', { t: 'review', evidence: [], summary: '' })
    parkTask(b, t.id, true)
    expect(taskStage(b, t)).toBe('parked')
    parkTask(b, t.id, false)
    expect(taskStage(b, t)).toBe('review')
    discardTask(b, t.id)
    expect(b.tasks).toEqual([])
    expect(b.cards).toEqual([])
  })
  test('send back counts reasons; the second one is due for a fresh start', () => {
    const b = emptyBoard()
    createTask(b, { title: 'q', brief: 'q', mode: 'quick' })
    finish(b, 'C-1')
    sendBack(b, 'C-1', 'use tabs')
    expect(resetDue(b.cards[0])).toBe(false)
    applyEvent(b, 'C-1', { t: 'start' }); applyEvent(b, 'C-1', { t: 'review', evidence: [], summary: '' })
    sendBack(b, 'C-1', 'no, tabs everywhere')
    expect(b.cards[0].sendBacks).toEqual(['use tabs', 'no, tabs everywhere'])
    expect(resetDue(b.cards[0])).toBe(true)
  })
  test('brain fields and learned lines are trimmed and capped; checks can be set and cleared', () => {
    const b = emptyBoard()
    const t = plan(b, 1)
    setTaskFields(b, t.id, { summary: '  Dark theme  ', risks: [' a ', '', 'b'] })
    expect(t).toMatchObject({ summary: 'Dark theme', risks: ['a', 'b'] })
    addLearned(b, t.id, ' use  tabs ')
    addLearned(b, t.id, 'use tabs')
    expect(t.learned).toEqual(['use tabs'])
    expect(() => addLearned(b, t.id, ' ')).toThrow()
    expect(setCheck(b, 'C-1', ' npm run lint ').check).toMatchObject({ command: 'npm run lint', ok: null })
    expect(setCheck(b, 'C-1', '').check).toBeNull()
  })
  test('the check event records Urus own run, and ignores a step without a check', () => {
    const b = emptyBoard()
    plan(b, 1)
    addCard(b, { title: 'no check', goal: 'g', taskId: 'T-1' }, 'orchestrator')
    applyEvent(b, 'C-1', { t: 'check', ok: false, output: 'boom' })
    applyEvent(b, 'C-2', { t: 'check', ok: true, output: 'fine' })
    expect(b.cards[0].check).toMatchObject({ ok: false, output: 'boom' })
    expect(b.cards[1].check).toBeNull()
  })
})

describe('needs you queue', () => {
  test('lists asks first, then conflict, failure, plan, review, agent', () => {
    const b = emptyBoard()
    const a = plan(b, 1) // plan to approve
    const t = createTask(b, { title: 'Q', brief: 'q', mode: 'quick' })
    const c2 = b.cards.find((c) => c.taskId === t.id)!
    finish(b, c2.id)
    const f = createTask(b, { title: 'F', brief: 'f', mode: 'quick' })
    const c3 = b.cards.find((c) => c.taskId === f.id)!
    applyEvent(b, c3.id, { t: 'start' }); applyEvent(b, c3.id, { t: 'fail', reason: 'broke' })
    const m = createTask(b, { title: 'M', brief: 'm', mode: 'quick' })
    const c4 = b.cards.find((c) => c.taskId === m.id)!
    finish(b, c4.id); accept(b, c4.id); markConflict(b, m.id, 'a.ts')
    b.molds.push({ name: 'x', description: 'd', tools: [], model: 'haiku', prompt: 'p', at: 0 })
    const asks = [{ id: 'ask1', sessionId: 's', cardId: null, tool: 'Bash', title: 'Run it', detail: '', at: 0 }]
    expect(buildNeeds(b, asks).map((n) => n.kind)).toEqual(['conflict', 'failure', 'chat', 'review', 'plan', 'mold'])
    expect(buildNeeds(b, asks).find((n) => n.kind === 'plan')?.taskId).toBe(a.id)
  })
  test('a fully accepted open task asks for the merge; a merged, parked or empty one asks nothing', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Q', brief: 'q', mode: 'quick' })
    finish(b, 'C-1'); accept(b, 'C-1')
    expect(buildNeeds(b, []).map((n) => [n.kind, n.cardId])).toEqual([['review', '']])
    acceptTask(b, t.id)
    expect(buildNeeds(b, [])).toEqual([])
    const p = createTask(b, { title: 'P', brief: 'p', mode: 'quick' })
    finish(b, 'C-2')
    parkTask(b, p.id, true)
    expect(buildNeeds(b, [])).toEqual([])
  })
  test('a step with a failed check says so', () => {
    const b = emptyBoard()
    createTask(b, { title: 'Q', brief: 'q', mode: 'quick', check: 'npm test' })
    finish(b, 'C-1')
    applyEvent(b, 'C-1', { t: 'check', ok: false, output: '2 failed' })
    expect(buildNeeds(b, [])[0]).toMatchObject({ kind: 'failure', title: 'Q: check falhou', detail: '2 failed' })
  })
})

describe('loop numbers', () => {
  test('nothing yet gives nulls', () => {
    expect(loopNumbers(emptyBoard())).toEqual({ accepted: 0, sendBackRate: null, medianAcceptMs: null, costPerAccepted: null })
  })
  test('send-back rate, median time to accept and cost per accepted task', () => {
    const b = emptyBoard()
    const t1 = createTask(b, { title: 'A', brief: 'a', mode: 'quick' }, 1000)
    const t2 = createTask(b, { title: 'B', brief: 'b', mode: 'quick' }, 2000)
    const t3 = createTask(b, { title: 'C', brief: 'c', mode: 'quick' }, 3000)
    for (const id of ['C-1', 'C-2', 'C-3']) finish(b, id)
    sendBack(b, 'C-2', 'again')
    finish(b, 'C-2')
    applyEvent(b, 'C-1', { t: 'cost', usd: 0.5 }); applyEvent(b, 'C-2', { t: 'cost', usd: 1.5 }); applyEvent(b, 'C-3', { t: 'cost', usd: 9 })
    accept(b, 'C-1'); accept(b, 'C-2')
    acceptTask(b, t1.id, 5000) // 4000 ms
    acceptTask(b, t2.id, 12000) // 10000 ms
    expect(t3.state).toBe('open')
    expect(loopNumbers(b)).toEqual({ accepted: 2, sendBackRate: 0.5, medianAcceptMs: 7000, costPerAccepted: 1 })
  })
})

describe('check detection', () => {
  const pkg = (scripts: object) => JSON.stringify({ scripts })
  test('npm scripts, the package manager from the lock file, no placeholder test', () => {
    const f = detectChecks({ 'package.json': pkg({ test: 'vitest', typecheck: 'tsc --noEmit', lint: 'eslint .', build: 'vite build', dev: 'x' }) })
    expect(f.map((d) => [d.kind, d.command])).toEqual([['test', 'npm test'], ['typecheck', 'npm run typecheck'], ['lint', 'npm run lint'], ['build', 'npm run build']])
    expect(detectChecks({ 'package.json': pkg({ test: 'vitest' }), 'pnpm-lock.yaml': '' })[0].command).toBe('pnpm test')
    expect(detectChecks({ 'package.json': pkg({ test: 'echo "Error: no test specified" && exit 1', build: 'x' }) }).map((d) => d.kind)).toEqual(['build'])
    expect(detectChecks({ 'package.json': '{nope' })).toEqual([])
    expect(detectChecks({ 'package.json': pkg({ 'type-check': 'tsc' }) })[0].command).toBe('npm run type-check')
  })
  test('python, rust, go', () => {
    expect(detectChecks({ 'pyproject.toml': '[tool.pytest.ini_options]\n[tool.ruff]' }).map((d) => d.command)).toEqual(['pytest', 'ruff check'])
    expect(detectChecks({ 'pyproject.toml': '[project]\nname="x"' })).toEqual([])
    expect(detectChecks({ 'Cargo.toml': '' }).map((d) => d.command)).toEqual(['cargo test', 'cargo check', 'cargo clippy', 'cargo build'])
    expect(detectChecks({ 'go.mod': 'module x' }).map((d) => d.command)).toEqual(['go test ./...', 'go vet ./...', 'go build ./...'])
    expect(detectChecks({})).toEqual([])
  })
  test('the default check is the strongest proof on offer', () => {
    expect(defaultCheck(detectChecks({ 'package.json': pkg({ lint: 'l', build: 'b' }) }))).toBe('npm run build')
    expect(defaultCheck(detectChecks({ 'package.json': pkg({ test: 't', build: 'b' }) }))).toBe('npm test')
    expect(defaultCheck([])).toBe('')
  })
})

describe('brain tools', () => {
  const setup = (task?: string) => {
    const svc = new BoardService(mkdtempSync(join(tmpdir(), 'urus-bt2-')))
    const taskFor = { current: task }
    return { svc, taskFor, t: boardTools(svc, { moldExists: () => false, taskFor: () => taskFor.current }) }
  }
  test('card_create attaches to the calling task and takes a check', () => {
    const { svc, t } = setup()
    svc.mutate((b) => { createTask(b, { title: 'T', brief: 'b', mode: 'plan' }) })
    const s2 = setup('T-1')
    s2.svc.mutate((b) => { createTask(b, { title: 'T', brief: 'b', mode: 'plan' }) })
    expect(s2.t.card_create({ title: 'S', goal: 'g', check: 'npm test' }).isError).toBeUndefined()
    expect(s2.svc.board.cards[0]).toMatchObject({ taskId: 'T-1', proposed: true, check: { command: 'npm test', ok: null } })
    expect(s2.t.card_create({ title: 'S', goal: 'g', check: 5 }).isError).toBe(true)
    expect(s2.t.card_create({ title: 'S', goal: 'g', check: 'x'.repeat(301) }).isError).toBe(true)
    s2.taskFor.current = 'T-9'
    expect(s2.t.card_create({ title: 'S', goal: 'g' }).isError).toBe(true)
    // without a calling task the card lands in "Trabalho anterior"
    expect(t.card_create({ title: 'S', goal: 'g' }).isError).toBeUndefined()
    expect(svc.board.tasks.find((x) => x.id === svc.board.cards[0].taskId)?.title).toBe('Trabalho anterior')
  })
  test('task_update sets summary and risks of the calling task only', () => {
    const { svc, taskFor, t } = setup()
    expect(t.task_update({ summary: 's' }).isError).toBe(true) // no task
    svc.mutate((b) => { createTask(b, { title: 'T', brief: 'b', mode: 'plan' }) })
    taskFor.current = 'T-1'
    expect(t.task_update({}).isError).toBe(true)
    expect(t.task_update({ summary: '' }).isError).toBe(true)
    expect(t.task_update({ risks: 'x' }).isError).toBe(true)
    expect(t.task_update({ risks: Array(9).fill('r') }).isError).toBe(true)
    expect(t.task_update({ summary: 'Plain words', risks: ['touches auth'], state: 'merged' }).isError).toBeUndefined()
    expect(svc.board.tasks[0]).toMatchObject({ summary: 'Plain words', risks: ['touches auth'], state: 'shaping' })
  })
})

test('approve still works for cards approved one by one', () => {
  const b = emptyBoard()
  const c = addCard(b, { title: 'A', goal: 'a' }, 'orchestrator')
  expect(approve(b, [c.id])).toBe(1)
})

describe('interview question', () => {
  test('the brain asks, the queue shows it, the answer clears it', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Fuzzy', brief: '', mode: 'interview' }, 5)
    setAsk(b, t.id, { text: 'Which store?', options: ['Redis', 'Postgres', 'Memory'], pick: 1 }, 10)
    expect(t.ask).toEqual({ text: 'Which store?', options: ['Redis', 'Postgres', 'Memory'], n: 1, pick: 1 })
    expect(buildNeeds(b, []).map((n) => [n.kind, n.taskId, n.at])).toEqual([['question', t.id, 10]])
    expect(answerAsk(b, t.id, ' Postgres ', 20)).toBe('Postgres')
    expect(t.ask).toBeNull()
    setAsk(b, t.id, { text: 'Which table?', options: ['a', 'b'], pick: 0 })
    expect(t.ask?.n).toBe(2)
  })
  test('refuses a question with one option, an empty answer and a task that is not shaping', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Fuzzy', brief: '', mode: 'interview' })
    expect(() => setAsk(b, t.id, { text: 'Q', options: ['only'], pick: 0 })).toThrow('2 to 4')
    expect(() => answerAsk(b, t.id, 'x')).toThrow('asks nothing')
    const q = createTask(b, { title: 'Q', brief: 'q', mode: 'quick' })
    expect(() => setAsk(b, q.id, { text: 'Q', options: ['a', 'b'], pick: 0 })).toThrow('not being shaped')
  })
  test('the interview is at most 3 questions; the owner can stop earlier; a quick task cannot ask; pick must be inside the options', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Fuzzy', brief: '', mode: 'interview' })
    expect(t.deep).toBe(true)
    for (let i = 0; i < 3; i++) setAsk(b, t.id, { text: 'Q', options: ['a', 'b'], pick: 0 })
    expect(() => setAsk(b, t.id, { text: 'Q', options: ['a', 'b'], pick: 0 })).toThrow('You asked 3 questions')
    expect(t.asked).toBe(3)
    const e = createTask(b, { title: 'Early', brief: '', mode: 'interview' })
    setAsk(b, e.id, { text: 'Q', options: ['a', 'b'], pick: 0 })
    startNow(b, e.id)
    expect(() => setAsk(b, e.id, { text: 'Q', options: ['a', 'b'], pick: 0 })).toThrow('task_update assumptions')
    askMore(b, e.id)
    expect(setAsk(b, e.id, { text: 'Q', options: ['a', 'b'], pick: 1 }).ask?.n).toBe(2)
    expect(() => setAsk(b, e.id, { text: 'Q', options: ['a', 'b'], pick: 2 })).toThrow('recommended')
    const q = createTask(b, { title: 'Q', brief: 'q', mode: 'quick' })
    expect(() => setAsk(b, q.id, { text: 'Q', options: ['a', 'b'], pick: 0 })).toThrow()
  })
  test('startNow clears the question and refuses later ones; assumptions are stored; old tasks load with defaults', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Fuzzy', brief: '', mode: 'interview' })
    setAsk(b, t.id, { text: 'Q', options: ['a', 'b'], pick: 1 })
    startNow(b, t.id)
    expect(t.ask).toBeNull()
    expect(() => setAsk(b, t.id, { text: 'Q', options: ['a', 'b'], pick: 0 })).toThrow('Stop asking')
    setTaskFields(b, t.id, { assumptions: [' use sqlite ', ''] })
    expect(t.assumptions).toEqual(['use sqlite'])
    const r = parseBoard(JSON.stringify({ v: 2, cards: [], tasks: [{ id: 'T-1', title: 't', ask: { text: 'Q', options: ['a', 'b'], n: 1 } }] }))
    if (!r.ok) throw new Error(r.message)
    expect(r.board.tasks[0]).toMatchObject({ deep: false, assumptions: [], ask: { pick: 0 } })
  })
  test('oldest first inside one kind', () => {
    const b = emptyBoard()
    const a = createTask(b, { title: 'A', brief: 'a', mode: 'interview' })
    const c = createTask(b, { title: 'C', brief: 'c', mode: 'interview' })
    setAsk(b, c.id, { text: 'second', options: ['x', 'y'], pick: 0 }, 50)
    setAsk(b, a.id, { text: 'first', options: ['x', 'y'], pick: 0 }, 90)
    expect(buildNeeds(b, []).map((n) => n.taskId)).toEqual([c.id, a.id])
  })
})
