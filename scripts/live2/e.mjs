import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
for (const id of ['C-13','C-14']) {
  console.log(id, 'card:', await p.evaluate((x) => document.querySelector(`.kc[data-id="${x}"]`)?.innerText.replace(/\n/g,' | '), id))
  await click(p, `.kc[data-id="${id}"]`); await sleep(800)
  await shot(p, 'e-review-drawer-' + id)
  console.log(await p.evaluate(() => document.querySelector('.cdr').innerText.replace(/\n/g,' | ').slice(0, 1200)))
  await p.keyboard.press('Escape'); await sleep(500)
}
await click(p, '#st-chat'); await sleep(800)
await shot(p, 'f-chat-list')
console.log('chat list:', await p.evaluate(() => document.querySelector('#ss-list')?.innerText.replace(/\n/g,' | ')))
console.log('mode:', await p.evaluate(() => document.querySelector('#ss-mode').selectedOptions[0].textContent))
c.b.disconnect(); process.exit(0)
