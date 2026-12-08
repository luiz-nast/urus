// The Review ("Pronto pra ver") as plain data: before and after photos, the three cards, "Pronto quando", the reviewer line, the folded diff and evidence.
// Pure, pt-BR text for the owner. No DOM. The renderer only draws it (src/renderer/sessions/review.ts).
import type { BoardSnap, Card } from './board'
import { oneLine, type Pip } from './andar'
import { buildRoom } from './room'
import { parseStat, type StatRow } from './taskparts'

export interface ReviewView {
  id: string; title: string; branch: string; label: string
  before: string; after: string; at: number // the photo files of the room ('' without one); `at` keys the cache
  changed: string; why: string; assumed: string // the three cards
  lines: { text: string; st: Pip }[]
  reviewed: boolean // the reviewer read the diff
  reviewer: string
  files: StatRow[]
  tests: number // the most tests a passing check showed, 0 when unknown
  evidence: { command: string; ok: boolean | null; output: string }[]
}

/** The Review replaces the Task view only when there is nothing to settle: every step is in review or done and no finding, failed check or missing check stands in the way. */
export function isReviewRoom(s: Pick<BoardSnap, 'tasks' | 'cards' | 'views'>, id: string): boolean {
  const t = s.tasks.find((x) => x.id === id)
  const v = s.views[id]
  if (!t || !v || v.room !== 'ready' || t.conflict || !v.verdict) return false
  const cs = s.cards.filter((c) => c.taskId === id && c.status !== 'inbox')
  return cs.length > 0 && cs.every((c) => c.status === 'review' || c.status === 'done') && !v.verdict.open && !v.verdict.noCheck && !v.verdict.failed
}

const cut = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + '…' : s)

export function buildReview(s: Pick<BoardSnap, 'tasks' | 'cards' | 'views' | 'reviewing'>, id: string): ReviewView | null {
  const r = buildRoom(s, id)
  const t = s.tasks.find((x) => x.id === id)
  if (!r || !t) return null
  const cs = s.views[id].steps.map((st) => s.cards.find((c) => c.id === st.id)).filter((c): c is Card => !!c)
  const shot = cs.find((c) => c.shots?.before)?.shots?.before ?? ''
  const last = [...cs].reverse().find((c) => c.shots)
  const read = cs.some((c) => c.history.some((e) => e.from === 'reviewer'))
  const soft = cs.reduce((n, c) => n + c.findings.filter((f) => !f.dismissed).length, 0)
  const withDiff = [...cs].reverse().find((c) => c.diff) // a step's diff holds the steps before it
  const ev = [...cs].reverse().flatMap((c) => c.evidence.map((e) => ({ command: e.command, ok: e.ok, output: e.output })))
  const seen = new Set<string>()
  const evidence = ev.filter((e) => !seen.has(e.command) && !!seen.add(e.command))
  return {
    id, title: t.title, branch: r.branch, label: r.label,
    before: shot, after: last?.shots?.after ?? '', at: last?.shots?.at ?? 0,
    changed: cut(cs.map((c) => oneLine(c.changed || c.summary)).filter(Boolean).join(' ') || oneLine(t.summary) || 'O builder não explicou a mudança.', 260),
    why: cut(oneLine([...cs].reverse().map((c) => c.why).find(Boolean) ?? '') || (t.brief.trim() && t.brief.trim() !== t.title.trim() ? oneLine(t.brief) : `Você pediu: ${t.title}.`), 260),
    assumed: cut(t.assumptions.length ? t.assumptions.join(' ') : 'Nada além do que você pediu.', 260),
    lines: r.lines, reviewed: read,
    reviewer: !read ? 'Revisor: não leu esta sala (pequena demais).' : soft ? `Revisor: nenhum achado grave, ${soft === 1 ? '1 ponto leve' : `${soft} pontos leves`}.` : 'Revisor: nenhum achado grave.',
    files: withDiff ? parseStat(withDiff.diff) : [],
    tests: Math.max(0, ...Object.values(t.tests)),
    evidence,
  }
}
