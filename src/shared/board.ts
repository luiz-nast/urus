// The kanban board: cards, the only allowed moves, and the mapping from worker events to card state.
// Urus owns every transition; the model only proposes. No Node or DOM imports (the SDK types are type-only).
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { toolSummary } from './chat'

export const STATUSES = ['inbox', 'ready', 'doing', 'needs', 'review', 'done', 'blocked', 'failed'] as const
export type Status = (typeof STATUSES)[number]
export const STATUS_LABEL: Record<Status, string> = { inbox: 'Inbox', ready: 'Ready', doing: 'Doing', needs: 'Needs you', review: 'Review', done: 'Done', blocked: 'Blocked', failed: 'Failed' }

export interface Evidence { command: string; output: string; ok: boolean; at: number }
export interface Entry { at: number; status: Status; note: string }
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
  proposed: boolean // part of a plan that waits for approval
  now: string // live one-liner
  reason: string // why it is blocked or failed
  summary: string // what the worker said when it finished
  notes: string[] // reviewer notes and "send back" notes
  sendBack: string // pending note: the runner resumes this card's worker with it
  diff: string
  started: number // ms when the current run began, 0 when not running
  history: Entry[]
  created: number
  updated: number
}
export interface ProposedMold { name: string; description: string; tools: string[]; model: string; prompt: string; at: number }
export interface Board { v: 1; next: number; cards: Card[]; molds: ProposedMold[] }

export const emptyBoard = (): Board => ({ v: 1, next: 1, cards: [], molds: [] })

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

export function find(b: Board, id: string): Card {
  const c = b.cards.find((x) => x.id === id)
  if (!c) throw new BoardError(`There is no card ${id}`)
  return c
}

function put(c: Card, to: Status, note: string, at: number): void {
  if (c.status !== to) c.history.push({ at, status: to, note: cut(note, 200) })
  c.status = to
  c.updated = at
}

export interface NewCard { title: string; goal: string; acceptance?: string[]; agent?: string; model?: string; dependsOn?: string[] }
export function addCard(b: Board, i: NewCard, by: Card['createdBy'], at = now()): Card {
  const c: Card = {
    id: `C-${b.next++}`, title: i.title, goal: i.goal, acceptance: i.acceptance ?? [], status: 'inbox', agent: i.agent ?? '', model: i.model ?? '',
    dependsOn: i.dependsOn ?? [], files: [], evidence: [], costUsd: 0, createdBy: by, proposed: by === 'orchestrator', now: '', reason: '', summary: '',
    notes: [], sendBack: '', diff: '', started: 0, history: [{ at, status: 'inbox', note: by === 'orchestrator' ? 'Proposed by the brain' : 'Created by you' }], created: at, updated: at,
  }
  b.cards.push(c)
  return c
}

export function moveCard(b: Board, id: string, to: Status, note = '', at = now()): Card {
  const c = find(b, id)
  if (!canMove(c.status, to)) throw new BoardError(`${c.id} is ${STATUS_LABEL[c.status]}. It cannot go to ${STATUS_LABEL[to]} from there.`)
  put(c, to, note, at)
  if (to !== 'blocked' && to !== 'failed') c.reason = ''
  return c
}

// Approve a plan: the chosen proposed cards go Inbox -> Ready. Returns how many moved.
export function approve(b: Board, ids: string[], at = now()): number {
  let n = 0
  for (const id of ids) {
    const c = find(b, id)
    if (c.status !== 'inbox') throw new BoardError(`${c.id} is already ${STATUS_LABEL[c.status]}`)
    c.proposed = false
    put(c, 'ready', 'Plan approved', at)
    n++
  }
  // the rest of the plan stays in the Inbox as ideas
  for (const c of b.cards) if (c.proposed && c.status === 'inbox') c.proposed = false
  return n
}

export function discardPlan(b: Board): number {
  const n = b.cards.filter((c) => c.proposed).length
  b.cards = b.cards.filter((c) => !c.proposed)
  return n
}

export function accept(b: Board, id: string, at = now()): Card {
  const c = moveCard(b, id, 'done', 'Accepted by you', at)
  c.now = ''
  c.started = 0
  return c
}

export function sendBack(b: Board, id: string, note: string, at = now()): Card {
  const n = note.trim()
  if (!n) throw new BoardError('Tell the agent what to change')
  const c = moveCard(b, id, 'doing', `Sent back: ${n}`, at)
  c.sendBack = cut(n, 2000)
  c.notes.push(`You: ${cut(n, 500)}`)
  c.now = 'Waiting to start again'
  c.summary = ''
  return c
}

export function retry(b: Board, id: string, at = now()): Card {
  const c = moveCard(b, id, 'ready', 'Retry', at)
  c.reason = ''
  c.now = ''
  return c
}

