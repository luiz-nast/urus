// Tasks: the object the owner works with. A task owns steps (cards), a plan and a branch. Urus owns every transition.
// Pure functions over a Board, like board.ts. No Node or DOM imports.
import { addCard, addTask, approve, BoardError, find, LENS_MAX, POLISH_MAX, proved, type AskDto, type Board, type Card, type PolishStop, type Task, type TaskMode } from './board'
import { isGrave, type Suggestion } from './review'

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

export const TITLE_MAX = 60
/** A room title from what was typed: up to the first strong punctuation (: . ! ? or " - "), or about 6 words, never cutting a word. The whole ask stays in the brief. */
export function shortTitle(text: string): string {
  let s = (text.split(/\r?\n/).find((l) => l.trim()) ?? '').replace(/\s+/g, ' ').trim()
  const p = /[:.!?](?=\s|$)| - /.exec(s)
  if (p && p.index > 0) s = s.slice(0, p.index).trim()
  const words = s.split(' ')
  let out = words.slice(0, 6).join(' ')
  while (out.length > TITLE_MAX && out.includes(' ')) out = out.slice(0, out.lastIndexOf(' '))
  if (out.length > TITLE_MAX) out = out.slice(0, TITLE_MAX - 1)
  return out.length < s.length ? out.replace(/[,;]+$/, '') + '…' : out
}

export const STAGES = ['shaping', 'ready', 'running', 'needs', 'review', 'done', 'parked'] as const
export type Stage = (typeof STAGES)[number]
export const STAGE_LABEL: Record<Stage, string> = { shaping: 'Planejando', ready: 'Pronta', running: 'Rodando', needs: 'Precisa de você', review: 'Revisão', done: 'Feita', parked: 'Guardada' }

export function findTask(b: Board, id: string): Task {
  const t = b.tasks.find((x) => x.id === id)
  if (!t) throw new BoardError(`Não existe a sala ${id}`)
  return t
}
export const stepsOf = (b: Pick<Board, 'cards'>, t: Pick<Task, 'id'>): Card[] => b.cards.filter((c) => c.taskId === t.id)
// steps that are part of the work: ideas left in the Inbox and a plan that waits do not count
const live = (b: Pick<Board, 'cards'>, t: Task): Card[] => stepsOf(b, t).filter((c) => c.status !== 'inbox')
// the room keeps working: a step still runs or waits its turn, and every step that waits for the owner is proved (green check, no grave finding)
const flowing = (cs: Card[]): boolean => cs.some((c) => c.status === 'doing' || c.status === 'ready') && cs.filter((c) => c.status === 'review').every(proved)

// The stage is stored only for shaping, parked and merged; everything else follows the steps.
export function taskStage(b: Pick<Board, 'cards'>, t: Task): Stage {
  if (t.state === 'parked') return 'parked'
  if (t.state === 'merged') return 'done'
  if (t.state === 'shaping') return 'shaping'
  if (t.conflict) return 'needs'
  const cs = live(b, t)
  if (!cs.length) return 'shaping'
  if (cs.some((c) => c.status === 'needs' || c.status === 'failed' || c.status === 'blocked')) return 'needs'
  if (cs.some((c) => c.status === 'review')) return flowing(cs) ? 'running' : 'review'
  if (cs.some((c) => c.status === 'doing')) return 'running'
  if (cs.every((c) => c.status === 'done')) return 'review' // every step accepted: the task itself waits for Accept
  return 'ready'
}

export function taskProgress(b: Pick<Board, 'cards'>, t: Task): { done: number; total: number } {
  const cs = live(b, t)
  return { done: cs.filter((c) => c.status === 'done').length, total: cs.length }
}

// ---- lifecycle ----
// quick: one Ready step, no plan gate. plan and interview: the brain shapes the plan first.
export function createTask(b: Board, i: { title: string; brief: string; mode: TaskMode; check?: string }, at = Date.now()): Task {
  const title = i.title.trim()
  const brief = i.brief.trim()
  if (!title && !brief) throw new BoardError('Diga o que você quer feito')
  const t = addTask(b, { title: title || shortTitle(brief), brief, mode: i.mode, state: i.mode === 'quick' ? 'open' : 'shaping' }, at)
  t.deep = i.mode !== 'quick' // every chat with the chef may ask as many questions as it needs
  if (i.mode === 'quick') {
    const c = addCard(b, { title: t.title, goal: brief || t.title, taskId: t.id, check: i.check }, 'human', at)
    approve(b, [c.id], at)
  }
  return t
}

