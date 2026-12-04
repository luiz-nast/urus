import { conn, click, shot, sleep, txt } from './lib.mjs'
import { execSync } from 'node:child_process'
const titles = () => execSync('powershell -NoProfile -Command "Get-Process electron | Where-Object {$_.MainWindowTitle} | ForEach-Object {$_.MainWindowTitle}"').toString().trim().replace(/\r?\n/g, ' || ')
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
console.log('idle titles:', titles())
await click(p, '#st-chat'); await sleep(500)
await p.select('#ss-mode', 'default'); await sleep(300)
await click(p, '#ss-in'); await p.keyboard.type('Run the shell command: mkdir urus-live-dir2', { delay: 4 }); await p.keyboard.press('Enter')
for (let i = 0; i < 60; i++) { await sleep(500); if (await p.evaluate(() => !!document.querySelector('[data-ask]'))) break }
await sleep(1200)
console.log('ask titles:', titles())
await shot(c.home, '11-home-ask'); 
console.log(await c.home.evaluate(() => document.querySelector('.hm-srow')?.closest('section,div')?.parentElement?.innerText.replace(/\n/g,' | ').slice(0, 300)))
await p.keyboard.press('y'); await sleep(4000)
console.log('after titles:', titles(), '|', await txt(p, '#ss-pulse'))
c.b.disconnect(); process.exit(0)
