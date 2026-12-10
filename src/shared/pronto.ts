// The Review ("Pronto pra ver") as plain data: before and after photos, the three cards, "Pronto quando", the reviewer line, the folded diff and evidence.
// Pure, pt-BR text for the owner. No DOM. The renderer only draws it (src/renderer/sessions/review.ts).
import type { BoardSnap, Card } from './board'
import { oneLine, type Pip } from './andar'
import { plainLine } from './review'
import { buildRoom, type PhotoSrc } from './room'
import { parseStat, type StatRow } from './taskparts'

export interface ReviewView {
  id: string; title: string; branch: string; label: string
  before: string; after: string; at: number // the photo files of the room ('' without one); `at` keys the cache
  shooting: boolean // the photo is being taken right now
  previewAsk: string // the app command waiting for the owner's yes ('' when none); the line without photos offers the button
  canShoot: boolean // Urus knows how to start the app: no photo means this room has no screen to show
  changed: string; why: string; assumed: string // the three cards
  lines: { text: string; st: Pip }[]
  reviewed: boolean // the reviewer read the diff
  reviewer: string
  files: StatRow[]
  tests: number // the most tests a passing check showed, 0 when unknown
  evidence: { command: string; ok: boolean | null; output: string }[]
  blocked: string // what still stands in the way of the merge when the owner came here from a problem card ("Ver na Review"); '' when nothing does
  noProof: string[] // the slices with no check: "sem prova, o teste é você"
  findings: { cardId: string; i: number; severity: string; file: string; line: number; summary: string }[] // not dismissed, the owner can dismiss each
}

/** The Review opens when every step is in review or done and nothing blocks the merge: no failed check, no grave finding, no conflict. Open lighter findings and steps without a check show in the Review ("sem prova: o teste é você"). */
export function isReviewRoom(s: Pick<BoardSnap, 'tasks' | 'cards' | 'views'>, id: string): boolean {
  const t = s.tasks.find((x) => x.id === id)
  const v = s.views[id]
  if (!t || !v || v.room !== 'ready' || t.conflict || !v.verdict) return false
  const cs = s.cards.filter((c) => c.taskId === id && c.status !== 'inbox')
  return cs.length > 0 && cs.every((c) => c.status === 'review' || c.status === 'done') && !v.verdict.failed
}

const cut = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + '…' : s)
// whole sentences up to n; a first sentence longer than n is cut at a word, never mid-word
// n + 1 lets the space after a sentence at the edge be seen ("v1." of "v1.5" is no sentence end); with no space at all it falls back to a plain cut
const sentences = (s: string, n: number): string => { if (s.length <= n) return s; const m = /^[\s\S]*[.!?](?=\s)/.exec(s.slice(0, n + 1)); if (m) return m[0]; const sp = s.lastIndexOf(' ', n - 1); return s.slice(0, sp > 0 ? sp : n - 1) + '…' }

export function buildReview(s: Pick<BoardSnap, 'tasks' | 'cards' | 'views' | 'reviewing'> & PhotoSrc, id: string): ReviewView | null {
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
  const noProof = cs.filter((c) => !c.check).map((c) => c.title)
  const seen = new Set<string>()
  const evidence = ev.filter((e) => !seen.has(e.command) && !!seen.add(e.command))
  return {
    id, title: t.title, branch: r.branch, label: r.label,
    before: shot, after: last?.shots?.after ?? '', at: last?.shots?.at ?? 0,
    shooting: r.shooting, previewAsk: r.previewAsk, canShoot: !!s.hasPreview || t.preview?.ok === true,
    changed: cs.map((c) => cut(plainLine(c.changed || c.summary), 140)).filter(Boolean).join('\n') || cut(plainLine(t.summary), 140) || 'O dev não explicou a mudança.',
    why: sentences(plainLine([...cs].reverse().map((c) => c.why).find(Boolean) ?? '') || (t.brief.trim() && t.brief.trim() !== t.title.trim() ? oneLine(t.brief) : `Você pediu: ${t.title}.`), 260),
    assumed: cut(t.assumptions.length ? t.assumptions.join(' · ') : 'Nada além do que você pediu.', 260),
    lines: r.lines, reviewed: read,
    reviewer: !read ? (cs.every((c) => c.check?.ok === true) ? 'Leitura: o check provou; sala pequena, sem leitura extra.' : 'Leitura: sala pequena, sem leitura extra.') : soft ? `Leitura: nenhum achado grave, ${soft === 1 ? '1 ponto leve' : `${soft} pontos leves`}.` : 'Leitura: nenhum achado grave.',
    files: withDiff ? parseStat(withDiff.diff) : [],
    tests: Math.max(0, ...Object.values(t.tests)),
    evidence,
    blocked: cs.some((c) => c.check?.ok === false) ? 'O check de uma fatia ainda falha.' : cs.some((c) => c.findings.some((f) => f.severity === 'high' && !f.dismissed)) ? 'Tem um achado grave aberto.' : '',
    noProof,
    findings: cs.flatMap((c) => c.findings.map((f, i) => ({ cardId: c.id, i, severity: f.severity, file: f.file, line: f.line, summary: f.summary, dismissed: !!f.dismissed }))).filter((f) => !f.dismissed).map(({ dismissed: _d, ...f }) => f),
  }
}
