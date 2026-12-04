// Scenario D part 2: accept the pending learned-line suggestion in Memory with a real click, CLAUDE.md gains it under "## Learned in Urus".
import { readFileSync } from 'node:fs'
import { conn, shot, sleep, click, screenKey, bodyText, record, bug, projDir, dirty, board } from './lib.mjs'
const c = await conn(); const p = c.proj
const dir = projDir()
try {
  const sug = (await board(p)).suggestions
  record('D', 'a pending learned-line suggestion exists after the send back (it was drafted while the panel was open)', sug.length >= 1, JSON.stringify(sug.map((s) => s.line)))
  const when = await p.evaluate(() => [...document.querySelectorAll('.sx-screen p, .sx-screen span')].map((e) => e.textContent).find((t) => /From T-\d/.test(t)) ?? '')
  if (/just now ago/.test(when)) bug('D', 'Memory suggestion shows "From T-2, just now ago."', `D5-memory screenshot, text: ${when}`)
  await shot(p, 'D5a-memory-suggestion')
  await click(p, 'button', 'Add'); await sleep(1500)
  await shot(p, 'D6-memory-after-add')
  const md = readFileSync(`${dir}/CLAUDE.md`, 'utf8')
  console.log('OWNER CLAUDE.md:\n' + md, '\nowner git status:', JSON.stringify(dirty(dir)))
  const line = sug[0].line
  const i = md.indexOf('## Learned in Urus')
  record('D', 'CLAUDE.md gains "## Learned in Urus" with the accepted line', i >= 0 && md.slice(i).includes(line), md.slice(i, i + 300))
  record('D', 'suggestion leaves the pending list', (await board(p)).suggestions.length === 0)
  const b2 = await bodyText(p)
  record('D', 'Memory shows 1 learned line', /1 learned/.test(b2), (b2.match(/\d+ learned/) || [''])[0])
} catch (e) { record('D', 'part 2 ran', false, e.message); await shot(p, 'D6-FAILED') }
console.log('console errors', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
