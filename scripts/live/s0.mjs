import { conn, click, shot, sleep, txt } from './lib.mjs'
const { b, home } = await conn()
await home.setViewport({ width: 1440, height: 900 })
await click(home, '#open-settings'); await sleep(500)
await shot(home, '0a-settings-home')
console.log(await home.evaluate(() => document.querySelector('.hm-modal')?.innerText))
b.disconnect()
