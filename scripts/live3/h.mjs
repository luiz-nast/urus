// Leftovers on T-2: the brain's ExitPlanMode "Question" on the wall, the brain's cost, the default window size, then discard T-2 (worktree and branch must go).
import { existsSync } from 'node:fs'
import { conn, click, shot, sleep, press, screenKey, bodyText, taskOf, projDir, record, bug, dirty, git, tab, board, txt } from './lib.mjs'
const id = 'T-2'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const dir = projDir()
try {
  await tab(p, 'tasks'); await sleep(500)
  const wall = await p.evaluate(() => [...document.querySelectorAll('.sx-wall .sx-note')].filter((n) => n.offsetParent).map((n) => n.dataset.kind + ' | ' + n.innerText.replace(/\s+/g, ' ').slice(0, 200)))
  console.log('WALL', JSON.stringify(wall, null, 1))
  await shot(p, 'H1-wall-with-exitplanmode')
  const q = wall.find((w) => /ExitPlanMode/.test(w))
  record('H', 'the brain ExitPlanMode ask shows on the wall as a plain Question with no useful text', !!q, q)
  if (q) bug('H', 'The brain thread of a planned task ends its turn with an ExitPlanMode ask that lands on the wall as "Question: Claude wants to use ExitPlanMode" (no task id, no plan text) and keeps "the brain: Waiting for you: an answer" on the desk and in the footer for the rest of the session, even after the plan was approved', 'H1-wall-with-exitplanmode.png, ask10 in boardGet().asks (tool ExitPlanMode, detail holds the plan)')
  // open it
  await click(p, '.sx-wall .sx-note[data-kind=chat] [data-open], .sx-wall .sx-note[data-kind=question] [data-open]'); await sleep(1500)
  console.log('screen after Answer:', await screenKey(p))
  await shot(p, 'H2-exitplanmode-answer')
  console.log((await bodyText(p)).slice(0, 1500))
  const asks = await p.evaluate(() => [...document.querySelectorAll('[data-ask]')].filter((b) => b.offsetParent).map((b) => b.dataset.ans + ':' + b.textContent.trim().slice(0, 30)))
  console.log('visible asks', JSON.stringify(asks))
  // the brain's cost for T-2: footers of its thread
  await tab(p, 'tasks'); await sleep(500)
  await click(p, `[data-row="${id}"]`); await sleep(1500)
  const foot = await p.evaluate(() => [...document.querySelectorAll('.sx-rfoot')].map((e) => e.innerText.replace(/\s+/g, ' ')))
  console.log('T-2 brain thread footers', JSON.stringify(foot))
  const hdr = await p.evaluate(() => document.querySelector('.tk-top')?.innerText.replace(/\s+/g, ' '))
  console.log('T-2 header:', hdr)
  const s = await board(p)
  console.log('board.spent', s.spent, 'sum card costs', s.cards.reduce((n, x) => n + x.costUsd, 0).toFixed(3))
  // default window size
  await p.setViewport({ width: 984, height: 661 })
  await sleep(700); await p.screenshot({ path: '.shots/live3/X2-default-size-review.png' })
  await tab(p, 'tasks'); await sleep(600); await p.screenshot({ path: '.shots/live3/X3-default-size-tasks.png' })
  await p.setViewport({ width: 1440, height: 900 })
} catch (e) { record('H', 'leftovers ran', false, e.message); await shot(p, 'H-FAILED') }
console.log('console errors', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
