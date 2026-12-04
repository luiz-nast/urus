// Studio, Memory and Settings screens at 1440x900 and at the default window size, plus the wall drawer key.
import { conn, click, shot, sleep, press, screenKey, bodyText, tab, record } from './lib.mjs'
const c = await conn(); const p = c.proj
const both = async (name) => { await p.setViewport({ width: 1440, height: 900 }); await sleep(500); await p.screenshot({ path: `.shots/live3/${name}.png` }); await p.setViewport({ width: 984, height: 661 }); await sleep(600); await p.screenshot({ path: `.shots/live3/${name}-default-size.png` }); await p.setViewport({ width: 1440, height: 900 }); console.log('shot', name) }
try {
  await tab(p, 'studio'); await sleep(800)
  await both('J1-studio')
  console.log((await bodyText(p)).slice(0, 1500))
  const edge = await p.evaluate(() => { const s = document.querySelector('.sx-screen'); const r = s?.getBoundingClientRect(); return { top: r?.top, bottom: r?.bottom, sh: s?.scrollHeight, ch: s?.clientHeight, win: innerHeight } })
  console.log('studio box', JSON.stringify(edge))
  await tab(p, 'memory'); await sleep(800)
  await both('J2-memory')
  await tab(p, 'tasks'); await sleep(600)
  // settings dialog
  await click(p, '#open-settings'); await sleep(700)
  await both('J3-settings')
  console.log((await bodyText(p)).slice(0, 800))
  await press(p, 'Escape'); await sleep(400)
  // wall drawer
  await press(p, 'w'); await sleep(700)
  await shot(p, 'J4-wall-drawer')
  await press(p, 'Escape'); await sleep(400)
} catch (e) { console.log('ERR', e.message); await shot(p, 'J-FAILED') }
console.log('console errors', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
