// Scenario D: send back with a reason, learned-line suggestion, CLAUDE.md gains the line, the step reruns; second send back shows the fresh-session restart notice.
import { existsSync, readFileSync } from 'node:fs'
import { conn, click, shot, sleep, press, type, txt, screenKey, ctrlEnter, bodyText, taskOf, cardsOf, waitUntil, projDir, record, bug, answerAny, guard, dirty, git, state } from './lib.mjs'
const id = process.argv[2] || 'T-2'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const dir = projDir()
const claudeMd = async () => {
  const t = await taskOf(p, id)
  return { owner: readFileSync(`${dir}/CLAUDE.md`, 'utf8'), wt: t?.worktree && existsSync(`${t.worktree}/CLAUDE.md`) ? readFileSync(`${t.worktree}/CLAUDE.md`, 'utf8') : '' }
}
async function sendBack(n, note, reason) {
  await click(p, '[data-do=sendback]'); await sleep(700)
  record('D', `send back #${n}: panel opens`, await p.evaluate(() => !!document.querySelector('[data-panel=sendback]')))
  // pick step 2 in the "Which step" group
  await click(p, '[data-panel=sendback] [role=radio], [data-panel=sendback] button', 'Step 2').catch((e) => console.log('no step picker click:', e.message.slice(0, 80)))
  await sleep(500)
  const hint = await p.evaluate(() => document.querySelector('[data-panel=sendback] p.dim')?.textContent)
  console.log('PANEL HINT', hint)
  await click(p, '[data-fk=sb-note]'); await type(p, note); await sleep(300)
  await click(p, '[data-do=reason]', reason); await sleep(500)
  await shot(p, `D${n}a-sendback-panel`)
  return hint
}
try {
  if ((await screenKey(p)) !== `task:${id}`) { await press(p, 'Escape'); await sleep(500); await click(p, `[data-row="${id}"]`); await sleep(1200) }
  const before = (await cardsOf(p, id))
  const s2 = before[1]
  record('D', 'task is in Review with step 2 reviewable', s2.status === 'review', s2.status)
  const md0 = await claudeMd()
  // ---- first send back ----
  let hint = await sendBack(1, 'clamp must also work when min is greater than max: swap them. Add a test for that case.', 'Missing a case')
  record('D', 'first send back panel explains the builder carries on', /First time for step 2/.test(hint || ''), hint)
  // the learned-line suggestion arrives after the note field blurs (change event); wait for it
  let learn = ''
  try {
    learn = await waitUntil(p, async () => (await p.evaluate(() => document.querySelector('[data-fk=sb-learn]')?.value || '')), { timeout: 60000, every: 1000, label: 'learned line' })
  } catch (e) { /* recorded below */ }
  await shot(p, 'D1b-learned-line')
  record('D', 'learned-line suggestion appears in the panel', learn.length > 8, learn)
  const switchOn = await p.evaluate(() => document.querySelector('#sb-learn')?.getAttribute('aria-checked') ?? document.querySelector('#sb-learn')?.checked)
  record('D', 'the CLAUDE.md line switch is on by default', String(switchOn) === 'true', String(switchOn))
  await ctrlEnter(p); await sleep(2000)
  const after1 = (await cardsOf(p, id))[1]
  record('D', 'send back #1: step goes back to work (not left in review)', after1.status !== 'review' && after1.sendBacks.length === 1, `${after1.status} sendBacks=${after1.sendBacks.length}`)
  await shot(p, 'D1c-after-sendback')
  const md1 = await claudeMd()
  const gained = (md) => /## Learned in Urus[\s\S]*\n- /.test(md)
  console.log('OWNER CLAUDE.md:\n' + md1.owner, '\nWORKTREE CLAUDE.md:\n' + md1.wt, '\nGIT STATUS owner:', JSON.stringify(dirty(dir)))
  record('D', 'CLAUDE.md gains the learned line under "## Learned in Urus"', gained(md1.owner) || gained(md1.wt), `owner has=${gained(md1.owner)} worktree has=${gained(md1.wt)} line=${learn}`)
  record('D', 'the added line is the one that was suggested', learn && (md1.owner.includes(learn) || md1.wt.includes(learn)), learn)
  // wait for the rerun
  const rerun = async (tag) => {
    const seen = new Set()
    await waitUntil(p, async () => {
      await guard(p)
      const x = (await cardsOf(p, id))[1]
      seen.add(x.status)
      const a = await answerAny(p, `D-${tag}-ask`)
      if (a) { console.log('ASK answered:', String(a).slice(0, 100)); await sleep(1500) }
      return x.status === 'review' || x.status === 'failed'
    }, { timeout: 420000, every: 1500, label: 'rerun to review' })
    return [...seen]
  }
  let seen = await rerun('r1')
  const r1 = (await cardsOf(p, id))[1]
  record('D', 'step reran after send back #1 and reached Review', r1.status === 'review' && seen.includes('doing'), `${seen.join('>')} -> ${r1.status} check=${r1.check?.ok} cost=${r1.costUsd}`)
  await sleep(1500); await shot(p, 'D2-review-after-1')
  const restartBefore = await p.evaluate(() => !!document.querySelector('.sx-restart'))
  record('D', 'no restart notice after the first send back', !restartBefore)
  // ---- second send back ----
  hint = await sendBack(2, 'still wrong: also guard against NaN input, return min for NaN.', 'Wrong approach')
  record('D', 'second send back panel says it starts fresh', /Second send back of step 2/.test(hint || ''), hint)
  await sleep(6000)
  await shot(p, 'D3b-second-panel-learn')
  await ctrlEnter(p); await sleep(2500)
  await shot(p, 'D3c-after-second-sendback')
  seen = await rerun('r2')
  const r2 = (await cardsOf(p, id))[1]
  record('D', 'step reran after send back #2 and reached Review', r2.status === 'review', `${seen.join('>')} -> ${r2.status} sendBacks=${r2.sendBacks.length}`)
  await sleep(1500)
  await shot(p, 'D4-review-after-2')
  const t = await bodyText(p)
  const restart = await p.evaluate(() => document.querySelector('.sx-restart')?.innerText ?? '')
  record('D', 'fresh-session restart notice is shown after the second send back', /Restarted fresh/i.test(restart || t), restart.slice(0, 200))
  const v = (await p.evaluate(() => window.urus.boardGet('tiny-app'))).value.views[id]
  console.log('VIEW steps', JSON.stringify(v.steps.map((s) => ({ id: s.id, sendBacks: s.sendBacks, restarted: s.restarted }))))
  record('D', 'view marks step 2 as restarted', v.steps[1]?.restarted === true, JSON.stringify(v.steps[1]))
  const md2 = await claudeMd()
  console.log('CLAUDE.md now:\n' + (md2.owner.includes('Learned') ? md2.owner : md2.wt))
  record('D', 'owner checkout tree after send backs', true, JSON.stringify(dirty(dir)))
  const tk = await taskOf(p, id)
  console.log('TASK learned', JSON.stringify(tk.learned), 'suggestions', JSON.stringify((await p.evaluate(() => window.urus.boardGet('tiny-app'))).value.suggestions))
} catch (e) {
  record('D', 'scenario ran to the end', false, e.message)
  try { await shot(p, 'D-FAILED') } catch {}
  console.log((await bodyText(p).catch(() => '')).slice(0, 2500))
}
console.log('console errors:', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
