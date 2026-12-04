// Scenario A: Quick task, no plan gate, worker in a worktree, Urus runs the check, Review shows What changed / Why, Accept merges.
import { existsSync } from 'node:fs'
import { conn, click, shot, sleep, press, type, txt, screenKey, ctrlEnter, bodyText, board, taskOf, cardsOf, waitUntil, git, projDir, record, bug, visibleAsks, answerAsk, guard, dirty, SLUG } from './lib.mjs'
const S = 'A'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
bug(S, 'Intake sheet: any mouse click inside it except on a mode card throws and breaks it (Start now, Cancel, the text field, Use Quick, and a click on plain text of the first-run screen)', 'pageerror TypeError reading go at paint/pick. intake.ts click handler: t.closest([data-mode]) also matches the app root div data-mode=normal (view.ts:142), so pick("normal") sets mode=normal and paint() reads MODES.find(...).go of undefined; draft.mode keeps normal. states.ts first-run handler has the same closest. Shots A2-after-start (radios all unchecked, Start now did nothing) and A2b-firstrun-text-click.')
const dir = projDir()
try {
  record(S, 'owner checkout clean at start', dirty(dir) === '', dirty(dir))
  await press(p, 'n'); await sleep(500)
  const open = await p.evaluate(() => !document.querySelector('.sx-sheet')?.hidden)
  record(S, 'n opens the intake', open)
  await click(p, '.sx-sheet [data-mode="quick"]'); await sleep(300)
  await type(p, 'add a function isEven to src/math.js with a test'); await sleep(500)
  const proof = await p.evaluate(() => document.querySelector('#in-proof')?.value)
  const live = await txt(p, '#in-live')
  record(S, 'quick shows the default proof command', proof === 'npm test', `proof=${proof} line=${live}`)
  await shot(p, 'A1-intake-quick')
  await ctrlEnter(p); await sleep(1500) // the mouse path on Start now is broken, see the intake bug
  await shot(p, 'A2-after-start')
  record(S, 'after Start now the view goes to the task', /^task:T-\d+$/.test(await screenKey(p)), await screenKey(p))
  const id = (await screenKey(p))?.replace('task:', '') || 'T-1'
  const trail = []
  let shotDoing = false, sawDirty = false, asked = 0, last = ''
  const t0 = Date.now()
  await waitUntil(p, async () => {
    await guard(p)
    const t = await taskOf(p, id); const cs = await cardsOf(p, id)
    const sig = `${t?.state}|${cs.map((x) => x.status + ':' + (x.check?.ok ?? '-')).join(',')}`
    if (sig !== last) { last = sig; trail.push(`${((Date.now() - t0) / 1000).toFixed(0)}s ${sig}`); console.log(trail.at(-1)) }
    if (dirty(dir) !== '') sawDirty = true
    const asks = await visibleAsks(p)
    if (asks.length) { asked++; const a = await answerAsk(p, `A3-ask-${asked}`); bug.note = a; console.log('ASK', JSON.stringify(a)); await sleep(1500) }
    if (!shotDoing && cs.some((x) => x.status === 'doing')) { shotDoing = true; await sleep(1500); await shot(p, 'A4-step-running') }
    return cs.length && cs.every((x) => x.status === 'review' || x.status === 'done' || x.status === 'failed' || x.status === 'blocked')
  }, { timeout: 300000, every: 1500, label: 'step reaches review' })
  await sleep(1500)
  const t = await taskOf(p, id); const cs = await cardsOf(p, id)
  console.log('TRAIL', trail.join(' | '))
  record(S, 'quick task has exactly one step and no plan gate', cs.length === 1 && !cs[0].proposed, `cards=${cs.length} proposed=${cs[0]?.proposed}`)
  record(S, 'step reached Review', cs[0]?.status === 'review', cs[0]?.status + ' ' + (cs[0]?.reason ?? ''))
  record(S, 'branch urus/' + id + ' exists', git(dir, 'branch', '--list', `urus/${id}`).includes(`urus/${id}`), git(dir, 'branch', '--list', 'urus/*'))
  record(S, 'worktree exists and is a different folder', !!t.worktree && existsSync(t.worktree) && t.worktree !== dir, t.worktree)
  record(S, 'owner checkout never had changes', !sawDirty && dirty(dir) === '', `sawDirty=${sawDirty} now=${dirty(dir)}`)
  record(S, 'check ran by Urus with evidence', !!cs[0]?.check && cs[0].check.ok === true && /pass|ok|tests/i.test(cs[0].check.output || ''), JSON.stringify(cs[0]?.check)?.slice(0, 300))
  await shot(p, 'A5-review')
  const text = await bodyText(p)
  record(S, 'Review shows What changed', /What changed/.test(text))
  record(S, 'Review shows Why', /\bWhy\b/.test(text))
  record(S, 'Review shows Evidence and Diff', /Evidence/.test(text) && /Diff/.test(text))
  console.log('REVIEW TEXT:\n' + text.slice(0, 1800))
  // open Evidence + Diff to see them
  await p.evaluate(() => document.querySelectorAll('.tk-fold').forEach((d) => (d.open = true)))
  await sleep(300); await shot(p, 'A6-review-evidence-open')
  // Accept: one click arms, a second click merges
  await click(p, '[data-do=accept]'); await sleep(400)
  await shot(p, 'A7-accept-armed')
  const armedText = await txt(p, '[data-do=accept]')
  record(S, 'first click only arms Accept', /Press again/i.test(armedText || '') && (await taskOf(p, id)).state !== 'merged', armedText)
  await click(p, '[data-do=accept]')
  await waitUntil(p, async () => (await taskOf(p, id))?.state === 'merged', { timeout: 60000, label: 'merged' })
  await sleep(1500); await shot(p, 'A8-merged')
  const t2 = await taskOf(p, id)
  record(S, 'task merged', t2.state === 'merged', t2.state)
  record(S, 'isEven is in the base branch', /isEven/.test(git(dir, 'show', 'main:src/math.js')), git(dir, 'show', 'main:src/math.js').slice(0, 200))
  record(S, 'merge commit on main', /Merge/i.test(git(dir, 'log', '-1', '--format=%s')), git(dir, 'log', '--oneline', '-4'))
  record(S, 'worktree removed', !existsSync(t.worktree), t.worktree)
  record(S, 'owner tree clean after merge', dirty(dir) === '', dirty(dir))
  console.log('final text:', (await bodyText(p)).slice(0, 600))
} catch (e) {
  record(S, 'scenario ran to the end', false, e.message)
  try { await shot(p, 'A-FAILED') } catch {}
  console.log((await bodyText(p).catch(() => '')).slice(0, 1500))
}
console.log('console errors:', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
