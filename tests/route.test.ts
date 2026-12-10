import { describe, expect, test } from 'vitest'
import { addCard, emptyBoard, type AskDto, type Board, type Card, type Status, type Task } from '../src/shared/board'
import { buildPedido } from '../src/shared/pedido'
import { buildReview } from '../src/shared/pronto'
import { buildMesa, buildRoom } from '../src/shared/room'
import { askPt, problemsOf, routeOf, type Route } from '../src/shared/route'
import { buildViews } from '../src/shared/sessions'
import { TIMEOUT, createTask } from '../src/shared/tasks'

const GRAVE = { file: 'src/a.ts', line: 3, summary: 'The name is not sanitized.', severity: 'high' as const }
const MEDIUM = { ...GRAVE, summary: 'Cold start race.', severity: 'medium' as const }
interface Spec { status: Status; check?: 'ok' | 'bad' | 'none' | 'new'; reason?: string; findings?: Card['findings'] }

// one room per scenario: a task (state) and its slices
function room(o: { state?: Task['state']; mode?: Task['mode']; ask?: boolean; conflict?: boolean; polish?: boolean; proposed?: boolean; cards: Spec[] }) {
  const b: Board = emptyBoard()
  const t = createTask(b, { title: 'Sala', brief: 'b', mode: o.mode ?? 'plan' })
  t.state = o.state ?? 'open'
  if (o.ask) t.ask = { text: 'Quem entra?', options: ['Todos', 'Convidados'], n: 1, pick: 0 }
  if (o.conflict) { t.conflict = 'conflict in a.ts'; t.conflictFiles = ['a.ts'] }
  if (o.polish) t.polish = { round: 1, max: 3, stop: '', rounds: [] }
  t.base = 'main'
  for (const s of o.cards) {
    const c = addCard(b, { title: 'Fatia', goal: 'g', taskId: t.id, check: s.check === 'none' ? undefined : 'npm test' }, o.proposed ? 'orchestrator' : 'human')
    c.proposed = !!o.proposed
    c.status = s.status
    if (s.check === 'ok') c.check = { command: 'npm test', output: '', ok: true, at: 1 }
    if (s.check === 'bad') c.check = { command: 'npm test', output: 'FAIL a', ok: false, at: 1 }
    c.reason = s.reason ?? ''
    c.findings = s.findings ?? []
  }
  return { b, id: t.id }
}
const snapOf = (b: Board, asks: AskDto[] = [], stops: Record<string, string> = {}) => {
  const { views, needs } = buildViews(b, asks, { worktreeReady: () => true }, stops)
  return { tasks: b.tasks, cards: b.cards, views, needs, asks, checks: [], reviewing: [] as string[] }
}

const ASKED = (b: Board): AskDto[] => [{ id: 'a1', sessionId: `card:${b.cards[0].id}`, cardId: b.cards[0].id, tool: 'Bash', title: 'Wants to run a command', detail: 'git rm -r src/routes/v0', at: 1 }]

