import { describe, expect, test } from 'vitest'
import { addCard, emptyBoard, type Board } from '../src/shared/board'
import { buildPedido } from '../src/shared/pedido'
import { buildViews } from '../src/shared/sessions'
import { createTask } from '../src/shared/tasks'

const snapOf = (b: Board, checks: { kind: 'test' | 'typecheck'; command: string; from: string }[] = []) => ({ tasks: b.tasks, cards: b.cards, views: buildViews(b, [], { worktreeReady: () => false }).views, checks })
const shaping = (b: Board) => { const t = createTask(b, { title: 'Login', brief: 'b', mode: 'interview' }); t.state = 'shaping'; return t }

describe('the pedido (a room that waits for the owner before it opens)', () => {
  test('a question: the recommended option is marked, "Outra coisa" is the screen\'s own, the number shows', () => {
    const b = emptyBoard()
    const t = shaping(b)
    t.ask = { text: 'Quem pode entrar?', options: ['Qualquer conta', 'Só convidados', 'Outra coisa'], n: 2, pick: 1 }
    const p = buildPedido(snapOf(b), t.id)!
    expect(p).toMatchObject({ kind: 'ask', head: 'Pergunta 2 de 3', label: 'Precisa de você', deep: true, plan: [] })
    expect(p.ask).toEqual({ text: 'Quem pode entrar?', options: [{ text: 'Qualquer conta', rec: false }, { text: 'Só convidados', rec: true }] })
    expect(p.now).toMatch(/pergunta 2 e espera/)
  })
  test('a pick that points at the dropped "Outra coisa" falls back to the first option; deep drops the cap', () => {
    const b = emptyBoard()
    const t = shaping(b)
    t.deep = true
    t.ask = { text: 'Q?', options: ['A', 'Something else'], n: 3, pick: 1 }
    const p = buildPedido(snapOf(b), t.id)!
    expect(p.head).toBe('Pergunta 3 de 3')
    expect(p.ask!.options).toEqual([{ text: 'A', rec: true }])
  })
  test('a plan: one line per slice with its proof, a check Urus did not detect is marked new with the full command', () => {
    const b = emptyBoard()
    const t = shaping(b)
    addCard(b, { taskId: t.id, title: 'Botão', goal: 'g', check: 'npm test' }, 'orchestrator')
    addCard(b, { taskId: t.id, title: 'Sessão', goal: 'g', check: 'node scripts/check-login.mjs --strict' }, 'orchestrator')
    addCard(b, { taskId: t.id, title: 'Sair', goal: 'g' }, 'orchestrator')
    const p = buildPedido(snapOf(b, [{ kind: 'test', command: 'npm test', from: 'package.json' }]), t.id)!
    expect(p).toMatchObject({ kind: 'plan', head: 'O plano, em 3 fatias', ask: null })
    expect(p.plan.map((x) => [x.n, x.title, x.command, x.fresh])).toEqual([[1, 'Botão', 'npm test', false], [2, 'Sessão', 'node scripts/check-login.mjs --strict', true], [3, 'Sair', '', false]])
    expect(p.next).toMatch(/comando novo/)
  })
  test('a plan the chef is still writing is not offered: no pedido, no plan need, until its turn ends (live run 2026-12-10)', () => {
    const b = emptyBoard()
    const t = shaping(b)
    addCard(b, { taskId: t.id, title: 'Fácil', goal: 'g' }, 'orchestrator')
    expect(buildPedido({ ...snapOf(b), thinking: [t.id] }, t.id)).toBeNull()
    expect(buildViews(b, [], { worktreeReady: () => false }, {}, [t.id]).needs.some((n) => n.kind === 'plan')).toBe(false)
    addCard(b, { taskId: t.id, title: 'Médio e difícil', goal: 'g' }, 'orchestrator')
    expect(buildPedido({ ...snapOf(b), thinking: [] }, t.id)!.head).toBe('O plano, em 2 fatias')
    expect(buildViews(b, [], { worktreeReady: () => false }).needs.find((n) => n.kind === 'plan')!.title).toContain('2 fatias')
  })
  test('a plan wins over a question; a room with neither, or one that already works, has no pedido', () => {
    const b = emptyBoard()
    const t = shaping(b)
    t.ask = { text: 'Q?', options: ['A'], n: 1, pick: 0 }
    expect(buildPedido(snapOf(b), t.id)!.kind).toBe('ask')
    addCard(b, { taskId: t.id, title: 'S', goal: 'g', check: 'npm test' }, 'orchestrator')
    expect(buildPedido(snapOf(b), t.id)!.kind).toBe('plan')
    const u = createTask(b, { title: 'Outra', brief: 'b', mode: 'plan' })
    expect(buildPedido(snapOf(b), u.id)).toBeNull()
    expect(buildPedido(snapOf(b), 'T-99')).toBeNull()
  })
})
