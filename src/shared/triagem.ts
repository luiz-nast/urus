// The counter (balcão): the owner types an idea, a short question to the cheap model picks a route, Urus acts on it.
// Pure: the prompt, the strict parser, the fallback, and the two moves on a Board (apply the route, turn a "Faço já" room into a chat). No Node or DOM.
import { addCard, approve, BoardError, TRIAGE_ROUTES, type Board, type Task, type TaskTriage, type TriageRoute } from './board'
import { brainOpening } from './sessions'
import { findTask, shortTitle, stepsOf, TITLE_MAX } from './tasks'

export const TRIAGE_MS = 15000 // live run 2026-12-10: a cold Haiku answered in 7,8 s once and passed 8 s the next time; a missed triage sends a small ask to the Opus chat, worse than 2 s more
export interface Triage { route: TriageRoute; title: string; reason: string; ready: string }

// How much the owner wants to be asked ("Quanto me perguntar", set in the Chef tab). The default shows the plan; "tudo" never runs the triage.
export const ASKING = ['essencial', 'plano', 'tudo'] as const
export type Asking = (typeof ASKING)[number]

export function triagePrompt(text: string, prefer = false): string { // prefer: "Só o essencial" leans to ja when it can write the pronto line
  return `You sort one request a software owner typed into a project. You have no tools and you do not see the code: judge only from the words.
Answer with ONE JSON object and nothing else, with exactly these keys:
{"rota": "ja" or "conversar", "titulo": "...", "motivo": "...", "pronto": "..."}
- "ja": the request is small and clear, and one slice of work covers it. Only choose it when you can also write "pronto".
- "conversar": the request is vague, big, or hides a choice only the owner can make.${prefer ? '\n- The owner wants few questions: when you can write a concrete "pronto", choose "ja" even if the request is a little loose.' : ''}
- "titulo": a name for the room, at most 5 words, in the owner's language.
- "motivo": one short phrase in Brazilian Portuguese saying why, without a final period (for example "é só trocar um texto" or "tem uma escolha sua").
- "pronto": one line in Brazilian Portuguese that starts with "pronto quando" and says what the owner will see when it is done. Leave it empty if you cannot say it in one concrete line.

The request:
"""
${text.slice(0, 2000)}
"""`
}

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)
const line = (v: unknown, n: number): string => (typeof v === 'string' ? cut(v.replace(/\s+/g, ' ').trim(), n) : '')

// Strict: one JSON object in the text (fences and talk around it are fine), a known rota. Anything else is null. Extra fields are ignored.
export function parseTriage(raw: string): Triage | null {
  const a = raw.indexOf('{')
  const z = raw.lastIndexOf('}')
  if (a < 0 || z <= a) return null
  let j: Record<string, unknown>
  try { j = JSON.parse(raw.slice(a, z + 1)) as Record<string, unknown> } catch { return null }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null
  const route = TRIAGE_ROUTES.find((r) => r === j.rota)
  if (!route) return null
  return { route, title: line(j.titulo, TITLE_MAX), reason: line(j.motivo, 120).replace(/[.\s]+$/, ''), ready: line(j.pronto, 200) }
}

// The triage that always works: the model's answer when it is usable, "conversar" otherwise (parse failure, timeout, quota, cancel: raw is null).
// "Faço já" with no concrete "pronto" is "conversar": a model does not feel missing information, a required line makes it show.
export function triageOf(raw: string | null, text: string): Triage {
  const t = raw === null ? null : parseTriage(raw)
  const title = t?.title || shortTitle(text)
  if (!t) return { route: 'conversar', title, reason: 'a triagem não respondeu', ready: '' }
  if (t.route === 'ja' && !t.ready) return { route: 'conversar', title, reason: 'não ficou claro o que seria "pronto"', ready: '' }
  return { ...t, title }
}

