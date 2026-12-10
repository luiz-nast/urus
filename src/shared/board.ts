// The kanban board: cards, the only allowed moves, and the mapping from worker events to card state.
// Urus owns every transition; the model only proposes. No Node or DOM imports (the SDK types are type-only).
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { toolSummary } from './chat'
import type { NeedItem, LoopNumbers, Stage } from './tasks'
import type { DetectedCheck } from './checks'
import type { SpendId } from './chef'
import type { Asking } from './triagem'
import type { ClaudeMdView, TaskView } from './sessions'
import { isGrave, parseFindings, parseExplain, plainLine, SEVERITIES, type Autonomy, type Finding, type ReviewPolicy, type Suggestion } from './review'

export const STATUSES = ['inbox', 'ready', 'doing', 'needs', 'review', 'done', 'blocked', 'failed'] as const
export type Status = (typeof STATUSES)[number]
export const STATUS_LABEL: Record<Status, string> = { inbox: 'Caixa de entrada', ready: 'Pronta', doing: 'Em andamento', needs: 'Precisa de você', review: 'Revisão', done: 'Feita', blocked: 'Travada', failed: 'Falhou' }

export interface Evidence { command: string; output: string; ok: boolean; at: number }
// The pass/fail command of a step. Urus runs it after the worker stops; ok is null until it has run.
export interface Check { command: string; output: string; ok: boolean | null; at: number }
// a history entry with from/to is a recado (say): the note is what was said, between two seats of the room
export type SayWho = string // brain, builder, reviewer, you, or a lens (its mold name)
export const LENS_MAX = 2 // lenses of a room, chosen by the brain
export const SEAT_NAMES = ['brain', 'builder', 'reviewer', 'you'] // the team's own desks: never a lens
const sayWho = (v: unknown): v is SayWho => typeof v === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(v)
export interface Shots { before: string; after: string; at: number } // before: '' when the base would not start
export interface Entry { at: number; status: Status; note: string; from?: SayWho; to?: SayWho }
export interface Card {
  id: string
  title: string
  goal: string
  acceptance: string[]
  status: Status
  agent: string // mold name; '' runs a plain worker
  model: string // '' lets the mold decide
  dependsOn: string[]
  files: string[] // relative to the project, "/" separated
  evidence: Evidence[]
  costUsd: number
  createdBy: 'human' | 'orchestrator'
  taskId: string // every card belongs to a task
  check: Check | null // null: nothing proves this step, so the owner is the test suite
  sendBacks: string[] // the reason of each Send back; the second one restarts the worker fresh
  proposed: boolean // part of a plan that waits for approval
  now: string // live one-liner
  reason: string // why it is blocked or failed
  summary: string // what the worker said when it finished
  changed: string // its "What changed" section, in plain words
  why: string // its "Why" section
  findings: Finding[] // what the optional reviewer found; empty when it did not run or found nothing
  notes: string[] // reviewer notes and "send back" notes
  sendBack: string // pending note: the runner resumes this card's worker with it
  diff: string
  started: number // ms when the current run began, 0 when not running
  history: Entry[]
  cheap: boolean // a small slice with its files listed and a check: it starts on Haiku and climbs to Sonnet (see ladder in the runner)
  shots: Shots | null // the photos of the room's screen (B8): file names under <worktree>/.urus/shots/; null until a slice that touches a screen is green
  created: number
  updated: number
}
export interface ProposedMold { name: string; description: string; tools: string[]; model: string; prompt: string; at: number }
export const TASK_MODES = ['quick', 'plan', 'interview'] as const
export type TaskMode = (typeof TASK_MODES)[number]
// The stored part of a task's stage; the rest is derived from its cards (see taskStage in tasks.ts).
export const TASK_STATES = ['shaping', 'open', 'merged', 'parked'] as const
export type TaskState = (typeof TASK_STATES)[number]
// The question the brain asks in an interview: the owner answers with a chip (1 to 4) or in words.
// A room made at the counter (the balcão): what the triage said, shown on the "Agora:" line. null for a room made some other way.
export const TRIAGE_ROUTES = ['ja', 'conversar'] as const
export type TriageRoute = (typeof TRIAGE_ROUTES)[number]
export interface TaskTriage { route: TriageRoute; reason: string; ready: string; at: number } // ready: the "pronto quando" line, shown, never run
export interface TaskAsk { text: string; options: string[]; n: number; pick: number } // pick: the option the brain recommends (0-based)
export interface Preview { command: string; url: string; ok: boolean }
// What the Vitrine keeps of an accepted room: the owner-facing line, the area (the filter), the "pronto quando" lines and the two photos (file names under .urus/vitrine/)
export interface Showcase { line: string; area: string; at: number; lines: string[]; before: string; after: string }
// Lapidar: after the plan the room goes round: the lenses look, the brain makes up to 3 slices, builder, check and reviewer do them. It stops at `max` rounds, with no important point, when the room budget is used up, when the owner says enough, or when a slice needs the owner.
export const POLISH_MAX = 3
export const POLISH_CARDS = 6 // the room may spend this many cards' budgets in all
export const POLISH_STOPS = ['rounds', 'clean', 'budget', 'luiz', 'stuck'] as const
export type PolishStop = (typeof POLISH_STOPS)[number]
export interface PolishRound { points: string[]; cards: string[] } // what the lenses found and the slices made from it
export interface Polish { round: number; max: number; stop: PolishStop | ''; rounds: PolishRound[] } // stop '' while it goes on; rounds[round - 1] is the round in hand
export interface Task {
  id: string
  title: string
  brief: string
  mode: TaskMode
  state: TaskState
  sessionId: string // the brain thread of this task, '' until it has one
  branch: string // urus/<task>, '' until the worktree exists
  worktree: string
  base: string // the branch that was current when the worktree was made; the merge goes back into it
  summary: string // plain-language plan summary, set by the brain
  risks: string[]
  learned: string[] // lines offered for CLAUDE.md after a send back
  conflict: string // why the merge stopped; '' when there is none
  conflictFiles: string[] // the files that conflict, relative to the project
  ask: TaskAsk | null // the interview question that waits for an answer
  asked: number // how many questions the brain asked so far
  deep: boolean // the chef may ask as many questions as it needs; "Faz assim mesmo" (startNow) turns it off
  triage: TaskTriage | null // the counter's route for this room; null when it was not made at the counter
  assumptions: string[] // open points the brain decided by itself
  created: number
  updated: number
  accepted: number // ms the task was merged, 0 while it is not
  preview: Preview | null // how the room starts the app for its photos; ok is the owner's yes for a command the brain wrote
  showcase: Showcase | null // set when the room is accepted; the Vitrine reads it
  tests: Record<string, number> // per check command: the most tests a passing run of it showed; that count may not fall below it. A new command starts fresh
  lenses: string[] // 0 to LENS_MAX mold names that look at each finished slice, read only
  polish: Polish | null // set when the owner starts Lapidar
}
export interface Board { v: 2; next: number; nextTask: number; nextSuggestion: number; tasks: Task[]; cards: Card[]; molds: ProposedMold[]; suggestions: Suggestion[] }

