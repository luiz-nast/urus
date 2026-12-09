// Watch the board and print every change; stop when the owner is needed or after N seconds: node scripts/live4/watch.mjs [seconds] [shotPrefix]
import * as L from './lib.mjs'
const secs = Number(process.argv[2] || 300), pre = process.argv[3] || 'w'
const c = await L.conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const t0 = Date.now(); let last = '', n = 0, why = 'timeout'
const sigOf = (b) => b.tasks.map((t) => `${t.id}:${t.state}${t.ask ? '/ask:' + t.ask.kind : ''}${t.polish ? '/pol' + t.polish.round : ''}[${b.cards.filter((x) => x.taskId === t.id).map((x) => x.status + (x.check ? (x.check.ok ? '+' : '-') : '') + (x.proposed ? 'P' : '')).join(',')}]`).join(' ') + ` asks=${b.asks?.length ?? 0} needs=${(b.needs ?? []).map((x) => x.kind).join(',')}`
while (Date.now() - t0 < secs * 1000) {
  const b = await L.board(p)
  const sig = sigOf(b)
  if (sig !== last) { last = sig; console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${sig} $${(b.spent ?? 0).toFixed(2)}`); await L.shot(p, `${pre}-${String(++n).padStart(2, '0')}`) }
  const stop = (b.asks?.length) || b.tasks.some((t) => t.ask) || (b.needs ?? []).length
  if (stop && !process.argv.includes('--through')) { why = 'owner needed'; break }
  await L.sleep(2000)
}
console.log('STOP:', why, 'screen=', await L.screenKey(p))
if (p.__errs?.length) console.log('CONSOLE ERRORS', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
