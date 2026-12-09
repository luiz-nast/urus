import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test, vi } from 'vitest'
import { addCard, addTask } from '../src/shared/board'
import { buildLapidar } from '../src/shared/lapidar'
import { buildViews } from '../src/shared/sessions'
import { Polisher } from '../src/main/board/polish'
import { BoardService } from '../src/main/board/service'

// a room with one finished slice
function room() {
  const svc = new BoardService(mkdtempSync(join(tmpdir(), 'urus-pol-')))
  const id = svc.mutate((b) => { const t = addTask(b, { title: 'Lista' }); const c = addCard(b, { title: 'Lista básica', goal: 'g', taskId: t.id }, 'human'); c.status = 'done'; return t.id })
  return { svc, id }
}
// the runner finishes the slices of the round the lens asked for
const finish = (svc: BoardService) => svc.mutate((b) => { for (const c of b.cards) if (c.status === 'ready') c.status = 'review' })
const make = (svc: BoardService, look: (id: string) => Promise<string[] | null>, o: { budget?: number } = {}) => {
  const kick = vi.fn()
  return { p: new Polisher({ svc, look, kick, budget: () => o.budget ?? 100 }), kick }
}
const polish = (svc: BoardService, id: string) => svc.board.tasks.find((t) => t.id === id)!.polish!

describe('Lapidar', () => {
  test('stops at 3 rounds', async () => {
    const { svc, id } = room()
    const { p, kick } = make(svc, async () => ['um ponto', 'outro ponto'])
    p.start(id)
    for (let i = 0; i < 3; i++) { await vi.waitFor(() => expect(polish(svc, id).round).toBe(i + 1)); expect(polish(svc, id).stop).toBe(''); finish(svc); await p.settled(id) }
    expect(polish(svc, id)).toMatchObject({ round: 3, stop: 'rounds' })
    expect(svc.board.cards.filter((c) => c.taskId === id)).toHaveLength(1 + 6)
    expect(kick).toHaveBeenCalledTimes(3)
  })
  test('stops with no important point and makes no slice', async () => {
    const { svc, id } = room()
    const { p, kick } = make(svc, async () => [])
    p.start(id)
    await vi.waitFor(() => expect(polish(svc, id).stop).toBe('clean'))
    expect(svc.board.cards).toHaveLength(1)
    expect(kick).not.toHaveBeenCalled()
  })
  test('"Chega" stops it, even while the lens looks, and no slice is made', async () => {
    const { svc, id } = room()
    let release!: (x: string[]) => void
    const { p } = make(svc, () => new Promise((r) => { release = r }))
    p.start(id)
    p.stop(id)
    release(['tarde demais'])
    await new Promise((r) => setTimeout(r, 10))
    expect(polish(svc, id).stop).toBe('luiz')
    expect(svc.board.cards).toHaveLength(1)
  })
  test('"Chega" in a round takes the queued slices out and keeps the one at work', async () => {
    const { svc, id } = room()
    const { p } = make(svc, async () => ['um', 'dois', 'tres'])
    p.start(id)
    await vi.waitFor(() => expect(polish(svc, id).round).toBe(1))
    svc.mutate((b) => { b.cards.find((c) => c.status === 'ready')!.status = 'doing' })
    p.stop(id)
    expect(svc.board.cards.map((c) => c.status).sort()).toEqual(['doing', 'done'])
  })
  test('the room budget stops it; a red slice sends it to the owner', async () => {
    const a = room()
    a.svc.mutate((b) => { b.cards[0].costUsd = 5 })
    make(a.svc, async () => ['x'], { budget: 5 }).p.start(a.id)
    await vi.waitFor(() => expect(polish(a.svc, a.id).stop).toBe('budget'))
    const b = room()
    b.svc.mutate((x) => { x.cards[0].status = 'review'; x.cards[0].check = { command: 'npm test', ok: false } as never; x.cards[0].evidence.push({ command: 'npm test', output: '', ok: false, at: 1 }) })
    make(b.svc, async () => ['x']).p.start(b.id)
    await vi.waitFor(() => expect(polish(b.svc, b.id).stop).toBe('stuck'))
  })
  test('only a room with every slice done can start; the screen follows the round', async () => {
    const { svc, id } = room()
    svc.mutate((b) => { b.cards[0].status = 'doing' })
    expect(() => make(svc, async () => []).p.start(id)).toThrow()
    svc.mutate((b) => { b.cards[0].status = 'done' })
    const { p } = make(svc, async () => ['o botão some no celular', 'falta desfazer'])
    p.start(id)
    await vi.waitFor(() => expect(polish(svc, id).round).toBe(1))
    const b = svc.board
    const snap = { tasks: b.tasks, cards: b.cards, views: buildViews(b, [], { worktreeReady: () => false }).views, reviewing: [], cardCap: 1 }
    const v = buildLapidar(snap, id)!
    expect(v.label).toBe('Lapidar, volta 1 de 3')
    expect(snap.views[id].room).toBe('working')
    expect(v.rounds.map((r) => r.st)).toEqual(['now', 'todo', 'todo'])
    expect(v.points.map((x) => x.text)).toEqual(['o botão some no celular', 'falta desfazer'])
    p.stop(id)
    expect(buildLapidar({ ...snap, tasks: svc.board.tasks }, id)).toBeNull()
  })
})
