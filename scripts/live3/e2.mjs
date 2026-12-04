// Scenario E part 2: confirm Abort merge; the tree is clean, the task is back in Review.
import { conn, click, shot, sleep, screenKey, bodyText, taskOf, cardsOf, projDir, record, dirty, git } from './lib.mjs'
const id = process.argv[2] || 'T-2'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const dir = projDir()
const head0 = git(dir, 'rev-parse', 'HEAD')
try {
  record('E', 'Abort merge asks for confirmation first (dialog open)', await p.evaluate(() => !!document.querySelector('[data-confirm]')))
  await click(p, '[data-confirm]'); await sleep(3000)
  await shot(p, 'E5-after-abort-confirm')
  const t2 = await taskOf(p, id)
  record('E', 'Abort merge clears the conflict on the task', !t2.conflict && t2.state !== 'merged', `conflict="${t2.conflict}" state=${t2.state}`)
  const mh = (() => { try { git(dir, 'rev-parse', '-q', '--verify', 'MERGE_HEAD'); return true } catch { return false } })()
  record('E', 'owner tree clean and no merge in progress after Abort', !mh && dirty(dir) === '', `merge=${mh} status=${JSON.stringify(dirty(dir))}`)
  record('E', 'main did not move', git(dir, 'rev-parse', 'HEAD') === head0)
  const cs = (await cardsOf(p, id)).map((x) => x.status)
  record('E', 'task is back in Review so the owner can retry', cs.every((x) => x === 'review'), cs.join(','))
  console.log((await bodyText(p)).slice(0, 700))
} catch (e) { record('E', 'part 2 ran', false, e.message); await shot(p, 'E-FAILED2') }
console.log('console errors', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
