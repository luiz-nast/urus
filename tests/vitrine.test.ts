// The Vitrine: the cheap model's entry, the CHANGELOG line that joins the merge commit, the photos kept after the work folder goes, the timeline.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'
import { addCard, applyEvent, approve } from '../src/shared/board'
import { createTask, setWorktree } from '../src/shared/tasks'
import { addChangelog, buildVitrine, changelogLine, parseShowcase, whenText } from '../src/shared/vitrine'
import { RepoGit, git } from '../src/main/board/git'
import { TaskLifecycle } from '../src/main/board/lifecycle'
import { BoardService } from '../src/main/board/service'

vi.setConfig({ testTimeout: 60_000 }) // real git

test('parseShowcase takes the JSON, drops the lead-in and the full stop, and refuses the rest', () => {
  expect(parseShowcase('ok {"line":"Agora dá pra usar o app no escuro.","area":"Visual"}')).toEqual({ line: 'usar o app no escuro', area: 'Visual' })
  expect(parseShowcase('{"line":"favoritar uma receita","area":""}')).toEqual({ line: 'favoritar uma receita', area: 'Geral' })
  expect(parseShowcase('{"line":"  "}')).toBeNull()
  expect(parseShowcase('sem json')).toBeNull()
})

test('addChangelog makes the file, puts the newest line on top, keeps the file EOL, and adds a line once', () => {
  const a = changelogLine('T-1', new Date(2026, 11, 8, 10).getTime(), { line: 'usar no escuro', area: 'Visual' })
  expect(a).toBe('- 2026-12-08 T-1 [Visual] usar no escuro')
  expect(addChangelog('', a)).toBe(`# Changelog\n\n${a}\n`)
  const b = '- 2026-12-09 T-2 [Busca] buscar\n'
  const two = addChangelog(`# Changelog\r\n\r\n${a}\r\n`, b.trim())
  expect(two).toBe(`# Changelog\r\n\r\n${b.trim()}\r\n${a}\r\n`)
  expect(addChangelog(two, a)).toBe(two)
  expect(addChangelog('# Notas\n\ntexto\n', a)).toBe(`# Notas\n\ntexto\n\n${a}\n`)
})

test('whenText counts calendar days', () => {
  const now = new Date(2026, 11, 8, 15).getTime()
  const d = (n: number, h = 23) => new Date(2026, 11, 8 - n, h).getTime()
  expect([whenText(now - 1000, now), whenText(d(1), now), whenText(d(2, 1), now), whenText(d(8), now), whenText(d(40), now)]).toEqual(['hoje', 'ontem', 'há 2 dias', 'há 1 semana', 'há 1 mês'])
})

test('buildVitrine lists merged rooms with an entry newest first, the areas, and the rooms that wait', () => {
  const t = (id: string, state: string, at: number, area = '') => ({ id, title: id, state, showcase: area ? { line: `l ${id}`, area, at, lines: ['x'], before: '', after: '' } : null })
  const now = 10_000_000
  const v = buildVitrine({ tasks: [t('T-1', 'merged', 1000, 'Busca'), t('T-2', 'merged', now - 5000, 'Visual'), t('T-3', 'merged', 0), t('T-4', 'open', 0)] as never, views: { 'T-4': { room: 'ready' } } as never }, now)
  expect(v.items.map((i) => [i.id, i.fresh])).toEqual([['T-2', true], ['T-1', false]])
  expect(v.areas).toEqual(['Visual', 'Busca'])
  expect(v.waiting).toEqual([{ id: 'T-4', title: 'T-4' }])
})

