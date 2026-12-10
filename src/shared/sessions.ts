// The view model of the Sessions screens, derived from the board. Pure: main fills BoardSnap with it, the renderer only draws it.
// No Node or DOM imports.
import { cheapCard, type AskDto, type Board, type Card, type Status, type Task } from './board'
import type { Item } from './chat'
import { chefDev } from './ptbr'
import type { Finding } from './review'
import { appendLearned, LEARNED_HEADING } from './review'
import { buildNeeds, checkFailed, polishing, resetDue, shortTitle, stepsOf, taskProgress, taskStage, type NeedItem, type NeedKind, type Stage } from './tasks'

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

// ---- checks of a step ----
export type CheckState = 'none' | 'pending' | 'running' | 'passed' | 'failed'
// 'partial': some steps are proven and some have no check; the row says "2 of 3 checks"
export type TaskCheck = CheckState | 'partial'

export function checkState(c: Pick<Card, 'check' | 'status' | 'now'>): CheckState {
  if (!c.check) return 'none'
  if (c.check.ok === true) return 'passed'
  if (c.check.ok === false) return 'failed'
  return c.status === 'doing' && /^(?:Rodando o check|Running check)/.test(c.now) ? 'running' : 'pending'
}

export interface StepView {
  id: string
  title: string
  status: Status
  agent: string
  check: CheckState
  command: string // '' when the step has no check
  now: string
  cost: number
  started: number
  sendBacks: number
  restarted: boolean // the second send back started a fresh worker
  findings: number // open findings of high or medium severity
}
export interface CheckSummary { steps: number; withCheck: number; passed: number; failed: number; running: number }
// The honest line of a review: what the owner still has to judge
export interface Verdict { open: number; noCheck: number; failed: number; line: string; primary: 'accept' | 'sendback' }

export interface TaskView {
  id: string
  stage: Stage // the real stage; 'needs' when a step or the merge waits for the owner
  room: Room // the four states the owner sees
  verb: Verb | null // what the owner does about the first need, null without one
  group: Stage // where the list files it: the same without 'needs'. Needs you is a flag on the row (needs.length), never a place.
  progress: { done: number; total: number }
  steps: StepView[]
  needs: NeedItem[]
  since: number // when the oldest of its needs began, 0 without one
  cost: number
  checks: CheckSummary
  check: TaskCheck
  now: string // the live one-liner of the step that works, or why it waits
  agent: string // mold name of the step that works, '' for none
  running: boolean
  worktreeReady: boolean
  estimate: number // dollars the plan would cost, from the steps of this project that finished
  verdict: Verdict | null
}

// ---- the four states and four verbs the owner sees ----
export type Room = 'working' | 'needs' | 'ready' | 'done'
export type Verb = 'Responder' | 'Aprovar' | 'Ver' | 'Resolver'
export const ROOM_LABEL: Record<Room, string> = { working: 'Trabalhando', needs: 'Precisa de você', ready: 'Pronto pra ver', done: 'Feito' }

// A review need alone is "ready to see"; any other need, or a stage that needs you, is "needs you".
// parked files under done (shelved, not worked on).
export function roomState(stage: Stage, needs: Pick<NeedItem, 'kind'>[]): Room {
  if (stage === 'done' || stage === 'parked') return 'done'
  if (needs.some((n) => n.kind !== 'review')) return 'needs'
  if (needs.length || stage === 'review') return 'ready'
  return stage === 'needs' ? 'needs' : 'working'
}

export function needVerb(kind: NeedKind): Verb {
  return kind === 'plan' || kind === 'mold' ? 'Aprovar' : kind === 'review' || kind === 'failure' ? 'Ver' : kind === 'conflict' || kind === 'finding' || kind === 'timeout' || kind === 'stopped' ? 'Resolver' : 'Responder'
}

// While Lapidar goes round the room is working, even between two rounds when no slice runs
// A room whose open slices all run the cheap way is the plantão (night: true).
export const labelOf = (t: Pick<Task, 'polish'>, room: Room, night = false): string => (room === 'working' && polishing(t) ? workLabel({ lap: { n: Math.max(1, t.polish!.round), of: t.polish!.max } }) : room === 'working' && night ? workLabel({ night }) : ROOM_LABEL[room])
// The two labels of Working: a polish lap and the night shift are not states of their own.
export const isNight = (cards: Pick<Card, 'taskId' | 'status' | 'cheap' | 'model'>[], t: Pick<Task, 'id' | 'mode' | 'lenses'>): boolean => {
  if (t.mode === 'quick') return false // "faço já" is one dev desk, never the plantão
  if (t.lenses.length) return false // lenses are the reviewer path: the room is not the one-desk plantão
  const open = cards.filter((c) => c.taskId === t.id && c.status !== 'done')
  return open.length > 0 && open.every((c) => cheapCard(c, t))
}
export function workLabel(o: { lap?: { n: number; of: number }; night?: boolean }): string {
  return o.night ? 'Plantão, noite' : o.lap ? `Lapidar, volta ${o.lap.n} de ${o.lap.of}` : ROOM_LABEL.working
}