export const emptyBoard = (): Board => ({ v: 2, next: 1, nextTask: 1, nextSuggestion: 1, tasks: [], cards: [], molds: [], suggestions: [] })

export const LEGACY_TITLE = 'Trabalho anterior'
export function addTask(b: Board, i: { title: string; brief?: string; mode?: TaskMode; state?: TaskState }, at = Date.now()): Task {
  const t: Task = { id: `T-${b.nextTask++}`, title: i.title, brief: i.brief ?? '', mode: i.mode ?? 'plan', state: i.state ?? 'open', sessionId: '', branch: '', worktree: '', base: '', summary: '', risks: [], learned: [], conflict: '', conflictFiles: [], ask: null, asked: 0, deep: false, triage: null, assumptions: [], created: at, updated: at, accepted: 0, preview: null, showcase: null, tests: {}, lenses: [], polish: null }
  b.tasks.push(t)
  return t
}
// cards made outside a task (the board UI of today) land in one open "Earlier work" task
const legacyTask = (b: Board, at: number): Task => b.tasks.find((t) => t.title === LEGACY_TITLE && t.state === 'open') ?? addTask(b, { title: LEGACY_TITLE }, at)

// every move a card may make, whoever asks for it
export const MOVES: Record<Status, Status[]> = {
  inbox: ['ready'],
  ready: ['inbox', 'doing', 'blocked'],
  doing: ['needs', 'review', 'failed', 'blocked'],
  needs: ['doing', 'failed'],
  review: ['done', 'doing'],
  blocked: ['ready', 'failed'],
  failed: ['ready'],
  done: [],
}
export const canMove = (from: Status, to: Status): boolean => MOVES[from].includes(to)

export class BoardError extends Error {}
const now = () => Date.now()
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const oneLineOf = (s: string) => s.replace(/\s+/g, ' ').trim()

export function find(b: Board, id: string): Card {
  const c = b.cards.find((x) => x.id === id)
  if (!c) throw new BoardError(`Não existe a fatia ${id}`)
  return c
}

function put(c: Card, to: Status, note: string, at: number): void {
  if (c.status !== to) c.history.push({ at, status: to, note: cut(note, 200) })
  c.status = to
  c.updated = at
}

export interface NewCard { title: string; goal: string; acceptance?: string[]; agent?: string; model?: string; cheap?: boolean; dependsOn?: string[]; taskId?: string; check?: string }
export function addCard(b: Board, i: NewCard, by: Card['createdBy'], at = now()): Card {
  const taskId = i.taskId ?? legacyTask(b, at).id
  if (!b.tasks.some((t) => t.id === taskId)) throw new BoardError(`Não existe a sala ${taskId}`)
  const check = i.check?.trim()
  const c: Card = {
    id: `C-${b.next++}`, title: i.title, goal: i.goal, acceptance: i.acceptance ?? [], status: 'inbox', agent: i.agent ?? '', model: i.model ?? '',
    dependsOn: i.dependsOn ?? [], files: [], evidence: [], costUsd: 0, createdBy: by, taskId, check: check ? { command: check, output: '', ok: null, at: 0 } : null, sendBacks: [], proposed: by === 'orchestrator', now: '', reason: '', summary: '', changed: '', why: '', findings: [],
    notes: [], sendBack: '', diff: '', started: 0, history: [{ at, status: 'inbox', note: by === 'orchestrator' ? 'Proposta pelo chef' : 'Criada por você' }], cheap: i.cheap === true, shots: null, created: at, updated: at,
  }
  b.cards.push(c)
  return c
}

