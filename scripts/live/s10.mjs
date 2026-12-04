import { conn, click, shot, sleep, txt } from './lib.mjs'
const [id, tag] = [process.argv[2] ?? 'C-13', process.argv[3] ?? '5']
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 }); await c.home.setViewport({ width: 1440, height: 900 })
const colOf = (cid) => p.evaluate((x) => { const k = document.querySelector(`#ss-kanban .kc[data-id="${x}"]`); return k ? (k.closest('[class*=col],section')?.innerText.split('\n')[0] ?? '?') + ' :: ' + k.innerText.replace(/\n/g, ' | ') : null }, cid)
let shotDoing = false, shotAsk = false, shotHome = false
const t0 = Date.now()
for (let i = 0; i < 200; i++) {
  const s = await colOf(id)
  const st = s?.split(' :: ')[0]
  if (i % 4 === 0) console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', s)
  if (st === 'Doing' && !shotDoing) { await sleep(2500); await shot(p, `${tag}a-doing-presence`); shotDoing = true
    console.log('title proj/home:', await p.title(), '/', await c.home.title()) }
  if (st === 'Needs you') {
    if (!shotHome) { await shot(c.home, `${tag}b-home-needs-you`); console.log('home strip:', (await c.home.evaluate(() => document.querySelector('.hm-srow')?.closest('section,div')?.parentElement?.innerText.slice(0, 500)))); console.log('titles', await p.title(), '/', await c.home.title()); shotHome = true }
    await click(p, `.kc[data-id="${id}"]`); await sleep(700)
    if (!shotAsk) { await shot(p, `${tag}c-ask-drawer`); shotAsk = true }
    console.log('ASK:', (await p.evaluate(() => document.querySelector('.cdr')?.innerText.split('Goal')[0].replace(/\n/g, ' | ').slice(0, 400))))
    await click(p, '.cdr button', 'Allow once'); await sleep(1500)
    await p.keyboard.press('Escape'); await sleep(500)
  }
  if (st === 'Review' || st === 'Done' || st?.includes('Parked')) break
  if (!s) { console.log('card gone/parked'); break }
  await sleep(1500)
}
await sleep(1500)
await shot(p, `${tag}d-end-state`)
console.log('END', await colOf(id))
c.b.disconnect(); process.exit(0)