// the stage the list groups a task under: what it is doing, whether or not the owner has to act
export function groupStage(b: Pick<Board, 'cards'>, t: Task): Stage {
  const s = taskStage(b, t)
  if (s !== 'needs') return s
  if (t.conflict) return 'review'
  return stepsOf(b, t).some((c) => c.status === 'doing' || c.status === 'needs') ? 'running' : 'review'
}

const IMPORTANT = (f: Finding) => f.severity !== 'low' && !f.dismissed
export const openFindings = (c: Pick<Card, 'findings'>): Finding[] => c.findings.filter(IMPORTANT)

export function verdictOf(steps: Pick<Card, 'check' | 'findings' | 'status'>[]): Verdict {
  const open = steps.reduce((n, c) => n + openFindings(c).length, 0)
  const noCheck = steps.filter((c) => !c.check).length
  const failed = steps.filter((c) => checkFailed(c)).length
  const parts = [failed && (failed === 1 ? '1 check falhou' : `${failed} checks falharam`), open && `${plural(open, 'achado')} ${open === 1 ? 'aberto' : 'abertos'}`, noCheck && `${plural(noCheck, 'fatia')} sem check`].filter(Boolean) as string[]
  const line = parts.length ? parts.join(', ') : 'Todos os checks passaram'
  return { open, noCheck, failed, line: line[0].toUpperCase() + line.slice(1), primary: open || failed ? 'sendback' : 'accept' }
}

const DEFAULT_STEP_COST = 0.15
// what a step of this project costs: the mean of the finished ones that spent anything
export function stepCost(b: Pick<Board, 'cards'>): number {
  const paid = b.cards.filter((c) => c.status === 'done' && c.costUsd > 0)
  return paid.length ? paid.reduce((s, c) => s + c.costUsd, 0) / paid.length : DEFAULT_STEP_COST
}

function rollup(cs: StepView[]): { sum: CheckSummary; check: TaskCheck } {
  const sum: CheckSummary = { steps: cs.length, withCheck: cs.filter((c) => c.check !== 'none').length, passed: cs.filter((c) => c.check === 'passed').length, failed: cs.filter((c) => c.check === 'failed').length, running: cs.filter((c) => c.check === 'running').length }
  const check: TaskCheck = !sum.steps || !sum.withCheck ? 'none' : sum.failed ? 'failed' : sum.running ? 'running' : sum.passed === sum.steps ? 'passed' : sum.withCheck < sum.steps ? 'partial' : 'pending'
  return { sum, check }
}

export interface ViewOpts { worktreeReady(t: Task): boolean }
export function buildViews(b: Pick<Board, 'tasks' | 'cards' | 'molds'>, asks: AskDto[], o: ViewOpts, stops: Record<string, string> = {}, thinking: string[] = []): { views: Record<string, TaskView>; needs: NeedItem[] } {
  const needs = buildNeeds(b, asks, stops, thinking)
  const per = stepCost(b)
  const views: Record<string, TaskView> = {}
  for (const t of b.tasks) {
    const all = stepsOf(b, t)
    const live = all.filter((c) => c.status !== 'inbox')
    const planned = all.filter((c) => c.proposed && c.status === 'inbox')
    const steps = (planned.length && t.state === 'shaping' ? planned : live).map<StepView>((c) => ({
      id: c.id, title: c.title, status: c.status, agent: c.agent, check: checkState(c), command: c.check?.command ?? '', now: chefDev(c.now), cost: c.costUsd, started: c.started,
      sendBacks: c.sendBacks.length, restarted: resetDue(c), findings: openFindings(c).length,
    }))
    const mine = needs.filter((n) => n.taskId === t.id)
    const worker = all.find((c) => c.status === 'doing') ?? all.find((c) => c.status === 'needs')
    const stage = taskStage(b, t)
    const { sum, check } = rollup(steps)
    const reviewing = live.filter((c) => c.status === 'review' || (stage === 'review' && c.status === 'done'))
    views[t.id] = {
      id: t.id, stage, room: polishing(t) && roomState(stage, mine) === 'ready' ? 'working' : roomState(stage, mine), verb: mine.length ? needVerb(mine[0].kind) : null, group: groupStage(b, t), progress: taskProgress(b, t), steps, needs: mine, since: mine.length ? Math.min(...mine.map((n) => n.at)) : 0,
      cost: all.reduce((s, c) => s + c.costUsd, 0), checks: sum, check,
      now: chefDev(worker?.now || mine[0]?.detail || '') || (stage === 'ready' ? 'Esperando uma mesa livre' : ''), agent: worker?.agent ?? '', running: !!worker && worker.status === 'doing',
      worktreeReady: o.worktreeReady(t), estimate: Math.round(planned.length * per * 100) / 100,
      verdict: stage === 'review' || stage === 'needs' ? verdictOf(reviewing.length ? reviewing : live) : null,
    }
  }
  return { views, needs }
}