export function moveCard(b: Board, id: string, to: Status, note = '', at = now()): Card {
  const c = find(b, id)
  if (!canMove(c.status, to)) throw new BoardError(`${c.id} está em "${STATUS_LABEL[c.status]}" e não pode ir para "${STATUS_LABEL[to]}".`)
  put(c, to, note, at)
  if (to !== 'blocked' && to !== 'failed') c.reason = ''
  return c
}

// Approve a plan: the chosen proposed cards go Inbox -> Ready. Returns how many moved.
export function approve(b: Board, ids: string[], at = now()): number {
  let n = 0
  for (const id of ids) {
    const c = find(b, id)
    if (c.status !== 'inbox') throw new BoardError(`${c.id} já está em "${STATUS_LABEL[c.status]}"`)
    c.proposed = false
    put(c, 'ready', 'Plano aprovado', at)
    n++
  }
  // the rest of that plan stays in the Inbox as ideas; a task still being shaped is open now
  const tasks = new Set(ids.map((id) => find(b, id).taskId))
  for (const c of b.cards) if (c.proposed && c.status === 'inbox' && tasks.has(c.taskId)) c.proposed = false
  for (const t of b.tasks) if (tasks.has(t.id) && t.state === 'shaping') { t.state = 'open'; t.updated = at }
  return n
}

// Drop the cards of a plan nobody approved: one task's, or every task's when none is named.
export function discardPlan(b: Board, taskId?: string): number {
  const gone = (c: Card) => c.proposed && (!taskId || c.taskId === taskId)
  const n = b.cards.filter(gone).length
  b.cards = b.cards.filter((c) => !gone(c))
  return n
}

export function accept(b: Board, id: string, at = now()): Card {
  const c = moveCard(b, id, 'done', 'Aceita por você', at)
  c.now = ''
  c.started = 0
  return c
}

export function sendBack(b: Board, id: string, note: string, at = now()): Card {
  const n = note.trim()
  if (!n) throw new BoardError('Diga ao agente o que mudar')
  const c = moveCard(b, id, 'doing', `Devolvida: ${n}`, at)
  c.sendBack = cut(n, 2000)
  c.sendBacks.push(cut(n, 2000))
  c.notes.push(`Você: ${cut(n, 500)}`)
  c.now = 'Esperando para recomeçar'
  c.summary = ''
  return c
}

export function retry(b: Board, id: string, at = now()): Card {
  const c = moveCard(b, id, 'ready', 'Tentar de novo', at)
  c.reason = ''
  c.now = ''
  return c
}

// A step the next one may build on: accepted, or waiting for the owner's look with a green check and no grave finding (the sala provada:
// the check is the proof, the owner sees the room at the end). A step with no check still waits for the owner.
export const proved = (c: Pick<Card, 'status' | 'check' | 'findings'>): boolean => c.status === 'done' || (c.status === 'review' && c.check?.ok === true && !c.findings.some(isGrave))

// The card the runner starts next: a sent-back card first, then the first Ready one whose dependencies are proved.
// `skip` holds task ids that must not start now (a step of theirs already runs, or they are parked).
// A card runs the cheap way when the brain marked it (cheap) or its room is a Rápido; a card with a model of its own keeps it.
export const cheapCard = (c: Pick<Card, 'cheap' | 'model'>, t?: Pick<Task, 'mode'>): boolean => !c.model && (c.cheap || t?.mode === 'quick')

export function nextCard(cards: Card[], skip: ReadonlySet<string> = new Set()): Card | undefined {
  const done = new Set(cards.filter(proved).map((c) => c.id))
  const open = cards.filter((c) => !skip.has(c.taskId))
  return open.find((c) => c.status === 'doing' && c.sendBack) ?? open.find((c) => c.status === 'ready' && c.dependsOn.every((x) => done.has(x)))
}

// ---- events from a worker run ----
export type BoardEvent =
  | { t: 'start' }
  | { t: 'now'; text: string }
  | { t: 'ask'; title: string }
  | { t: 'answered'; ok: boolean; left?: number } // left: asks of the card still waiting
  | { t: 'file'; path: string }
  | { t: 'cost'; usd: number }
  | { t: 'review'; evidence: Evidence[]; summary: string }
  | { t: 'fail'; reason: string }
  | { t: 'diff'; text: string }
  | { t: 'check'; ok: boolean; output: string } // Urus ran the step's check
  | { t: 'findings'; findings: Finding[]; usd: number } // the reviewer finished; its cost adds to the card's
  | { t: 'shots'; shots: Shots } // Urus photographed the screen after a green check
  | { t: 'say'; from: SayWho; to: SayWho; text: string } // a hand-over between two seats of the room, kept in the history