// every Room × kind of need × stage the board can be in; the route must always be one of the five, and the screen must be able to draw it
const CASES: [string, Parameters<typeof room>[0], Route, { stops?: Record<string, string>; asks?: boolean }?][] = [
  ['shaping, the chef reads', { state: 'shaping', cards: [] }, 'room'],
  ['shaping, a question waits', { state: 'shaping', ask: true, cards: [] }, 'pedido'],
  ['shaping, a plan waits', { state: 'shaping', proposed: true, cards: [{ status: 'inbox' }, { status: 'inbox', check: 'none' }] }, 'pedido'],
  ['shaping, the chef stopped', { state: 'shaping', cards: [] }, 'room', { stops: { 'T-1': 'Sua conta bateu no limite.' } }],
  ['open, no slices yet', { cards: [] }, 'room'],
  ['open, slices queued', { cards: [{ status: 'ready' }, { status: 'ready' }] }, 'room'],
  ['open, a dev works', { cards: [{ status: 'done', check: 'ok' }, { status: 'doing' }, { status: 'ready' }] }, 'room'],
  ['open, a dev asks for permission', { cards: [{ status: 'needs' }] }, 'room', { asks: true }],
  ['open, permission with no ask yet', { cards: [{ status: 'needs' }] }, 'room'],
  ['open, a slice blocked', { cards: [{ status: 'blocked' }] }, 'room'],
  ['open, timeout', { cards: [{ status: 'failed', reason: TIMEOUT }] }, 'room'],
  ['open, the dev failed', { cards: [{ status: 'failed', reason: 'npm exploded' }] }, 'room'],
  ['open, no commit (old message)', { cards: [{ status: 'failed', reason: 'This project has no git commit yet. Make one and try again.' }] }, 'room'],
  ['open, a folder inside another repository', { cards: [{ status: 'failed', reason: 'Esta pasta está dentro de outro repositório. Abra a pasta do repositório.' }] }, 'room'],
  ['open, the check failed in review', { cards: [{ status: 'review', check: 'bad' }] }, 'room'],
  ['open, a grave finding', { cards: [{ status: 'review', check: 'ok', findings: [GRAVE] }] }, 'room'],
  ['open, review with a failed one and a good one', { cards: [{ status: 'review', check: 'bad' }, { status: 'review', check: 'ok' }] }, 'room'],
  ['open, review while another slice works', { cards: [{ status: 'review', check: 'ok' }, { status: 'doing' }] }, 'room'],
  ['open, the merge conflicted', { conflict: true, cards: [{ status: 'done', check: 'ok' }] }, 'room'],
  ['open, ready to see, all proven', { cards: [{ status: 'review', check: 'ok' }, { status: 'done', check: 'ok' }] }, 'review'],
  ['open, ready to see, no check at all', { cards: [{ status: 'review', check: 'none' }] }, 'review'],
  ['open, ready to see, a lighter finding open', { cards: [{ status: 'review', check: 'ok', findings: [MEDIUM] }] }, 'review'],
  ['open, every slice accepted', { cards: [{ status: 'done', check: 'ok' }, { status: 'done', check: 'ok' }] }, 'review'],
  ['open, Lapidar goes round', { polish: true, cards: [{ status: 'review', check: 'ok' }] }, 'lapidar'],
  ['open, Lapidar with a problem', { polish: true, cards: [{ status: 'review', check: 'bad' }] }, 'room'],
  ['merged', { state: 'merged', cards: [{ status: 'done', check: 'ok' }] }, 'room'],
  ['merged, a lone room', { state: 'merged', cards: [] }, 'room'],
  ['parked', { state: 'parked', cards: [{ status: 'ready' }] }, 'room'],
  ['parked, with a failed slice', { state: 'parked', cards: [{ status: 'failed', reason: 'x' }] }, 'room'],
]

