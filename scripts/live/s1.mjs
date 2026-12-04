import { conn, click, shot, sleep, txt } from './lib.mjs'
let c = await conn()
await c.home.keyboard.press('Escape'); await sleep(200)
await click(c.home, '#nav-home'); await sleep(500)
await click(c.home, '.hm-open[data-slug="atlas-api"]'); await sleep(4000)
c = await conn()
const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await click(p, '#open-settings'); await sleep(500)
await p.evaluate(() => {
  const set = (n, v) => { const i = document.querySelector(`.hm-modal input[name=${n}]`); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })) }
  set('budget', '1'); set('cbudget', '0.5')
})
await shot(p, '0b-settings-budgets')
await click(p, '.hm-modal button[type=submit]'); await sleep(600)
console.log('modal open?', await p.evaluate(() => !!document.querySelector('.hm-modal')))
await click(p, '#open-settings'); await sleep(500)
console.log(await p.evaluate(() => [...document.querySelectorAll('.hm-modal input[type=number]')].map((i) => i.name + '=' + i.value).join(' ')))
await p.keyboard.press('Escape')
await click(p, '#st-chat'); await sleep(800)
await shot(p, '1a-chat-empty')
console.log(await txt(p, '#ss-bar'), await txt(p, '#ss-who'))
c.b.disconnect()
