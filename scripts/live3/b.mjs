// Scenario B (plan task, 2 steps, plan card, approve, both steps run, permission asks in the wall) and C (check fails once, then passes) on one task.
import { conn, click, shot, sleep, press, type, txt, screenKey, ctrlEnter, bodyText, board, taskOf, cardsOf, waitUntil, git, projDir, record, bug, visibleAsks, guard, dirty } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const dir = projDir()
let id = 'T-2'
try {
  if ((await screenKey(p)) !== 'tasks') { await press(p, 'Escape'); await sleep(600) }
  await press(p, 'n'); await sleep(500)
  await click(p, '.sx-sheet [data-mode="plan"]'); await sleep(300)
  await type(p, 'Make two small additions. Step 1: add a function capitalize(s) to src/strings.js that upper-cases the first letter and leaves the rest alone, with a test in test/strings.test.js. Step 2: add a function clamp(n, min, max) to src/math.js with a test in test/math.test.js. Plan exactly 2 steps, one per function. The check command of step 1 must be exactly: node scripts/flaky.js && npm test    The check command of step 2 must be exactly: npm test')
  await sleep(700)
  await shot(p, 'B1-intake-plan')
  record('B', 'Plan intake shows Make a plan', /Make a plan/.test(await txt(p, '[data-in=go]')), await txt(p, '[data-in=go]'))
  await ctrlEnter(p); await sleep(2000)
  id = (await screenKey(p))?.replace('task:', '') || id
  record('B', 'view goes to the new plan task', /^T-\d+$/.test(id), id)
  await shot(p, 'B2-brain-working')
  let last = ''
  const t0 = Date.now()
  await waitUntil(p, async () => {
    await guard(p)
    const t = await taskOf(p, id); const cs = (await cardsOf(p, id))
    const sig = `${t?.state}|proposed=${cs.filter((x) => x.proposed).length}`
    if (sig !== last) { last = sig; console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', sig) }
    const asks = await visibleAsks(p)
    if (asks.length) { console.log('BRAIN ASK', JSON.stringify(asks)); await shot(p, 'B2-brain-ask'); await click(p, `[data-ask="${asks[0].ask}"][data-ans="allow"]`); await sleep(1000) }
    return cs.filter((x) => x.proposed).length >= 2 && (await p.evaluate(() => !!document.querySelector('[data-do=approve]')))
  }, { timeout: 300000, every: 2000, label: 'plan card' })
  await sleep(1500)
  const t = await taskOf(p, id); const cs = await cardsOf(p, id)
  await shot(p, 'B3-plan-card')
  const text = await bodyText(p)
  console.log('PLAN TEXT:\n' + text.slice(0, 2500))
  record('B', 'plan has exactly 2 steps', cs.length === 2, `cards=${cs.length}`)
  record('B', 'plan has a summary', !!t.summary && t.summary.length > 20 && text.includes(t.summary.slice(0, 30)), t.summary)
  record('B', 'plan shows risks', (t.risks?.length ?? 0) > 0 && /Risk/i.test(text), JSON.stringify(t.risks))
  record('B', 'every step has a check', cs.every((x) => x.check?.command), cs.map((x) => x.check?.command).join(' || '))
  record('B', 'check commands are visible in the plan', cs.every((x) => x.check?.command && text.includes(x.check.command)), '')
  record('B', 'step 1 check is the flaky one as asked', /flaky\.js/.test(cs[0]?.check?.command ?? ''), cs[0]?.check?.command)
  record('B', 'plan shows a cost estimate', /about \$/.test(text), (text.match(/about \$[\d.]+/) || [''])[0])
  record('B', 'primary Approve is in the action bar', /Approve 2 steps/.test(await txt(p, '[data-do=approve]')), await txt(p, '[data-do=approve]'))
  // approve with the mouse
  await click(p, '[data-do=approve]'); await sleep(1500)
  await shot(p, 'B4-approved')
  const afterApprove = await cardsOf(p, id)
  record('B', 'approve makes the steps Ready/running', afterApprove.every((x) => x.status !== 'inbox'), afterApprove.map((x) => x.status).join(','))
  // go to the Tasks list and watch the wall
  await click(p, '[data-do=back]'); await sleep(800)
  record('B', 'back to tasks', (await screenKey(p)) === 'tasks', await screenKey(p))
  await shot(p, 'B5-tasks-running')
  const trail = []
  let wallAsk = 0, last2 = '', shotChk = false
  const t1 = Date.now()
  await waitUntil(p, async () => {
    await guard(p)
    const cs2 = await cardsOf(p, id)
    const sig = cs2.map((x) => `${x.id}:${x.status}:chk=${x.check?.ok ?? '-'}:ev=${x.evidence.length}:$${x.costUsd.toFixed(2)}`).join(' | ')
    if (sig !== last2) { last2 = sig; trail.push(`${((Date.now() - t1) / 1000).toFixed(0)}s ${sig}`); console.log(trail.at(-1)) }
    const wall = await p.evaluate(() => [...document.querySelectorAll('.sx-wall [data-ask]')].filter((b) => b.offsetParent).map((b) => b.dataset.ask + '/' + b.dataset.ans))
    const all = await visibleAsks(p)
    if (all.length) {
      wallAsk++
      console.log('ASK visible. in wall:', JSON.stringify(wall), 'any:', JSON.stringify(all))
      await shot(p, `B6-wall-ask-${wallAsk}`)
      record('B', `permission ask #${wallAsk} appears in the Needs-you wall`, wall.length > 0, JSON.stringify(wall))
      if (wall.length) await click(p, `.sx-wall [data-ask="${all[0].ask}"][data-ans="allow"]`); else await click(p, `[data-ask="${all[0].ask}"][data-ans="allow"]`)
      await sleep(1500)
    }
    if (!shotChk && cs2.some((x) => /Running check/.test(x.now))) { shotChk = true; await shot(p, 'B7-check-running') }
    return cs2.every((x) => x.status === 'review' || x.status === 'done' || x.status === 'failed' || x.status === 'blocked')
  }, { timeout: 600000, every: 1500, label: 'both steps reach review' })
  await sleep(2000)
  const cs3 = await cardsOf(p, id)
  console.log('TRAIL\n' + trail.join('\n'))
  record('B', 'both steps ran to Review', cs3.every((x) => x.status === 'review'), cs3.map((x) => x.id + ':' + x.status + ':' + x.reason).join(', '))
  record('B', 'permission asks seen in the wall', wallAsk > 0, `asks=${wallAsk}`)
  // C: step 1's check failed once then passed
  const s1 = cs3[0]
  const evs = s1.evidence.map((e) => `${e.ok ? 'ok' : 'FAIL'}:${e.command}`)
  console.log('STEP1 evidence', JSON.stringify(s1.evidence).slice(0, 900))
  const failedThenPassed = s1.evidence.findIndex((e) => e.ok === false && /flaky/.test(e.command)) >= 0 && s1.check?.ok === true
  record('C', 'step 1 check failed once, then passed (retry round)', failedThenPassed, evs.join(' | ') + ` final=${s1.check?.ok}`)
  record('C', 'failure output is kept in the evidence trail', s1.evidence.some((e) => e.ok === false && /first run fails on purpose/.test(e.output)), '')
  record('C', 'final check output passes', s1.check?.ok === true && /flaky check ok/.test(s1.check.output || ''), s1.check?.output?.slice(0, 200))
  // the history shows doing twice? (a retry round is the same run, so look at notes/now)
  console.log('S1 history', JSON.stringify(s1.history.map((h) => h.status + ':' + h.note)), 'notes', JSON.stringify(s1.notes))
  await click(p, `[data-row="${id}"]`).catch(() => {})
  await sleep(1500)
  await shot(p, 'B8-review-both')
  await p.evaluate(() => document.querySelectorAll('.tk-fold').forEach((d) => (d.open = true)))
  await p.evaluate(() => document.querySelectorAll('.tk-ev details').forEach((d) => (d.open = true)))
  await sleep(300); await shot(p, 'C1-evidence-trail')
  const rt = await bodyText(p)
  record('C', 'Review shows both evidence runs (Failed chip and Passed chip)', /Failed/.test(rt) && /Passed/.test(rt), '')
  console.log('REVIEW TEXT:\n' + rt.slice(0, 3000))
  record('B', 'owner checkout still clean', dirty(dir) === '', dirty(dir))
} catch (e) {
  record('B', 'scenario ran to the end', false, e.message)
  try { await shot(p, 'B-FAILED') } catch {}
  console.log((await bodyText(p).catch(() => '')).slice(0, 2000))
}
console.log('TASK', id, 'console errors:', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
