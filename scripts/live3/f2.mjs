// Scenario F retry: wait until the brain's turn has ended, then key 1 + Enter answers; then discard. Also checks the brain cost is shown somewhere.
import { existsSync } from 'node:fs'
import { conn, click, shot, sleep, press, type, txt, screenKey, ctrlEnter, bodyText, taskOf, waitUntil, projDir, record, bug, guard, dirty, git, tab, board } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const dir = projDir()
let id = ''
try {
  await tab(p, 'tasks')
  await press(p, 'n'); await sleep(500)
  await click(p, '.sx-sheet [data-mode="interview"]'); await sleep(300)
  await type(p, 'I want the tiny app to greet people, but I am not sure how the greeting should look or sound.')
  await ctrlEnter(p); await sleep(2000)
  id = (await screenKey(p))?.replace('task:', '')
  const q = await waitUntil(p, async () => { await guard(p); const t = await taskOf(p, id); return t?.ask ? t : null }, { timeout: 240000, every: 1000, label: 'interview question' })
  const tAsk = Date.now()
  // how long until the brain's turn ends and an answer is accepted?
  await waitUntil(p, async () => !(await p.evaluate(() => !!document.querySelector('[data-th=stop]'))), { timeout: 90000, every: 500, label: 'brain turn ends' })
  const settle = ((Date.now() - tAsk) / 1000).toFixed(1)
  console.log('question visible for', settle, 's before the brain stopped replying')
  record('F', 'question is answerable as soon as it shows (brain turn already ended)', Number(settle) < 1.5, `brain still replying ${settle}s after the question appeared`)
  const before = q.ask.n
  await press(p, '1'); await sleep(500)
  await press(p, 'Enter'); await sleep(2500)
  const after = await taskOf(p, id)
  await shot(p, 'F7-after-answer-1-enter')
  record('F', 'key 1 then Enter answers the question', !after.ask || after.ask.n !== before || after.asked > before, JSON.stringify(after.ask) + ' asked=' + after.asked)
  console.log('THREAD TAIL:', (await bodyText(p)).slice(-500))
  const costLine = await p.evaluate(() => [...document.querySelectorAll('.sx-rfoot')].map((e) => e.innerText.replace(/\s+/g, ' ')).join(' || '))
  console.log('thread cost lines:', costLine, '| header chip:', await p.evaluate(() => document.querySelector('.tk-top')?.innerText.replace(/\s+/g, ' ')), '| spent bar:', await txt(p, '.sx-spent, [class*=spent]'))
  await click(p, '[data-do=discard]'); await sleep(700)
  await click(p, '[data-confirm]'); await sleep(3000)
  record('F', 'discarded: task gone, no branch or worktree', !(await board(p)).tasks.find((t) => t.id === id) && !git(dir, 'branch', '--list', `urus/${id}`) && !existsSync(`${dir}/../.urus/worktrees/tiny-app/${id}`), '')
} catch (e) {
  record('F', 'retry ran to the end', false, e.message)
  try { await shot(p, 'F-FAILED2') } catch {}
}
console.log('console errors:', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