// ---- the floor: one desk per agent ----
export type DeskState = 'idle' | 'working' | 'waiting'
export type Sticky = 'done' | 'cur' | 'todo'
export interface Desk {
  key: string; agent: 'brain' | 'builder' | 'reviewer' | 'scout'; name: string; state: DeskState; taskId: string; line: string
  since: number // ms the current step began, 0 when it does not tick
  cost: number
  stickies: Sticky[] // a builder's task as step squares
  board: { text: string; kind: 'plan' | 'ask' }[] // the brain's whiteboard: what waits for an answer
}
export interface DeskInput { parallel: number; brainWorking: string; reviewing: string[]; askWorking: boolean }

// Brain, one builder desk per parallel slot, reviewer, scout. The brain and a builder wait when a need of theirs is open.
export function buildDesks(b: Pick<Board, 'tasks' | 'cards'>, needs: NeedItem[], i: DeskInput): Desk[] {
  const out: Desk[] = []
  const ask = needs.find((n) => (n.kind === 'plan' || n.kind === 'question' || n.kind === 'chat') && !n.cardId)
  const brainTask = ask?.taskId ?? i.brainWorking
  const board = needs.filter((n) => (n.kind === 'plan' || n.kind === 'question') && n.taskId).map((n) => ({ text: `${n.taskId} ${n.kind === 'plan' ? 'plano' : 'pergunta'}`, kind: n.kind === 'plan' ? 'plan' as const : 'ask' as const }))
  out.push({ key: 'brain', agent: 'brain', name: 'o chef', state: ask ? 'waiting' : i.brainWorking ? 'working' : 'idle', taskId: brainTask, line: ask ? `Espera você: ${ask.kind === 'plan' ? 'um plano' : 'uma resposta'}` : i.brainWorking ? 'Lendo o código e escrevendo o plano' : '', since: 0, cost: 0, stickies: [], board })
  const running = b.cards.filter((c) => c.status === 'doing' || c.status === 'needs')
  const lanes = Math.max(i.parallel, running.length)
  for (let n = 0; n < lanes; n++) {
    const c = running[n]
    const nm = lanes > 1 ? (n === 0 ? 'dev' : `dev ${n + 1}`) : 'dev'
    const mine = c ? b.cards.filter((x) => x.taskId === c.taskId && x.status !== 'inbox') : []
    const stickies = mine.map<Sticky>((x) => (x.status === 'done' ? 'done' : x.id === c?.id ? 'cur' : 'todo'))
    out.push(c
      ? { key: `builder${n}`, agent: 'builder', name: nm, state: c.status === 'needs' ? 'waiting' : 'working', taskId: c.taskId, line: c.status === 'needs' ? `Espera você: ${chefDev(c.now) || 'uma pergunta'}` : chefDev(c.now) || 'Trabalhando', since: c.status === 'doing' ? c.started : 0, cost: c.costUsd, stickies, board: [] }
      : { key: `builder${n}`, agent: 'builder', name: nm, state: 'idle', taskId: '', line: '', since: 0, cost: 0, stickies: [], board: [] })
  }
  const rv = i.reviewing[0]
  if (rv) out.push({ key: 'reviewer', agent: 'reviewer', name: 'leitura', state: 'working', taskId: rv, line: `Lendo ${rv}`, since: 0, cost: 0, stickies: [], board: [] }) // the reading desk sits only while it reads
  if (i.askWorking) out.push({ key: 'scout', agent: 'scout', name: 'plantão', state: 'working', taskId: '', line: 'Olhando o código', since: 0, cost: 0, stickies: [], board: [] })
  return out
}

// dollars of cards touched since local midnight (card cost is cumulative, so this counts the cards updated today)
export const midnight = (now = Date.now()): number => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime() }
// chats: the cost of the chats (Ask, task brains) active since then, which main sums, since no card holds it
export const spentToday = (b: Pick<Board, 'cards'>, now = Date.now(), chats = 0): number =>
  b.cards.filter((c) => c.updated >= midnight(now)).reduce((s, c) => s + c.costUsd, chats)