// Approve the plan of a task still being shaped: the chosen steps go Ready, the task opens.
export function approvePlan(b: Board, taskId: string, ids: string[], at = Date.now()): number {
  const t = findTask(b, taskId)
  if (t.state !== 'shaping') throw new BoardError(`${t.id} não tem plano esperando`)
  if (!ids.length) throw new BoardError('Escolha ao menos uma fatia')
  for (const id of ids) if (find(b, id).taskId !== t.id) throw new BoardError(`${id} não é uma fatia de ${t.id}`)
  return approve(b, ids, at)
}

// the merge worked (the caller ran git): the task is Done
export function acceptTask(b: Board, taskId: string, at = Date.now()): Task {
  const t = findTask(b, taskId)
  if (t.state !== 'open') throw new BoardError(`${t.id} está em "${STAGE_LABEL[taskStage(b, t)]}". Só uma sala aberta pode ser aceita.`)
  const cs = live(b, t)
  if (!cs.length || cs.some((c) => c.status !== 'done')) throw new BoardError(`Toda fatia de ${t.id} precisa ser aceita antes`)
  t.state = 'merged'
  t.conflict = ''
  t.conflictFiles = []
  t.accepted = t.updated = at
  return t
}

// the Review: after Aceitar the merge waits this long, so Desfazer only cancels
export const ACCEPT_GRACE_MS = 18_000

// "Refazer com nota": the note becomes a new slice of the same room, ready now, with the check of the last slice that had one
export function redoTask(b: Board, taskId: string, note: string, at = Date.now()): Card {
  const t = findTask(b, taskId)
  if (t.state !== 'open') throw new BoardError(`${t.id} não está aberta`)
  const n = note.trim()
  if (!n) throw new BoardError('Escreva primeiro o que deve mudar')
  const prev = [...stepsOf(b, t)].reverse().find((c) => c.check && c.status !== 'inbox') // an inbox card is the brain's, not approved: its check never runs unseen
  const c = addCard(b, { title: cut(n, 80), goal: n, taskId: t.id, check: prev?.check?.command }, 'human', at)
  approve(b, [c.id], at)
  return c
}

// ---- Lapidar ----
export const polishing = (t: Pick<Task, 'polish'>): boolean => !!t.polish && !t.polish.stop
// The owner starts Lapidar on a room whose slices are all done or in review: nothing left to settle, nothing running.
export function startPolish(b: Board, taskId: string, at = Date.now()): Task {
  const t = findTask(b, taskId)
  const cs = stepsOf(b, t)
  if (t.state !== 'open' || t.conflict) throw new BoardError(`${t.id} não está aberta`)
  if (polishing(t)) throw new BoardError(`${t.id} já está sendo lapidada`)
  if (!cs.length || !cs.every((c) => c.status === 'review' || c.status === 'done')) throw new BoardError('O Lapidar começa quando toda fatia está pronta')
  t.polish = { round: 0, max: POLISH_MAX, stop: '', rounds: [] }
  t.updated = at
  return t
}
export function stopPolish(b: Board, taskId: string, why: PolishStop, at = Date.now()): void {
  const t = findTask(b, taskId)
  if (!t.polish || t.polish.stop) return
  t.polish.stop = why
  // "Chega": the slices of the open round that have not started leave the queue (the owner pays for none of them); the one at work finishes
  if (why === 'luiz') { const open = t.polish.rounds.at(-1)?.cards ?? []; b.cards = b.cards.filter((c) => !(open.includes(c.id) && c.status === 'ready')) }
  t.updated = at
}
// A new round: each point becomes a slice of the room (the same way as "Refazer com nota"); returns the slices
export function polishRound(b: Board, taskId: string, points: string[], at = Date.now()): Card[] {
  const t = findTask(b, taskId)
  if (!t.polish || t.polish.stop) throw new BoardError(`${t.id} não está sendo lapidada`)
  const cards = points.slice(0, 3).map((p) => redoTask(b, taskId, p, at))
  t.polish.round++
  t.polish.rounds.push({ points: points.slice(0, 3), cards: cards.map((c) => c.id) })
  return cards
}

