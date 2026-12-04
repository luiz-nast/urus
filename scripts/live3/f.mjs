// Scenario F: Interview mode. One multiple-choice question renders as chips; key 1 answers it; then discard the task (no worktree/branch left).
import { existsSync } from 'node:fs'
import { conn, click, shot, sleep, press, type, txt, screenKey, ctrlEnter, bodyText, taskOf, cardsOf, waitUntil, projDir, record, bug, guard, dirty, git, tab, board } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const dir = projDir()
let id = ''
try {
  await tab(p, 'tasks')
  const known = new Set((await board(p)).tasks.map((t) => t.id))
  await press(p, 'n'); await sleep(500)
  await click(p, '.sx-sheet [data-mode="interview"]'); await sleep(300)
  await type(p, 'I want the tiny app to greet people, but I am not sure how the greeting should look or sound.')
  await sleep(600)
  record('F', 'Interview intake button reads Start interview', /Start interview/.test(await txt(p, '[data-in=go]')), await txt(p, '[data-in=go]'))
  await shot(p, 'F1-intake-interview')
  await ctrlEnter(p); await sleep(2000)
  id = (await screenKey(p))?.replace('task:', '')
  record('F', 'view goes to the new interview task', /^T-\d+$/.test(id) && !known.has(id), id)
  await shot(p, 'F2-brain-starting')
  const q = await waitUntil(p, async () => { await guard(p); const t = await taskOf(p, id); return t?.ask ? t : null }, { timeout: 240000, every: 1500, label: 'interview question' })
  await sleep(1500)
  console.log('ASK', JSON.stringify(q.ask))
  await shot(p, 'F3-question-chips')
  const chips = await p.evaluate(() => [...document.querySelectorAll('.tk-opts [data-do=answer]')].map((b) => ({ text: b.dataset.text, kbd: b.querySelector('kbd')?.textContent, vis: !!b.offsetParent })))
  console.log('CHIPS', JSON.stringify(chips))
  record('F', 'the question renders as 2 to 4 answer chips with number keys', chips.length >= 2 && chips.length <= 4 && chips.every((x, i) => x.vis && x.kbd === String(i + 1)), JSON.stringify(chips))
  record('F', 'question text is shown', (await bodyText(p)).includes(q.ask.text.slice(0, 25)), q.ask.text)
  const before = q.ask.n
  await press(p, '1'); await sleep(600)
  const foc = await p.evaluate(() => ({ fk: document.activeElement?.dataset?.fk, txt: document.activeElement?.dataset?.text }))
  console.log('after key 1, focus:', JSON.stringify(foc), 'ask still:', !!(await taskOf(p, id)).ask)
  const answeredByOne = !(await taskOf(p, id)).ask || (await taskOf(p, id)).ask.n !== before
  record('F', 'key 1 alone answers the question', answeredByOne, `focus=${JSON.stringify(foc)}`)
  if (!answeredByOne) { // two keystrokes: 1 focuses the chip, Enter sends it
    record('F', 'key 1 focuses the first answer chip', foc.fk === 'ans-0', JSON.stringify(foc))
    await press(p, 'Enter'); await sleep(1500)
  }
  const after = await taskOf(p, id)
  await shot(p, 'F4-after-answer')
  record('F', 'the answer was sent (question gone or next one asked)', !after.ask || after.ask.n !== before, JSON.stringify(after.ask))
  const ok = await p.evaluate(() => document.querySelector('.th-feed, .sx-feed')?.innerText ?? '')
  console.log('THREAD TAIL:', (await bodyText(p)).slice(-700))
  // discard the task with the real UI
  await click(p, '[data-do=discard]'); await sleep(700)
  await shot(p, 'F5-discard-confirm')
  record('F', 'Discard asks for confirmation', await p.evaluate(() => !!document.querySelector('[data-confirm]')))
  await click(p, '[data-confirm]'); await sleep(3000)
  const left = (await board(p)).tasks.find((t) => t.id === id)
  record('F', 'task is gone from the board after discard', !left, JSON.stringify(left?.state))
  record('F', 'no worktree or branch left for the task', !existsSync(`${dir}/../.urus/worktrees/tiny-app/${id}`) && !git(dir, 'branch', '--list', `urus/${id}`), git(dir, 'branch', '--list', 'urus/*'))
  record('F', 'back on the Tasks screen', (await screenKey(p)) === 'tasks', await screenKey(p))
  record('F', 'owner checkout clean', dirty(dir) === '', dirty(dir))
  await shot(p, 'F6-after-discard')
} catch (e) {
  record('F', 'scenario ran to the end', false, e.message)
  try { await shot(p, 'F-FAILED') } catch {}
  console.log((await bodyText(p).catch(() => '')).slice(0, 2000))
}
console.log('console errors:', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
