// The Sala ("a sala") as plain data: the "Pronto quando" board, the slices, the desks, the mural and the two lines "Agora:" and "E agora?".
// Pure, pt-BR text for the owner. No DOM. The renderer only draws it (src/renderer/sessions/room.ts).
import type { BoardSnap, Card } from './board'
import { nowOf, NAME, oneLine, pipsOf, readyText, seatsOf, type AndarRoom, type Pip, type Seat, type Who } from './andar'
import { ROOM_LABEL } from './sessions'

export type Speaker = Who | 'you'
export interface Msg { at: number; from: Speaker; to: Speaker | 'all'; text: string; hl: boolean }
export interface RoomSlice { n: number; title: string; st: Pip; tag: string }
export interface RoomView {
  id: string; title: string; branch: string; label: string; room: AndarRoom['room']
  sub: string // "fatia 2 de 3"
  lines: { text: string; st: Pip }[] // "Pronto quando": one line per slice until the real lines come with the plan
  pips: Pip[]; ready: string
  seats: Seat[]; slices: RoomSlice[]
  mural: Msg[] // newest first
  balloon: Msg | null // the newest message between two seated agents
  now: string; next: string
}

const TAG: Record<Pip, string> = { ok: 'feita', run: 'agora', todo: 'depois' }
// the brain has no slices yet: the room shows what comes
const FUTURE: [string, Pip][] = [['Ler o código', 'run'], ['Plano em fatias', 'todo'], ['Primeira fatia', 'todo']]

/** What a history entry of a slice says to the room. English notes of the board are not shown: the status says it. */
export function msgOf(c: Pick<Card, 'title'>, e: { at: number; status: string; note: string }, n: number): Omit<Msg, 'hl'> | null {
  const m = (from: Speaker, to: Speaker | 'all', text: string): Omit<Msg, 'hl'> => ({ at: e.at, from, to, text })
  switch (e.status) {
    case 'inbox': return /by you/.test(e.note) ? m('you', 'brain', c.title) : m('brain', 'builder', `Fatia ${n}: ${c.title}.`)
    case 'ready': return m('brain', 'builder', `Fatia ${n} liberada: ${c.title}.`)
    case 'doing': return m('builder', 'brain', `Começo a fatia ${n}.`)
    case 'needs': return m('builder', 'you', oneLine(e.note) || `A fatia ${n} espera você.`)
    case 'review': return m('builder', 'reviewer', `Fatia ${n} pronta pra ler.`)
    case 'done': return m('reviewer', 'builder', `Fatia ${n} aceita.`)
    case 'failed': case 'blocked': return m('builder', 'brain', oneLine(e.note) || `A fatia ${n} parou.`)
    default: return null
  }
}

export const speakerName = (s: Speaker | 'all'): string => (s === 'you' ? 'você' : s === 'all' ? 'todos' : NAME[s])

function nextOf(room: AndarRoom, shaping: boolean, quick: boolean): string {
  if (room.room !== 'working') return room.you ? 'A sala espera por você.' : 'A sala segue sozinha.'
  const cur = room.pips.indexOf('run')
  const who = room.seats.some((s) => s.agent === 'reviewer') ? 'o revisor lê' : 'a sala segue'
  if (shaping) return 'Quando o cérebro terminar o plano, o builder começa a fatia 1. Você não precisa fazer nada.'
  if (cur >= 0) return `Quando o check ${quick ? 'passar' : `da fatia ${cur + 1} passar`}, ${who}. Você não precisa fazer nada.`
  return 'A sala segue sozinha. Você não precisa fazer nada.'
}

export function buildRoom(s: Pick<BoardSnap, 'tasks' | 'cards' | 'views' | 'reviewing'>, id: string): RoomView | null {
  const t = s.tasks.find((x) => x.id === id)
  const v = s.views[id]
  if (!t || !v) return null
  const pips = pipsOf(v)
  const seats = seatsOf(t, v, pips, s.reviewing.includes(id))
  const cur = pips.indexOf('run')
  const shaping = v.stage === 'shaping'
  const mine = v.steps.map((st) => s.cards.find((c) => c.id === st.id)).filter((c): c is Card => !!c)
  const mural = mine
    .flatMap((c, i) => c.history.map((e, k) => ({ m: msgOf(c, e, i + 1), at: e.at, k: i * 1000 + k })))
    .filter((x): x is { m: Omit<Msg, 'hl'>; at: number; k: number } => !!x.m)
    .sort((a, b) => b.at - a.at || b.k - a.k)
    .slice(0, 5)
    .map((x, i) => ({ ...x.m, hl: i === 0 }))
  if (!mural.length && t.brief) mural.push({ at: t.created, from: 'you', to: 'brain', text: oneLine(t.brief), hl: true }) // still planning: the brief is the first thing said

  const seated = new Set<string>(seats.map((x) => x.agent))
  const room: AndarRoom = { id, title: t.title, branch: t.branch || `urus/${id}`, room: v.room, label: ROOM_LABEL[v.room], seats, pips, ready: readyText(pips), now: nowOf(t, v), you: v.room === 'needs' || v.room === 'ready' }
  return {
    id, title: t.title, branch: room.branch, label: room.label, room: v.room,
    sub: cur >= 0 ? `fatia ${cur + 1} de ${pips.length}` : shaping ? 'planejando' : '',
    lines: v.steps.map((st, i) => ({ text: st.title, st: pips[i] })), pips, ready: room.ready,
    seats,
    slices: v.steps.length ? v.steps.map((st, i) => ({ n: i + 1, title: st.title, st: pips[i], tag: TAG[pips[i]] })) : FUTURE.map(([title, st], i) => ({ n: i + 1, title, st, tag: TAG[st] })),
    mural, balloon: mural.find((m) => m.from !== m.to && seated.has(m.from) && seated.has(m.to)) ?? null,
    now: room.now, next: nextOf(room, shaping, t.mode === 'quick'),
  }
}
