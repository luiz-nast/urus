// Interview: key 1 answers at once (even while the brain still replies), discard stops and hides the brain thread.
import { conn, click, shot, sleep, press, type, screenKey, taskOf, waitUntil, record, guard, tab, board } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const S = 'W'
try {
  await tab(p, 'tasks')
  await click(p, 'button', 'New task'); await sleep(500)
  await click(p, '.sx-sheet [data-mode="interview"]'); await sleep(300)
  await click(p, '.sx-sheet .in-tx'); await type(p, 'I want the tiny app to greet people, but I am not sure how the greeting should look.')
  await click(p, '.sx-sheet [data-in=go]'); await sleep(2000)
  const id = (await screenKey(p))?.replace('task:', '')
  const q = await waitUntil(p, async () => { await guard(p, 1.6); const t = await taskOf(p, id); return t?.ask ? t : null }, { timeout: 240000, every: 400, label: 'question' })
  await press(p, '1') // at once, the brain may still be replying
  await sleep(1500)
  const after = await taskOf(p, id)
  const toast = await p.evaluate(() => document.body.innerText.includes('still replying'))
  record(S, 'key 1 answers the interview question at once, no "still replying"', !toast && (!after.ask || after.ask.n !== q.ask.n || after.asked > q.ask.n), `asked=${after.asked} ask=${JSON.stringify(after.ask)} toast=${toast}`)
  await waitUntil(p, async () => { const t = await taskOf(p, id); return t?.ask && t.ask.n !== q.ask.n ? t : null }, { timeout: 120000, every: 1000, label: 'second question' }).catch(() => {})
  await shot(p, 'W1-after-answer')
  await click(p, '[data-do=discard]'); await sleep(700)
  await click(p, '[data-confirm]'); await sleep(6000)
  const b = await board(p)
  record(S, 'discarded task is gone and no ask is left', !b.tasks.find((t) => t.id === id) && !b.asks.length, JSON.stringify(b.asks))
  await tab(p, 'ask'); await sleep(800)
  const rows = await p.evaluate(() => [...document.querySelectorAll('.ak-row')].map((r) => r.innerText.replace(/\s+/g, ' ')))
  record(S, 'discarded task brain thread is not in the Ask list', !rows.some((r) => new RegExp(`Task ${id}\\b`).test(r)), JSON.stringify(rows))
  await shot(p, 'W2-ask-list')
  const running = await p.evaluate(() => !!document.querySelector('[data-th=stop]'))
  record(S, 'no thread is still replying', !running, '')
} catch (e) { record(S, 'interview flow ran', false, e.message); await shot(p, 'W-FAILED').catch(() => {}) }
console.log('console errors:', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
