// Cleanup path on T-2: Discard task removes the worktree and the branch, owner checkout stays clean.
import { existsSync } from 'node:fs'
import { conn, click, shot, sleep, screenKey, taskOf, projDir, record, dirty, git, tab, board } from './lib.mjs'
const id = 'T-2'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const dir = projDir()
try {
  await tab(p, 'tasks'); await click(p, `[data-row="${id}"]`); await sleep(1200)
  const t = await taskOf(p, id)
  record('I', 'T-2 still has its worktree and branch before discard', existsSync(t.worktree) && !!git(dir, 'branch', '--list', `urus/${id}`), t.worktree)
  await click(p, '[data-do=discard]'); await sleep(700)
  await shot(p, 'I1-discard-confirm')
  await click(p, '[data-confirm]'); await sleep(3500)
  await shot(p, 'I2-after-discard')
  record('I', 'discard removed the worktree folder', !existsSync(t.worktree), t.worktree)
  record('I', 'discard removed branch urus/T-2', !git(dir, 'branch', '--list', `urus/${id}`), git(dir, 'branch', '--list'))
  record('I', 'task is gone from the board and the screen is Tasks', !(await board(p)).tasks.find((x) => x.id === id) && (await screenKey(p)) === 'tasks', await screenKey(p))
  record('I', 'owner checkout clean, main untouched by the discarded work', dirty(dir) === '' && !/clamp/.test(git(dir, 'show', 'main:src/math.js')), dirty(dir))
  console.log('git branches:', git(dir, 'branch', '-a'), '\nworktrees:', git(dir, 'worktree', 'list'))
} catch (e) { record('I', 'cleanup ran', false, e.message); await shot(p, 'I-FAILED') }
console.log('console errors', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
