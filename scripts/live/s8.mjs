import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
console.log(await p.evaluate(() => [...document.querySelectorAll('#ss-kanban .kc')].filter((k)=>/C-(3|13|14)\b/.test(k.dataset.id)).map((k) => k.dataset.id + ' ' + k.parentElement.parentElement.innerText.split('\n')[0] + ' :: ' + k.innerText.replace(/\n/g, ' | ')).join('\n')))
await click(p, '.kc[data-id="C-3"]'); await sleep(800)
await shot(p, '4e-c3-drawer')
console.log(await p.evaluate(() => document.querySelector('.cdr').innerText.slice(0, 900)))
console.log(await p.evaluate(() => [...document.querySelectorAll('.cdr button')].map((b) => b.dataset.act + ':' + b.textContent.trim()).join(' ; ')))
c.b.disconnect(); process.exit(0)