export function markConflict(b: Board, taskId: string, message: string, at = Date.now(), files: string[] = []): Task {
  const t = findTask(b, taskId)
  if (t.state !== 'open') throw new BoardError(`${t.id} não está aberta`)
  t.conflict = cut(message.trim() || 'A mesclagem parou num conflito.', 500)
  t.conflictFiles = files.slice(0, 20)
  t.updated = at
  return t
}
// the worktree of a task exists (or is gone: empty strings)
export function setWorktree(b: Board, taskId: string, w: { branch: string; worktree: string; base?: string }, at = Date.now()): Task {
  const t = findTask(b, taskId)
  t.branch = w.branch
  t.worktree = w.worktree
  if (w.base !== undefined) t.base = w.base
  t.updated = at
  return t
}

// the brain thread of a task: its card_create calls attach to this task (see taskFor in main)
export function setSession(b: Board, taskId: string, sessionId: string, at = Date.now()): Task {
  const t = findTask(b, taskId)
  t.sessionId = sessionId
  t.updated = at
  return t
}
export const taskOfSession = (b: Pick<Board, 'tasks'>, sessionId: string): Task | undefined => b.tasks.find((t) => t.sessionId === sessionId)

export function clearConflict(b: Board, taskId: string, at = Date.now()): Task {
  const t = findTask(b, taskId)
  t.conflict = ''
  t.conflictFiles = []
  t.updated = at
  return t
}

export function parkTask(b: Board, taskId: string, on: boolean, at = Date.now()): Task {
  const t = findTask(b, taskId)
  if (on) {
    if (t.state === 'merged' || t.state === 'parked') throw new BoardError(`${t.id} não pode ser guardada`)
    if (stepsOf(b, t).some((c) => c.status === 'doing' || c.status === 'needs')) throw new BoardError(`${t.id} está em andamento. Pare primeiro.`)
    t.state = 'parked'
  } else if (t.state === 'parked') t.state = stepsOf(b, t).some((c) => c.status !== 'inbox') ? 'open' : 'shaping'
  t.updated = at
  return t
}

// Remove a task and its steps. The caller removes the worktree and the branch (after the owner confirms) and gets them back here.
export function discardTask(b: Board, taskId: string): Task {
  const t = findTask(b, taskId)
  if (t.state === 'merged') throw new BoardError(`${t.id} já foi mesclada`)
  if (stepsOf(b, t).some((c) => c.status === 'doing' || c.status === 'needs')) throw new BoardError(`${t.id} está em andamento. Pare primeiro.`)
  b.cards = b.cards.filter((c) => c.taskId !== t.id)
  b.tasks = b.tasks.filter((x) => x.id !== t.id)
  return t
}

// the fields the brain may set on its own task
export function setTaskFields(b: Board, taskId: string, f: { title?: string; summary?: string; risks?: string[]; assumptions?: string[]; preview?: { command: string; url: string }; lenses?: string[] }, at = Date.now()): Task {
  const t = findTask(b, taskId)
  if (t.state === 'merged' || t.state === 'parked') throw new BoardError(`${t.id} está encerrada`)
  if (f.title !== undefined && f.title.trim()) t.title = cut(f.title.trim(), TITLE_MAX)
  if (f.summary !== undefined) t.summary = cut(f.summary.trim(), 1000)
  if (f.risks !== undefined) t.risks = f.risks.map((r) => cut(r.trim(), 300)).filter(Boolean).slice(0, 8)
  if (f.assumptions !== undefined) t.assumptions = f.assumptions.map((r) => cut(r.trim(), 300)).filter(Boolean).slice(0, 8)
  if (f.lenses !== undefined) t.lenses = [...new Set(f.lenses)].slice(0, LENS_MAX)
  // a command the brain wrote waits for the owner's yes; the same command that was already approved stays approved
  if (f.preview) t.preview = { command: f.preview.command, url: f.preview.url, ok: t.preview?.ok === true && t.preview.command === f.preview.command }
  t.updated = at
  return t
}

// the owner lets Urus run the preview command of the room
export function approvePreview(b: Board, taskId: string, command: string, at = Date.now()): Task {
  const t = findTask(b, taskId)
  if (!t.preview) throw new BoardError(`${t.id} não tem prévia`)
  if (t.preview.command !== command) throw new BoardError(`${t.id}: o comando mudou. Veja o novo antes de liberar`) // the yes is for the command the owner saw
  t.preview.ok = true
  t.updated = at
  return t
}

export const MAX_ASKS = 3 // the interview is at most this many questions, then the chef plans with what it has