export function applyEvent(b: Board, id: string, e: BoardEvent, at = now()): Card {
  const c = find(b, id)
  switch (e.t) {
    case 'start':
      if (c.status === 'ready') { put(c, 'doing', 'Dev começou', at); c.reason = '' } else if (c.status !== 'doing') throw new BoardError(`${c.id} não pode começar de "${STATUS_LABEL[c.status]}"`)
      c.started = at
      c.sendBack = ''
      c.findings = [] // they judged the last run
      if (c.check) c.check = { ...c.check, ok: null } // a new run, the last verdict no longer counts
      c.now = 'Começando'
      break
    case 'now': if (c.status === 'doing' || c.status === 'ready') c.now = cut(e.text, 140); break
    case 'ask': if (c.status === 'doing') { put(c, 'needs', e.title, at); c.now = cut(e.title, 140) } else if (c.status === 'needs') { c.history.push({ at, status: 'needs', note: cut(e.title, 200) }); c.now = cut(e.title, 140) } break
    case 'answered':
      if (c.status === 'needs' && !e.left) {
        if (e.ok) { put(c, 'doing', 'Permitido', at); c.now = 'De volta ao trabalho' } else { put(c, 'doing', 'Negado; seguindo', at); c.now = 'Negado, procurando outro jeito' }
      }
      break
    case 'file': if (!c.files.includes(e.path) && c.files.length < 200) c.files.push(e.path); break
    case 'cost': c.costUsd = Math.max(c.costUsd, Math.round(e.usd * 1e6) / 1e6); break
    case 'review':
      if (c.status === 'doing') { put(c, 'review', 'O agente terminou, com evidências', at); if (e.evidence.length) c.evidence = e.evidence.slice(-5); c.summary = cut(e.summary, 4000); Object.assign(c, parseExplain(e.summary)); c.now = ''; c.started = 0; Object.assign(c.history[c.history.length - 1], { from: 'builder', to: 'you', note: `Terminei${plainLine(c.changed || e.summary) ? ': ' + cut(plainLine(c.changed || e.summary), 280) : '.'}` }) } // the status entry is also the builder's recado
      break
    case 'fail':
      if (c.status === 'doing' || c.status === 'needs') { put(c, 'failed', e.reason, at); c.reason = cut(e.reason, 500); c.now = ''; c.started = 0 }
      break
    case 'diff': c.diff = cut(e.text, 4000); break
    case 'findings':
      if (c.status === 'review') {
        c.findings = e.findings.slice(0, 8); c.costUsd = Math.round((c.costUsd + e.usd) * 1e6) / 1e6
        const n = e.findings.length
        c.history.push({ at, status: 'review', note: n ? `${n === 1 ? 'Um ponto' : `${n} pontos`}: ${cut(oneLineOf([...e.findings].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))[0].summary), 160)}` : 'Li a diff. Nada a apontar.', from: 'reviewer', to: 'builder' })
      }
      break
    case 'shots': c.shots = e.shots; break
    case 'say': c.history.push({ at, status: c.status, note: cut(e.text, 300), from: e.from, to: e.to }); break
    case 'check': if (c.check) c.check = { ...c.check, ok: e.ok, output: cut(e.output.trim(), 800), at }; break
  }
  c.updated = at
  return c
}

const RESUMED = 'Retomada depois de reiniciar'

// What the app left behind when it closed: nothing is running. The slice goes back to Ready once (the room goes on by itself);
// one that was already resumed fails, so a crash that repeats cannot loop.
export function recover(b: Board, at = now()): number {
  let n = 0
  for (const c of b.cards) {
    if (c.status === 'doing' || c.status === 'needs') {
      if (c.history.some((h) => h.note === RESUMED)) {
        put(c, 'failed', 'O Urus fechou com esta fatia rodando', at)
        c.reason = 'O Urus fechou com esta fatia rodando. Tente de novo para recomeçar.'
      } else put(c, 'ready', RESUMED, at)
      c.now = ''
      c.started = 0
      n++
    }
  }
  return n
}

// ---- messages of a worker run -> events ----
type Block = { type: string; [k: string]: unknown }
const blocks = (c: unknown): Block[] => (Array.isArray(c) ? (c as Block[]) : [])

export interface RunTrack { bash: Map<string, string>; evidence: Evidence[]; text: string }
export const newTrack = (): RunTrack => ({ bash: new Map(), evidence: [], text: '' })

// One SDK message of a worker run: live one-liners and evidence. Pure; the runner applies the events.
export function messageEvents(m: SDKMessage, track: RunTrack, cwd: string, at = now()): BoardEvent[] {
  const msg = m as unknown as { type: string; subtype?: string; message?: { content?: unknown }; [k: string]: unknown }
  const out: BoardEvent[] = []
  if (msg.type === 'assistant') {
    for (const b of blocks(msg.message?.content)) {
      if (b.type === 'tool_use') {
        const input = (b.input ?? {}) as Record<string, unknown>
        if (b.name === 'Bash') track.bash.set(String(b.id), String(input.command ?? ''))
        out.push({ t: 'now', text: toolSummary(String(b.name), input, cwd) })
      } else if (b.type === 'text') track.text = String(b.text ?? '')
    }
  } else if (msg.type === 'user') {
    for (const b of blocks(msg.message?.content)) {
      if (b.type !== 'tool_result' || !track.bash.has(String(b.tool_use_id))) continue
      const raw = typeof b.content === 'string' ? b.content : blocks(b.content).filter((x) => x.type === 'text').map((x) => String(x.text ?? '')).join('\n')
      const command = track.bash.get(String(b.tool_use_id)) ?? ''
      track.bash.delete(String(b.tool_use_id))
      track.evidence.push({ command: cut(command, 300), output: cut(raw.trim(), 800), ok: b.is_error !== true && !/^Exit code [1-9]/.test(raw), at })
      if (track.evidence.length > 8) track.evidence.shift()
    }
  } else if (msg.type === 'system') {
    if (msg.subtype === 'task_started') out.push({ t: 'now', text: `Agente: ${cut(String(msg.description ?? ''), 100)}` })
    else if (msg.subtype === 'task_progress') {
      const text = String(msg.summary ?? '') || (msg.last_tool_name ? `Usando ${String(msg.last_tool_name)}` : String(msg.description ?? ''))
      if (text) out.push({ t: 'now', text })
    }
  }
  return out
}

