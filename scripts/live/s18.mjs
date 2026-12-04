import { conn, click, shot, sleep, txt } from './lib.mjs'
import { execSync } from 'node:child_process'
const titles = () => execSync('powershell -NoProfile -ExecutionPolicy Bypass -File scripts/live/titles.ps1').toString().trim()
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
console.log('idle:', titles())
await click(p, '#ss-in'); await p.keyboard.type('Run the shell command: mkdir urus-live-dir3', { delay: 4 }); await p.keyboard.press('Enter')
for (let i = 0; i < 60; i++) { await sleep(500); if (await p.evaluate(() => !!document.querySelector('[data-ask]'))) break }
await sleep(1500)
console.log('ask:', titles())
await p.keyboard.press('y'); await sleep(5000)
console.log('after:', titles())
c.b.disconnect(); process.exit(0)
