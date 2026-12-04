import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await click(p, '.kc[data-id="C-13"]'); await sleep(800)
await shot(p, '7a-review-drawer')
console.log(await p.evaluate(() => document.querySelector('.cdr').innerText.slice(0, 1500)))
console.log(await p.evaluate(() => [...document.querySelectorAll('.cdr button')].map((b) => b.textContent.trim()).join(' ; ')))
c.b.disconnect(); process.exit(0)
