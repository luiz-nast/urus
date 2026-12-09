// Run one snippet against the live app: node scripts/live4/do.mjs "<async js using p, helpers>"
import * as L from './lib.mjs'
const c = await L.conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const fn = new Function('p', 'L', 'c', `return (async () => { const { click, press, type, shot, sleep, txt, screenKey, bodyText, board, taskOf, cardsOf, waitUntil, ctrlEnter, visibleAsks } = L; ${process.argv[2]} })()`)
try { const r = await fn(p, L, c); if (r !== undefined) console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1)) } catch (e) { console.log('ERR', e.message) }
if (p.__errs?.length) console.log('CONSOLE ERRORS', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
