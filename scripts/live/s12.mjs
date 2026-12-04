import { conn, click, shot, sleep, txt } from './lib.mjs'
const [id, tag] = [process.argv[2] ?? 'C-13', process.argv[3] ?? '6']
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const colOf = (cid) => p.evaluate((x) => { const k = document.querySelector(`#ss-kanban .kc[data-id="${x}"]`); return k ? (k.closest('[class*=col],section')?.innerText.split('\n')[0] ?? '?') + ' :: ' + k.innerText.replace(/\n/g, ' | ').slice(0, 120) : null }, cid)
const t0 = Date.now(); let n = 0
for (let i = 0; i < 70; i++) {
  const ask = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => e.offsetParent && e.textContent.trim().startsWith('Allow once') && !e.closest('.feed')); return b ? (b.closest('[class*=need],[class*=ask],.cdr,div')?.parentElement?.innerText.replace(/\n/g, ' | ').slice(0, 220)) : null })
  if (ask) { console.log(((Date.now() - t0) / 1000).toFixed(0) + 's ASK', ask); await click(p, 'button:not(.feed button)', 'Allow once'); n++; await sleep(1200); continue }
  const s = await colOf(id)
  if (i % 5 === 0) console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', s)
  const st = s?.split(' :: ')[0]
  if (st === 'Review' || st === 'Done') break
  await sleep(1500)
}
await sleep(1500); await shot(p, `${tag}-end`)
console.log('allowed', n, 'END', await colOf(id), '|', await txt(p, '#ss-pulse'))
c.b.disconnect(); process.exit(0)
