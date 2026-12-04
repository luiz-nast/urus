import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await p.keyboard.press('Escape'); await sleep(500)
for (const id of ['C-3','C-4']) {
  const b = await (await p.$(`.kc[data-id="${id}"]`)).boundingBox()
  await p.mouse.move(b.x+b.width/2, b.y+b.height/2); await p.mouse.down()
  await p.mouse.move(150, 400, {steps: 15}); await p.mouse.move(130, 420, {steps: 5}); await sleep(200); await p.mouse.up(); await sleep(900)
}
await shot(p, 'dbg2')
console.log(await p.evaluate(() => [...document.querySelectorAll('#ss-kanban .kc')].map((k) => k.dataset.id + ' [' + (k.closest('[class*=col]')?.innerText.split('\n')[0]) + ']').join(' ')))
c.b.disconnect(); process.exit(0)