// The card the runner starts next: a sent-back card first, then the first Ready one whose dependencies are Done.
export function nextCard(cards: Card[]): Card | undefined {
  const done = new Set(cards.filter((c) => c.status === 'done').map((c) => c.id))
  return cards.find((c) => c.status === 'doing' && c.sendBack) ?? cards.find((c) => c.status === 'ready' && c.dependsOn.every((x) => done.has(x)))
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

export function applyEvent(b: Board, id: string, e: BoardEvent, at = now()): Card {
  const c = find(b, id)
  switch (e.t) {
    case 'start':
      if (c.status === 'ready') { put(c, 'doing', 'Worker started', at); c.reason = '' } else if (c.status !== 'doing') throw new BoardError(`${c.id} cannot start from ${STATUS_LABEL[c.status]}`)
      c.started = at
      c.sendBack = ''
      c.now = 'Starting'
      break
    case 'now': if (c.status === 'doing' || c.status === 'ready') c.now = cut(e.text, 140); break
    case 'ask': if (c.status === 'doing') { put(c, 'needs', e.title, at); c.now = cut(e.title, 140) } else if (c.status === 'needs') { c.history.push({ at, status: 'needs', note: cut(e.title, 200) }); c.now = cut(e.title, 140) } break
    case 'answered':
      if (c.status === 'needs' && !e.left) {
        if (e.ok) { put(c, 'doing', 'Allowed', at); c.now = 'Back to work' } else { put(c, 'doing', 'Denied; working on', at); c.now = 'Denied, looking for another way' }
      }
      break
    case 'file': if (!c.files.includes(e.path) && c.files.length < 200) c.files.push(e.path); break
    case 'cost': c.costUsd = Math.max(c.costUsd, Math.round(e.usd * 1e6) / 1e6); break
    case 'review':
      if (c.status === 'doing') { put(c, 'review', 'Agent finished, evidence attached', at); if (e.evidence.length) c.evidence = e.evidence.slice(-5); c.summary = cut(e.summary, 4000); c.now = ''; c.started = 0 }
      break
    case 'fail':
      if (c.status === 'doing' || c.status === 'needs') { put(c, 'failed', e.reason, at); c.reason = cut(e.reason, 500); c.now = ''; c.started = 0 }
      break
    case 'diff': c.diff = cut(e.text, 4000); break
  }
  c.updated = at
  return c
}

// What the app left behind when it closed: nothing is running, so those cards say so.
export function recover(b: Board, at = now()): number {
  let n = 0
  for (const c of b.cards) {
    if (c.status === 'doing' || c.status === 'needs') {
      put(c, 'failed', 'Urus closed while this card was running', at)
      c.reason = 'Urus closed while this card was running. Retry to start it again.'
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
    if (msg.subtype === 'task_started') out.push({ t: 'now', text: `Agent: ${cut(String(msg.description ?? ''), 100)}` })
    else if (msg.subtype === 'task_progress') {
      const text = String(msg.summary ?? '') || (msg.last_tool_name ? `Using ${String(msg.last_tool_name)}` : String(msg.description ?? ''))
      if (text) out.push({ t: 'now', text })
    }
  }
  return out
}

const WHY: Record<string, string> = {
  error_max_budget_usd: 'The budget for this card is used up.',
  error_max_turns: 'Stopped at the turn limit.',
  error_during_execution: 'Stopped because of an error.',
}

// The result message ends a run: cost always, then review (success) or failure.
export function resultEvents(m: SDKMessage, track: RunTrack, o: { stopped: boolean; cap: number }): BoardEvent[] {
  const r = m as unknown as { subtype?: string; is_error?: boolean; total_cost_usd?: number; result?: string; errors?: string[] }
  const out: BoardEvent[] = [{ t: 'cost', usd: Number(r.total_cost_usd ?? 0) }]
  if (o.stopped) out.push({ t: 'fail', reason: 'Stopped by you.' })
  else if (r.subtype === 'success' && r.is_error !== true) out.push({ t: 'review', evidence: track.evidence.slice(), summary: String(r.result || track.text || '') })
  else {
    const base = r.subtype === 'error_max_budget_usd' ? `The budget for this card ($${o.cap}) is used up.` : WHY[String(r.subtype)] ?? (r.is_error ? String(r.result || 'Stopped because of an error.') : 'Stopped.')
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
export function needsCount(b: Board, asks: AskDto[]): number {
  const withAsk = new Set(asks.map((a) => a.cardId).filter(Boolean))
  const cards = b.cards.filter((c) => c.status === 'needs' && !withAsk.has(c.id)).length
  const plan = b.cards.some((c) => c.proposed && c.status === 'inbox') ? 1 : 0
  return asks.length + cards + plan + b.molds.length
}

// ---- schema check for board.json: a damaged file is reported, never overwritten ----
const isStr = (v: unknown): v is string => typeof v === 'string'
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter(isStr) : [])
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)

export function parseBoard(text: string): { ok: true; board: Board } | { ok: false; message: string } {
  let j: unknown
  try { j = JSON.parse(text) } catch (e) { return { ok: false, message: `board.json is not valid JSON (${e instanceof Error ? e.message : String(e)})` } }
  const o = j as { v?: unknown; next?: unknown; cards?: unknown; molds?: unknown }
  if (!o || typeof o !== 'object' || o.v !== 1 || !Array.isArray(o.cards)) return { ok: false, message: 'board.json does not look like an Urus board (version 1)' }
  const cards: Card[] = []
  const seen = new Set<string>()
  for (const raw of o.cards as Record<string, unknown>[]) {
    if (!raw || typeof raw !== 'object' || !isStr(raw.id) || !/^C-\d+$/.test(raw.id) || !isStr(raw.title) || !STATUSES.includes(raw.status as Status) || seen.has(raw.id)) {
      return { ok: false, message: `board.json has a card that is not valid (${isStr(raw?.id) ? raw.id : 'no id'})` }
    }
    seen.add(raw.id)
    cards.push({
      id: raw.id, title: raw.title, goal: isStr(raw.goal) ? raw.goal : '', acceptance: strs(raw.acceptance), status: raw.status as Status,
      agent: isStr(raw.agent) ? raw.agent : '', model: isStr(raw.model) ? raw.model : '', dependsOn: strs(raw.dependsOn), files: strs(raw.files),
      evidence: Array.isArray(raw.evidence) ? (raw.evidence as Record<string, unknown>[]).filter((e) => e && isStr(e.command)).map((e) => ({ command: String(e.command), output: isStr(e.output) ? e.output : '', ok: e.ok !== false, at: num(e.at) })) : [],
      costUsd: num(raw.costUsd), createdBy: raw.createdBy === 'human' ? 'human' : 'orchestrator', proposed: raw.proposed === true,
      now: isStr(raw.now) ? raw.now : '', reason: isStr(raw.reason) ? raw.reason : '', summary: isStr(raw.summary) ? raw.summary : '', notes: strs(raw.notes),
      sendBack: isStr(raw.sendBack) ? raw.sendBack : '', diff: isStr(raw.diff) ? raw.diff : '', started: num(raw.started),
      history: Array.isArray(raw.history) ? (raw.history as Record<string, unknown>[]).filter((h) => h && STATUSES.includes(h.status as Status)).map((h) => ({ at: num(h.at), status: h.status as Status, note: isStr(h.note) ? h.note : '' })) : [],
      created: num(raw.created), updated: num(raw.updated),
    })
  }
  const molds = Array.isArray(o.molds)
    ? (o.molds as Record<string, unknown>[]).filter((m) => m && isStr(m.name)).map((m) => ({ name: String(m.name), description: isStr(m.description) ? m.description : '', tools: strs(m.tools), model: isStr(m.model) ? m.model : 'sonnet', prompt: isStr(m.prompt) ? m.prompt : '', at: num(m.at) }))
    : []
  const maxId = cards.reduce((n, c) => Math.max(n, Number(c.id.slice(2))), 0)
  return { ok: true, board: { v: 1, next: Math.max(num(o.next, 1), maxId + 1), cards, molds } }
}

// ---- the home strip: what needs the owner and what is being worked on, across projects ----
export interface StripRow { slug: string; name: string; card: string; title: string; kind: 'permission' | 'card' | 'plan' | 'mold' | 'chat'; askId: string; detail?: string; cost: number; now: string }
export interface Strip { needs: StripRow[]; working: StripRow[] }
export interface StripSource { slug: string; name: string; board: Board | null; asks: AskDto[] }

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
      if (c.status === 'needs' && !asked.has(c.id)) out.needs.push(row({ card: c.id, title: `${c.title}: ${c.now || 'waits for you'}` }))
      else if (c.status === 'doing') out.working.push(row({ card: c.id, title: c.title, cost: c.costUsd, now: c.now }))
    }
    const plan = b.cards.filter((c) => c.proposed && c.status === 'inbox').length
    if (plan) out.needs.push(row({ title: `A plan of ${plan} card${plan === 1 ? '' : 's'} waits for approval`, kind: 'plan' }))
    for (const m of b.molds) out.needs.push(row({ title: `New agent "${m.name}" waits for approval`, kind: 'mold' }))
  }
  return out
}

// ---- what main sends to a project window, and what the window may ask for ----
export interface BoardSnap { cards: Card[]; molds: ProposedMold[]; asks: AskDto[]; corrupt: string | null; running: string | null; queued: number; cardCap: number }
export type BoardAct =
  | { a: 'approve'; ids: string[] }
  | { a: 'discard' }
  | { a: 'accept'; id: string }
  | { a: 'sendback'; id: string; note: string }
  | { a: 'retry'; id: string }
  | { a: 'stop'; id: string }
  | { a: 'run' }
