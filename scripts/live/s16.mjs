import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const btns = await p.evaluate(() => [...document.querySelectorAll('.cdr button')].map((e) => e.textContent.trim()))
console.log(btns)
// the submit is the Send back that follows the textarea
const h = await p.evaluateHandle(() => { const ta = document.querySelector('.cdr textarea'); return [...ta.parentElement.querySelectorAll('button')].find((b) => /Send back/.test(b.textContent)) ?? [...document.querySelectorAll('.cdr button')].filter((b) => /Send back/.test(b.textContent)).pop() })
const box = await h.asElement().boundingBox(); await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
await sleep(2500)
await shot(p, '9c-after-sendback')
console.log(await p.evaluate(() => { const k = document.querySelector('#ss-kanban .kc[data-id="C-14"]'); return k.closest('[class*=col]')?.innerText.split('\n')[0] + ' :: ' + k.innerText.replace(/\n/g, ' | ') }), '|', await txt(p, '#ss-toast'))
c.b.disconnect(); process.exit(0)