describe('routeOf: every room has a screen, nothing falls through', () => {
  for (const [name, spec, want, o] of CASES) {
    test(name, () => {
      const { b, id } = room(spec)
      const s = snapOf(b, o?.asks ? ASKED(b) : [], o?.stops)
      const r = routeOf(s, id)
      expect(r).toBe(want)
      // the screen can draw what the route says
      if (r === 'room') expect(buildRoom(s, id)).not.toBeNull()
      if (r === 'pedido') expect(buildPedido(s, id)).not.toBeNull()
      if (r === 'review') expect(buildReview(s, id)).not.toBeNull()
      // a seat opens the Mesa, but never over a pedido, the Review or Lapidar
      expect(routeOf(s, id, { seat: true })).toBe(r === 'room' ? 'mesa' : r)
      // a need that blocks the owner always has a card in the Sala
      const blocking = s.views[id].needs.filter((n) => ['failure', 'timeout', 'conflict', 'finding', 'permission', 'stopped'].includes(n.kind))
      if (r === 'room') expect(problemsOf(s, id).length).toBe(blocking.length)
    })
  }
  test('the four states of a room all show up, and an unknown room is the Sala, not an error', () => {
    const seen = new Set<string>()
    for (const [, spec, , o] of CASES) { const { b, id } = room(spec); seen.add(snapOf(b, [], o?.stops).views[id].room) }
    expect([...seen].sort()).toEqual(['done', 'needs', 'ready', 'working'])
    const { b } = room({ cards: [] })
    expect(routeOf(snapOf(b), 'T-99')).toBe('room')
  })
  test('O que mudou: one clean line per slice, none cut off; a small room says the check proved it', () => {
    const { b, id } = room({ cards: [{ status: 'review', check: 'ok' }, { status: 'review', check: 'ok' }, { status: 'review', check: 'ok' }] })
    b.cards[0].changed = '- Troquei `a.ts`.\n- e mais'; b.cards[1].changed = 'Segunda.'; b.cards[2].changed = '* Terceira `x`.'
    const r = buildReview(snapOf(b), id)!
    expect(r.changed).toBe('Troquei a.ts.\nSegunda.\nTerceira x.')
    expect(r.reviewer).toBe('Leitura: o check provou; sala pequena, sem leitura extra.')
  })
  test('Por quê: no backticks, whole sentences, never cut mid-word (live run 2026-12-10)', () => {
    const { b, id } = room({ cards: [{ status: 'review', check: 'ok' }] })
    b.cards[0].why = 'A lógica fica em `src/game.js`, separada da tela. ' + 'Os testes cobrem vitória e empate sem abrir o navegador. '.repeat(6)
    const w = buildReview(snapOf(b), id)!.why
    expect(w).not.toContain('`')
    expect(w.length).toBeLessThanOrEqual(260)
    expect(w).toMatch(/navegador\.$/)
    b.cards[0].why = 'palavra '.repeat(60).trim()
    expect(buildReview(snapOf(b), id)!.why).toMatch(/palavra…$/)
    b.cards[0].why = 'a'.repeat(256) + ' v1.5 quebra o resto'
    expect(buildReview(snapOf(b), id)!.why).toMatch(/a…$/) // the dot of v1.5 at the edge is no sentence end
    b.cards[0].why = 'x'.repeat(300)
    expect(buildReview(snapOf(b), id)!.why).toBe('x'.repeat(259) + '…') // one long token keeps its length
  })
  test('a slice with no check never makes the reviewer line claim the check proved it', () => {
    const { b, id } = room({ cards: [{ status: 'review', check: 'none' }] })
    const r = buildReview(snapOf(b), id)!
    expect(r.noProof.length).toBe(1)
    expect(r.reviewer).not.toContain('o check provou')
  })
  test('a failed check never makes the reviewer line claim the check proved it', () => {
    const { b, id } = room({ cards: [{ status: 'review', check: 'bad' }, { status: 'review', check: 'ok' }] })
    expect(buildReview(snapOf(b), id)!.reviewer).not.toContain('o check provou')
  })
  test('"Ver na Review" opens the Review of a room that still has a problem, only when a slice is in review', () => {
    const a = room({ cards: [{ status: 'review', check: 'ok', findings: [GRAVE] }] })
    expect(routeOf(snapOf(a.b), a.id, { review: true })).toBe('review')
    expect(buildReview(snapOf(a.b), a.id)!.blocked).toMatch(/grave/)
    const f = room({ cards: [{ status: 'failed', reason: 'x' }] })
    expect(routeOf(snapOf(f.b), f.id, { review: true })).toBe('room')
  })
})

