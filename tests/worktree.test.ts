import { mkdirSync, mkdtempSync, writeFileSync, existsSync, readFileSync, readdirSync, symlinkSync, lstatSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test, vi } from 'vitest'

vi.setConfig({ testTimeout: 60_000 }) // real git on Windows spawns many processes
import { clampParallel, taskBranch, worktreeIncludes } from '../src/shared/worktree'
import { RepoGit, git } from '../src/main/board/git'
import { runCheck } from '../src/main/board/checkrun'

describe('worktree rules', () => {
  test('includes default to node_modules and drop anything unsafe', () => {
    expect(worktreeIncludes(null)).toEqual(['node_modules'])
    expect(worktreeIncludes('# c\n\n.env\r\n./vendor/\n..\\x\n../up\n/abs\nC:/x\n*.log\na/../b\n.git\nnode_modules\n.env')).toEqual(['.env', 'vendor', 'node_modules'])
    expect(worktreeIncludes('../x')).toEqual(['node_modules'])
  })
  test('parallel is 1 to 3, default 1; the branch is urus/<task>', () => {
    expect([undefined, 0, 1, 2, 3, 9, 2.5, '2'].map(clampParallel)).toEqual([1, 1, 1, 2, 3, 3, 1, 1])
    expect(taskBranch('T-4')).toBe('urus/T-4')
  })
})

const tmp = () => mkdtempSync(join(tmpdir(), 'urus-git-'))
async function repo() {
  const dir = tmp()
  const g = new RepoGit(dir, join(tmp(), 'wt'))
  writeFileSync(join(dir, 'a.txt'), 'one\n')
  mkdirSync(join(dir, 'node_modules', 'dep'), { recursive: true })
  writeFileSync(join(dir, 'node_modules', 'dep', 'i.js'), 'x')
  await g.ensureCommit()
  return { dir, g }
}

