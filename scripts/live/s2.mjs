import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await p.select('#ss-model', 'haiku'); await p.select('#ss-effort', 'low'); await sleep(500)
console.log('bar:', await p.evaluate(() => [...document.querySelectorAll('#ss-bar select')].map((s) => s.id + '=' + s.value).join(' ')))
await click(p, '#ss-in'); await p.keyboard.type('Reply with exactly: hi from urus', { delay: 5 })
await p.keyboard.press('Enter')
let i = 0, shotStream = false
for (; i < 60; i++) {
  await sleep(500)
  const run = await p.evaluate(() => !!document.querySelector('#ss-stop'))
  if (run && !shotStream) { await shot(p, '1b-streaming'); shotStream = true }
  if (!run && i > 2) break
}
await sleep(800)
await shot(p, '1c-reply')
console.log('feed:', await txt(p, '#ss-feed'))
console.log('pulse:', await txt(p, '#ss-pulse'))
console.log('who:', await txt(p, '#ss-who'), 'title:', await p.title(), 'live:', await txt(p, '#ss-live'))
c.b.disconnect(); process.exit(0)