// the brain asks the owner one question of the interview; it waits until answerAsk
export function setAsk(b: Board, taskId: string, a: { text: string; options: string[]; pick: number }, at = Date.now()): Task {
  const t = findTask(b, taskId)
  if (t.state !== 'shaping') throw new BoardError(`${t.id} is not being shaped`)
  if (t.mode === 'quick') throw new BoardError('A quick task has no interview. Do not ask.')
  if (!t.deep) throw new BoardError('Stop asking: the owner said so. Put what is still open in task_update assumptions and write the plan now.')
  if (t.asked >= MAX_ASKS) throw new BoardError(`You asked ${MAX_ASKS} questions. Put the rest in task_update assumptions and write the plan now.`)
  const text = a.text.trim()
  const options = a.options.map((o) => o.trim()).filter(Boolean)
  if (!text) throw new BoardError('The question is empty')
  if (options.length < 2 || options.length > 4) throw new BoardError('Give 2 to 4 short options')
  if (!Number.isInteger(a.pick) || a.pick < 0 || a.pick >= options.length) throw new BoardError(`recommended is the 0-based index of one option (0 to ${options.length - 1})`)
  t.ask = { text: cut(text, 300), options: options.map((o) => cut(o, 80)), n: ++t.asked, pick: a.pick }
  t.updated = at
  return t
}
// the owner stops the interview: no question waits, and none is allowed any more
export function startNow(b: Board, taskId: string, at = Date.now()): Task {
  const t = findTask(b, taskId)
  t.ask = null
  t.deep = false // setAsk refuses from now on
  t.updated = at
  return t
}
// the owner lets the chef ask again
export function askMore(b: Board, taskId: string, at = Date.now()): Task {
  const t = findTask(b, taskId)
  if (t.state !== 'shaping') throw new BoardError(`${t.id} já não está sendo planejada`)
  t.deep = true
  t.updated = at
  return t
}
// the owner answered: the question is gone and the answer text is what the brain gets next
export function answerAsk(b: Board, taskId: string, answer: string, at = Date.now()): string {
  const t = findTask(b, taskId)
  if (!t.ask) throw new BoardError(`${t.id} asks nothing right now`)
  const a = answer.trim().slice(0, 1000)
  if (!a) throw new BoardError('Escreva uma resposta ou escolha uma')
  t.ask = null
  t.updated = at
  return a
}

export function addLearned(b: Board, taskId: string, line: string, at = Date.now()): Task {
  const t = findTask(b, taskId)
  const l = line.trim().replace(/\s+/g, ' ')
  if (!l) throw new BoardError('A linha está vazia')
  if (!t.learned.includes(l)) t.learned.push(cut(l, 300))
  t.updated = at
  return t
}

// the owner (or the brain) sets or clears the check of a step; a new command starts as "not run yet"
export function setCheck(b: Board, cardId: string, command: string, at = Date.now()): Card {
  const c = find(b, cardId)
  if (c.status === 'done') throw new BoardError(`${c.id} já está feita`)
  const cmd = command.trim()
  if (cmd.length > 300) throw new BoardError('O check tem no máximo 300 caracteres')
  c.check = cmd ? { command: cmd, output: '', ok: null, at: 0 } : null
  c.updated = at
  return c
}

export const needsCheck = (c: Pick<Card, 'check'>): boolean => !c.check
export const checkFailed = (c: Pick<Card, 'check'>): boolean => c.check?.ok === false

// Send back twice and the step starts over with a fresh worker, the brief, the step and both reasons.
export const resetDue = (c: Pick<Card, 'sendBacks'>): boolean => c.sendBacks.length >= 2

// ---- the Needs you queue ----
export const TIMEOUT = 'Tempo limite: 20 min sem verde.'
export type NeedKind = 'permission' | 'plan' | 'review' | 'failure' | 'conflict' | 'mold' | 'chat' | 'question' | 'finding' | 'timeout' | 'stopped' // finding: the reviewer found something grave; timeout: the slice hit the 20 min limit; stopped: the brain stopped without a plan
// at: when it began waiting (ms), the tie-breaker inside a kind: oldest first
export interface NeedItem { kind: NeedKind; taskId: string; cardId: string; askId: string; title: string; detail: string; at: number }
// by how much it blocks: a merge that stopped, a failed check, a permission that stalls a desk, a review, a plan, a question
const RANK: Record<NeedKind, number> = { conflict: 0, failure: 1, finding: 1, timeout: 1, stopped: 1, permission: 2, chat: 3, review: 4, plan: 5, question: 6, mold: 7 }

