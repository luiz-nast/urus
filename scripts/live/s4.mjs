import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
await click(p, '#ss-in'); await p.keyboard.type('Count slowly from 1 to 200, one number per line.', { delay: 5 })
await p.keyboard.press('Enter')
let n = 0
for (let i = 0; i < 100; i++) {
  await sleep(150)
  n = await p.evaluate(() => (document.querySelector('#ss-feed').innerText.match(/^\d+$/gm) || []).length)
  if (n >= 3) break
}
console.log('numbers seen before stop:', n)
await shot(p, '3a-streaming')
await click(p, '#ss-stop'); const t0 = Date.now()
let idle = false
for (let i = 0; i < 40; i++) { await sleep(250); if (await p.evaluate(() => !!document.querySelector('#ss-send'))) { idle = true; break } }
console.log('idle after ms', Date.now() - t0, idle)
await sleep(1500)
const after = await p.evaluate(() => (document.querySelector('#ss-feed').innerText.match(/^\d+$/gm) || []).length)
await sleep(2500)
const after2 = await p.evaluate(() => (document.querySelector('#ss-feed').innerText.match(/^\d+$/gm) || []).length)
console.log('numbers after stop', after, after2)
await shot(p, '3b-stopped')
console.log((await txt(p, '#ss-feed')).slice(-300)); console.log(await txt(p, '#ss-pulse'), '|', await txt(p, '#ss-list'), '|', await txt(p, '#ss-live'))
c.b.disconnect(); process.exit(0)
