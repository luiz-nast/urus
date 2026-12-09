// The floor ("o Andar") as plain data: one room per open task, what waits for the owner, the doors closed today.
// Pure, pt-BR text for the owner. No DOM. The renderer only draws it (src/renderer/sessions/andar.ts).
import { ASK_CAP, cheapCard, type BoardSnap, type Task } from './board'
import { isNight, labelOf, midnight, needVerb, type Room, type TaskView, type Verb } from './sessions'
import type { NeedItem, NeedKind } from './tasks'

export type Pip = 'ok' | 'run' | 'todo' | 'bad' // bad: the slice failed, timed out or has a red check
export type Who = 'brain' | 'builder' | 'reviewer' | 'scout' // scout: the one desk of the plantão room
export const lensName = (l: string): string => `lente ${l === 'luiz' ? 'Luiz' : l}`
export const SEATS_MAX = 4 // desks of a room: the team, then the lenses that fit
export interface Seat { agent: string; name: string; line: string; state: 'idle' | 'working' | 'waiting' | 'done'; lens?: boolean } // agent: a Who, or the mold name of a lens
export interface AndarRoom {
  id: string; title: string; branch: string
  room: Room; label: string
  seats: Seat[]
  pips: Pip[]; ready: string // "1 de 3, fatia 2 de 3"
  now: string // the "Agora:" line
  you: boolean // the owner has to act: apricot ring and "!"
  queue: string[] // the plantão room only: the titles of the cheap slices still waiting at the floor ("Na fila da noite")
}
export interface AndarNeed { kind: NeedKind; taskId: string; cardId: string; title: string; line: string; verb: Verb; agent: Who }
export interface Andar { rooms: AndarRoom[]; needs: AndarNeed[]; closed: { id: string; title: string; at: number }[]; next: string }

