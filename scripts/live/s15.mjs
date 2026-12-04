import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await click(p, '.kc[data-id="C-14"]'); await sleep(800)
await click(p, '.cdr button', 'Send back'); await sleep(700)
await shot(p, '9a-sendback-form')
console.log(await p.evaluate(() => [...document.querySelectorAll('.cdr textarea, .cdr input, .cdr button')].map((e) => e.tagName + ':' + (e.placeholder || e.textContent.trim())).join(' ; ')))
const ta = await p.$('.cdr textarea, .cdr input[type=text]')
if (ta) { await ta.click(); await p.keyboard.type('Also add a trailing newline after bye.', { delay: 4 }) }
await shot(p, '9b-sendback-note')
console.log(await p.evaluate(() => [...document.querySelectorAll('.cdr button')].map((e) => e.textContent.trim()).join(' ; ')))
c.b.disconnect(); process.exit(0)
