import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await c.home.setViewport({ width: 1440, height: 900 })
await click(p, 'button.btn.pri', 'Approve'); await sleep(2500)
await shot(p, '4c-approved-chat')
await click(p, '#st-kanban'); await sleep(1500)
await shot(p, '4d-kanban-running')
const dump = async () => ({
  title: await p.title(), hometitle: await c.home.title(),
  pulse: (await txt(p, '#ss-pulse'))?.replace(/\n/g, ' | '),
  cols: await p.evaluate(() => [...document.querySelectorAll('#ss-kanban .kc')].map((k) => k.dataset.id + ':' + k.closest('[data-col],.col')?.getAttribute('data-col') + ':' + k.innerText.replace(/\n/g, ' ').slice(0, 80)).join('\n')),
  asks: await p.evaluate(() => [...document.querySelectorAll('[data-ask]')].map((b) => b.dataset.ask + '/' + b.dataset.ans).join(',')),
})
console.log(JSON.stringify(await dump(), null, 1))
await p.evaluate(() => 0)
console.log(await c.home.evaluate(() => document.querySelector('.hm-strip, .hm-srow')?.closest('section,div')?.innerText.slice(0, 400)))
c.b.disconnect(); process.exit(0)
