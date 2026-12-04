import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await click(p, '#ss-new'); await sleep(800)
await p.select('#ss-model', 'haiku'); await p.select('#ss-effort', 'low'); await sleep(400)
console.log('bar:', await p.evaluate(() => [...document.querySelectorAll('#ss-bar select')].map((s) => s.id + '=' + s.value).join(' ')))
await click(p, '#ss-in')
await p.keyboard.type('Use the urus_board tools to propose exactly 2 tiny cards: (1) create notes/hello.txt containing hi, (2) create notes/bye.txt containing bye. Then stop.', { delay: 3 })
await p.keyboard.press('Enter')
for (let i = 0; i < 120; i++) {
  await sleep(500)
  const st = await p.evaluate(() => ({ run: !!document.querySelector('#ss-stop'), ask: [...document.querySelectorAll('[data-ask]')].map((b) => b.dataset.ans).join(','), plan: !!document.querySelector('[data-plan], .plan, [data-act*=approve], [data-act*=plan]') }))
  if (!st.run || st.ask) { console.log('state', JSON.stringify(st), 'after', i * 0.5, 's'); break }
}
await sleep(1000)
await shot(p, '4a-plan-proposed')
console.log((await txt(p, '#ss-feed')).slice(-1500)); console.log(await txt(p, '#ss-pulse'), '|', await txt(p, '#ss-studio'))
console.log(await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => b.id + ':' + b.className + ':' + b.textContent.trim().slice(0, 30)).join('\n')))
c.b.disconnect(); process.exit(0)