// ---- Memory: CLAUDE.md with the lines learned from send backs marked ----
export interface MdLine { n: number; text: string; learned: boolean; taskId: string }
export interface ClaudeMdView { exists: boolean; lines: MdLine[]; landsAt: number /* the line a new suggestion would take */; truncated: boolean }
const MD_LINES = 400
export function claudeMdView(md: string | null, tasks: Pick<Task, 'id' | 'learned'>[]): ClaudeMdView {
  if (md === null) return { exists: false, lines: [], landsAt: 1, truncated: false }
  const raw = md.split(/\r?\n/)
  let inLearned = false
  const lines = raw.map<MdLine>((text, i) => {
    if (/^#{1,2}\s/.test(text)) inLearned = text.trim() === LEARNED_HEADING
    const item = inLearned ? /^\s*-\s+(.*)$/.exec(text)?.[1]?.trim() : undefined
    const owner = item === undefined ? undefined : tasks.find((t) => t.learned.includes(item))
    return { n: i + 1, text, learned: item !== undefined, taskId: owner?.id ?? '' }
  })
  const MARK = '\u0000'
  const landed = appendLearned(md, MARK).split(/\r?\n/).findIndex((l) => l.includes(MARK)) + 1
  return { exists: true, lines: lines.slice(0, MD_LINES), landsAt: landed, truncated: lines.length > MD_LINES }
}

// ---- Ask -> task ----
// The brief of a task made from an Ask chat: what was asked, what Claude found, the files it looked at. No model call.
export function briefFromChat(items: Item[]): { title: string; brief: string; files: string[]; asked: number } {
  const users = items.filter((i): i is Extract<Item, { k: 'user' }> => i.k === 'user')
  const lastText = [...items].reverse().find((i): i is Extract<Item, { k: 'text' }> => i.k === 'text' && !i.streaming)
  const files: string[] = []
  for (const i of items) {
    if (i.k !== 'tool') continue
    const f = /^(?:Read|Edited|Wrote) (.+)$/.exec(i.summary)?.[1]
    if (f && !files.includes(f)) files.push(f)
  }
  const first = users[0]?.text.replace(/\s+/g, ' ').trim() ?? ''
  const brief = [
    users.length ? `Asked:\n${users.map((u) => `- ${cut(u.text.replace(/\s+/g, ' ').trim(), 300)}`).join('\n')}` : '',
    lastText ? `What Claude found:\n${cut(lastText.text.trim(), 1500)}` : '',
    files.length ? `Files looked at: ${files.slice(0, 8).join(', ')}` : '',
  ].filter(Boolean).join('\n\n')
  return { title: shortTitle(first), brief, files: files.slice(0, 8), asked: users.length }
}

// ---- send back ----
// The findings the owner ticked, as lines for the worker
export function findingLines(findings: Finding[], picked: number[]): string {
  const rows = [...new Set(picked)].filter((i) => Number.isInteger(i) && i >= 0 && i < findings.length).map((i) => findings[i])
  return rows.map((f) => `- ${f.file}${f.line ? `:${f.line}` : ''} ${f.summary}`).join('\n')
}

// ---- the first message of a task's brain thread ----
export const isBrainOpening = (text: string): boolean => /^Task T-\d+: /.test(text) && text.includes('card_create')
export function brainOpening(t: Pick<Task, 'id' | 'title' | 'brief' | 'mode'>): string {
  const head = `Task ${t.id}: ${t.title}${t.brief && t.brief !== t.title ? `\n\n${t.brief}` : ''}`
  const plan = 'Read the code (you may only read), then write the plan: one card_create per step (a thin vertical slice that runs end to end, small enough that one worker can finish it alone, with a check = the command that passes when it is done), then task_update with a title for the room (a short name of up to 5 words), a plain-language summary and the risks. Create every step before you stop.'
  return t.mode === 'interview'
    ? `${head}\n\nThe request is still fuzzy. Before you plan, ask me at most 3 questions, one at a time, with task_ask (a short question, 2 to 4 short options, and recommended = the index of the answer you would pick). Ask only the ones whose answer changes the plan most, and only what you cannot find out by reading the code; for every other open point take your recommended answer and put it in task_update assumptions. Before the first question call task_update with summary = your draft plan in 3 to 5 short lines (the steps, each a vertical slice end to end, and how each is checked). Whatever stays open, put in task_update assumptions. Then ${plan[0].toLowerCase() + plan.slice(1)}`
    : `${head}\n\n${plan}`
}
