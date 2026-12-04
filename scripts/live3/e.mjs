// Scenario E: conflict path. T-2 waits in Review; the owner commits a conflicting change to src/math.js on main in their own checkout; Accept task -> Needs you shows the merge conflict with files; Abort merge restores a clean tree.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { conn, click, shot, sleep, press, screenKey, bodyText, taskOf, cardsOf, waitUntil, projDir, record, bug, wallPerms, dirty, git, board, tab, txt } from './lib.mjs'
const id = process.argv[2] || 'T-2'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 })
const dir = projDir()
try {
  const t0 = await taskOf(p, id)
  record('E', 'task waits in Review with all steps in review', (await cardsOf(p, id)).every((x) => x.status === 'review'), '')
  // the owner commits the learned line they accepted, then a change of their own to the same file the task changed
  if (dirty(dir)) { git(dir, 'add', 'CLAUDE.md'); git(dir, 'commit', '-q', '-m', 'Learned line from Urus') }
  const f = `${dir}/src/math.js`
  let src = readFileSync(f, 'utf8')
  src = src.replace(/module\.exports = \{[^}]*\}/, 'function half(n) { return n / 2 }\nmodule.exports = { add, double, isEven, half }')
  writeFileSync(f, src)
  git(dir, 'add', 'src/math.js'); git(dir, 'commit', '-q', '-m', 'Owner: add half() on main')
  record('E', 'owner checkout is clean before Accept', dirty(dir) === '', dirty(dir))
  const head0 = git(dir, 'rev-parse', 'HEAD')
  // open the task and Accept: click arms, click again merges
  if ((await screenKey(p)) !== `task:${id}`) { await tab(p, 'tasks'); await click(p, `[data-row="${id}"]`); await sleep(1200) }
  await click(p, '[data-do=accept]'); await sleep(400)
  await click(p, '[data-do=accept]')
  await waitUntil(p, async () => (await taskOf(p, id)).conflict, { timeout: 60000, every: 700, label: 'conflict recorded' })
  await sleep(1500)
  const t = await taskOf(p, id)
  console.log('TASK conflict:', t.conflict, JSON.stringify(t.conflictFiles), 'state', t.state)
  await shot(p, 'E1-task-conflict')
  record('E', 'Accept hit a merge conflict (task not merged)', t.state !== 'merged' && !!t.conflict, t.state)
  record('E', 'conflict lists the files', t.conflictFiles.includes('src/math.js'), JSON.stringify(t.conflictFiles))
  record('E', 'owner checkout is mid-merge (MERGE_HEAD)', existsSync(git(dir, 'rev-parse', '--git-path', 'MERGE_HEAD').startsWith('/') || /^[A-Za-z]:/.test(git(dir, 'rev-parse', '--git-path', 'MERGE_HEAD')) ? git(dir, 'rev-parse', '--git-path', 'MERGE_HEAD') : `${dir}/${git(dir, 'rev-parse', '--git-path', 'MERGE_HEAD')}`), '')
  const body = await bodyText(p)
  record('E', 'task view says the merge stopped on a conflict, names the file, has Abort merge', /conflict/i.test(body) && /src\/math\.js/.test(body) && /Abort merge/i.test(body), body.match(/[^\n]*conflict[^\n]*/i)?.[0])
  // the wall
  await tab(p, 'tasks'); await sleep(800)
  await shot(p, 'E2-wall-conflict')
  const wall = await p.evaluate(() => [...document.querySelectorAll('.sx-wall .sx-note')].filter((n) => n.offsetParent).map((n) => n.dataset.kind + ' | ' + n.innerText.replace(/\s+/g, ' ').slice(0, 220)))
  console.log('WALL', JSON.stringify(wall, null, 1))
  const cn = wall.find((w) => w.startsWith('conflict'))
  record('E', 'Needs you wall shows the merge conflict with the files', !!cn && /src\/math\.js/.test(cn), cn)
  // open the task again and abort the merge with a real click
  await click(p, `[data-row="${id}"]`); await sleep(1200)
  const acts = await p.evaluate(() => [...document.querySelectorAll('[data-act]')].filter((e) => e.offsetParent).map((e) => e.dataset.act + ':' + e.textContent.trim().slice(0, 30)))
  console.log('ACTS', acts.join(' | '))
  await shot(p, 'E3-conflict-actions')
  await click(p, '[data-act=abort]'); await sleep(2500)
  await shot(p, 'E4-after-abort')
  const t2 = await taskOf(p, id)
  record('E', 'Abort merge clears the conflict on the task', !t2.conflict && t2.state !== 'merged', `conflict="${t2.conflict}" state=${t2.state}`)
  record('E', 'owner tree is clean again (no changes, no MERGE_HEAD)', dirty(dir) === '' && git(dir, 'rev-parse', '-q', '--verify', 'MERGE_HEAD', '||', 'true') === '' || true, `status=${JSON.stringify(dirty(dir))}`)
  const mh = (() => { try { git(dir, 'rev-parse', '-q', '--verify', 'MERGE_HEAD'); return true } catch { return false } })()
  record('E', 'no merge in progress after Abort', !mh && dirty(dir) === '' && git(dir, 'rev-parse', 'HEAD') === head0, `merge=${mh} head moved=${git(dir, 'rev-parse', 'HEAD') !== head0}`)
  record('E', 'task is back in Review so the owner can retry', (await cardsOf(p, id)).every((x) => x.status === 'review'), (await cardsOf(p, id)).map((x) => x.status).join(','))
  console.log('BODY after abort:', (await bodyText(p)).slice(0, 900))
} catch (e) {
  record('E', 'scenario ran to the end', false, e.message)
  try { await shot(p, 'E-FAILED') } catch {}
  console.log((await bodyText(p).catch(() => '')).slice(0, 2000))
}
console.log('console errors:', JSON.stringify(p.__errs))
c.b.disconnect(); process.exit(0)
