import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await click(p, '.cdr button', 'Accept'); await sleep(1500)
await shot(p, '7b-accepted')
console.log(await txt(p, '#ss-toast'))
console.log(await p.evaluate(() => [...document.querySelectorAll('#ss-kanban .kc')].filter((k)=>/C-1[34]\b/.test(k.dataset.id)).map((k) => k.dataset.id + ' ' + (k.closest('[class*=col]')?.innerText.split('\n')[0]) + ' :: ' + k.innerText.replace(/\n/g, ' | ').slice(0,120)).join('\n')))
c.b.disconnect(); process.exit(0)