const WHY: Record<string, string> = {
  error_max_budget_usd: 'O orçamento desta fatia acabou.',
  error_max_turns: 'Parou no limite de turnos.',
  error_during_execution: 'Parou por causa de um erro.',
}

// The result message ends a run: cost always, then review (success) or failure.
export function resultEvents(m: SDKMessage, track: RunTrack, o: { stopped: boolean; cap: number }): BoardEvent[] {
  const r = m as unknown as { subtype?: string; is_error?: boolean; total_cost_usd?: number; result?: string; errors?: string[] }
  const out: BoardEvent[] = [{ t: 'cost', usd: Number(r.total_cost_usd ?? 0) }]
  if (o.stopped) out.push({ t: 'fail', reason: 'Parado por você.' })
  else if (r.subtype === 'success' && r.is_error !== true) out.push({ t: 'review', evidence: track.evidence.slice(), summary: String(r.result || track.text || '') })
  else {
    const base = r.subtype === 'error_max_budget_usd' ? `O orçamento desta fatia ($${o.cap}) acabou.` : WHY[String(r.subtype)] ?? (r.is_error ? String(r.result || 'Parou por causa de um erro.') : 'Parou.')
    out.push({ t: 'fail', reason: `${base}${r.errors?.length ? ' ' + r.errors.join(' ') : ''}` })
  }
  return out
}

// ---- badges and counts ----
// a real test run; a failing build or lint alone is not a test result
const TEST_RUN_RE = /\b(?:(?:npm|pnpm|yarn|bun)(?:\s+run)?\s+test\w*|npx\s+(?:vitest|jest)|vitest|jest|pytest|go\s+test|cargo\s+test|dotnet\s+test|mvn\s+(?:\S+\s+)*test)\b/i
export type EvidenceBadge = 'tests' | 'fail' | 'proof' | 'none'
export function evidenceBadge(c: Pick<Card, 'evidence'>): EvidenceBadge {
  if (c.evidence.length === 0) return 'none'
  const runs = c.evidence.filter((e) => TEST_RUN_RE.test(e.command))
  if (runs.some((e) => !e.ok)) return 'fail'
  return runs.length ? 'tests' : 'proof'
}

export interface AskDto { id: string; sessionId: string; cardId: string | null; tool: string; title: string; detail: string; at: number }

// Needs you: every pending ask, each card that waits without one, the plan, proposed molds.
export function needsCount(b: Pick<Board, 'cards' | 'molds'>, asks: AskDto[], thinking: string[] = []): number {
  const withAsk = new Set(asks.map((a) => a.cardId).filter(Boolean))
  const cards = b.cards.filter((c) => c.status === 'needs' && !withAsk.has(c.id)).length
  const plan = b.cards.some((c) => c.proposed && c.status === 'inbox' && !thinking.includes(c.taskId ?? '')) ? 1 : 0 // a plan the chef is still writing waits
  return asks.length + cards + plan + b.molds.length
}

// ---- schema check for board.json: a damaged file is reported, never overwritten ----
const isStr = (v: unknown): v is string => typeof v === 'string'
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter(isStr) : [])
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

const checkOf = (v: unknown): Check | null => {
  const e = v as Record<string, unknown> | null
  return e && typeof e === 'object' && isStr(e.command) && e.command.trim() ? { command: e.command, output: isStr(e.output) ? e.output : '', ok: typeof e.ok === 'boolean' ? e.ok : null, at: num(e.at) } : null
}

// A preview is a shell command plus the page to photograph. The page must be on this machine: a plan cannot send the photo bot elsewhere.
export const PREVIEW_URL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?(\/\S*)?$/
export const SHOT_FILE = /^[\w-]+\.png$/ // the photos live in one folder: a name from a shared file never walks out of it
const triageOf = (v: unknown): TaskTriage | null => {
  const o = v as Partial<TaskTriage> | null
  return o && typeof o === 'object' && TRIAGE_ROUTES.some((r) => r === o.route) ? { route: o.route as TriageRoute, reason: isStr(o.reason) ? o.reason : '', ready: isStr(o.ready) ? o.ready : '', at: num(o.at) } : null
}
const previewOf = (v: unknown): Preview | null => {
  const p = v as Record<string, unknown> | null
  return p && typeof p === 'object' && isStr(p.command) && p.command.trim() && isStr(p.url) && PREVIEW_URL.test(p.url) ? { command: p.command.trim().slice(0, 300), url: p.url, ok: p.ok === true } : null
}
const shotsOf = (v: unknown): Shots | null => {
  const p = v as Record<string, unknown> | null
  const name = (x: unknown) => (isStr(x) && SHOT_FILE.test(x) ? x : '')
  return p && typeof p === 'object' && name(p.after) ? { before: name(p.before), after: name(p.after), at: num(p.at) } : null
}

