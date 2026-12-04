import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
let answered = 0
for (let i = 0; i < 160; i++) {
  const st = await p.evaluate(() => ({ run: !!document.querySelector('#ss-stop'), ask: !!document.querySelector('[data-ask]') }))
  if (st.ask) { console.log('ask:', (await txt(p, '[data-ask]')).slice(0,0), (await p.evaluate(() => document.querySelector('.ask, [data-ask]')?.closest('div')?.parentElement?.innerText.slice(0, 200)))); await p.keyboard.press('y'); answered++; await sleep(1200); continue }
  if (!st.run && i > 2) break
  await sleep(500)
}
console.log('answered', answered)
await sleep(1000)
await shot(p, '4b-after-proposal')
console.log((await txt(p, '#ss-feed')).slice(-1200))
console.log(await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.id + ':' + b.className + ':' + b.textContent.trim().slice(0, 30)).join('\n')))
c.b.disconnect(); process.exit(0)
