// Re-run on a project under a LONG temp path (no 8.3 short names): does autonomy "edits" still ask for Edit/Write, does Ask still ask for Read?
import { conn, click, shot, sleep, press, type, screenKey, ctrlEnter, bodyText, taskOf, cardsOf, waitUntil, projDir, record, answerAny, guard, tab, wallPerms, visibleAsks, board } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
try {
  record('L', 'project root has no 8.3 short names', !/~/.test(projDir()), projDir())
  const id = 'T-1'
  if (!process.argv.includes('--ask-only')) {
  await press(p, 'n'); await sleep(500)
  await click(p, '.sx-sheet [data-mode="quick"]'); await sleep(300)
  await type(p, 'add a function isOdd to src/math.js with a test')
  await ctrlEnter(p); await sleep(1500)
  }
  const asks = []
  await waitUntil(p, async () => {
    await guard(p)
    const a = await visibleAsks(p)
    if (a.length) { const asked = (await board(p)).asks.map((x) => x.tool + ':' + (x.detail || '').slice(0, 90)); asks.push(...asked); const r = await answerAny(p); console.log('ASK', JSON.stringify(asked)); await sleep(1200) }
    const cs = await cardsOf(p, id)
    return cs.length && cs.every((x) => ['review', 'done', 'failed', 'blocked'].includes(x.status))
  }, { timeout: 300000, every: 1200, label: 'quick done' })
  const tools = [...new Set(asks.map((x) => x.split(':')[0]))]
  record('L', 'autonomy "edits": Edit/Write need no question inside the worktree (long path)', !tools.some((t) => /Edit|Write/.test(t)), `asks seen: ${JSON.stringify(asks).slice(0, 400)}`)
  record('L', 'step reached Review', (await cardsOf(p, id))[0].status === 'review', (await cardsOf(p, id))[0].status)
  await shot(p, 'L1-quick-long-path')
  // Ask: a Read inside the project
  await tab(p, 'ask'); await sleep(600); await click(p, '[data-ak=new]', undefined, 2500).catch(() => {}); await sleep(400)
  await click(p, '[data-fk=th-in], [data-fk=ak-first]'); await type(p, 'What does src/strings.js export? One line.'); await press(p, 'Enter')
  let readAsk = 0
  await waitUntil(p, async () => { await guard(p); const a = await visibleAsks(p); if (a.length) { readAsk++; await answerAny(p, 'L2-ask-read'); await sleep(1000) } return p.evaluate(() => !!document.querySelector('.sx-rfoot') && !document.querySelector('[data-th=stop]')) }, { timeout: 120000, every: 1200, label: 'scout answer' })
  record('L', 'Ask (read-only) reads a file inside the project without a permission question (long path)', readAsk === 0, `asks=${readAsk}`)
  await shot(p, 'L3-ask-answer')
} catch (e) { record('L', 'ran', false, e.message); await shot(p, 'L-FAILED') }
console.log('console errors', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
