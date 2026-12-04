// Scenario D part 3: does the learned-line suggestion show up inside the send back panel (without sending)?
import { conn, shot, sleep, click, press, type, screenKey, record, waitUntil, board, tab } from './lib.mjs'
const id = process.argv[2] || 'T-2'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
try {
  await tab(p, 'tasks')
  if ((await screenKey(p)) !== 'tasks') { await press(p, 'Escape'); await sleep(400) }
  await click(p, `[data-row="${id}"]`); await sleep(1200)
  await click(p, '[data-do=sendback]'); await sleep(700)
  await click(p, '[data-panel=sendback] button', 'Step 2').catch(() => {})
  await click(p, '[data-fk=sb-note]')
  await type(p, 'You never ran the tests yourself before saying done. Always run npm test and paste the result before you finish a step.')
  await click(p, '[data-do=reason]', 'Too big'); await sleep(500)
  const t0 = Date.now()
  let learn = ''
  try { learn = await waitUntil(p, async () => p.evaluate(() => document.querySelector('[data-fk=sb-learn]')?.value || ''), { timeout: 90000, every: 1000, label: 'learned line' }) } catch {}
  await shot(p, 'D7-panel-learn-line')
  record('D', 'learned-line suggestion appears inside the send back panel for a clear lesson', learn.length > 8, `after ${((Date.now() - t0) / 1000).toFixed(0)}s: ${learn}`)
  const on = await p.evaluate(() => document.querySelector('#sb-learn')?.getAttribute('aria-checked') ?? String(document.querySelector('#sb-learn')?.checked))
  record('D', 'the CLAUDE.md switch is on when a line is proposed', on === 'true', on)
  await press(p, 'Escape'); await sleep(400); await press(p, 'Escape'); await sleep(600)
  record('D', 'Esc twice drops the unsent note and closes the panel', await p.evaluate(() => !document.querySelector('[data-panel=sendback]')), '')
} catch (e) { record('D', 'part 3 ran', false, e.message); await shot(p, 'D7-FAILED') }
console.log('console errors', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