describe('problemsOf: one card per kind, the most urgent first', () => {
  const kinds = (spec: Parameters<typeof room>[0], o?: { asks?: boolean; stops?: Record<string, string>; step?: string }) => { const { b, id } = room(spec); return problemsOf(snapOf(b, o?.asks ? ASKED(b) : [], o?.stops), id, o?.step).map((p) => p.kind) }
  test('each kind of need lands on its own card', () => {
    expect(kinds({ cards: [{ status: 'review', check: 'bad' }] })).toEqual(['check'])
    expect(kinds({ cards: [{ status: 'failed', reason: TIMEOUT }] })).toEqual(['timeout'])
    expect(kinds({ cards: [{ status: 'failed', reason: 'boom' }] })).toEqual(['error'])
    expect(kinds({ cards: [{ status: 'failed', reason: 'no git commit yet' }] })).toEqual(['nocommit'])
    expect(kinds({ cards: [{ status: 'failed', reason: 'Esta pasta está dentro de outro repositório.' }] })).toEqual(['nested'])
    expect(kinds({ conflict: true, cards: [{ status: 'done' }] })).toEqual(['conflict'])
    expect(kinds({ cards: [{ status: 'review', check: 'ok', findings: [GRAVE] }] })).toEqual(['finding'])
    expect(kinds({ cards: [{ status: 'needs' }] }, { asks: true })).toEqual(['permission'])
    expect(kinds({ state: 'shaping', cards: [] }, { stops: { 'T-1': 'limite' } })).toEqual(['stopped'])
    expect(kinds({ cards: [{ status: 'doing' }] })).toEqual([])
  })
  test('a git error is a pt-BR sentence with "Tentar de novo", not the raw git text', () => {
    const { b, id } = room({ cards: [{ status: 'failed', reason: 'git worktree failed: fatal: invalid reference: main' }] })
    const [p] = problemsOf(snapOf(b), id)
    expect(p.now).toMatch(/^O Urus não conseguiu preparar a cópia da sala \(git\)\./)
    expect(p.now).not.toMatch(/fatal|check/i)
    expect(p.next).toMatch(/Tentar de novo/)
  })
  test('the conflict comes first, and the slice the owner picked goes first among the rest', () => {
    const two = room({ cards: [{ status: 'failed', reason: 'a' }, { status: 'failed', reason: 'b' }] })
    const s = snapOf(two.b)
    expect(problemsOf(s, two.id).map((p) => p.n)).toEqual([1, 2])
    expect(problemsOf(s, two.id, two.b.cards[1].id).map((p) => p.n)).toEqual([2, 1])
    const c = room({ conflict: true, cards: [{ status: 'review', check: 'bad' }] })
    expect(problemsOf(snapOf(c.b), c.id).map((p) => p.kind)).toEqual(['conflict', 'check'])
  })
  test('the text speaks pt-BR and says chef and dev, never the old names', () => {
    const all = [room({ cards: [{ status: 'review', check: 'bad' }] }), room({ cards: [{ status: 'failed', reason: TIMEOUT }] }), room({ conflict: true, cards: [{ status: 'done' }] }), room({ cards: [{ status: 'review', check: 'ok', findings: [GRAVE] }] })]
    for (const r of all) for (const p of problemsOf(snapOf(r.b), r.id)) expect(`${p.title} ${p.now} ${p.next}`).not.toMatch(/cérebro|builder|revisor|Wants|Task/i)
  })
  test('a stuck dev keeps the "!" and the failed slice has its own pip; the Mesa tells the slice the owner clicked', () => {
    const r = room({ cards: [{ status: 'failed', reason: TIMEOUT, check: 'ok' }, { status: 'review', check: 'bad' }] })
    const s = snapOf(r.b)
    const rm = buildRoom(s, r.id)!
    expect(rm.pips).toEqual(['bad', 'bad'])
    expect(rm.seats.find((x) => x.agent === 'builder')).toMatchObject({ state: 'waiting' })
    expect(rm.slices.map((x) => x.tag)).toEqual(['travou', 'travou'])
    const m2 = buildMesa(s, r.id, 'builder', r.b.cards[1].id)!
    expect(m2.out?.output).toBe('FAIL a')
    expect(m2.now).toMatch(/fatia 2: o check falhou/)
    expect(m2.chips[0].text).toBe('fatia 2 de 2')
    const m1 = buildMesa(s, r.id, 'builder', r.b.cards[0].id)!
    expect(m1.now).toMatch(/fatia 1: passou do tempo limite/)
    expect(buildMesa(s, r.id, 'builder')!.now).toMatch(/fatia 1/) // no pick: the first one stuck
  })
  test('a permission line is translated, and the SDK English becomes Quer...', () => {
    expect(askPt('Wants to run a command')).toBe('Quer rodar um comando')
    expect(askPt('Claude wants to edit src/a.ts')).toBe('Quer editar src/a.ts')
    expect(askPt('Quer usar Bash')).toBe('Quer usar Bash')
    expect(askPt('Something odd', 'Bash')).toBe('Quer rodar um comando')
    expect(askPt('', 'Foo')).toBe('Quer usar Foo')
  })
})