const polishOf = (v: unknown): Polish | null => {
  const p = v as Record<string, unknown> | null
  if (!p || typeof p !== 'object') return null
  const rounds = (Array.isArray(p.rounds) ? p.rounds : []).slice(0, POLISH_MAX).map((r: Record<string, unknown>) => ({ points: strs(r?.points).slice(0, 3), cards: strs(r?.cards).slice(0, 3) }))
  return { round: Math.min(rounds.length, Math.max(0, Math.floor(num(p.round)))), max: POLISH_MAX, stop: POLISH_STOPS.find((x) => x === p.stop) ?? '', rounds }
}
const showcaseOf = (v: unknown): Showcase | null => {
  const p = v as Record<string, unknown> | null
  const name = (x: unknown) => (isStr(x) && SHOT_FILE.test(x) ? x : '')
  return p && typeof p === 'object' && isStr(p.line) && p.line.trim() ? { line: p.line, area: isStr(p.area) ? p.area : '', at: num(p.at), lines: strs(p.lines), before: name(p.before), after: name(p.after) } : null
}

const askOf = (v: unknown): TaskAsk | null => {
  const a = v as Record<string, unknown> | null
  return a && typeof a === 'object' && isStr(a.text) && a.text.trim() ? { text: a.text, options: strs(a.options).slice(0, 4), n: Math.max(1, num(a.n, 1)), pick: Math.min(Math.max(0, Math.floor(num(a.pick))), Math.max(0, strs(a.options).slice(0, 4).length - 1)) } : null
}

// Version 1 boards (cards only) and version 2 boards both load; a v1 board comes back as v2 and is saved as v2 on the next change.
export function parseBoard(text: string): { ok: true; board: Board } | { ok: false; message: string } {
  let j: unknown
  try { j = JSON.parse(text) } catch (e) { return { ok: false, message: `board.json não é um JSON válido (${e instanceof Error ? e.message : String(e)})` } }
  const o = j as { v?: unknown; next?: unknown; nextTask?: unknown; nextSuggestion?: unknown; tasks?: unknown; cards?: unknown; molds?: unknown; suggestions?: unknown }
  if (!o || typeof o !== 'object' || (o.v !== 1 && o.v !== 2) || !Array.isArray(o.cards) || (o.v === 2 && !Array.isArray(o.tasks))) return { ok: false, message: 'board.json não parece um quadro do Urus (versão 1 ou 2)' }
  const tasks: Task[] = []
  const tseen = new Set<string>()
  for (const raw of (o.v === 2 ? o.tasks : []) as Record<string, unknown>[]) {
    if (!raw || typeof raw !== 'object' || !isStr(raw.id) || !/^T-\d+$/.test(raw.id) || !isStr(raw.title) || tseen.has(raw.id)) return { ok: false, message: `board.json tem uma sala inválida (${isStr(raw?.id) ? raw.id : 'no id'})` }
    tseen.add(raw.id)
    tasks.push({
      id: raw.id, title: raw.title, brief: isStr(raw.brief) ? raw.brief : '', mode: TASK_MODES.find((m) => m === raw.mode) ?? 'plan', state: TASK_STATES.find((m) => m === raw.state) ?? 'open',
      sessionId: isStr(raw.sessionId) ? raw.sessionId : '', branch: raw.branch === `urus/${raw.id}` ? raw.branch : '', worktree: isStr(raw.worktree) && raw.worktree.split(/[\\/]/).pop() === raw.id ? raw.worktree : '', // the file is shared through git: only the places Urus makes are believed
       base: isStr(raw.base) ? raw.base : '', summary: isStr(raw.summary) ? raw.summary : '',
      risks: strs(raw.risks), learned: strs(raw.learned), conflict: isStr(raw.conflict) ? raw.conflict : '', conflictFiles: strs(raw.conflictFiles), ask: askOf(raw.ask), asked: num(raw.asked), deep: raw.deep === true || (!('triage' in raw) && raw.state === 'shaping' && raw.mode !== 'quick' && num(raw.asked) < 3), /* a room saved before the cap went away keeps asking */ triage: triageOf(raw.triage), assumptions: strs(raw.assumptions), created: num(raw.created), updated: num(raw.updated), accepted: num(raw.accepted), preview: previewOf(raw.preview), showcase: showcaseOf(raw.showcase), tests: Object.fromEntries(Object.entries(raw.tests && typeof raw.tests === 'object' ? raw.tests : {}).filter(([, n]) => typeof n === 'number' && Number.isFinite(n))) as Record<string, number>, polish: polishOf(raw.polish), lenses: strs(raw.lenses).filter((l) => sayWho(l) && !SEAT_NAMES.includes(l)).slice(0, LENS_MAX), // an old number is dropped: the base starts again
    })
  }
  const cards: Card[] = []
  const seen = new Set<string>()
  for (const raw of o.cards as Record<string, unknown>[]) {
    if (!raw || typeof raw !== 'object' || !isStr(raw.id) || !/^C-\d+$/.test(raw.id) || !isStr(raw.title) || !STATUSES.includes(raw.status as Status) || seen.has(raw.id)) {
      return { ok: false, message: `board.json tem uma fatia inválida (${isStr(raw?.id) ? raw.id : 'sem id'})` }
    }
    seen.add(raw.id)
    cards.push({
      id: raw.id, title: raw.title, goal: isStr(raw.goal) ? raw.goal : '', acceptance: strs(raw.acceptance), status: raw.status as Status,
      agent: isStr(raw.agent) ? raw.agent : '', model: isStr(raw.model) ? raw.model : '', dependsOn: strs(raw.dependsOn), files: strs(raw.files),
      evidence: Array.isArray(raw.evidence) ? (raw.evidence as Record<string, unknown>[]).filter((e) => e && isStr(e.command)).map((e) => ({ command: String(e.command), output: isStr(e.output) ? e.output : '', ok: e.ok !== false, at: num(e.at) })) : [],
      costUsd: num(raw.costUsd), createdBy: raw.createdBy === 'human' ? 'human' : 'orchestrator', taskId: isStr(raw.taskId) ? raw.taskId : '', check: checkOf(raw.check), sendBacks: strs(raw.sendBacks), proposed: raw.proposed === true,
      now: isStr(raw.now) ? raw.now : '', reason: isStr(raw.reason) ? raw.reason : '', summary: isStr(raw.summary) ? raw.summary : '', changed: isStr(raw.changed) ? raw.changed : '', why: isStr(raw.why) ? raw.why : '', findings: parseFindings(JSON.stringify(raw.findings ?? []), true) ?? [], notes: strs(raw.notes),
      sendBack: isStr(raw.sendBack) ? raw.sendBack : '', diff: isStr(raw.diff) ? raw.diff : '', started: num(raw.started),
      cheap: raw.cheap === true, history: Array.isArray(raw.history) ? (raw.history as Record<string, unknown>[]).filter((h) => h && STATUSES.includes(h.status as Status)).map((h) => ({ at: num(h.at), status: h.status as Status, note: isStr(h.note) ? h.note : '', ...(sayWho(h.from) && sayWho(h.to) ? { from: h.from, to: h.to } : {}) })) : [],
      shots: shotsOf(raw.shots), created: num(raw.created), updated: num(raw.updated),
    })
  }
  const molds = Array.isArray(o.molds)
    ? (o.molds as Record<string, unknown>[]).filter((m) => m && isStr(m.name)).map((m) => ({ name: String(m.name), description: isStr(m.description) ? m.description : '', tools: strs(m.tools), model: isStr(m.model) ? m.model : 'sonnet', prompt: isStr(m.prompt) ? m.prompt : '', at: num(m.at) }))
    : []
  const maxId = cards.reduce((n, c) => Math.max(n, Number(c.id.slice(2))), 0)
  const maxTask = tasks.reduce((n, t) => Math.max(n, Number(t.id.slice(2))), 0)
  const suggestions: Suggestion[] = Array.isArray(o.suggestions)
    ? (o.suggestions as Record<string, unknown>[]).filter((x) => x && isStr(x.id) && /^S-\d+$/.test(x.id) && isStr(x.line) && x.line.trim()).map((x) => ({ id: String(x.id), taskId: isStr(x.taskId) ? x.taskId : '', cardId: isStr(x.cardId) ? x.cardId : '', line: String(x.line), at: num(x.at) }))
    : []
  const maxSug = suggestions.reduce((n, x) => Math.max(n, Number(x.id.slice(2))), 0)
  const board: Board = { v: 2, next: Math.max(num(o.next, 1), maxId + 1), nextTask: Math.max(num(o.nextTask, 1), maxTask + 1), nextSuggestion: Math.max(num(o.nextSuggestion, 1), maxSug + 1), tasks, cards, molds, suggestions }
  migrate(board)
  return { ok: true, board }
}

