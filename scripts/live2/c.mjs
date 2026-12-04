import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await click(p, '#st-chat'); await sleep(800)
await p.select('#ss-model', 'haiku'); await p.select('#ss-effort', 'low'); await sleep(400)
console.log('bar:', await p.evaluate(() => [...document.querySelectorAll('#ss-bar select')].map((s) => s.id + '=' + s.value).join(' ')))
await click(p, '#ss-in')
await p.keyboard.type('Use the urus_board tools to propose exactly 2 tiny cards: (1) create notes/a.txt containing the text a, (2) create notes/b.txt containing the text b. Then stop.', { delay: 3 })
await p.keyboard.press('Enter')
let asks = []
for (let i = 0; i < 240; i++) {
  await sleep(500)
  const st = await p.evaluate(() => ({ run: !!document.querySelector('#ss-stop'), ask: [...document.querySelectorAll('[data-ask]')].map((b) => b.dataset.ans).join(','), askText: document.querySelector('[data-ask]')?.closest('div')?.parentElement?.innerText.replace(/\n/g,' | ').slice(0,300) }))
  if (st.ask) { asks.push(st.askText); console.log('ASK in plan mode:', st.askText); await shot(p, 'a-plan-ask'); await p.keyboard.press('y'); await sleep(1000); continue }
  if (!st.run && i > 3) { console.log('done after', i*0.5, 's'); break }
}
await sleep(1000)
await shot(p, 'a-plan-proposed')
console.log('asks:', asks.length)
console.log((await txt(p, '#ss-feed')).slice(-1500)); console.log(await txt(p, '#ss-pulse'))
console.log(await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.id + ':' + b.className + ':' + b.textContent.trim().slice(0, 30)).join('\n')))
c.b.disconnect(); process.exit(0)
