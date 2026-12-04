import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
console.log('modes:', await p.evaluate(() => [...document.querySelectorAll('#ss-mode option')].map((o) => o.value + '=' + o.textContent.trim()).join(' ; ')))
await p.select('#ss-model', 'haiku'); await p.select('#ss-effort', 'low'); await sleep(400)
await click(p, '#st-kanban'); await sleep(1200)
await shot(p, 'seed-kanban')
console.log(await p.evaluate(() => [...document.querySelectorAll('#ss-kanban .kc')].map((k) => k.dataset.id + ' [' + (k.closest('[class*=col]')?.innerText.split('\n')[0]) + '] ' + k.innerText.replace(/\n/g, ' | ').slice(0, 70)).join('\n')))
c.b.disconnect(); process.exit(0)
