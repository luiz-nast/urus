// The Lapidar screen as plain data: the three rounds with their photos, the points the lenses found, the stop conditions.
// Pure, pt-BR text for the owner. No DOM. The renderer only draws it (src/renderer/sessions/lapidar.ts).
import { POLISH_CARDS, POLISH_MAX, type BoardSnap, type Card } from './board'
import { oneLine, type Pip } from './andar'
import { buildRoom } from './room'
import { polishing } from './tasks'

export interface LapRound { n: number; st: 'ok' | 'now' | 'todo'; title: string; photo: string; at: number; sub: string }
export interface LapPoint { text: string; st: Pip; tag: string }
export interface LapStop { text: string; small: string }
export interface LapidarView {
  id: string; title: string; branch: string; label: string
  round: number; max: number; pips: { n: number; st: Pip }[]
  rounds: LapRound[]; says: string; points: LapPoint[]; stops: LapStop[]; eg: string
}

const TAG: Record<Pip, string> = { ok: 'feito', run: 'sendo feito', todo: 'na fila', bad: 'travou' }
const cut = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + '…' : s)

/** The Lapidar screen of a room that is being polished; null for any other room. */
export function buildLapidar(s: Pick<BoardSnap, 'tasks' | 'cards' | 'views' | 'reviewing' | 'cardCap'>, id: string): LapidarView | null {
  const t = s.tasks.find((x) => x.id === id)
  const r = buildRoom(s, id)
  if (!t || !r || !t.polish || !polishing(t)) return null
  const p = t.polish
  const card = (cid: string): Card | undefined => s.cards.find((c) => c.id === cid)
  const done = (i: number): boolean => !!p.rounds[i] && p.rounds[i].cards.every((c) => ['review', 'done'].includes(card(c)?.status ?? ''))
  const cur = Math.max(1, p.round) // the round in hand: the lens looks for it, or its slices run
  const lastShot = (cs: Card[]) => [...cs].reverse().find((c) => c.shots)?.shots ?? null
  const slices = (i: number): Card[] => (p.rounds[i]?.cards ?? []).map(card).filter((c): c is Card => !!c)
  const inRound = new Set(p.rounds.flatMap((r) => r.cards))
  const base = s.cards.filter((c) => c.taskId === id && !inRound.has(c.id))
  const said = (cs: Card[]): string => cs.map((c) => oneLine(c.changed || c.summary)).filter(Boolean).join(' ')
  const low = (x: string): string => cut(x.charAt(0).toLowerCase() + x.slice(1), 110)
  // each volta shows the app as its lens first saw it: volta 1 the plan's last photo, volta n the photo after round n-1 (whose changes "Mudou" tells)
  const rounds: LapRound[] = Array.from({ length: p.max }, (_, i) => {
    const n = i + 1
    const shot = n === 1 ? lastShot(base) : lastShot(slices(i - 1))
    const said1 = n === 1 ? said(base.slice(-1)) : said(slices(i - 1))
    const st: LapRound['st'] = p.rounds[i] ? (done(i) ? 'ok' : 'now') : n === cur ? 'now' : 'todo'
    const sub = shot ? (said1 ? (n === 1 ? cut(said1, 110) : `Mudou: ${low(said1)}`) : n === 1 ? 'Como a sala chegou.' : 'Feita.')
      : n === cur ? (p.rounds[i] ? 'Os pontos estão sendo feitos.' : 'As lentes olham o app.') : n === p.max ? 'Última volta.' : 'Ainda não começou.'
    return { n, st, title: st === 'now' ? `Volta ${n}, agora` : `Volta ${n}`, photo: shot?.after ?? '', at: shot?.at ?? 0, sub }
  })
  const pts = p.rounds[cur - 1]
  const points: LapPoint[] = (pts?.points ?? []).map((text, i) => {
    const c = card(pts.cards[i] ?? '')
    const st: Pip = c && ['review', 'done'].includes(c.status) ? 'ok' : c && c.status === 'doing' ? 'run' : 'todo'
    return { text, st, tag: TAG[st] }
  })
  const left = points.filter((x) => x.st !== 'ok').length
  const spent = s.cards.filter((c) => c.taskId === id).reduce((n, c) => n + c.costUsd, 0)
  const cap = Math.max(0.01, s.cardCap * POLISH_CARDS)
  return {
    id, title: t.title, branch: r.branch, label: r.label, round: cur, max: p.max,
    pips: Array.from({ length: p.max }, (_, i) => ({ n: i + 1, st: rounds[i].st === 'ok' ? 'ok' : rounds[i].st === 'now' ? 'run' : 'todo' })),
    rounds,
    says: points.length ? `Será que o Luiz ia gostar? Achei ${points.length === 1 ? '1 coisa' : `${points.length} coisas`}.` : 'Olhando o app como o Luiz olharia.',
    points,
    stops: [
      { text: 'Nenhum ponto importante', small: points.length ? `agora ${left === 1 ? 'falta 1' : `faltam ${left}`} de ${points.length}` : 'as lentes ainda olham' },
      { text: `No máximo ${POLISH_MAX} voltas`, small: `agora é a volta ${cur} de ${p.max}` },
      { text: 'O orçamento da sala acabar', small: spent / cap > 0.8 ? 'está acabando' : spent / cap > 0.4 ? 'sobra um pouco' : 'ainda sobra bastante' },
    ],
    eg: cur >= p.max ? 'Quando os pontos estiverem feitos, o Urus tira a última foto e a sala volta pra você aceitar.' : `Quando os pontos estiverem feitos, o Urus tira a foto da volta ${cur + 1} e as lentes olham de novo. Você só vê o final.`,
  }
}