// Every card belongs to a task: orphans (all cards of a v1 board) go under one "Earlier work" task.
// Work that was all accepted already counts as merged, so old boards do not ask for approvals.
function migrate(b: Board): void {
  const known = new Set(b.tasks.map((t) => t.id))
  const orphans = b.cards.filter((c) => !known.has(c.taskId))
  if (!orphans.length) return
  const first = Math.min(...orphans.map((c) => c.created || Infinity))
  const t = addTask(b, { title: LEGACY_TITLE }, Number.isFinite(first) ? first : Date.now())
  for (const c of orphans) c.taskId = t.id
  t.updated = Math.max(...orphans.map((c) => c.updated))
  if (orphans.every((c) => c.status === 'done')) { t.state = 'merged'; t.accepted = t.updated }
}

// ---- the home strip: what needs the owner and what is being worked on, across projects ----
export interface StripRow { slug: string; name: string; card: string; title: string; kind: 'permission' | 'card' | 'plan' | 'mold' | 'chat'; askId: string; detail?: string; cost: number; now: string }
export interface Strip { needs: StripRow[]; working: StripRow[] }
export interface StripSource { slug: string; name: string; board: Board | null; asks: AskDto[]; thinking?: string[] }

export function buildStrip(src: StripSource[]): Strip {
  const out: Strip = { needs: [], working: [] }
  for (const s of src) {
    const row = (p: Partial<StripRow>): StripRow => ({ slug: s.slug, name: s.name, card: '', title: '', kind: 'card', askId: '', cost: 0, now: '', ...p })
    const asked = new Set<string>()
    for (const a of s.asks) {
      const card = a.cardId ? s.board?.cards.find((c) => c.id === a.cardId) : undefined
      if (a.cardId) asked.add(a.cardId)
      out.needs.push(row({ card: a.cardId ?? '', title: card ? `${card.title}: ${a.title}` : a.title, kind: a.cardId ? 'permission' : 'chat', askId: a.id, detail: a.detail }))
    }
    const b = s.board
    if (!b) continue
    for (const c of b.cards) {
      if (c.status === 'needs' && !asked.has(c.id)) out.needs.push(row({ card: c.id, title: `${c.title}: ${c.now || 'espera você'}` }))
      else if (c.status === 'doing') out.working.push(row({ card: c.id, title: c.title, cost: c.costUsd, now: c.now }))
    }
    const plan = b.cards.filter((c) => c.proposed && c.status === 'inbox' && !s.thinking?.includes(c.taskId ?? '')).length // a plan the chef is still writing waits
    if (plan) out.needs.push(row({ title: `Um plano de ${plan} ${plan === 1 ? 'fatia espera' : 'fatias esperam'} aprovação`, kind: 'plan' }))
    for (const m of b.molds) out.needs.push(row({ title: `Novo agente "${m.name}" espera aprovação`, kind: 'mold' }))
  }
  return out
}