// What the owner sees on the "Agora:" line of the room
export const routeLine = (t: Pick<Triage, 'route' | 'reason'>): string => `${t.route === 'ja' ? 'Faço já' : 'Vamos conversar'}${t.reason ? `: ${t.reason}` : ''}.`

// The room that exists before the triage answers: a chat with the chef that the triage may turn into a quick room.
// Applying the route needs the room to be that and nothing more: the owner may have moved on in the 8 seconds.
export function applyTriage(b: Board, taskId: string, tr: Triage, o: { check?: string } = {}, at = Date.now()): Task {
  const t = findTask(b, taskId)
  if (t.state !== 'shaping' || t.mode !== 'interview' || stepsOf(b, t).length || t.sessionId) throw new BoardError(`${t.id} já seguiu outro caminho`)
  t.title = tr.title || t.title
  t.triage = { route: tr.route, reason: tr.reason, ready: tr.ready, at }
  if (tr.route === 'ja') {
    t.mode = 'quick'
    t.state = 'open'
    t.deep = false
    const ready = tr.ready.replace(/^pronto quando\s+/i, '').replace(/^./, (x) => x.toUpperCase()) // the triage's "pronto" is the slice's one line of Pronto quando, not the title
    const c = addCard(b, { title: t.title, goal: t.brief || t.title, taskId: t.id, check: o.check, ...(ready ? { acceptance: [ready] } : {}) }, 'human', at)
    approve(b, [c.id], at)
  }
  t.updated = at
  return t
}

const DIFF_MAX = 6000
// "Na verdade, vamos conversar": the dev stops (the caller stopped it), nothing is merged, the steps that did not finish go back to the chef's inbox,
// the room becomes a chat that may ask as many questions as it needs. Worktree and branch stay. Returns what the chef gets to read first.
export function toConversation(b: Board, taskId: string, diff: string, at = Date.now()): { opening: string; sent: string[] } {
  const t = findTask(b, taskId)
  if (t.mode !== 'quick' || t.state !== 'open') throw new BoardError(`${t.id} não é uma sala "Faço já" aberta`)
  // the unfinished faço-já slice is the whole request in one line: the chef's plan replaces it (live run 2026-12-10: kept as a proposal,
  // it sat beside the chef's two slices, "plano de 3 fatias", and approving would have built the request twice). The folder keeps its partial work.
  // shortcut: the stopped dev's few cents leave the card stats with it; keep a task-level spend if rooms ever bill per room.
  const sent = stepsOf(b, t).filter((c) => c.status !== 'done' && c.status !== 'review').map((c) => c.id)
  b.cards = b.cards.filter((c) => !sent.includes(c.id))
  t.mode = 'interview'
  t.state = 'shaping'
  t.deep = true
  t.ask = null
  t.asked = 0
  t.triage = { route: 'conversar', reason: 'você preferiu conversar', ready: t.triage?.ready ?? '', at }
  t.updated = at
  const d = diff.trim()
  const opening = `${brainOpening(t)}

I first sent this as "faço já": a dev started on it. I stopped the dev before it finished.${t.triage.ready ? ` The "pronto" line was: ${t.triage.ready}` : ''}
The room folder and branch (${t.branch || 'not made yet'}) are kept; the unfinished slice was dropped, so plan the room from scratch. ${d ? `What the dev changed so far (partial, may be wrong):\n\n${d.length > DIFF_MAX ? d.slice(0, DIFF_MAX) + '\n[diff cut]' : d}` : 'The dev had not changed any file yet.'}`
  return { opening, sent }
}

// The line on the mural that shows whether the 10 s goal holds: "Do Enter ao dev: 7,2 s (triagem 2,1 s, cópia 1,4 s)."
const secs = (ms: number) => `${(Math.max(0, ms) / 1000).toFixed(1).replace('.', ',')} s`
export const timesLine = (t: { total: number; triage: number; copy: number | null }): string => `Do Enter ao dev: ${secs(t.total)} (triagem ${secs(t.triage)}${t.copy === null ? '' : `, cópia ${secs(t.copy)}`}).`
