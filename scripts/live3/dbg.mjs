import { conn, shot, sleep, click, press, type, screenKey, record } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
if ((await screenKey(p)) === 'tasks') { await click(p, '[data-row="T-2"]'); await sleep(1200) }
await click(p, '[data-do=sendback]'); await sleep(600)
await click(p, '[data-fk=sb-note]'); await type(p, 'typed note')
const st = () => p.evaluate(() => ({ panel: !!document.querySelector('[data-panel=sendback]'), active: document.activeElement?.tagName + ':' + (document.activeElement?.dataset?.fk || ''), toast: [...document.querySelectorAll('[class*=toast]')].map((e) => e.innerText).join('|') }))
for (let i = 1; i <= 4; i++) { await press(p, 'Escape'); await sleep(500); console.log('esc', i, JSON.stringify(await st())) }
c.b.disconnect(); process.exit(0)
