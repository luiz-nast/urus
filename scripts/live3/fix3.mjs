// Send back panel: the learned line starts while typing, Esc asks then drops (two presses with a dirty note, not three).
import { guard, answerAny, ctrlEnter, conn, click, shot, sleep, press, type, screenKey, taskOf, cardsOf, waitUntil, record, board, tab } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const S = 'X'
try {
  let id = process.argv[2]
  if (!id) { // a quick task by mouse, to have something in Review
    await tab(p, 'tasks'); await click(p, 'button', 'New task'); await sleep(500)
    await click(p, '.sx-sheet [data-mode="quick"]'); await click(p, '.sx-sheet .in-tx'); await type(p, 'add a function isPositive(n) to src/math.js with a test'); await click(p, '.sx-sheet [data-in=go]'); await sleep(2000)
    id = (await screenKey(p))?.replace('task:', '')
    await waitUntil(p, async () => { await guard(p, 1.6); await answerAny(p).catch(() => {}); const cs = await cardsOf(p, id); return cs.length && cs.every((x) => ['review', 'done', 'failed', 'blocked'].includes(x.status)) }, { timeout: 300000, every: 1500, label: 'review' })
    await sleep(2000)
  }
  await tab(p, 'tasks'); await sleep(500)
  await click(p, `[data-row="${id}"]`); await sleep(1500)
  await click(p, '[data-do=sendback]'); await sleep(600)
  await click(p, '[data-fk=sb-note]')
  await type(p, 'Always add a JSDoc comment above every exported function in src/.')
  const t0 = Date.now() // no blur: the pause alone must start the draft
  const line = await waitUntil(p, async () => p.evaluate(() => document.querySelector('[data-fk=sb-learn]')?.value || ''), { timeout: 60000, every: 700, label: 'learned line' }).catch(() => '')
  record(S, 'learned line appears while the note still has focus', !!line && (await p.evaluate(() => document.activeElement?.dataset.fk)) === 'sb-note', `${line} after ${((Date.now() - t0) / 1000).toFixed(1)}s`)
  await press(p, 'Escape'); await sleep(300)
  const open1 = await p.evaluate(() => !!document.querySelector('[data-panel=sendback]'))
  await press(p, 'Escape'); await sleep(400)
  const open2 = await p.evaluate(() => !!document.querySelector('[data-panel=sendback]'))
  record(S, 'Esc in a typed note: first asks, second drops', open1 && !open2, `afterFirst=${open1} afterSecond=${open2}`)
} catch (e) { record(S, 'send back flow ran', false, e.message); await shot(p, 'X-FAILED').catch(() => {}) }
console.log('console errors:', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