type Src = Pick<BoardSnap, 'tasks' | 'cards' | 'views' | 'needs' | 'reviewing'>

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`
export const oneLine = (s: string): string => s.split(/\r?\n/).map((x) => x.trim()).find(Boolean) ?? ''
export const NAME: Record<Who, string> = { brain: 'cérebro', builder: 'builder', reviewer: 'revisor', scout: 'plantão' }
const NEED_AGENT: Record<NeedKind, Who> = { question: 'brain', plan: 'brain', chat: 'brain', mold: 'brain', review: 'reviewer', finding: 'reviewer', conflict: 'reviewer', failure: 'builder', timeout: 'builder', stopped: 'brain', permission: 'builder' }

export function pipsOf(v: TaskView): Pip[] {
  const bad = new Set(v.needs.filter((n) => n.kind === 'failure' || n.kind === 'timeout').map((n) => n.cardId))
  return v.steps.map((s) => (bad.has(s.id) ? 'bad' : s.status === 'done' || (v.stage === 'review' && s.status === 'review') ? 'ok' : s.status === 'doing' || s.status === 'needs' ? 'run' : 'todo'))
}
export function readyText(p: Pip[]): string {
  if (!p.length) return 'o plano ainda não saiu'
  const cur = p.indexOf('run')
  return `${p.filter((x) => x === 'ok').length} de ${p.length}${cur >= 0 ? `, fatia ${cur + 1} de ${p.length}` : ''}`
}

/** One plain line about what the owner has to do, by kind. */
function needLine(n: NeedItem, t: Task | undefined, v: TaskView | undefined): string {
  switch (n.kind) {
    case 'question': return `Pergunta ${t?.ask?.n ?? t?.asked ?? 1} de ${ASK_CAP}: ${oneLine(t?.ask?.text || n.title)}`
    case 'plan': return 'O plano está pronto. Falta o seu OK.'
    case 'review': return v?.verdict && (v.verdict.open || v.verdict.failed) ? `Pronto pra ver, com ${plural(v.verdict.open + v.verdict.failed, 'ponto', 'pontos')} pra olhar.` : 'Pronto pra ver, sem achado grave.'
    case 'finding': return 'O revisor achou um problema grave. Resolva antes de aceitar.'
    case 'conflict': return 'A junção parou num conflito. Nada se perdeu.'
    case 'failure': return 'O check falhou nas tentativas.'
    case 'timeout': return 'Passou de 20 min sem check verde. Nada se perdeu.'
    case 'stopped': return n.detail || 'O cérebro parou sem plano.'
    case 'permission': return 'Pede licença pra rodar um comando.'
    case 'mold': return 'Um agente novo espera o seu OK.'
    default: return 'Uma conversa espera a sua resposta.'
  }
}

/** Who sent a recado from a slice of this task: the lenses that really looked. */
export const spoke = (cards: Src['cards'], taskId: string): string[] => cards.filter((c) => c.taskId === taskId).flatMap((c) => c.history.flatMap((h) => (h.from ? [h.from] : [])))

export function seatsOf(t: Task, v: TaskView, p: Pip[], reviewing: boolean, said: string[] = [], night = false): Seat[] {
  const need = v.needs[0]
  if (night) { // the plantão: one cheap desk (the scout's face) does it all, no brain; the reviewer sits only while a review runs
    const waiting = v.needs.length > 0
    const seen = v.stage === 'review' || v.stage === 'done'
    const scout: Seat = { agent: 'scout', name: NAME.scout, state: waiting ? 'waiting' : v.running ? 'working' : seen ? 'done' : 'idle', line: waiting ? 'espera você' : v.running ? 'rodando o check' : seen ? 'fatia feita' : 'espera a vez' }
    return reviewing ? [scout, { agent: 'reviewer', name: NAME.reviewer, state: 'working', line: 'lendo a diff' }] : [scout] // a review runs after a Rápido slice too
  }
  const ok = p.filter((x) => x === 'ok').length
  if (v.stage === 'shaping') {
    const brain: Seat = need
      ? { agent: 'brain', name: NAME.brain, state: 'waiting', line: need.kind === 'question' ? `pergunta ${t.ask?.n ?? t.asked} de ${ASK_CAP}` : need.kind === 'stopped' ? 'parou' : 'plano pronto' }
      : { agent: 'brain', name: NAME.brain, state: 'working', line: 'planejando' }
    return [brain, { agent: 'builder', name: NAME.builder, state: 'idle', line: 'espera o plano' }]
  }
  const builder: Seat = v.needs.some((n) => n.kind === 'permission' || n.kind === 'failure' || n.kind === 'timeout') // the dev that is stuck keeps the "!"
    ? { agent: 'builder', name: NAME.builder, state: 'waiting', line: 'espera você' }
    : v.running ? { agent: 'builder', name: NAME.builder, state: 'working', line: 'digitando' }
    : v.stage === 'review' || v.stage === 'done' ? { agent: 'builder', name: NAME.builder, state: 'done', line: plural(ok, 'fatia feita', 'fatias feitas') }
    : { agent: 'builder', name: NAME.builder, state: 'idle', line: v.stage === 'ready' ? 'espera uma mesa' : 'espera a vez' }
  const bad = v.verdict ? v.verdict.open + v.verdict.failed : 0
  const reviewer: Seat = v.needs.some((n) => n.kind === 'finding' || n.kind === 'conflict') ? { agent: 'reviewer', name: NAME.reviewer, state: 'waiting', line: 'espera você' }
    : reviewing ? { agent: 'reviewer', name: NAME.reviewer, state: 'working', line: 'lendo a diff' }
    : v.stage === 'review' ? { agent: 'reviewer', name: NAME.reviewer, state: 'done', line: bad ? plural(bad, 'ponto', 'pontos') : 'sem achado' }
    : { agent: 'reviewer', name: NAME.reviewer, state: 'idle', line: 'espera a fatia' }
  const seen = v.stage === 'review' || v.stage === 'done'
  const lenses = t.lenses.map<Seat>((l) => { // done only when the lens really spoke: a mold that is gone or off never runs
    const did = said.includes(l)
    return { agent: l, name: lensName(l), lens: true, state: did && seen ? 'done' : reviewing ? 'working' : 'idle', line: did && seen ? 'olhou' : reviewing ? 'olhando a fatia' : v.stage === 'done' ? 'não olhou' : 'espera a tela' }
  })
  const team: Seat[] = t.mode === 'quick' ? [builder] : [{ agent: 'brain', name: NAME.brain, state: 'done', line: 'planejou' }, builder]
  return [...team, ...lenses.slice(0, SEATS_MAX - team.length - 1), reviewer] // the lenses sit between the builder and the reviewer, as in the design; the team always keeps its seats
}

export function nowOf(t: Task, v: TaskView): string {
  const n = v.needs[0]
  if (n) {
    if (n.kind === 'question') return `O cérebro pergunta: ${oneLine(t.ask?.text || n.title)}`
    if (n.kind === 'review') return v.verdict && (v.verdict.open || v.verdict.failed) ? 'A revisão achou pontos. Falta o seu olhar.' : 'Sem achado grave. Falta o seu olhar.'
    return needLine(n, t, v)
  }
  if (v.stage === 'shaping') return 'O cérebro lê o código e monta o plano.'
  if (v.stage === 'ready') return 'Espera uma mesa livre.'
  if (!v.running) return 'Entre uma fatia e outra.'
  if (!v.now || /^(?:Rodando o check|Running check)/.test(v.now)) return `Rodando o check.${t.mode === 'quick' ? ' Sem pergunta, sem plano.' : ''}`
  return oneLine(v.now)
}

/** "Na fila da noite": the cheap slices of other rooms that wait for a desk. Only approved ('ready') ones, never of a parked or finished task. */
export const queueOf = (cards: Src['cards'], tasks: Task[], views: Src['views'], self: string): string[] =>
  cards.filter((c) => c.status === 'ready' && c.taskId !== self && views[c.taskId] && views[c.taskId].room !== 'done' && cheapCard(c, tasks.find((t) => t.id === c.taskId))).map((c) => c.title)

export function buildAndar(s: Src, now = Date.now()): Andar {
  const rooms: AndarRoom[] = []
  const closed: Andar['closed'] = []
  for (const t of s.tasks) {
    const v = s.views[t.id]
    if (!v) continue
    if (v.room === 'done') {
      if (v.stage === 'done' && t.accepted >= midnight(now)) closed.push({ id: t.id, title: t.title, at: t.accepted })
      continue // parked rooms are not on the floor
    }
    const pips = pipsOf(v)
    const night = v.room === 'working' && isNight(s.cards, t)
    rooms.push({
      id: t.id, title: t.title, branch: t.branch || `urus/${t.id}`, room: v.room, label: labelOf(t, v.room, night),
      seats: seatsOf(t, v, pips, s.reviewing.includes(t.id), spoke(s.cards, t.id), night), pips, ready: readyText(pips), now: nowOf(t, v), you: v.room === 'needs' || v.room === 'ready',
      queue: [],
    })
  }
  const lamp = rooms.find((r) => r.seats[0]?.agent === 'scout' && r.seats[0].state === 'working') ?? rooms.find((r) => r.seats[0]?.agent === 'scout') // one plantão room shows the queue: the running one
  if (lamp) {
    lamp.queue = queueOf(s.cards, s.tasks, s.views, lamp.id)
    if (lamp.seats[0].state === 'working') for (let i = rooms.length; i--;) if (rooms[i] !== lamp && rooms[i].seats[0]?.agent === 'scout' && rooms[i].seats[0].state !== 'working') rooms.splice(i, 1) // idle plantão rooms already wait in the lamp's queue
  }
  closed.sort((a, b) => b.at - a.at)
  const seen = new Set<string>()
  const needs: AndarNeed[] = []
  for (const n of s.needs) {
    const key = n.taskId || `${n.kind}:${n.askId}:${n.title}`
    if (seen.has(key)) continue
    seen.add(key)
    const t = s.tasks.find((x) => x.id === n.taskId)
    needs.push({ kind: n.kind, taskId: n.taskId, cardId: n.cardId, title: t?.title ?? oneLine(n.title), line: needLine(n, t, s.views[n.taskId]), verb: needVerb(n.kind), agent: NEED_AGENT[n.kind] })
  }
  // a question or a plan blocks the whole room; a review is finished work that can wait (stable sort keeps the rest of the rank)
  needs.sort((a, b) => Number(a.kind !== 'question' && a.kind !== 'plan') - Number(b.kind !== 'question' && b.kind !== 'plan'))
  const working = rooms.filter((r) => r.room === 'working').length
  return { rooms, needs, closed, next: nextText(needs, working) }
}

// "E agora?": the owner's next move in one sentence
const IMPERATIVE: Record<Verb, string> = { Responder: 'Responda', Aprovar: 'Aprove', Ver: 'Dê o OK em', Resolver: 'Resolva' }
export function nextText(needs: Pick<AndarNeed, 'title' | 'verb'>[], working: number): string {
  if (!needs.length) return working ? 'Tudo em dia. As salas andam sozinhas e eu aviso quando precisar de você.' : 'Tudo em dia. Abra uma feature nova quando quiser.'
  const [a, b] = needs
  const head = `${IMPERATIVE[a.verb]} ${a.title}${b ? ` e ${IMPERATIVE[b.verb][0].toLowerCase()}${IMPERATIVE[b.verb].slice(1)} ${b.title}` : ''}`
  return `${head}.${needs.length > 2 ? ` Tem mais ${needs.length - 2} depois.` : ''}${working ? ' O resto anda sozinho.' : ''}`
}
