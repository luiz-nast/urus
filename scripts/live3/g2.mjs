// Scenario G: Ask one question about the code, then "Make this a task" opens the intake prefilled.
import { answerAny, conn, click, shot, sleep, press, type, txt, screenKey, bodyText, waitUntil, record, bug, guard, tab, board } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
try {
  await tab(p, 'ask'); await sleep(500)
  // wait for the answer: the thread result footer
  await waitUntil(p, async () => { await guard(p); const a = await answerAny(p, 'G3b-ask-read-permission'); if (a) { record('G', 'Scout asked permission to Read a file inside the project', true, String(a).slice(0, 120)); await sleep(1200) } return p.evaluate(() => !!document.querySelector('.sx-rfoot') && !document.querySelector('[data-th=stop]')) }, { timeout: 180000, every: 1500, label: 'scout answer' })
  await sleep(1500)
  await shot(p, 'G4-ask-answered')
  const t = await bodyText(p)
  console.log('ASK TEXT:', t.slice(0, 1800))
  record('G', 'Scout answered the question about the code (mentions clamp or isEven)', /isEven|clamp|add|double/.test(t.split('Which functions')[1] || ''), '')
  const foot = await p.evaluate(() => [...document.querySelectorAll('.sx-rfoot')].map((e) => e.innerText.replace(/\s+/g, ' ')).join(' | '))
  record('G', 'the answer shows its cost', /\$\d/.test(foot), foot)
  const enabled = await p.evaluate(() => { const b = document.querySelector('[data-ak=task]'); return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' })
  record('G', 'Make this a task is available after an answer', !!enabled)
  await click(p, '[data-ak=task]'); await sleep(900)
  await shot(p, 'G5-intake-from-ask')
  const intake = await p.evaluate(() => ({ open: !document.querySelector('.sx-sheet')?.hidden, h: document.querySelector('#in-h')?.textContent, from: document.querySelector('.in-from')?.innerText.replace(/\s+/g, ' '), text: document.querySelector('.in-tx')?.value, mode: [...document.querySelectorAll('.in-mode')].find((b) => b.getAttribute('aria-checked') === 'true')?.dataset.mode, go: document.querySelector('[data-in=go]')?.innerText.replace(/\s+/g, ' ') }))
  console.log('INTAKE', JSON.stringify(intake, null, 1))
  record('G', 'intake opens as "Make this a task" prefilled from the chat', intake.open && /Make this a task/.test(intake.h) && !!intake.from && intake.text.length > 20, JSON.stringify(intake).slice(0, 400))
  record('G', 'Plan is picked in the prefilled intake', intake.mode === 'plan', intake.mode)
  await press(p, 'Escape'); await sleep(500)
  record('G', 'Esc closes the intake without starting a task', await p.evaluate(() => document.querySelector('.sx-sheet')?.hidden), '')
} catch (e) {
  record('G', 'scenario ran to the end', false, e.message)
  try { await shot(p, 'G-FAILED') } catch {}
  console.log((await bodyText(p).catch(() => '')).slice(0, 1500))
}
console.log('console errors:', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
