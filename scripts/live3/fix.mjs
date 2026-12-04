// Verifies the fixes of live run 3 against real Claude (Haiku): mouse intake, ExitPlanMode, costs, review details, interview key 1 and discard, default-size layout.
import { conn, click, shot, sleep, press, type, txt, screenKey, bodyText, board, taskOf, cardsOf, waitUntil, record, answerAny, guard, tab, wallPerms } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const S = 'V'
const intakeByMouse = async (mode, text) => {
  await tab(p, 'tasks')
  await click(p, '.sx-tasks [data-do=new], button', 'New task')
  await sleep(500)
  await click(p, `.sx-sheet [data-mode="${mode}"]`); await sleep(300)
  await click(p, '.sx-sheet .in-tx'); await sleep(200) // used to throw
  await type(p, text); await sleep(400)
  await click(p, '.sx-sheet [data-in=go]'); await sleep(2000) // used to throw
  return (await screenKey(p))?.replace('task:', '')
}
try {
  // 1+3+7+8+9+10+14: a two-step plan, by mouse
  const id = process.argv[2] || await intakeByMouse('plan', 'Add isOdd to src/math.js and a function whisper(s) to src/strings.js (lowercase plus "..."), each with a test in test/. Two steps, one per file, each with the check npm test.')
  record(S, 'intake by mouse: Start now works, no page error', /^T-\d+$/.test(id || '') && !p.__errs.some((e) => /go/.test(e)), `${id} errs=${JSON.stringify(p.__errs)}`)
  await waitUntil(p, async () => { await guard(p, 1.2); await answerAny(p).catch(() => {}); const cs = await cardsOf(p, id); return cs.filter((x) => x.proposed).length >= 2 && !!(await p.evaluate(() => document.querySelector('[data-do=approve]'))) }, { timeout: 240000, every: 1500, label: 'plan' })
  await sleep(8000) // the brain's turn ends here; it used to leave an ExitPlanMode ask
  const asks1 = (await board(p)).asks
  record(S, 'no ExitPlanMode ask from the brain', !asks1.some((a) => a.tool === 'ExitPlanMode'), JSON.stringify(asks1.map((a) => a.tool)))
  const spentPlan = (await board(p)).spent
  record(S, 'project spent counts the brain thread (planning cost > 0 before any step ran)', spentPlan > 0.005, `spent=${spentPlan}`)
  await click(p, '[data-do=approve]'); await sleep(1500)
  await waitUntil(p, async () => {
    await guard(p, 1.2)
    await answerAny(p).catch(() => {})
    const cs = await cardsOf(p, id)
    return cs.length && cs.every((x) => ['review', 'done', 'failed', 'blocked'].includes(x.status))
  }, { timeout: 540000, every: 1500, label: 'steps in review' })
  await sleep(2500)
  const b = await board(p)
  const cardsSum = b.cards.reduce((n, x) => n + x.costUsd, 0)
  record(S, 'project spent is above the card sum (chat costs counted)', b.spent > cardsSum + 0.003, `spent=${b.spent} cards=${cardsSum}`)
  // wall: two review notes must read differently; default window size must not overlap
  await tab(p, 'tasks'); await sleep(600)
  const notes = await p.evaluate(() => [...document.querySelectorAll('.sx-wall .sx-note[data-kind=review]')].map((n) => n.innerText.replace(/\s+/g, ' ')))
  console.log('review notes', JSON.stringify(notes))
  record(S, 'review notes of two steps are told apart', notes.length < 2 || new Set(notes.map((n) => n.replace(/waiting.*$/, ''))).size === notes.length, JSON.stringify(notes))
  await p.setViewport({ width: 984, height: 661 }); await sleep(700)
  await p.screenshot({ path: '.shots/live3/V1-default-size-tasks.png' })
  const lay = await p.evaluate(() => {
    const row = document.querySelector('.sx-tr'); if (!row) return { ok: false, why: 'no row' }
    row.scrollIntoView({ block: 'nearest' })
    const r = row.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    const w = document.querySelector('.sx-wall')?.getBoundingClientRect(); const l = document.querySelector('.sx-lst').getBoundingClientRect()
    return { ok: !!hit?.closest('.sx-tr'), hit: hit?.className, wall: w && [w.top, w.bottom], list: [l.top, l.bottom] }
  })
  record(S, 'default window size: a task row is clickable, not covered by the wall', lay.ok, JSON.stringify(lay))
  await click(p, '.sx-tr'); await sleep(1200)
  record(S, 'default size: clicking the row opens the task', /^task:/.test(await screenKey(p)), await screenKey(p))
  await p.setViewport({ width: 1440, height: 900 }); await sleep(600)
  await shot(p, 'V2-review')
  await p.evaluate(() => document.querySelectorAll('.tk-fold, .tk-ev details').forEach((d) => (d.open = true))); await sleep(300)
  const rv = await bodyText(p)
  record(S, 'no raw markdown or "just now ago" in Review', !/\*\*|^---$|`/m.test((await p.evaluate(() => document.querySelector('.tk-rows')?.innerText ?? ''))) && !/just now ago/.test(rv), '')
  const evRows = await p.evaluate(() => [...document.querySelectorAll('.tk-rv')].map((a) => [...a.querySelectorAll('.tk-ev > details')].map((d) => d.innerText.replace(/\s+/g, ' ').slice(0, 60))))
  const dup = evRows.some((r) => r.length > 1 && r.at(-1) === r.at(-2))
  record(S, 'evidence does not repeat the last run', !dup, JSON.stringify(evRows))
  const strip = await p.evaluate(() => document.querySelector('.tk-vc .strip')?.innerText.replace(/\s+/g, ' '))
  console.log('strip:', strip, '| headline icon ok class:', await p.evaluate(() => document.querySelector('.tk-vc')?.className))
  await shot(p, 'V3-review-open')
  // finish: accept both
  for (let i = 0; i < 3; i++) { const t = await taskOf(p, id); if (t.state === 'merged') break; await click(p, '[data-do=accept]').catch(() => {}); await sleep(400); await click(p, '[data-do=accept]').catch(() => {}); await sleep(2500) }
} catch (e) { record(S, 'plan flow ran', false, e.message); await shot(p, 'V-FAILED1').catch(() => {}) }
console.log('console errors:', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