// Everything that waits for the owner, in the order to answer it: asks, merge conflicts, failures, plans, reviews, agents.
// stops: the pt-BR line of a brain that stopped, by task id (main reads it from the chat thread)
export function buildNeeds(b: Pick<Board, 'tasks' | 'cards' | 'molds'>, asks: AskDto[], stops: Record<string, string> = {}, thinking: string[] = []): NeedItem[] {
  const out: NeedItem[] = []
  const title = (id: string) => b.tasks.find((t) => t.id === id)?.title ?? ''
  const asked = new Set<string>()
  // slices that wait for a look: neither a red check nor a grave finding (those stay one need each)
  const ready = (t: Task) => b.cards.filter((c) => c.taskId === t.id && c.status === 'review' && !checkFailed(c) && !c.findings.some(isGrave))
  for (const a of asks) {
    const c = a.cardId ? b.cards.find((x) => x.id === a.cardId) : undefined
    if (a.cardId) asked.add(a.cardId)
    out.push({ kind: a.cardId ? 'permission' : 'chat', taskId: c?.taskId ?? '', cardId: a.cardId ?? '', askId: a.id, title: c ? `${c.title}: ${a.title}` : a.title, detail: a.detail, at: a.at })
  }
  for (const t of b.tasks) {
    let rs: Card[] = []
    if (t.state === 'open' && t.conflict) out.push({ kind: 'conflict', taskId: t.id, cardId: '', askId: '', title: `${t.title}: conflito de mesclagem`, detail: t.conflict, at: t.updated })
    if (t.state === 'shaping' && t.ask) out.push({ kind: 'question', taskId: t.id, cardId: '', askId: '', title: `${t.title}: ${t.ask.text}`, detail: t.ask.text, at: t.updated })
    const props = b.cards.filter((c) => c.taskId === t.id && c.proposed && c.status === 'inbox')
    if (thinking.includes(t.id) && !t.ask) continue // the chef is still writing the plan: offering half of it lets the owner approve 1 of 2 slices
    if (props.length) out.push({ kind: 'plan', taskId: t.id, cardId: '', askId: '', title: `${t.title}: plano de ${props.length} ${props.length === 1 ? 'fatia' : 'fatias'} para aprovar`, detail: t.summary, at: Math.min(...props.map((c) => c.created)) })
    else if (t.state === 'shaping' && !t.ask && stops[t.id]) out.push({ kind: 'stopped', taskId: t.id, cardId: '', askId: '', title: `${t.title}: o chef parou sem plano`, detail: stops[t.id], at: t.updated })
    else if (t.state === 'open' && !t.conflict && taskStage(b, t) === 'review' && (rs = ready(t)).length) {
      if (polishing(t)) continue // Lapidar goes round: the owner sees only the end
      out.push({ kind: 'review', taskId: t.id, cardId: '', askId: '', title: `${t.title}: ${rs.length} ${rs.length === 1 ? 'fatia pronta' : 'fatias prontas'} pra ver`, detail: t.summary || rs[0].summary, at: Math.min(...rs.map((c) => c.updated)) }) // one request per room, not per slice
    }
    else if (t.state === 'open' && !t.conflict && taskStage(b, t) === 'review' && !b.cards.some((c) => c.taskId === t.id && c.status === 'review')) out.push({ kind: 'review', taskId: t.id, cardId: '', askId: '', title: `${t.title}: aceitar e mesclar`, detail: t.summary, at: t.updated })
  }
  for (const c of b.cards) {
    const t = b.tasks.find((x) => x.id === c.taskId)
    if (t?.state === 'parked') continue
    if (c.status === 'failed') out.push({ kind: c.reason === TIMEOUT ? 'timeout' : 'failure', taskId: c.taskId, cardId: c.id, askId: '', title: `${c.title}: ${c.reason || 'falhou'}`, detail: c.reason, at: c.updated })
    else if (c.status === 'needs' && !asked.has(c.id)) out.push({ kind: 'permission', taskId: c.taskId, cardId: c.id, askId: '', title: `${c.title}: ${c.now || 'espera você'}`, detail: '', at: c.updated })
    else if (c.status === 'review') {
      const grave = c.findings.filter(isGrave)
      const kind: 'failure' | 'finding' | null = checkFailed(c) ? 'failure' : grave.length ? 'finding' : null
      if (!kind) continue // a plain review is one need per room, above
      out.push({ kind, taskId: c.taskId, cardId: c.id, askId: '', title: `${c.title}: ${kind === 'failure' ? 'check falhou' : 'a leitura achou um problema grave'}`, detail: kind === 'failure' ? c.check!.output : grave.map((f) => f.summary).join('\n'), at: c.updated })
    }
  }
  for (const m of b.molds) out.push({ kind: 'mold', taskId: '', cardId: '', askId: '', title: `Novo agente "${m.name}" espera aprovação`, detail: m.description, at: m.at })
  return out.map((x, i) => ({ x, i })).sort((p, q) => RANK[p.x.kind] - RANK[q.x.kind] || p.x.at - q.x.at || p.i - q.i).map((p) => p.x)
}

