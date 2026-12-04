import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await shot(p, '5e-stuck')
await click(p, '.kc[data-id="C-13"]'); await sleep(700)
await shot(p, '5f-stuck-drawer')
console.log(await p.evaluate(() => document.querySelector('.cdr').innerText.slice(0, 1200)))
console.log(await txt(p, '#ss-pulse'))
c.b.disconnect(); process.exit(0)
