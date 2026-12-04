import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await p.select('#ss-mode', 'default'); await sleep(400)
await click(p, '#ss-in'); await p.keyboard.type('Run the shell command: mkdir urus-live-dir', { delay: 5 })
await p.keyboard.press('Enter')
let seen = false
for (let i = 0; i < 80; i++) {
  await sleep(500)
  const ask = await p.evaluate(() => document.querySelector('[data-ask]')?.closest('.feed, #ss-feed') ? [...document.querySelectorAll('[data-ask]')].map((b) => b.dataset.ans).join(',') : '')
  if (ask) { seen = true; await sleep(500); await shot(p, '2a-permission-ask'); console.log('ask buttons:', ask, '| live:', await txt(p, '#ss-live')); break }
}
console.log('ask seen', seen, 'active:', await p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName))
if (seen) {
  console.log('feed pre:', (await txt(p, '#ss-feed')).slice(-400))
  await p.keyboard.press('y')
  for (let i = 0; i < 60; i++) { await sleep(500); if (!(await p.evaluate(() => !!document.querySelector('#ss-stop')))) break }
  await sleep(800); await shot(p, '2b-tool-result')
  console.log('feed post:', await txt(p, '#ss-feed'))
  console.log('pill:', await txt(p, '#ss-pulse'))
}
c.b.disconnect(); process.exit(0)