test('accept: the CHANGELOG line is in the merge commit, the entry and the photos stay after the work folder goes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-vt-'))
  writeFileSync(join(dir, 'a.txt'), 'one\n')
  const g = new RepoGit(dir, join(mkdtempSync(join(tmpdir(), 'urus-vtw-')), 'wt'))
  await g.ensureCommit()
  const base = await g.branch()
  const svc = new BoardService(dir)
  svc.mutate((b) => {
    const t = createTask(b, { title: 'Modo escuro', brief: 'ler à noite', mode: 'plan' })
    const c = addCard(b, { title: 'Trocar as cores', goal: 'g', taskId: t.id }, 'orchestrator')
    approve(b, [c.id])
    applyEvent(b, c.id, { t: 'start' }); applyEvent(b, c.id, { t: 'review', evidence: [], summary: 's' })
    c.shots = { before: 'before.png', after: 'C-1-after.png', at: 1 }
  })
  const wt = g.worktreePath('T-1')
  await g.addWorktree(wt, 'urus/T-1')
  svc.mutate((b) => { setWorktree(b, 'T-1', { branch: 'urus/T-1', worktree: wt, base }) })
  mkdirSync(join(wt, '.urus', 'shots'), { recursive: true })
  writeFileSync(join(wt, '.urus', 'shots', 'before.png'), 'B')
  writeFileSync(join(wt, '.urus', 'shots', 'C-1-after.png'), 'A')
  writeFileSync(join(wt, 'b.txt'), 'new\n')
  const life = new TaskLifecycle(svc, g, { cancel: async () => {}, showcase: async () => ({ line: 'usar o app no escuro', area: 'Visual' }) })
  await life.acceptStep('C-1')
  expect(await life.acceptTask('T-1')).toEqual({ kind: 'merged' })
  const md = readFileSync(join(dir, 'CHANGELOG.md'), 'utf8')
  expect(md).toMatch(/^# Changelog\n\n- \d{4}-\d\d-\d\d T-1 \[Visual\] usar o app no escuro\n$/)
  expect((await git(dir, ['log', '--format=%s', '-1'])).out.trim()).toMatch(/^Merge urus\/T-1/) // one commit: the merge
  expect((await git(dir, ['show', '--format=', '--name-only', 'HEAD', '-m', '--first-parent'])).out).toContain('CHANGELOG.md')
  expect((await git(dir, ['status', '--porcelain', '--', '.', ':(exclude).urus'])).out.trim()).toBe('') // nothing left over outside .urus
  expect(readFileSync(join(dir, 'b.txt'), 'utf8')).toBe('new\n')
  expect(svc.board.tasks[0].showcase).toMatchObject({ line: 'usar o app no escuro', area: 'Visual', lines: ['Trocar as cores'], before: 'T-1-before.png', after: 'T-1-after.png' })
  expect(existsSync(wt)).toBe(false)
  expect(readFileSync(join(dir, '.urus', 'vitrine', 'T-1-after.png'), 'utf8')).toBe('A')
})

test('without the model, the entry falls back to the title and the merge still carries the line', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-vt-'))
  writeFileSync(join(dir, 'a.txt'), 'one\n')
  const g = new RepoGit(dir, join(mkdtempSync(join(tmpdir(), 'urus-vtw-')), 'wt'))
  await g.ensureCommit()
  const base = await g.branch()
  const svc = new BoardService(dir)
  svc.mutate((b) => {
    const t = createTask(b, { title: 'Busca', brief: '', mode: 'plan' })
    const c = addCard(b, { title: 'S1', goal: 'g', taskId: t.id }, 'orchestrator')
    approve(b, [c.id]); applyEvent(b, c.id, { t: 'start' }); applyEvent(b, c.id, { t: 'review', evidence: [], summary: 's' })
  })
  await g.addWorktree(g.worktreePath('T-1'), 'urus/T-1')
  svc.mutate((b) => { setWorktree(b, 'T-1', { branch: 'urus/T-1', worktree: g.worktreePath('T-1'), base }) })
  writeFileSync(join(g.worktreePath('T-1'), 'b.txt'), 'x\n')
  const life = new TaskLifecycle(svc, g, { cancel: async () => {}, showcase: async () => null })
  await life.acceptStep('C-1')
  await life.acceptTask('T-1')
  expect(readFileSync(join(dir, 'CHANGELOG.md'), 'utf8')).toContain('T-1 [Geral] Busca')
  expect(svc.board.tasks[0].showcase).toMatchObject({ line: 'Busca', before: '', after: '' })
})
