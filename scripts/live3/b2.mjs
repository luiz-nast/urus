// Scenario B second half + C: both steps run (asks answered in the wall), check fails once then passes, Review shows the trail.
import { conn, click, shot, sleep, press, screenKey, bodyText, cardsOf, waitUntil, projDir, record, wallPerms, answerWall, guard, dirty } from './lib.mjs'
const id = process.argv[2] || 'T-2'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const dir = projDir()
try {
  if ((await screenKey(p)) !== 'tasks') { await press(p, 'Escape'); await sleep(600) }
  const trail = []
  let wallAsks = 0, last2 = '', shotChk = false
  const t1 = Date.now()
  await waitUntil(p, async () => {
    await guard(p)
    const cs2 = await cardsOf(p, id)
    const sig = cs2.map((x) => `${x.id}:${x.status}:chk=${x.check?.ok ?? '-'}:ev=${x.evidence.length}:$${x.costUsd.toFixed(2)}`).join(' | ')
    if (sig !== last2) { last2 = sig; trail.push(`${((Date.now() - t1) / 1000).toFixed(0)}s ${sig}`); console.log(trail.at(-1)) }
    const w = await wallPerms(p)
    if (w.length) {
      wallAsks++
      const r = await answerWall(p, 'allow', wallAsks <= 3 ? `B6-wall-ask-${wallAsks}` : undefined)
      console.log('WALL ASK answered in place:', r?.title)
      await sleep(1500)
    }
    if (!shotChk && cs2.some((x) => /Running check/.test(x.now))) { shotChk = true; await shot(p, 'B7-check-running') }
    return cs2.every((x) => x.status === 'review' || x.status === 'done' || x.status === 'failed' || x.status === 'blocked')
  }, { timeout: 540000, every: 1200, label: 'both steps reach review' })
  await sleep(2000)
  const cs3 = await cardsOf(p, id)
  console.log('TRAIL\n' + trail.join('\n'))
  record('B', 'permission asks appeared on the Needs-you wall and were answered in place (Allow once)', wallAsks > 0, `asks answered=${wallAsks}`)
  record('B', 'both steps ran to Review', cs3.every((x) => x.status === 'review'), cs3.map((x) => x.id + ':' + x.status + ':' + x.reason).join(', '))
  const s1 = cs3[0]
  console.log('STEP1 evidence', JSON.stringify(s1.evidence).slice(0, 1200))
  const evs = s1.evidence.map((e) => `${e.ok ? 'ok' : 'FAIL'}:${e.command}`)
  record('C', 'step 1 check failed once, then passed (retry round)', s1.evidence.findIndex((e) => e.ok === false && /flaky/.test(e.command)) >= 0 && s1.check?.ok === true, evs.join(' | ') + ` final=${s1.check?.ok}`)
  record('C', 'failure output is kept in the evidence trail', s1.evidence.some((e) => e.ok === false && /first run fails on purpose/.test(e.output)), '')
  record('C', 'final check output passes', s1.check?.ok === true && /flaky check ok/.test(s1.check.output || ''), s1.check?.output?.slice(0, 200))
  console.log('S1 history', JSON.stringify(s1.history.map((h) => h.status + ':' + h.note)), 'notes', JSON.stringify(s1.notes))
  await sleep(500)
  await click(p, `[data-row="${id}"]`).catch(() => {})
  await sleep(1500)
  console.log('screen', await screenKey(p))
  await shot(p, 'B8-review-both')
  await p.evaluate(() => document.querySelectorAll('.tk-fold').forEach((d) => (d.open = true)))
  await p.evaluate(() => document.querySelectorAll('.tk-ev details').forEach((d) => (d.open = true)))
  await sleep(300); await shot(p, 'C1-evidence-trail')
  const rt = await bodyText(p)
  record('C', 'Review shows both evidence runs (Failed chip and Passed chip)', /Failed/.test(rt) && /Passed/.test(rt), '')
  console.log('REVIEW TEXT:\n' + rt.slice(0, 3500))
  record('B', 'owner checkout still clean', dirty(dir) === '', dirty(dir))
} catch (e) {
  record('B', 'scenario ran to the end', false, e.message)
  try { await shot(p, 'B-FAILED') } catch {}
  console.log((await bodyText(p).catch(() => '')).slice(0, 2000))
}
console.log('console errors:', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
