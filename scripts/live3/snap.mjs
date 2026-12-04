import { conn, shot, bodyText, visibleAsks, board } from './lib.mjs'
const c = await conn(); const p = c.proj
await shot(p, process.argv[2] || 'snap')
console.log(JSON.stringify(await visibleAsks(p)))
console.log(await p.evaluate(() => [...document.querySelectorAll('[data-ask]')].map((b) => b.dataset.ask + '/' + b.dataset.ans + ' vis=' + !!b.offsetParent + ' ' + b.closest('section,div')?.className).join('\n')))
console.log((await board(p)).asks)
console.log((await bodyText(p)).slice(0, 1200))
c.b.disconnect(); process.exit(0)