// ---- what main sends to a project window, and what the window may ask for ----
// derived for the screens by buildViews and friends (sessions.ts); main fills it, the renderer only draws it
export interface BoardSnap {
  tasks: Task[]; loop: LoopNumbers; cards: Card[]; molds: ProposedMold[]; suggestions: Suggestion[]; asks: AskDto[]; corrupt: string | null; running: string | null; queued: number; cardCap: number; roomCap: number; parallel: number; reviewer: ReviewPolicy; autonomy: Autonomy; asking: Asking
  views: Record<string, TaskView> // by task id
  needs: NeedItem[] // the whole queue, most blocking first
  reviewing: string[] // task ids a reviewer reads right now
  shooting: string[] // task ids whose photo is being taken right now
  thinking?: string[] // task ids whose chef is still replying: the plan waits until it is whole
  hasPreview: boolean // project.json already says how to start the app: the room never asks for it
  checks: DetectedCheck[] // what Urus found in the project files
  claudeMd: ClaudeMdView
  commits: boolean // false: the project has no commit yet, the first run asks for one
  trusted: boolean
  spent: number // dollars spent today
  usage: PlanUsage | null // how much of the Claude plan the account has used; null when the Claude app left no reading
}
/** Percent of the plan used, as the Claude desktop app last wrote it. */
export interface PlanUsage { week: number; session: number | null; at: number }
export type BoardAct =
  | { a: 'approve'; ids: string[] }
  | { a: 'discard'; task?: string } // the plan nobody approved: one task's, or every task's
  | { a: 'accept'; id: string }
  // findings: indexes of the findings the owner ticked; learn: the CLAUDE.md line to add now (undefined: the brain proposes one later; '': none)
  | { a: 'sendback'; id: string; note: string; findings?: number[]; learn?: string }
  | { a: 'learnDraft'; id: string; note: string } // the brain's one line for the send back panel; the answer is the line, '' for none
  | { a: 'dismissFinding'; id: string; i: number; on: boolean } // the owner judges one finding not a problem (or takes that back)
  | { a: 'retry'; id: string }
  | { a: 'stop'; id: string }
  | { a: 'task'; mode: TaskMode; title: string; brief: string; check?: string }
  | { a: 'balcao'; text: string; title?: string; talk?: string } // the one door: the room appears at once, the triage and the worktree run side by side. talk: the reason to skip the triage and go to the chat (the Pergunte summary)
  | { a: 'talk'; task: string } // "Na verdade, vamos conversar": a Faço já room becomes a chat with the chef
  | { a: 'answer'; task: string; text: string } // the owner answers the interview question
  | { a: 'startNow'; task: string } // the owner stops the interview: the brain takes its recommended answers
  | { a: 'askMore'; task: string } // the owner lets the chef ask again after "Faz assim mesmo"
  | { a: 'approvePlan'; task: string; ids: string[] }
  | { a: 'setcheck'; id: string; command: string }
  | { a: 'mold'; name: string; decision: 'approve' | 'reject' } // an agent the chef proposed
  | { a: 'park'; task: string; on: boolean }
  | { a: 'previewOk'; task: string; command: string } // the owner lets Urus run the preview command the brain wrote
  | { a: 'polish'; task: string } // Lapidar até ficar bom
  | { a: 'polishStop'; task: string } // Chega, tá bom assim
  | { a: 'run' }
  | { a: 'acceptTask'; task: string }
  | { a: 'acceptLater'; task: string } // the Review: the merge runs in 18 s unless undone
  | { a: 'acceptHold'; task: string; on: boolean } // the toast is under the pointer or has focus: the clock stops
  | { a: 'acceptUndo'; task: string }
  | { a: 'redo'; task: string; note: string } // the note becomes a new slice of the same room
  | { a: 'readDiff'; task: string } // the owner asks for a reading of the diff now, whatever the policy
  | { a: 'abortMerge'; task: string }
  | { a: 'discardTask'; task: string; keep?: boolean } // keep: the branch stays 7 days
  | { a: 'initGit'; here?: boolean } // here: make a repository of its own inside another one (the owner said so)
  | { a: 'parallel'; n: number }
  | { a: 'settings'; reviewer?: ReviewPolicy; autonomy?: Autonomy; parallel?: number; asking?: Asking; spend?: SpendId }
  | { a: 'suggestAccept'; id: string }
  | { a: 'suggestDrop'; id: string }
