import { conn, shot, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await shot(p, process.argv[2] ?? 'dump')
console.log(await txt(p, '#ss-feed')); console.log(await txt(p, '#ss-pulse')); console.log('stop?', await p.evaluate(() => !!document.querySelector('#ss-stop')))
console.log(await p.evaluate(() => document.querySelector('#ss-feed').innerHTML.slice(-1500)))
c.b.disconnect(); process.exit(0)
