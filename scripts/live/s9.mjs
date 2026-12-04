import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await click(p, '.cdr button', 'Stop'); await sleep(3000)
await p.keyboard.press('Escape'); await sleep(500)
await shot(p, '4f-after-stop-c3')
console.log(await p.evaluate(() => [...document.querySelectorAll('#ss-kanban .kc')].filter((k)=>/C-(3|13|14)\b/.test(k.dataset.id)).map((k) => k.dataset.id + ' ' + (k.closest('.col')?.innerText.split('\n')[0]) + ' :: ' + k.innerText.replace(/\n/g, ' | ')).join('\n')))
console.log(await txt(p, '#ss-toast'), '|', await txt(p, '#ss-pulse'))
c.b.disconnect(); process.exit(0)