// ---- the project's own loop numbers, from task and card history (nothing stored) ----
export interface LoopNumbers {
  accepted: number // tasks merged
  sendBackRate: number | null // share of reviewed steps the owner sent back at least once
  medianAcceptMs: number | null // from task creation to merge
  costPerAccepted: number | null // dollars spent on merged tasks, per merged task
}
export function loopNumbers(b: Pick<Board, 'tasks' | 'cards'>): LoopNumbers {
  const merged = b.tasks.filter((t) => t.state === 'merged')
  const reviewed = b.cards.filter((c) => c.status === 'done' || c.sendBacks.length > 0)
  const times = merged.map((t) => Math.max(0, t.accepted - t.created)).sort((x, y) => x - y)
  const mid = times.length >> 1
  const cost = b.cards.filter((c) => merged.some((t) => t.id === c.taskId)).reduce((s, c) => s + c.costUsd, 0)
  return {
    accepted: merged.length,
    sendBackRate: reviewed.length ? reviewed.filter((c) => c.sendBacks.length > 0).length / reviewed.length : null,
    medianAcceptMs: times.length ? (times.length % 2 ? times[mid] : (times[mid - 1] + times[mid]) / 2) : null,
    costPerAccepted: merged.length ? Math.round((cost / merged.length) * 1e6) / 1e6 : null,
  }
}

// ---- learn: lines the brain offers for CLAUDE.md after a Send back ----
export function addSuggestion(b: Board, i: { cardId: string; line: string }, at = Date.now()): Suggestion | null {
  const c = find(b, i.cardId)
  const line = i.line.trim().replace(/\s+/g, ' ')
  if (!line || b.suggestions.some((s) => s.line === line) || findTask(b, c.taskId).learned.includes(line)) return null // offered or taken already
  const s: Suggestion = { id: `S-${b.nextSuggestion++}`, taskId: c.taskId, cardId: c.id, line: cut(line, 200), at }
  b.suggestions.push(s)
  return s
}
export function findSuggestion(b: Pick<Board, 'suggestions'>, id: string): Suggestion {
  const s = b.suggestions.find((x) => x.id === id)
  if (!s) throw new BoardError(`Não existe a sugestão ${id}`)
  return s
}
export function dropSuggestion(b: Board, id: string): void {
  findSuggestion(b, id)
  b.suggestions = b.suggestions.filter((x) => x.id !== id)
}
// the caller wrote the line to CLAUDE.md: the task remembers it as learned and the suggestion is done
export function takeSuggestion(b: Board, id: string, at = Date.now()): Suggestion {
  const s = findSuggestion(b, id)
  if (b.tasks.some((t) => t.id === s.taskId)) addLearned(b, s.taskId, s.line, at)
  b.suggestions = b.suggestions.filter((x) => x.id !== id)
  return s
}

// ---- a window that is not in front hears about new Needs you items ----
export const needKey = (n: NeedItem): string => `${n.kind}:${n.taskId}:${n.cardId}:${n.askId}`
export const roomsWaiting = (needs: NeedItem[]): number => new Set(needs.map((n) => n.taskId || needKey(n))).size // rooms, not needs: a room with two red checks is one room; a mold has no room and counts once
export const freshNeeds =(seen: ReadonlySet<string>, now: NeedItem[]): NeedItem[] => now.filter((n) => !seen.has(needKey(n)))
export function needNotice(project: string, fresh: NeedItem[]): { title: string; body: string } {
  return { title: `${project} precisa de você`, body: fresh.length > 1 ? `${fresh[0].title} (e mais ${fresh.length - 1})` : fresh[0].title }
}