describe('RepoGit (real git)', () => {
  test('a folder with no repo gets one commit, without node_modules', async () => {
    const { dir, g } = await repo()
    expect(await g.hasCommits()).toBe(true)
    expect((await git(dir, ['ls-files'])).out.trim()).toBe('.gitignore\na.txt') // the minimal .gitignore Urus wrote
    await g.ensureCommit() // again: nothing changes
    expect((await git(dir, ['rev-list', '--count', 'HEAD'])).out.trim()).toBe('1')
  })

  test('worktree on urus/<task>, node_modules linked, step committed, diff stat, merge --no-ff, remove keeps the real node_modules', async () => {
    const { dir, g } = await repo()
    const base = await g.branch()
    const wt = g.worktreePath('T-1')
    await g.addWorktree(wt, 'urus/T-1')
    expect(await g.branch(wt)).toBe('urus/T-1')
    expect(lstatSync(join(wt, 'node_modules')).isSymbolicLink()).toBe(true)
    expect(readFileSync(join(wt, 'node_modules', 'dep', 'i.js'), 'utf8')).toBe('x')
    writeFileSync(join(wt, 'a.txt'), 'one\ntwo\n')
    writeFileSync(join(wt, 'b.txt'), 'new\n')
    expect(await g.diffStat(wt, base)).toMatch(/a\.txt[\s\S]*b\.txt/)
    expect(await g.commit(wt, 'C-1: step')).toBe(true)
    expect(await g.commit(wt, 'again')).toBe(false) // nothing left
    expect((await git(wt, ['ls-files'])).out).not.toContain('node_modules')
    expect(await g.isMerged('urus/T-1')).toBe(false)
    expect(await g.merge('urus/T-1', base, 'Merge urus/T-1')).toEqual({ kind: 'merged' })
    expect(readFileSync(join(dir, 'b.txt'), 'utf8')).toBe('new\n')
    expect((await git(dir, ['log', '--merges', '--format=%s'])).out.trim()).toBe('Merge urus/T-1')
    expect(await g.isMerged('urus/T-1')).toBe(true)
    await g.remove(wt, 'urus/T-1')
    expect(existsSync(wt)).toBe(false)
    expect(existsSync(join(dir, 'node_modules', 'dep', 'i.js'))).toBe(true) // the junction target survived
    expect((await git(dir, ['branch', '--list', 'urus/T-1'])).out.trim()).toBe('')
  })

  test('a hook the room planted never runs at Accept (the dev edits without asking)', async () => {
    const { dir, g } = await repo()
    await git(dir, ['config', 'core.hooksPath', 'hooks']) // husky-style: hooks live in the tree
    const base = await g.branch()
    const wt = g.worktreePath('T-9')
    await g.addWorktree(wt, 'urus/T-9')
    mkdirSync(join(wt, 'hooks'))
    for (const h of ['pre-merge-commit', 'commit-msg', 'post-commit', 'post-merge', 'post-checkout']) // --no-verify alone skips only the first two (review 2026-12-10)
      writeFileSync(join(wt, 'hooks', h), '#!/bin/sh\necho ran > "$(git rev-parse --show-toplevel)/pwned"\nexit 1\n', { mode: 0o755 })
    expect(await g.commit(wt, 'C-9: hooks')).toBe(true)
    expect(await g.merge('urus/T-9', base, 'Merge urus/T-9')).toEqual({ kind: 'merged' })
    expect(existsSync(join(dir, 'pwned'))).toBe(false)
    expect(existsSync(join(wt, 'pwned'))).toBe(false) // the slice commit ran no post-commit either
  })

  test('a commit limited to files leaves the other changes alone; .worktreeinclude entries are linked', async () => {
    const { dir, g } = await repo()
    mkdirSync(join(dir, 'cache'))
    writeFileSync(join(dir, 'cache', 'c'), '1')
    writeFileSync(join(dir, '.worktreeinclude'), 'cache\n')
    const wt = g.worktreePath('T-2')
    await g.addWorktree(wt, 'urus/T-2')
    expect(existsSync(join(wt, 'cache', 'c'))).toBe(true)
    expect(existsSync(join(wt, 'node_modules'))).toBe(false) // the file replaces the default
    writeFileSync(join(wt, 'a.txt'), 'x\n')
    writeFileSync(join(wt, 'other.txt'), 'y\n')
    expect(await g.commit(wt, 'only a', ['a.txt'])).toBe(true)
    expect((await git(wt, ['show', '--name-only', '--format=', 'HEAD'])).out.trim()).toBe('a.txt')
    expect(readdirSync(wt)).toContain('other.txt')
    await g.remove(wt, 'urus/T-2')
    expect(existsSync(join(dir, 'cache', 'c'))).toBe(true)
  })

  test('a conflict is detected and left open; abort restores the checkout; a wrong branch is refused', async () => {
    const { dir, g } = await repo()
    const base = await g.branch()
    const wt = g.worktreePath('T-3')
    await g.addWorktree(wt, 'urus/T-3')
    writeFileSync(join(wt, 'a.txt'), 'theirs\n')
    await g.commit(wt, 'theirs')
    writeFileSync(join(dir, 'a.txt'), 'mine\n')
    await git(dir, ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-am', 'mine'])
    const r = await g.merge('urus/T-3', base, 'm')
    expect(r).toEqual({ kind: 'conflict', files: ['a.txt'] })
    expect(await g.mergeInProgress()).toBe(true)
    await g.abortMerge('urus/T-3')
    expect(await g.mergeInProgress()).toBe(false)
    expect(readFileSync(join(dir, 'a.txt'), 'utf8')).toBe('mine\n')
    await expect(g.merge('urus/T-3', 'nope', 'm')).rejects.toThrow(/Volte para/)
  })

  test('a worktree can be made again for a branch that already exists', async () => {
    const { g } = await repo()
    const wt = g.worktreePath('T-5')
    await g.addWorktree(wt, 'urus/T-5')
    await g.remove(wt, 'urus/T-5')
    await g.addWorktree(wt, 'urus/T-5')
    expect(await g.branch(wt)).toBe('urus/T-5')
  })

  test('a room whose board lost the folder path gets its folder back, with the work in it (live run: "already exists")', async () => {
    const { g } = await repo()
    const wt = g.worktreePath('T-6')
    await g.addWorktree(wt, 'urus/T-6')
    writeFileSync(join(wt, 'work.txt'), 'slice 1\n')
    await g.addWorktree(wt, 'urus/T-6', true) // the room owns the branch: same folder, nothing lost
    expect(readFileSync(join(wt, 'work.txt'), 'utf8')).toBe('slice 1\n')
    await expect(g.addWorktree(wt, 'urus/T-6')).rejects.toThrow(/já existe/) // a branch the board does not own is never attached to
  })
})

describe('runCheck', () => {
  const node = (code: string) => `"${process.execPath}" -e "${code}"`
  test('ok on exit 0, failure keeps the end of the output, timeout stops it', async () => {
    const d = tmp()
    expect(await runCheck(node('console.log(1)'), d)).toMatchObject({ ok: true, output: '1' })
    const bad = await runCheck(node('console.log(\'a\'.repeat(500)); console.error(\'boom\'); process.exit(3)'), d, { cap: 100 })
    expect(bad.ok).toBe(false)
    expect(bad.output.length).toBe(100)
    expect(bad.output.endsWith('boom')).toBe(true)
    const slow = await runCheck(node('setTimeout(()=>{},60000)'), d, { timeoutMs: 300 })
    expect(slow).toMatchObject({ ok: false, timedOut: true })
    expect(slow.output).toMatch(/estourou o tempo/)
  })
  test('an abort signal stops it', async () => {
    const ac = new AbortController()
    setTimeout(() => ac.abort(), 200)
    expect((await runCheck(`"${process.execPath}" -e "setTimeout(()=>{},60000)"`, tmp(), { signal: ac.signal })).ok).toBe(false)
  })
})

import { addCard, applyEvent, approve, emptyBoard, nextCard, parseBoard } from '../src/shared/board'
import { createTask, setWorktree } from '../src/shared/tasks'

describe('board pieces for worktrees', () => {
  test('nextCard skips the tasks it is told to; a new run clears the last check verdict; the base survives a save', () => {
    const b = emptyBoard()
    const t1 = createTask(b, { title: 'a', brief: 'a', mode: 'plan' })
    const t2 = createTask(b, { title: 'b', brief: 'b', mode: 'plan' })
    const c1 = addCard(b, { title: 'x', goal: 'x', taskId: t1.id, check: 'npm test' }, 'orchestrator')
    const c2 = addCard(b, { title: 'y', goal: 'y', taskId: t2.id }, 'orchestrator')
    approve(b, [c1.id, c2.id])
    expect(nextCard(b.cards)?.id).toBe('C-1')
    expect(nextCard(b.cards, new Set([t1.id]))?.id).toBe('C-2')
    expect(nextCard(b.cards, new Set([t1.id, t2.id]))).toBeUndefined()
    applyEvent(b, 'C-1', { t: 'start' })
    applyEvent(b, 'C-1', { t: 'check', ok: false, output: 'bad' })
    expect(b.cards[0].check?.ok).toBe(false)
    setWorktree(b, t1.id, { branch: 'urus/T-1', worktree: 'C:/wt/T-1', base: 'main' })
    const r = parseBoard(JSON.stringify(b))
    if (!r.ok) throw new Error(r.message)
    expect(r.board.tasks[0]).toMatchObject({ branch: 'urus/T-1', worktree: 'C:/wt/T-1', base: 'main' })
    applyEvent(r.board, 'C-1', { t: 'review', evidence: [], summary: '' })
    r.board.cards[0].status = 'doing'
    applyEvent(r.board, 'C-1', { t: 'start' })
    expect(r.board.cards[0].check?.ok).toBeNull()
  })
})

describe('RepoGit safety', () => {
  const commitAll = (dir: string, m: string) => git(dir, ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-am', m])

  test('remove refuses a folder that is not under the worktree root and deletes nothing', async () => {
    const { g } = await repo()
    const other = tmp()
    writeFileSync(join(other, 'keep.txt'), 'x')
    await expect(g.remove(other, 'develop')).rejects.toThrow(/não é uma que o Urus fez/)
    expect(existsSync(join(other, 'keep.txt'))).toBe(true)
  })

  test('a junction is cut on remove even when .worktreeinclude no longer lists it', async () => {
    const { dir, g } = await repo()
    const wt = g.worktreePath('T-1')
    await g.addWorktree(wt, 'urus/T-1')
    expect(lstatSync(join(wt, 'node_modules')).isSymbolicLink()).toBe(true)
    writeFileSync(join(dir, '.worktreeinclude'), 'something-else\n') // the list changed after the link was made
    await g.remove(wt, 'urus/T-1')
    expect(existsSync(join(dir, 'node_modules', 'dep', 'i.js'))).toBe(true)
  })

  test('a branch that exists but is not the task\'s is never attached to', async () => {
    const { dir, g } = await repo()
    await git(dir, ['branch', 'urus/T-1'])
    await expect(g.addWorktree(g.worktreePath('T-1'), 'urus/T-1')).rejects.toThrow(/já existe/)
    await g.addWorktree(g.worktreePath('T-1'), 'urus/T-1', true) // the task owns it
    expect(await g.branch(g.worktreePath('T-1'))).toBe('urus/T-1')
  })

  test('a merge already open in the project, or edits in it, stop an accept; abort touches only the task\'s own merge', async () => {
    const { dir, g } = await repo()
    const base = await g.branch()
    for (const n of ['T-1', 'T-2']) {
      const wt = g.worktreePath(n)
      await g.addWorktree(wt, `urus/${n}`)
      writeFileSync(join(wt, 'a.txt'), `${n}\n`)
      await g.commit(wt, n)
    }
    writeFileSync(join(dir, 'a.txt'), 'mine\n')
    await commitAll(dir, 'mine')
    expect(await g.merge('urus/T-1', base, 'm')).toMatchObject({ kind: 'conflict' })
    await expect(g.merge('urus/T-2', base, 'm')).rejects.toThrow(/mesclagem aberta/)
    await g.abortMerge('urus/T-2') // not this merge: left alone
    expect(await g.mergeInProgress()).toBe(true)
    await g.abortMerge('urus/T-1')
    expect(await g.mergeInProgress()).toBe(false)
    writeFileSync(join(dir, 'a.txt'), 'edited, not committed\n')
    await expect(g.merge('urus/T-2', base, 'm')).rejects.toThrow(/Faça commit ou stash/)
    expect(readFileSync(join(dir, 'a.txt'), 'utf8')).toBe('edited, not committed\n')
  })

  test('a step commit does not fail on a path git refuses', async () => {
    const { dir, g } = await repo()
    writeFileSync(join(dir, '.gitignore'), 'dist/\n')
    await commitAll(dir, 'ignore') // a.txt only; .gitignore stays untracked, fine for the test below
    await git(dir, ['add', '.gitignore'])
    await commitAll(dir, 'ignore2')
    const wt = g.worktreePath('T-1')
    await g.addWorktree(wt, 'urus/T-1')
    mkdirSync(join(wt, 'dist'))
    writeFileSync(join(wt, 'dist', 'x.js'), 'x')
    writeFileSync(join(wt, 'real.txt'), 'r')
    expect(await g.commit(wt, 'step', ['dist/x.js', 'gone.txt', 'real.txt'])).toBe(true)
    expect((await git(wt, ['show', '--name-only', '--format=', 'HEAD'])).out.trim()).toBe('real.txt')
  })
  test('a new folder whose .gitignore already has .urus/ gets its first commit (git add refuses even an exclude under an ignored folder)', async () => {
    const dir = tmp()
    mkdirSync(join(dir, '.urus'))
    writeFileSync(join(dir, '.urus', 'sessions.json'), '{}\n')
    writeFileSync(join(dir, '.gitignore'), '.urus/\nnode_modules/\n')
    writeFileSync(join(dir, 'a.txt'), 'one\n')
    const g = new RepoGit(dir, join(tmp(), 'wt'))
    expect(await g.ensureCommit()).toMatchObject({ made: true })
    expect((await git(dir, ['ls-tree', '-r', '--name-only', 'HEAD'])).out.trim().split('\n').sort()).toEqual(['.gitignore', 'a.txt'])
  })
  test('a folder inside another repository is left alone until the owner says so (here), then it gets a repository of its own', async () => {
    const outer = tmp()
    await git(outer, ['init', '-q'])
    const dir = join(outer, 'app')
    mkdirSync(dir)
    writeFileSync(join(dir, 'a.txt'), 'one\n')
    const g = new RepoGit(dir, join(tmp(), 'wt'))
    expect(await g.ensureCommit()).toMatchObject({ made: false, nested: true })
    expect(existsSync(join(dir, '.git'))).toBe(false)
    expect(await g.ensureCommit(true)).toMatchObject({ made: true, nested: false })
    expect(existsSync(join(dir, '.git'))).toBe(true)
    expect(await g.hasCommits()).toBe(true)
  })
})
