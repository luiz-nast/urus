// Screenshots of every Sessions screen (Andar, Sala, Mesa, Review, Lapidar, Studio, Memory, Ask, the balcão, first run) in dark and light, 1440x900.
//   node scripts/shoot-sessions.mjs [--out .shots/sessions] [--only a,b] [--theme dark|light|both] [--no-build] [--port 9340]
// It launches the REAL built app (scripts/lib/urus-app.mjs), seeds the "Atlas API" project as a real git repo with one commit,
// a v2 .urus/board.json (12 tasks, the demo states of docs/design/sessions/team-c/NOTES.md) and a CLAUDE.md with a
// "## Learned in Urus" section. recipe-box (no commit, no board) is the first-run project; the pixel-garden folder is seeded as the Andar demo and shows as "recipe-box" (Home lists two projects named recipe-box).
//
// URUS_DEMO=1 (test only, see src/main/board/demo.ts): a running worker and a waiting permission are live state and cannot come
// from board.json (startup recovery turns running cards into failed ones). The script writes .urus/demo-live.json next to the
// board and main lays it over the snapshot it sends. No worker starts and no Claude session is launched: nothing here submits a task.
//
// Routing uses the harness hook window event "urus:sessions" ({ tab, task }); everything else is driven with the real keyboard.
// Selectors the screens must keep: .an-room[data-task="T-n"] (a room of the Andar), #bal-tx (the balcão),
// [data-panel="sendback"] (send back panel), .sx-screen[data-screen] (set by the shell).
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { deflateSync } from 'node:zlib'
import { launch, VIEWPORT } from './lib/urus-app.mjs'

const args = process.argv.slice(2)
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d }
const out = resolve(opt('out', join('.shots', 'sessions')))
const only = opt('only', '') ? opt('only', '').split(',') : null
const themeArg = opt('theme', 'both')
const themes = themeArg === 'both' ? ['dark', 'light'] : [themeArg]
const port = Number(opt('port', '9340'))
let build = !args.includes('--no-build')
mkdirSync(out, { recursive: true })
process.env.URUS_DEMO = '1' // inherited by the app launch() starts

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const rows = []
const errors = new WeakMap()
const watch = (page) => {
  if (errors.has(page)) return
  errors.set(page, [])
  page.on('console', (m) => { if (m.type() === 'error') errors.get(page).push(m.text().slice(0, 160)) })
  page.on('pageerror', (e) => errors.get(page).push(String(e.message).slice(0, 160)))
}

// ---- input helpers ----
const press = (page, k) => page.keyboard.press(k)
const type = (page, text) => page.keyboard.type(text, { delay: 6 })
const settle = (page, ms = 250) => page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
const waitFor = (page, sel, timeout = 8000) => page.waitForSelector(sel, { visible: true, timeout })
async function click(page, sel, text) {
  const h = await page.waitForFunction((s, t) => {
    const el = [...document.querySelectorAll(s)].find((e) => e.offsetParent !== null && (!t || e.textContent.trim().includes(t)))
    if (!el) return null
    el.scrollIntoView({ block: 'nearest' })
    return el
  }, { timeout: 8000 }, sel, text)
  const box = await h.asElement().boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}
async function setTheme(page, t) { const cur = await page.evaluate(() => document.documentElement.dataset.theme); if (cur !== t) await click(page, '#themebtn'); await settle(page, 150) }
const blur = (page) => page.evaluate(() => document.activeElement?.blur())
// the harness hook: route without depending on a screen's own markup
const go = async (page, detail, key) => {
  await page.evaluate((d) => window.dispatchEvent(new CustomEvent('urus:sessions', { detail: d })), detail)
  await waitFor(page, `.sx-screen[data-screen="${key}"]`)
  await settle(page, 350)
  await blur(page)
}

async function shot(page, name, theme, shows, height = VIEWPORT.height) { // height: a taller print when the floor has a third row
  await settle(page, 200)
  await page.setViewport({ ...VIEWPORT, height })
  const file = `${name}-${theme}.png`
  await page.screenshot({ path: join(out, file) })
  const errs = [...new Set(errors.get(page) ?? [])]
  errors.set(page, [])
  rows.push(`- ${file}: ${shows}. Console errors: ${errs.length ? errs.join(' | ') : 'none'}`)
  console.log('shot', file)
}

// ---- seed: Atlas API ----
const MIN = 60_000
const DAY = 86_400_000
const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=Urus Demo', '-c', 'user.email=demo@urus.invalid', ...a], { cwd, stdio: 'ignore', windowsHide: true })

function seedAtlas(projectsRoot) {
  const dir = join(projectsRoot, 'atlas-api')
  const now = Date.now()
  const at = (min) => now - min * MIN
  const wt = (id) => join(projectsRoot, '.urus', 'worktrees', 'atlas-api', id)
  const chk = (command, ok, output = '') => ({ command, output, ok, at: at(5) })
  const TS = 'npm run typecheck'
  const T = 'npm test'

  const task = (n, title, o = {}) => ({
    id: `T-${n}`, title, brief: o.brief ?? title, mode: o.mode ?? 'plan', state: o.state ?? 'open', sessionId: o.sessionId ?? '',
    branch: o.wt ? `urus/T-${n}` : '', worktree: o.wt ? wt(`T-${n}`) : '', base: o.wt ? 'main' : '', summary: o.summary ?? '', risks: o.risks ?? [], learned: o.learned ?? [],
    conflict: o.conflict ?? '', conflictFiles: o.conflictFiles ?? [], ask: o.ask ?? null, asked: o.asked ?? 0, deep: o.deep ?? false, assumptions: o.assumptions ?? [], created: o.created ?? at(60), updated: o.updated ?? at(10), accepted: o.accepted ?? 0,
  })
  let cn = 0
  const card = (taskN, title, status, o = {}) => {
    const id = `C-${++cn}`
    const created = o.created ?? at(50)
    return {
      id, title, goal: o.goal ?? title, acceptance: o.acceptance ?? [], status, agent: o.agent ?? 'builder', model: '', dependsOn: o.dependsOn ?? [], files: o.files ?? [],
      evidence: o.evidence ?? [], costUsd: o.cost ?? 0, createdBy: 'orchestrator', taskId: `T-${taskN}`, check: o.check === undefined ? null : o.check, sendBacks: o.sendBacks ?? [],
      proposed: o.proposed ?? false, now: o.now ?? '', reason: o.reason ?? '', summary: o.summary ?? '', changed: o.changed ?? '', why: o.why ?? '', findings: o.findings ?? [], notes: o.notes ?? [],
      sendBack: '', diff: o.diff ?? '', started: 0, history: o.history ?? [{ at: created, status: 'inbox', note: 'Proposed by the brain' }], created, updated: o.updated ?? created,
    }
  }
  const tasks = []
  const cards = []
  const add = (t, cs) => { tasks.push(t); cards.push(...cs) }
  const demo = { cards: {}, asks: [], running: null, reviewing: [], worktrees: [], brain: 'T-15' }

  // T-15 plan waits (oldest need, 11 min), step 3 has no check
  add(task(15, 'Add cursor pagination to the orders list', { state: 'shaping', created: at(30), updated: at(11), summary: 'Orders come back in pages of 50 with an opaque cursor, so the list stays fast when a customer has thousands of orders. Old clients keep working: without a cursor the first page is returned.', risks: ['Clients that count on the full list will only see the first page.', 'The cursor must not expose row ids.'], assumptions: ['Page size stays at 50; you did not pick one.'] }), [
    card(15, 'Add the cursor to the orders query', 'inbox', { proposed: true, created: at(11), check: chk(T, null), goal: 'Return a page of orders and the cursor of the next page.' }),
    card(15, 'Return nextCursor from GET /orders', 'inbox', { proposed: true, created: at(11), check: chk('node scripts/check-cursor.mjs --strict', null) }), // not in package.json: the plan marks it as a new command
    card(15, 'Document the cursor in the API notes', 'inbox', { proposed: true, created: at(11) }),
  ])
  // T-12 review with a medium finding; step 3 has no check
  const f12 = [{ file: 'src/auth/session.ts', line: 41, summary: 'The store is read before it is connected on cold start, so the first request can get a 500.', severity: 'medium' }]
  add(task(12, 'Keep sessions in the store, not in memory', { wt: true, created: at(150), updated: at(8), summary: 'Sessions move from a Map in the server process to the shared store, so a restart no longer signs everyone out.', risks: ['A store outage now blocks sign-in.'] }), [
    card(12, 'Add a session store interface', 'done', { check: chk(T, true), cost: 0.31, files: ['src/auth/store.ts'], changed: '- Criei a interface `SessionStore` em `src/auth/store.ts`.\n- Sem mudar quem chama.' }),
    card(12, 'Write sessions to the store', 'done', { check: chk(T, true), cost: 0.42, files: ['src/auth/session.ts'], changed: '- A sessão agora é gravada no store, não no `Map`.\n- Expira junto com o cookie.' }),
    card(12, 'Read sessions from the store on every request', 'review', {
      cost: 0.39, files: ['src/auth/session.ts', 'src/server.ts', 'tests/session.test.ts'], findings: f12, now: '', updated: at(8),
      changed: '- Toda requisição lê a sessão do store.\n- O `Map` em memória saiu.', why: 'A restart used to sign everyone out, because sessions lived only in the process.',
      summary: '## What changed\nEvery request now reads its session from the store.\n## Why\nA restart used to sign everyone out.',
      diff: ' src/auth/session.ts    | 38 ++++++++++++++-----\n src/server.ts          |  6 ++--\n tests/session.test.ts  | 22 +++++++++++\n 3 files changed, 52 insertions(+), 14 deletions(-)',
      evidence: [{ command: 'npm test -- session', output: 'Tests: 9 passed', ok: true, at: at(9) }], notes: ['Reviewer: the changes match the plan.'],
    }),
  ])
  demo.worktrees.push('T-12')
  tasks.find((x) => x.id === 'T-12').preview = { command: 'npm run dev', url: 'http://localhost:3000/', ok: false } // A9: no photo yet; the Review offers the same button as the Sala
  // T-16 permission (builder 2): needs the owner for a command
  const c16 = [
    card(16, 'List the routes that only v0 uses', 'done', { check: chk(T, true), cost: 0.07 }),
    card(16, 'Delete the v0 routes', 'ready', { check: chk(T, null), cost: 0.15 }),
    card(16, 'Remove the v0 docs', 'ready', {}),
  ]
  add(task(16, 'Remove the old v0 routes', { wt: true, created: at(40), updated: at(6) }), c16)
  demo.cards[c16[1].id] = { status: 'needs', now: 'Wants to run git rm -r src/routes/v0', started: at(6), costUsd: 0.15, reason: '' }
  demo.asks.push({ id: 'ask1', sessionId: `card:${c16[1].id}`, cardId: c16[1].id, tool: 'Bash', title: 'Wants to run a command', detail: 'git rm -r src/routes/v0', at: at(6) })
  demo.worktrees.push('T-16')
  // T-17 the brain asks an interview question
  add(task(17, 'Draft the API changelog', { mode: 'interview', state: 'shaping', created: at(20), updated: at(4), asked: 2, summary: '1. Collect the merged API changes since the last release, checked by a test on the list.\n2. Write CHANGELOG.md in Keep a Changelog format, checked by a lint on the file.', ask: { text: 'Who reads the changelog first?', options: ['Developers who call the API', 'Our support team', 'Customers, in plain words', 'Something else'], n: 2, pick: 0 } }), [])
  // T-11 check failed after two rounds (step 2)
  add(task(11, 'Retry failed webhook deliveries', { wt: true, created: at(90), updated: at(3), summary: 'Failed webhook deliveries are retried with a growing delay, and the last failure is kept for the dashboard.' }), [
    card(11, 'Add a delivery attempts table', 'done', { check: chk(T, true), cost: 0.22 }),
    card(11, 'Retry with exponential backoff', 'review', {
      check: chk(T, false, 'FAIL tests/retry.test.ts\n  x retries three times with growing delay\n  x gives up after the last attempt\nTests: 2 failed, 7 passed'), cost: 0.52, files: ['src/webhooks/retry.ts', 'tests/retry.test.ts'], updated: at(3),
      evidence: [chk(T, false, 'FAIL tests/retry.test.ts\n  x retries three times\n  x grows the delay\n  x gives up after the last attempt\n  x keeps the last failure\nTests: 4 failed, 5 passed'), chk(T, false, 'FAIL tests/retry.test.ts\n  x grows the delay\n  x gives up after the last attempt\n  x keeps the last failure\nTests: 3 failed, 6 passed'), chk(T, false, 'FAIL tests/retry.test.ts\n  x retries three times with growing delay\n  x gives up after the last attempt\nTests: 2 failed, 7 passed')],
      notes: ['The builder tried three times and stopped.'], summary: '## What changed\nAdded the retry loop.\n## Why\nDeliveries failed once and were lost.', changed: 'Added the retry loop.', why: 'Deliveries failed once and were lost.',
      diff: ' src/webhooks/retry.ts | 41 +++++++++++++++\n 1 file changed, 41 insertions(+)',
    }),
    card(11, 'Show the last failure on the dashboard', 'ready', { check: chk(TS, null) }),
    card(11, 'Add retry settings to the docs', 'ready', {}),
  ])
  demo.worktrees.push('T-11')
  // T-9 merge conflict
  add(task(9, 'Add a request id to every log line', { wt: true, created: at(200), updated: at(26), conflict: 'The merge into main stopped on a conflict in src/log/index.ts, src/log/format.ts. Resolve it in your editor and commit, or abort the merge.', conflictFiles: ['src/log/index.ts', 'src/log/format.ts'] }), [
    card(9, 'Create the request id in the middleware', 'done', { check: chk(T, true), cost: 0.3 }),
    card(9, 'Put the id in the log context', 'done', { check: chk(T, true), cost: 0.28 }),
    card(9, 'Print it on every line', 'done', { check: chk(TS, true), cost: 0.3 }),
  ])
  demo.worktrees.push('T-9')
  // T-14 running, check running (step 2 of 4)
  const c14 = [
    card(14, 'Add the refresh_token column', 'done', { check: chk(TS, true, ''), cost: 0.14, files: ['db/migrations/014_refresh.sql'] }),
    card(14, 'Issue a refresh token on login', 'ready', { check: chk(TS, null), cost: 0.12 }),
    card(14, 'Accept it on /auth/refresh', 'ready', { check: chk(T, null) }),
    card(14, 'Document the endpoint', 'ready', {}),
  ]
  add(task(14, 'Add refresh tokens to the session store', { wt: true, created: at(70), updated: at(2), summary: 'Mobile clients stay signed in with a refresh token that lasts 30 days.' }), c14)
  demo.cards[c14[1].id] = { status: 'doing', now: 'Running check: npm run typecheck', started: at(2), costUsd: 0.12, reason: '' }
  demo.running = c14[1].id
  demo.worktrees.push('T-14')
  // T-7 review, the reviewer reads the diff
  add(task(7, 'Cache currency rates for an hour', { wt: true, created: at(120), updated: at(1) }), [
    card(7, 'Add a one hour cache', 'done', { check: chk(T, true), cost: 0.46 }),
    card(7, 'Use it in the invoice totals', 'review', { check: chk(T, true), cost: 0.51, files: ['src/billing/rates.ts'], changed: 'Totals read the cached rate.', why: 'Every invoice hit the rates service.', diff: ' src/billing/rates.ts | 24 +++++++\n 1 file changed, 24 insertions(+)' }),
  ])
  demo.reviewing.push('T-7')
  demo.worktrees.push('T-7')
  // T-13 ready, T-18 shaping (queued)
  add(task(13, 'Rename the session cookie to urus_sid', { created: at(60), updated: at(9) }), [card(13, 'Rename the cookie', 'ready', {}), card(13, 'Accept the old name for a week', 'ready', {})])
  add(task(18, 'Add rate limits to the public API', { state: 'shaping', sessionId: 'brain-18', assumptions: ['Limite por chave de API, não por IP.'], created: at(15), updated: at(10) }), [])
  // T-19 Export receipts: the reviewer left one grave finding open: the need 'finding' (Resolver)
  const c19 = card(19, 'Export to PDF', 'review', { diff: ' src/export/pdf.ts | 18 ++++++++\n 1 file changed, 18 insertions(+)\n', findings: [{ file: 'src/export/pdf.ts', line: 12, summary: 'The file name comes from the receipt unsanitized.', severity: 'high' }] })
  add(task(19, 'Export receipts to PDF', { wt: true, created: at(20), updated: at(6) }), [c19])
  // P2a, the problem card of the Sala: T-20 hit the time limit, T-21 failed for lack of a first commit (an old message), T-22 has two problems at once
  add(task(20, 'Fix the date timezone in invoices', { wt: true, created: at(80), updated: at(12) }), [
    card(20, 'Read the timezone from the account', 'done', { check: chk(T, true), cost: 0.12 }),
    card(20, 'Format invoice dates in that timezone', 'failed', { check: chk(T, null), cost: 0.61, reason: 'Tempo limite: 20 min sem verde.', updated: at(12) }),
    card(20, 'Show the timezone in the PDF footer', 'ready', {}),
  ])
  demo.worktrees.push('T-20')
  add(task(21, 'Export the monthly report', { created: at(35), updated: at(7) }), [
    card(21, 'Write the report to a CSV file', 'failed', { check: chk(T, null), reason: 'This project has no git commit yet. Make a first commit and try again.', updated: at(7) }),
    card(21, 'Add a Download button', 'ready', {}),
  ])
  add(task(22, 'Import contacts from a CSV', { wt: true, created: at(95), updated: at(9) }), [
    card(22, 'Parse the CSV rows', 'failed', { check: chk(T, null), cost: 0.33, reason: 'Tempo limite: 20 min sem verde.', updated: at(9) }),
    card(22, 'Skip rows with no e-mail', 'review', { check: chk(T, false, 'FAIL tests/import.test.ts\n  x skips a row with no e-mail\nTests: 1 failed, 6 passed'), cost: 0.27, files: ['src/contacts/import.ts'], updated: at(11), diff: ' src/contacts/import.ts | 22 ++++++++++\n 1 file changed, 22 insertions(+)', changed: 'Rows without an e-mail are skipped.', why: 'They broke the import.' }),
  ])
  demo.worktrees.push('T-22')
  // A8: the git copy could not be made; the card says it in pt-BR and offers Tentar de novo, the raw text stays on the Mesa
  add(task(30, 'Add a changelog page', { created: at(25), updated: at(4) }), [
    card(30, 'Render the changelog', 'failed', { check: chk(T, null), reason: 'git worktree failed: fatal: invalid reference: main', updated: at(4) }),
  ])
  // T-8 merged with a learned line, T-10 parked
  add(task(8, 'Add a health check route', { state: 'merged', created: at(DAY / MIN * 2), updated: at(300), accepted: at(300), learned: ['Run npm run typecheck before you say a step is done.'] }), [
    card(8, 'Add GET /health', 'done', { check: chk(T, true), cost: 0.18, files: ['src/routes/health.ts'] }),
  ])
  add(task(10, 'Rotate the signing key', { state: 'parked', created: at(DAY / MIN * 3), updated: at(DAY / MIN) }), [card(10, 'Read the key from the environment', 'ready', {})])
  tasks.sort((a, b) => Number(a.id.slice(2)) - Number(b.id.slice(2)))

  const board = {
    v: 2, next: cn + 1, nextTask: 23, nextSuggestion: 3, tasks, cards, molds: [],
    suggestions: [
      { id: 'S-1', taskId: 'T-12', cardId: cards.find((c) => c.title.startsWith('Read sessions'))?.id ?? 'C-1', line: 'Connect the store before the first request is served.', at: at(7) },
      { id: 'S-2', taskId: 'T-11', cardId: cards.find((c) => c.title.startsWith('Retry with'))?.id ?? 'C-1', line: 'Run npm run typecheck before you say a step is done.', at: at(3) },
    ],
  }
  const put = (rel, text) => { mkdirSync(join(dir, ...rel.split('/').slice(0, -1)), { recursive: true }); writeFileSync(join(dir, ...rel.split('/')), text) }
  put('.urus/board.json', JSON.stringify(board, null, 2) + '\n')
  put('.urus/demo-live.json', JSON.stringify(demo, null, 2) + '\n')
  put('.gitignore', '.urus/\nnode_modules/\n')
  put('package.json', JSON.stringify({ name: 'atlas-api', private: true, scripts: { test: 'node --test', typecheck: 'tsc --noEmit' } }, null, 2) + '\n') // the checks Urus detects: npm test and npm run typecheck
  put('CLAUDE.md', `# Atlas API

## What this is
The orders and sessions API for Atlas. Fastify, Postgres, zod.

## Rules
- Routes stay thin: parse with zod, call a service, return.
- Money is integer cents, never floats.
- Tests live next to the code they cover.

## Learned in Urus

- Run npm run typecheck before you say a step is done.
- Never log a session id in full.
- Keep migrations small and reversible.
`)
  // project settings: two parallel tasks, a reviewer for risky work, edits allowed in the task's own copy
  const pj = join(dir, '.urus', 'project.json')
  const j = JSON.parse(readFileSync(pj, 'utf8'))
  writeFileSync(pj, JSON.stringify({ ...j, parallelTasks: 2, reviewer: 'risky', autonomy: 'edits' }, null, 2))
  // a real repo with one commit
  git(dir, 'init', '-q', '-b', 'main')
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', 'Initial commit')
}


// A flat-colour PNG of rectangles [x, y, w, h, '#rrggbb']: a stand-in for the photo of a screen, so no real browser is needed.
function png(w, h, rects) {
  const px = Buffer.alloc(w * h * 3)
  const paint = (x0, y0, rw, rh, hex) => { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); for (let y = y0; y < Math.min(h, y0 + rh); y++) for (let x = x0; x < Math.min(w, x0 + rw); x++) px.set(c, (y * w + x) * 3) }
  for (const r of rects) paint(...r)
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) px.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3)
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]); const o = Buffer.alloc(4); o.writeUInt32BE(crc(b)); const l = Buffer.alloc(4); l.writeUInt32BE(d.length); return Buffer.concat([l, b, o]) }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

// ---- seed: recipe-box, the demo floor of docs/design/escritorio/brief.md (five rooms, three closed today) ----
// It lives in the folder "pixel-garden" (never opened, so it has no state of its own) and only the name in its project.json becomes "recipe-box" (the folder stays).
function seedRecipe(projectsRoot) {
  const dir = join(projectsRoot, 'pixel-garden')
  const now = Date.now()
  const at = (min) => now - min * MIN
  const wt = (id) => join(projectsRoot, '.urus', 'worktrees', 'pixel-garden', id)
  const chk = (ok) => ({ command: 'npm test', output: '', ok, at: at(5) })
  const task = (n, title, o = {}) => ({
    id: `T-${n}`, title, brief: title, mode: o.mode ?? 'plan', state: o.state ?? 'open', sessionId: '', branch: o.wt ? `urus/T-${n}` : '', worktree: o.wt ? wt(`T-${n}`) : '', base: o.wt ? 'main' : '',
    summary: o.summary ?? '', risks: [], learned: [], conflict: '', conflictFiles: [], ask: o.ask ?? null, asked: o.asked ?? 0, deep: false, assumptions: [], created: o.created ?? at(120), updated: o.updated ?? at(10), accepted: o.accepted ?? 0, lenses: o.lenses ?? [], polish: o.polish ?? null,
  })
  let cn = 0
  const card = (taskN, title, status, o = {}) => {
    const id = `C-${++cn}`
    return {
      id, title, goal: title, acceptance: [], status, agent: 'builder', model: '', dependsOn: [], files: [], evidence: [], costUsd: o.cost ?? 0.1, createdBy: 'orchestrator', taskId: `T-${taskN}`,
      check: o.check === undefined ? chk(status === 'done' || status === 'review' ? true : null) : o.check, sendBacks: [], proposed: o.proposed ?? false, now: o.now ?? '', reason: '', summary: '', changed: '', why: '', findings: [], notes: [],
      sendBack: '', diff: o.diff ?? '', started: 0, history: o.history ?? [{ at: at(60), status: 'inbox', note: 'Proposed by the brain' }], cheap: o.cheap === true, created: at(60), updated: at(10),
    }
  }
  const tasks = []
  const cards = []
  const demo = { cards: {}, asks: [], running: null, reviewing: [], worktrees: [], brain: 'T-22' }
  const add = (t, cs) => { tasks.push(t); cards.push(...cs); if (t.worktree) demo.worktrees.push(t.id) }
  const doing = (c, now) => { demo.cards[c.id] = { status: 'doing', now, started: at(2), costUsd: 0.12, reason: '' } }
  // T-21 Busca por ingrediente: slice 2 of 3 running
  const c21 = [card(21, 'Buscar por um ingrediente', 'done', { history: [{ at: at(50), status: 'inbox', note: 'Proposed by the brain' }, { at: at(49), status: 'inbox', note: 'Fatia 1: Buscar por um ingrediente.', from: 'brain', to: 'builder' }, { at: at(30), status: 'review', note: 'Terminei: o campo de busca filtra a lista pelo ingrediente.', from: 'builder', to: 'reviewer' }, { at: at(28), status: 'review', note: 'Li a diff. Nada a apontar.', from: 'reviewer', to: 'builder' }, { at: at(27), status: 'done', note: 'Accepted' }] }), card(21, 'Buscar com 2 ingredientes', 'ready', { history: [{ at: at(50), status: 'inbox', note: 'Proposed by the brain' }, { at: at(3), status: 'doing', note: 'Worker started' }, { at: at(3), status: 'doing', note: 'Fatia 2: Buscar com 2 ingredientes. Os chips combinam em E.', from: 'brain', to: 'builder' }], diff: ' src/search/Chips.tsx     | 27 ++++++++++++++++++++++++---\n src/search/useSearch.ts  | 47 ++++++++++++++++++++++++++++++++++-------\n src/search/search.test.ts | 18 ++++++++++++++++\n 3 files changed, 82 insertions(+), 10 deletions(-)' }), card(21, 'Mostrar sugestão se a lista vier vazia', 'ready', { check: null })]
  add(task(21, 'Busca por ingrediente', { wt: true, updated: at(1), lenses: ['design'] }), c21)
  // the photos of slice 1: "antes" on the base, "depois" with the search field
  const shotDir = join(wt('T-21'), '.urus', 'shots')
  mkdirSync(shotDir, { recursive: true })
  const page = [[0, 0, 640, 400, '#f4efe6'], [0, 0, 640, 44, '#2a2443'], [24, 14, 120, 16, '#f4efe6']]
  writeFileSync(join(shotDir, 'before.png'), png(640, 400, [...page, [24, 70, 592, 90, '#ffffff'], [24, 176, 592, 90, '#ffffff'], [24, 282, 592, 90, '#ffffff']]))
  writeFileSync(join(shotDir, `${c21[0].id}-after.png`), png(640, 400, [...page, [24, 64, 592, 40, '#ffffff'], [32, 76, 220, 16, '#8d6a48'], [24, 120, 592, 70, '#ffffff'], [24, 204, 592, 70, '#ffffff'], [24, 288, 592, 70, '#e6dccb']]))
  c21[0].shots = { before: 'before.png', after: `${c21[0].id}-after.png`, at: at(30) }
  doing(c21[1], 'O dev escreve a busca com 2 ingredientes.')
  demo.running = c21[1].id
  // T-22 Login com Google: the brain asks question 2 of 3
  // no cards on purpose: proposed cards would turn the question into a plan (Aprovar); the room says "o plano ainda não saiu", not the print's "0 de 3"
  add(task(22, 'Login com Google', { mode: 'interview', state: 'shaping', updated: at(4), asked: 2, summary: '1. Botão Entrar com Google.\n2. Guardar a sessão.\n3. Sair.', ask: { text: 'Quem pode entrar?', options: ['Qualquer conta Google', 'Só e-mails convidados', 'Outra coisa'], n: 2, pick: 0 } }), [])
  // T-19 Modo escuro: all three slices in review, a reviewer with no finding: ready to see
  // the Review (B9) reads it: photos before (light) and after (dark), the three cards, the reviewer who read the diff and found nothing
  const c19 = [card(19, 'Trocar as cores do tema', 'review'), card(19, 'Guardar a escolha', 'review'), card(19, 'Aplicar no card da receita', 'review', { diff: ' src/theme.css        | 24 ++++++++++++++++++++++++\n src/theme.ts         | 12 ++++++++++++\n src/App.tsx          |  9 +++++++++\n src/Moon.tsx         | 31 +++++++++++++++++++++++++++++++\n src/recipes/Card.css |  8 ++++----\n src/theme.test.ts    | 18 ++++++++++++++++++\n 6 files changed, 98 insertions(+), 4 deletions(-)', history: [{ at: at(60), status: 'inbox', note: 'Proposed by the brain' }, { at: at(20), status: 'review', note: 'Terminei: o botão de lua troca o tema.', from: 'builder', to: 'you' }, { at: at(18), status: 'review', note: 'Li a diff. Nada a apontar.', from: 'reviewer', to: 'builder' }] })]
  c19[0].changed = '- As cores do tema viraram variáveis em `src/theme.css`.\n- Sem mudar o visual claro.'
  c19[1].changed = '- A escolha fica salva em `localStorage`.'
  c19[2].changed = '- Um botão de lua troca o app entre claro e escuro, em todas as telas.'
  c19[2].why = 'Você pediu pra ler receitas à noite sem cegar na cozinha.'
  c19[2].evidence = [{ command: 'npm test', output: 'Tests: 48 passed, 48 total', ok: true, at: at(19) }]
  const t19 = task(19, 'Modo escuro', { wt: true, updated: at(8) })
  t19.assumptions = ['Segue o tema do Windows na primeira vez. A escolha fica salva.']
  t19.tests = { 'npm test': 48 }
  const dk = join(wt('T-19'), '.urus', 'shots')
  mkdirSync(dk, { recursive: true })
  const grid = (bg, card, ink) => [[0, 0, 640, 400, bg], [0, 0, 640, 44, card], [24, 14, 120, 16, ink], ...[0, 1, 2].flatMap((r) => [0, 1, 2].map((k) => [24 + k * 200, 70 + r * 108, 184, 96, card]))]
  writeFileSync(join(dk, 'before.png'), png(640, 400, grid('#fffaf4', '#f1e7d8', '#2a2443')))
  writeFileSync(join(dk, `${c19[2].id}-after.png`), png(640, 400, grid('#1d1a1a', '#332d2a', '#f4efe6')))
  c19[2].shots = { before: 'before.png', after: `${c19[2].id}-after.png`, at: at(10) }
  add(t19, c19)
  // T-17 Lista de compras: Lapidar, round 2 of 3. Round 1 made the Limpar button (photo), round 2 has the three points of the lens Luiz: one being done, two waiting
  const c17 = [card(17, 'Adicionar item na lista', 'done'), card(17, 'Mostrar o botão Limpar', 'done'), card(17, 'Botão Limpar no celular', 'ready'), card(17, 'Agrupar por corredor', 'ready'), card(17, 'Desfazer ao riscar item', 'ready')]
  c17[1].changed = 'Entrou o botão Limpar e 2 itens riscados.'
  const ld = join(wt('T-17'), '.urus', 'shots')
  mkdirSync(ld, { recursive: true })
  const list = (clear) => png(640, 400, [[0, 0, 640, 400, '#fffaf4'], [0, 0, 640, 44, '#f1e7d8'], [24, 14, 120, 16, '#2a2443'], [140, 60, 360, 320, '#ffffff'], ...[0, 1, 2, 3, 4, 5].map((r) => [156, 110 + r * 40, 328, 24, r > 3 && clear ? '#cfe8d8' : '#f1e7d8']), ...(clear ? [[400, 72, 84, 26, '#d8442c']] : [])])
  writeFileSync(join(ld, `${c17[1].id}-after.png`), list(true))
  c17[1].shots = { before: '', after: `${c17[1].id}-after.png`, at: at(20) }
  writeFileSync(join(ld, `${c17[0].id}-after.png`), list(false)) // the plan's last photo: the app as the first lens sees it
  c17[0].changed = 'Lista básica, sem botão de limpar.'
  c17[0].shots = { before: '', after: `${c17[0].id}-after.png`, at: at(40) }
  add(task(17, 'Lista de compras', { wt: true, updated: at(3), lenses: ['luiz'], polish: { round: 2, max: 3, stop: '', rounds: [{ points: ['a lista não deixa limpar os itens riscados'], cards: [c17[1].id] }, { points: ['o botão de limpar some no celular', 'a lista não agrupa por corredor', 'falta desfazer ao riscar item'], cards: [c17[2].id, c17[3].id, c17[4].id] }] } }), c17)
  doing(c17[2], 'O dev arruma o botão no celular.')
  // T-23 Corrigir acento no título: a quick task running its check; the brain wrote a command to start the app: the Sala asks the owner
  const c23 = [card(23, 'Corrigir o acento no título', 'ready')]
  add(task(23, 'Corrigir acento no título', { mode: 'quick', wt: true, updated: at(1) }), c23)
  add(task(24, 'Faxina da noite', { mode: 'quick', updated: at(5) }), ['Traduzir mensagens de erro', 'Ordenar tags', 'Remover console.log'].map((t) => card(24, t, 'ready', { cheap: true }))) // other Rápido requests: they are "Na fila da noite" of T-23
  tasks.find((x) => x.id === 'T-23').preview = { command: 'npm run dev', url: 'http://localhost:5173/', ok: false }
  doing(c23[0], 'Running check: npm test')
  // closed today: they became doors
  add(task(14, 'Favoritar receita', { state: 'merged', accepted: at(30) }), [card(14, 'Botão de favoritar', 'done')])
  add(task(15, 'Foto da receita', { state: 'merged', accepted: at(90) }), [card(15, 'Subir a foto', 'done')])
  add(task(16, 'Tempo de preparo no card', { state: 'merged', accepted: at(150) }), [card(16, 'Mostrar o tempo', 'done')])
  // the Vitrine (B10): the three rooms closed earlier keep their entry and two photos each, under .urus/vitrine; T-19 gets its own, used only by the vitrine-aceito scene
  const vd = join(dir, '.urus', 'vitrine')
  mkdirSync(vd, { recursive: true })
  const scr = (dark, extra = []) => { const [bg, bar, ink, card] = dark ? ['#1d1a1a', '#332d2a', '#f4efe6', '#332d2a'] : ['#fffaf4', '#f1e7d8', '#2a2443', '#f6e1d3']; return png(640, 400, [[0, 0, 640, 400, bg], [0, 0, 640, 44, bar], [24, 14, 120, 16, ink], ...[70, 176, 282].map((y) => [24, y, 592, 90, card]), ...extra]) }
  const vit = (n, days, area, line, ticks, extra, dark = false) => {
    writeFileSync(join(vd, `T-${n}-before.png`), scr(false))
    writeFileSync(join(vd, `T-${n}-after.png`), scr(dark, extra))
    tasks.find((x) => x.id === `T-${n}`).showcase = { line, area, at: now - days * DAY, lines: ticks, before: `T-${n}-before.png`, after: `T-${n}-after.png` }
  }
  vit(14, 2, 'Receitas', 'favoritar uma receita com um toque no coração', ['o coração marca a receita', 'a receita aparece em Favoritas', 'a marca continua depois de fechar'], [[580, 76, 24, 24, '#e04a3a']])
  vit(15, 5, 'Receitas', 'trocar a foto de cada receita', ['escolho uma foto do computador', 'a foto nova aparece no card', 'a foto antiga volta se eu desfizer'], [[40, 84, 120, 64, '#e04a3a']])
  vit(16, 8, 'Busca', 'ver o tempo de preparo em cada card', ['cada card mostra os minutos', 'receita sem tempo mostra um traço', 'o card não quebra em tela pequena'], [[40, 140, 60, 10, '#8d6a48'], [40, 246, 60, 10, '#8d6a48']])
  vit(19, 0, 'Visual', 'usar o recipe-box no escuro', ['troco pro escuro com um botão', 'a escolha fica salva', 'o texto continua legível'], [], true)
  const board = { v: 2, next: cn + 1, nextTask: 30, nextSuggestion: 1, tasks, cards, molds: [], suggestions: [] }
  const put = (rel, text) => { mkdirSync(join(dir, ...rel.split('/').slice(0, -1)), { recursive: true }); writeFileSync(join(dir, ...rel.split('/')), text) }
  put('.urus/board.json', JSON.stringify(board, null, 2) + '\n')
  put('.urus/demo-live.json', JSON.stringify(demo, null, 2) + '\n')
  put('.gitignore', '.urus/\n')
  put('CLAUDE.md', '# recipe-box\n\nUm app de receitas.\n')
  const pj = join(dir, '.urus', 'project.json')
  const j = JSON.parse(readFileSync(pj, 'utf8'))
  writeFileSync(pj, JSON.stringify({ ...j, name: 'recipe-box', parallelTasks: 3 }, null, 2))
  git(dir, 'init', '-q', '-b', 'main')
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', 'Initial commit')
}

// ---- screens ----
const S = []
const screen = (name, f) => S.push({ name, f })
async function atlas(app) {
  if (app.proj) return app.proj
  const p = app.home
  await click(p, '#nav-home'); await waitFor(p, '.hm-open[data-slug="atlas-api"]')
  await click(p, '.hm-open[data-slug="atlas-api"]')
  app.proj = await app.waitForProjectPage('atlas-api')
  watch(app.proj)
  await setTheme(app.proj, app.theme)
  await waitFor(app.proj, '.sx')
  await settle(app.proj, 600)
  return app.proj
}
async function recipe(app) {
  if (app.recipe) return app.recipe
  const p = app.home
  await click(p, '#nav-home'); await waitFor(p, '.hm-open[data-slug="pixel-garden"]')
  await click(p, '.hm-open[data-slug="pixel-garden"]')
  app.recipe = await app.waitForProjectPage('pixel-garden')
  watch(app.recipe)
  await setTheme(app.recipe, app.theme)
  await waitFor(app.recipe, '.sx')
  await settle(app.recipe, 600)
  return app.recipe
}
const tasksTab = async (p) => { await go(p, { tab: 'tasks', task: null }, 'tasks'); await settle(p, 200) }

screen('andar', async ({ app, theme }) => {
  const p = await recipe(app)
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await waitFor(p, '.an-room')
  await shot(p, 'andar', theme, 'Andar: the five rooms of the recipe-box demo and the Precisa de você panel')
})
screen('andar-achado', async ({ app, theme }) => {
  const p = await atlas(app)
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await waitFor(p, '.an-room')
  await p.evaluate(() => document.querySelector('.an-room[data-task="T-19"]')?.scrollIntoView({ block: 'center' })); await settle(p, 200)
  await shot(p, 'andar-achado', theme, 'Andar: a room with a grave reviewer finding, the reviewer seat carries the ! and the need is Resolver')
})
const roomScene = (name, proj, id, shows) => screen(name, async ({ app, theme }) => {
  const p = await proj(app)
  await go(p, { tab: 'tasks', task: id }, `room:${id}`)
  await waitFor(p, '.rm-desk')
  if (id === 'T-21') await waitFor(p, '.rm-tv img') // the photo is read after the room is drawn
  await shot(p, name, theme, shows)
})
roomScene('sala', recipe, 'T-21', 'Sala: Busca por ingrediente, slice 2 of 3 running, the board, the TV with the last photo, the mural, chef and dev desks only')
screen('sala-foto-pedido', async ({ app, theme }) => {
  const p = await recipe(app)
  await go(p, { tab: 'tasks', task: 'T-23' }, 'room:T-23')
  await waitFor(p, '.rm-pv')
  await shot(p, 'sala-foto-pedido', theme, 'Sala: the brain wrote a command to start the app; the room asks the owner before it runs')
})
roomScene('sala-login', atlas, 'T-18', 'Sala: a room whose brain is still reading the code (no slices yet)')
screen('sala-foco', async ({ app, theme }) => {
  const p = await atlas(app)
  await go(p, { tab: 'tasks', task: 'T-18' }, 'room:T-18')
  await press(p, 'l'); await settle(p, 200) // from the page body: lands on a desk, the focus ring shows
  await shot(p, 'sala-foco', theme, 'Sala: keyboard focus on a desk (l from the page body)')
})
const mesaScene = (name, proj, id, agent, shows) => screen(name, async ({ app, theme }) => {
  const p = await proj(app)
  await go(p, { tab: 'tasks', task: id, agent }, `mesa:${id}:${agent}`)
  await waitFor(p, '.ms-stage')
  await shot(p, name, theme, shows)
})
mesaScene('mesa', recipe, 'T-21', 'builder', 'Mesa: the builder of Busca por ingrediente, what it does now, E agora?, files, log, Mandar recado')
mesaScene('mesa-brain', atlas, 'T-18', 'brain', 'Mesa: the brain that still reads the code, no lines yet (ainda não); its turn is not running, so Mandar recado is enabled, apricot')
// V1: a brain that stopped (the weekly limit) is a need of the owner. The stop is live chat state, so the scene lays it over the snapshot
// through the demo file for the length of the scene and takes it away afterwards.
async function withStop(app, f) {
  const p = await atlas(app)
  const file = join(app.projectsRoot, 'atlas-api', '.urus', 'demo-live.json')
  const orig = readFileSync(file, 'utf8')
  const board = join(app.projectsRoot, 'atlas-api', '.urus', 'board.json')
  const push = () => { writeFileSync(board, readFileSync(board)); return p.evaluate(() => window.urus.boardAct('atlas-api', { a: 'previewOk', task: 'T-18', command: '' }).catch(() => {})).then(() => settle(p, 500)) } // the board file is touched, so a refused act makes main read it and push the snapshot
  try {
    writeFileSync(file, JSON.stringify({ ...JSON.parse(orig), stops: { 'T-18': 'Sua conta do Claude bateu no limite da semana. Volta qui., 04:00. A sala espera e continua sozinha quando der.' } }))
    await push()
    await f(p)
  } finally { writeFileSync(file, orig); await push() }
}
// A9: live state laid over the atlas snapshot for one scene (a photo being taken, a wide photo), then taken away
async function withLive(app, patch, f) {
  const p = await atlas(app)
  const dir = join(app.projectsRoot, 'atlas-api', '.urus')
  const file = join(dir, 'demo-live.json')
  const orig = readFileSync(file, 'utf8')
  const board = join(dir, 'board.json')
  const push = () => { writeFileSync(board, readFileSync(board)); return p.evaluate(() => window.urus.boardAct('atlas-api', { a: 'previewOk', task: 'T-18', command: '' }).catch(() => {})).then(() => settle(p, 500)) }
  try {
    writeFileSync(file, JSON.stringify(patch(JSON.parse(orig), JSON.parse(readFileSync(board, 'utf8')))))
    await push()
    await f(p)
  } finally { writeFileSync(file, orig); await push() }
}
screen('review-sem-foto', async ({ app, theme }) => {
  const p = await atlas(app)
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: 'T-12' }, 'review:T-12')
  await waitFor(p, '.rv-nop .rv-pv'); await settle(p, 300)
  check(await p.evaluate(() => document.querySelectorAll('.rv-ph').length === 0), 'review-sem-foto: no big empty boxes, one line with the button')
  await p.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop) e.scrollTop = 0 })); await settle(p, 150)
  await shot(p, 'review-sem-foto', theme, 'Review: no photo and the app command waits for the owner; one short line with the same button as the Sala instead of two empty boxes')
})
screen('review-tirando-foto', async ({ app, theme }) => withLive(app, (d) => ({ ...d, shooting: ['T-12'] }), async (p) => {
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: 'T-12' }, 'review:T-12')
  await waitFor(p, '.rv-ph.none'); await settle(p, 300)
  check(await p.evaluate(() => /Tirando a foto…/.test(document.querySelector('.rv-ph').textContent)), 'review-tirando-foto: the box says Tirando a foto…')
  await p.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop) e.scrollTop = 0 })); await settle(p, 150)
  await shot(p, 'review-tirando-foto', theme, 'Review: the photo is being taken; the boxes say Tirando a foto… and the photo drops in when it is ready')
}))
screen('review-foto-larga', async ({ app, theme }) => {
  const wtDir = join(app.projectsRoot, '.urus', 'worktrees', 'atlas-api', 'T-12', '.urus', 'shots')
  mkdirSync(wtDir, { recursive: true })
  const wide = (dark) => png(1280, 360, [[0, 0, 1280, 360, dark ? '#1d1a1a' : '#fffaf4'], [0, 0, 1280, 40, dark ? '#332d2a' : '#f1e7d8'], [24, 12, 120, 16, dark ? '#f4efe6' : '#2a2443'], ...[0, 1, 2, 3].map((k) => [24 + k * 310, 70, 290, 250, dark ? '#332d2a' : '#f6e1d3'])])
  writeFileSync(join(wtDir, 'wide-before.png'), wide(false)); writeFileSync(join(wtDir, 'wide-after.png'), wide(true))
  await withLive(app, (d, b) => ({ ...d, cards: { ...d.cards, [b.cards.filter((c) => c.taskId === 'T-12').at(-1).id]: { shots: { before: 'wide-before.png', after: 'wide-after.png', at: Date.now() } } } }), async (p) => {
    await go(p, { tab: 'tasks', task: null }, 'tasks')
    await go(p, { tab: 'tasks', task: 'T-12' }, 'review:T-12')
    await p.waitForFunction(() => document.querySelectorAll('.rv-ph img').length >= 2, { timeout: 8000 }); await settle(p, 300)
    check(await p.evaluate(() => { const i = document.querySelector('.rv-ph img'); const b = i.parentElement.getBoundingClientRect(); return Math.abs(b.height - i.getBoundingClientRect().height) < 2 && i.naturalWidth / i.naturalHeight > 3 }), 'review-foto-larga: the box takes the shape of the photo, no empty space under it')
    await p.evaluate(() => document.querySelectorAll('*').forEach((e) => { if (e.scrollTop) e.scrollTop = 0 })); await settle(p, 150)
    await shot(p, 'review-foto-larga', theme, 'Review: a wide photo (about 3.5 to 1); the box follows its shape with no empty space below')
  })
})
// A9: the owner's project.json already says how to start the app, so the room does not ask. The file is put back afterwards.
screen('sala-foto-sem-pedido', async ({ app, theme }) => {
  const p = await recipe(app)
  const pj = join(app.projectsRoot, 'pixel-garden', '.urus', 'project.json')
  const orig = readFileSync(pj, 'utf8')
  const board = join(app.projectsRoot, 'pixel-garden', '.urus', 'board.json')
  const push = async () => { writeFileSync(board, readFileSync(board)); await p.evaluate(() => window.urus.boardAct('pixel-garden', { a: 'previewOk', task: 'T-23', command: '' }).catch(() => {})); await settle(p, 500) } // the board file is touched, so a refused act still rebuilds and pushes the snapshot
  try {
    writeFileSync(pj, JSON.stringify({ ...JSON.parse(orig), preview: { command: 'npm run dev', url: 'http://localhost:5173/' } }, null, 2))
    await go(p, { tab: 'tasks', task: 'T-23' }, 'room:T-23')
    await push()
    await waitFor(p, '.rm-tv')
    check(await p.evaluate(() => !document.querySelector('.rm-pv')), 'sala-foto-sem-pedido: the project already has a preview, no button')
    await shot(p, 'sala-foto-sem-pedido', theme, 'Sala: the project already has a preview command in project.json, so the TV waits for the photo and asks nothing')
  } finally { writeFileSync(pj, orig); await push(); await go(p, { tab: 'tasks', task: null }, 'tasks') }
})
screen('task-merged', async ({ app, theme }) => {
  const p = await recipe(app)
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: 'T-14' }, 'room:T-14')
  await waitFor(p, '.rm-tv img'); await settle(p, 300)
  await shot(p, 'task-merged', theme, 'Sala of a merged room: the TV shows the last photo kept in the Vitrine, not "sem foto ainda"')
})
screen('sala-parada', async ({ app, theme }) => withStop(app, async (p) => {
  await go(p, { tab: 'tasks', task: 'T-18' }, 'room:T-18')
  await waitFor(p, '.rm-prob[data-k=stopped] [data-do=replan]')
  await settle(p, 300) // the room opens scrolled to the card
  check(await p.evaluate(() => { const g = document.querySelector('.rm-prob').getBoundingClientRect(); return g.bottom + 20 <= innerHeight && !!document.querySelector('[data-do=replan] kbd') }), 'sala-parada: the card fits above the status bar and the retry button shows its t hint')
  await shot(p, 'sala-parada', theme, 'Sala: the brain hit the weekly limit; plaque Precisa de você, Agora says when it is back, Tentar de novo (apricot, t)')
}))
screen('andar-parada', async ({ app, theme }) => withStop(app, async (p) => {
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await waitFor(p, '.an-need [data-nk=stopped]')
  check(await p.evaluate(() => { const r = document.querySelector('.an-room[data-task="T-18"]'); r?.scrollIntoView({ block: 'center' }); return r?.querySelector('.an-pill')?.textContent === 'Precisa de você' }), 'andar-parada: the plaque of the stopped room T-18 says Precisa de você')
  await settle(p, 200)
  await shot(p, 'andar-parada', theme, 'Andar: the stopped room T-18, its plaque says Precisa de você')
  await p.evaluate(() => document.querySelector('.an-need [data-nk=stopped]')?.scrollIntoView({ block: 'center' }))
  await settle(p, 200)
  check(await p.evaluate(() => { const r = document.querySelector('.an-need [data-nk=stopped]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && /Resolver/.test(document.querySelector('.an-need [data-nk=stopped]').textContent) }), 'andar-parada-pedido: the stopped need row with Resolver is inside the frame')
  await shot(p, 'andar-parada-pedido', theme, 'Andar: Precisa de você panel, the stopped row with its limit line and Resolver')
}))
screen('tasks', async ({ app, theme }) => {
  const p = await atlas(app)
  await tasksTab(p)
  await shot(p, 'tasks', theme, 'Escritório (Andar) of the Atlas API demo: rooms, the Precisa de você panel')
})
// ---- the balcão (P4b): the one door. Scenes that need a room in a state the demo cannot hold in board.json put it there for the length of the scene and take it away afterwards ----
async function withBoard(app, mutate, f) {
  const p = await recipe(app)
  const board = join(app.projectsRoot, 'pixel-garden', '.urus', 'board.json')
  const orig = readFileSync(board, 'utf8')
  // the board file is touched, so a refused act makes main read it from disk and push the snapshot
  const push = async () => { await p.evaluate(() => window.urus.boardAct('pixel-garden', { a: 'previewOk', task: 'T-23', command: '' }).catch(() => {})); await settle(p, 500) }
  try {
    if (mutate) { const j = JSON.parse(orig); mutate(j); writeFileSync(board, JSON.stringify(j, null, 2) + '\n'); await push() }
    await f(p)
  } finally { writeFileSync(board, orig); await push() }
}
const clearBalcao = (p) => p.evaluate(() => { const t = document.querySelector('#bal-tx'); if (t) { t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })) } }) // the draft is per scene
const asRoom = (j, id, o) => { const t = { ...JSON.parse(JSON.stringify(j.tasks.find((x) => x.id === 'T-23'))), id, branch: '', worktree: '', base: '', ask: null, asked: 0, preview: null, updated: Date.now() - MIN, ...o }; j.tasks.push(t); return t }
const triage = (route, reason, ready) => ({ route, reason, ready, at: Date.now() - MIN })
const roomScene2 = (name, key, shows, setup, id) => screen(name, async ({ app, theme }) => withBoard(app, setup, async (p) => {
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: id }, `room:${id}`)
  await waitFor(p, '.rm-desk')
  check(await p.evaluate(() => !!document.querySelector('[data-do=talk],[data-do=now]')), `${name}: the Sala offers the other route`)
  await shot(p, name, theme, shows)
}))
screen('balcao', async ({ app, theme }) => withBoard(app, null, async (p) => {
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await waitFor(p, '#bal-tx'); await clearBalcao(p); await blur(p)
  check(await p.evaluate(() => document.activeElement === document.body), 'balcao: the balcão never takes the focus by itself')
  await press(p, 'n'); await settle(p, 150) // from the page body
  check(await p.evaluate(() => document.activeElement?.id === 'bal-tx'), 'balcao: n from the body should focus the balcão')
  check(/sai do balcão/.test(await p.evaluate(() => document.querySelector('#st-slot')?.textContent ?? '')), 'balcao: the footer should say Esc sai do balcão')
  const box = await p.evaluate(() => { const r = document.querySelector('.bal').getBoundingClientRect(); return { h: r.height, w: r.width } })
  check(box.h >= 48 && box.h <= 56, `balcao: one line of 48 to 56 px, got ${box.h}`)
  await type(p, 'Trocar o texto do botão Salvar para Guardar')
  await shot(p, 'balcao', theme, 'Balcão: the line under the floor, focused, with the text typed; the footer says Esc sai do balcão')
  const had = await p.evaluate(() => document.querySelectorAll('.an-room').length)
  const t0 = Date.now()
  await press(p, 'Enter')
  await p.waitForFunction((n) => document.querySelectorAll('.an-room').length > n, { timeout: 4000 }, had)
  const took = Date.now() - t0
  check(took < 1500, `balcao: the room should appear at once, took ${took} ms`)
  await settle(p, 200)
  check(await p.evaluate(() => { const t = document.querySelector('#bal-tx'); return document.activeElement === t && t.value === '' }), 'balcao: after Enter the field is empty and keeps the focus')
  check(await p.evaluate(() => /O chef está lendo o pedido/.test([...document.querySelectorAll('.an-room')].pop()?.textContent ?? '')), 'balcao: the new room says the chef is reading the request')
  check(await p.evaluate(() => { const r = document.querySelector('.an-room:last-of-type')?.getBoundingClientRect(); return !!r && r.top < innerHeight && r.bottom > 0 }), 'balcao: the new room is in view')
  await shot(p, 'balcao-enviado', theme, 'Balcão: after Enter the new room is on the floor with the chef reading the request; the line is empty and still focused')
  await press(p, 'Escape'); await settle(p, 150)
  check(await p.evaluate(() => !!document.activeElement?.closest('.an-room')), 'balcao: Esc should put the focus on a room')
  const r1 = await p.evaluate(() => document.activeElement?.dataset.task)
  await press(p, 'l'); await settle(p, 150)
  check(await p.evaluate((x) => !!document.activeElement?.closest('.an-room') && document.activeElement?.dataset.task !== x, r1), 'balcao: l should walk to the next room')
}))
roomScene2('balcao-conversa', 'room', 'Sala of a room that went to a conversation: Vamos conversar and the reason on Agora, the chef reads, Faz já (f)', (j) => {
  asRoom(j, 'T-26', { title: 'Quem pode entrar', brief: 'Quero um jeito de entrar no app', mode: 'interview', state: 'shaping', sessionId: 'chef-26', deep: true, triage: triage('conversar', 'tem uma escolha sua (quem pode entrar)', '') })
}, 'T-26')
roomScene2('balcao-fila', 'room', 'Sala of a Faço já room that waits for a free desk: Na fila, the reason, Na verdade vamos conversar (c)', (j) => {
  const c = JSON.parse(JSON.stringify(j.cards.find((x) => x.taskId === 'T-23')))
  const t = asRoom(j, 'T-27', { title: 'Trocar o rótulo do botão', brief: 'Trocar o texto do botão Salvar para Guardar', triage: triage('ja', 'é só trocar um texto', 'pronto quando o botão diz Guardar') })
  Object.assign(c, { id: 'C-90', taskId: t.id, title: 'Trocar o rótulo do botão', goal: 'Trocar o rótulo do botão', status: 'ready', now: 'Na fila: começa quando Busca por ingrediente terminar.', started: 0, cheap: false, shots: undefined })
  j.cards.push(c)
}, 'T-27')
screen('sala-faco-ja', async ({ app, theme }) => withBoard(app, (j) => { j.tasks.find((x) => x.id === 'T-23').triage = triage('ja', 'é só trocar um texto', 'pronto quando o título mostra o acento') }, async (p) => {
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: 'T-23' }, 'room:T-23')
  await waitFor(p, '.rm-desk')
  check(await p.evaluate(() => /Faço já: é só trocar um texto/.test(document.querySelector('.rm-guide')?.textContent ?? '') && !!document.querySelector('[data-do=talk]')), 'sala-faco-ja: Agora says Faço já and why, and c is offered')
  await shot(p, 'sala-faco-ja', theme, 'Sala of a Faço já room: the route and the reason on Agora, the dev works, Na verdade vamos conversar (c)')
}))
// the Review (B9): the room starts from the Andar each time, so a scene never inherits the Refazer or Descartar line of another
const reviewOpen = async (app) => {
  const p = await recipe(app)
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: 'T-19' }, 'review:T-19')
  await waitFor(p, '.rv-ph img'); await settle(p, 300)
  return p
}
screen('review', async ({ app, theme }) => {
  const p = await reviewOpen(app)
  await shot(p, 'review', theme, 'Review: Modo escuro, Antes (claro) e Depois (escuro) side by side, the three cards, Pronto quando, the reviewer line, diff and evidence folded, Aceitar (apricot) with what it does')
})
screen('review-refazer', async ({ app, theme }) => {
  const p = await reviewOpen(app)
  await click(p, '[data-do=redo]'); await settle(p, 200)
  await type(p, 'Deixa o botão de lua maior')
  await shot(p, 'review-refazer', theme, 'Review: Refazer com nota opened as one line, focus in it')
})
screen('review-descartar', async ({ app, theme }) => {
  const p = await reviewOpen(app)
  await click(p, '[data-do=disc]'); await settle(p, 200)
  await shot(p, 'review-descartar', theme, 'Review: Descartar asks first and says the branch stays 7 days; focus on Voltar')
})
// the Lapidar (B12): the room goes round; the rounds with photos, the points of the lens Luiz, "Chega, tá bom assim"
screen('lapidar', async ({ app, theme }) => {
  const p = await recipe(app)
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: 'T-17' }, 'lapidar:T-17')
  await waitFor(p, '.lp-ph img'); await settle(p, 300)
  await shot(p, 'lapidar', theme, 'Lapidar: Lista de compras, volta 2 de 3, the rounds with photos, the 3 points of the lens Luiz, the stop conditions and Chega, tá bom assim (apricot)')
})
// the Vitrine (B10): three rooms from earlier days, and the Modo escuro that still waits for the owner's OK
const vitrineOpen = async (app) => {
  const p = await recipe(app)
  await go(p, { tab: 'vitrine', task: null }, 'vitrine')
  await waitFor(p, '.vi-ti'); await settle(p, 400)
  return p
}
screen('vitrine', async ({ app, theme }) => {
  const p = await vitrineOpen(app)
  await p.waitForFunction(() => document.querySelectorAll('.vi-ph img').length >= 6, { timeout: 8000 }); await settle(p, 200)
  await shot(p, 'vitrine', theme, 'Vitrine: the timeline of rooms already on main (Antes, Depois, Agora dá pra…, the ✓ lines, the area chip) and, on top, Modo escuro waiting for the OK')
})
// the board file is rewritten for this scene and put back at the end, so no other scene sees the accepted Modo escuro
screen('vitrine-aceito', async ({ app, theme }) => {
  const p = await recipe(app)
  const file = join(app.projectsRoot, 'pixel-garden', '.urus', 'board.json')
  const orig = readFileSync(file, 'utf8')
  const reload = () => p.evaluate(() => window.urus.boardAct('pixel-garden', { a: 'previewOk', task: 'T-23', command: '' }).catch(() => {})) // refused, but the board is read from disk first and pushed
  try {
    const b = JSON.parse(orig)
    const t = b.tasks.find((x) => x.id === 'T-19')
    t.state = 'merged'; t.accepted = Date.now(); t.showcase.at = Date.now()
    writeFileSync(file, JSON.stringify(b, null, 2) + '\n')
    await reload()
    await go(p, { tab: 'vitrine', task: null }, 'vitrine')
    await waitFor(p, '.vi-ti.fresh')
    await p.waitForFunction(() => document.querySelectorAll('.vi-ph img').length >= 8, { timeout: 8000 }); await settle(p, 200)
    await shot(p, 'vitrine-aceito', theme, 'Vitrine right after Aceitar: Modo escuro is on top, highlighted, "hoje", and the waiting banner is gone')
  } finally {
    writeFileSync(file, orig)
    await reload(); await settle(p, 400)
    await go(p, { tab: 'tasks', task: null }, 'tasks')
  }
})
screen('vitrine-filtro', async ({ app, theme }) => {
  const p = await vitrineOpen(app)
  await press(p, '3'); await settle(p, 300) // from the page body: the second area
  const on = await p.evaluate(() => document.querySelector('.vi-flt [aria-pressed=true]')?.textContent ?? '')
  if (on !== 'Busca') throw new Error(`3 from the body should pick the second area, got "${on}"`)
  await shot(p, 'vitrine-filtro', theme, 'Vitrine filtered by one area from the keyboard (3)')
  await press(p, '1'); await settle(p, 200)
})
// P2a: the problem card in the strip of the Sala, never over the desks. Each scene opens its room from the Andar, so none inherits the state of another.
const cardScene = (name, id, kind, shows, then) => screen(name, async ({ app, theme }) => {
  const p = await atlas(app)
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: id }, `room:${id}`)
  await waitFor(p, `.rm-prob[data-k="${kind}"]`)
  if (then) await then(p)
  check(await p.evaluate(() => { const c = document.querySelector('.rm-prob').getBoundingClientRect(); return [...document.querySelectorAll('.rm-desk')].every((d) => d.getBoundingClientRect().bottom <= c.top + 1) }), `${name}: the card sits under the desks, never over them`)
  check(await p.evaluate(() => !!document.querySelector('.rm-prob .an-btn.pr') && /Agora:/.test(document.querySelector('.rm-prob').textContent) && /E agora\?/.test(document.querySelector('.rm-prob').textContent)), `${name}: one apricot button, Agora and E agora`)
  await p.evaluate(() => document.querySelector('.rm-prob').scrollIntoView({ block: 'end' })); await settle(p, 200)
  check(await p.evaluate(() => (() => { let n = document.querySelector('.rm-prob').parentElement; while (n && !/(auto|scroll)/.test(getComputedStyle(n).overflowY)) n = n.parentElement; const edge = n ? n.getBoundingClientRect().bottom : innerHeight; return document.querySelector('.rm-prob').getBoundingClientRect().bottom + 4 <= edge })()), `${name}: the card is inside the scroller frame`)
  await shot(p, name, theme, shows)
})
cardScene('sala-check-falhou', 'T-11', 'check', 'Sala: a slice whose check failed after its tries; the card in the strip with Tentar de novo (apricot, t), Mandar recado, Ver o que falhou, Editar o check, Aceitar mesmo assim')
cardScene('sala-tempo-limite', 'T-20', 'timeout', 'Sala: a slice that hit the 20 min limit; Tentar de novo (apricot, t), Editar o check, Descartar sala')
cardScene('sala-sem-commit', 'T-21', 'nocommit', 'Sala: a slice that failed for lack of a first commit; Tentar de novo (apricot) makes the commit by itself')
cardScene('sala-erro-git', 'T-30', 'error', 'Sala: the room copy could not be made; a pt-BR sentence with Tentar de novo, no git text')
cardScene('sala-conflito','T-9', 'conflict', 'Sala: the merge stopped on a conflict; Resolver o conflito (apricot, o), concluir a mesclagem (m, two presses), cancelar (x)')
cardScene('sala-achado', 'T-19', 'finding', 'Sala: a grave finding of the reading; Mandar recado (apricot, r), Ver na Review, Dispensar')
cardScene('sala-permissao', 'T-16', 'permission', 'Sala: the dev asks to run a command; y armed the button, Enter answers, Esc cancels', async (p) => { await press(p, 'y'); await settle(p, 200) })
cardScene('sala-dois-pedidos', 'T-22', 'check', 'Sala: two problems at once; the card shows the most urgent and +1 outro with p')
cardScene('sala-check-recado', 'T-11', 'check', 'Sala: Mandar recado opened (r): the note starts from what failed, the CLAUDE.md line', async (p) => { await press(p, 'r'); await waitFor(p, '[data-fk=cf-note]'); await settle(p, 300) })
// "Ver o que falhou" (s) opens the Mesa of the dev on the output of the check
screen('mesa-falhou', async ({ app, theme }) => {
  const p = await atlas(app)
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: 'T-11' }, 'room:T-11')
  await waitFor(p, '.rm-prob[data-k=check]'); await blur(p)
  await press(p, 's'); await waitFor(p, '.ms-out'); await settle(p, 300)
  check(/^mesa:T-11:/.test(await screenKey(p)) && /FAIL tests/.test(await p.evaluate(() => document.querySelector('.ms-out pre').textContent)), 's from the body should open the Mesa of the dev on the failed output')
  await shot(p, 'mesa-falhou', theme, 'Mesa: the dev of a slice whose check failed, open on what the check printed')
})
// the rooms that are over or shelved are only read
for (const [name, id, shows] of [['sala-feita', 'T-8', 'Sala: a merged room, only read'], ['sala-estacionada', 'T-10', 'Sala: a parked room, only read, with Retomar (apricot)']]) {
  screen(name, async ({ app, theme }) => {
    const p = await atlas(app)
    await go(p, { tab: 'tasks', task: null }, 'tasks')
    await go(p, { tab: 'tasks', task: id }, `room:${id}`)
    await waitFor(p, '.rm-desk')
    check(await p.evaluate(() => !document.querySelector('.rm-prob')), `${name}: no problem card in a room that is over or shelved`)
    await shot(p, name, theme, shows)
  })
}
// the Review with no proof: T-12 has a lighter finding open and a slice with no check
screen('review-sem-prova', async ({ app, theme }) => {
  const p = await atlas(app)
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: 'T-12' }, 'review:T-12')
  await waitFor(p, '.rv-np'); await settle(p, 300)
  await shot(p, 'review-sem-prova', theme, 'Review: a slice with no check says "Sem prova: o teste é você"; the open lighter finding has Não é problema')
})
// V7: the room that waits for the owner, in the look of the Entrada: the brain's question with the recommended answer marked, and the plan with its proofs
screen('responder', async ({ app, theme }) => {
  const p = await recipe(app)
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: 'T-22' }, 'pedido:T-22')
  await waitFor(p, '.pd-opt[aria-checked=true]')
  check(await p.evaluate(() => { const g = document.querySelector('.pd-guide').getBoundingClientRect(); const a = document.querySelector('.pd .en-acts').getBoundingClientRect(); return /Pergunta 2 de 3/.test(document.querySelector('.pd-q').textContent) && !document.querySelector('.pd .en-hint') && /Recomendada/.test(document.querySelector('.pd-opt[aria-checked=true]').textContent) && /Agora:/.test(document.querySelector('.pd-guide').textContent) && /E agora\?/.test(document.querySelector('.pd-guide').textContent) && a.bottom <= innerHeight && g.top < a.top }), 'responder: Pergunta 2, the recommended answer marked, Agora and E agora, the buttons inside the frame')
  await shot(p, 'responder', theme, 'Pedido, a question: Pergunta 2 with the recommended answer marked, Outra coisa, Agora/E agora?, Responder (apricot, Enter) and Faz assim mesmo (f)')
})
screen('aprovar', async ({ app, theme }) => {
  const p = await atlas(app)
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await go(p, { tab: 'tasks', task: 'T-15' }, 'pedido:T-15')
  await waitFor(p, '.pd-plan')
  check(await p.evaluate(() => { const a = document.querySelector('.pd .en-acts').getBoundingClientRect(); const li = [...document.querySelectorAll('.pd-plan li')]; return li.length === 3 && li.filter((x) => x.classList.contains('fresh')).length === 1 && /check-cursor/.test(li[1].textContent) && /Pode fazer/.test(document.querySelector('[data-do=approve]').textContent) && a.bottom <= innerHeight }), 'aprovar: 3 slices, exactly the new check marked with its whole command, Pode fazer inside the frame')
  await shot(p, 'aprovar', theme, 'Pedido, the plan: O plano em 3 fatias with the proof of each, a new check marked with its whole command, Pode fazer (apricot, Enter or a)')
})
for (const [name, tab, shows] of [
  ['memory', 'memory', 'Memory: CLAUDE.md with learned lines, suggestions, detected checks, loop numbers'],
  ['ask', 'ask', 'Ask: the free chat and Make this a task'],
]) {
  screen(name, async ({ app, theme }) => {
    const p = await atlas(app)
    await go(p, { tab, task: null }, tab)
    await shot(p, name, theme, shows)
  })
}
screen('chef', async ({ app, theme }) => {
  const p = await atlas(app)
  await go(p, { tab: 'studio', task: null }, 'studio'); await blur(p)
  await shot(p, 'chef', theme, 'Chef: the one-line summary, the three controls (spend, at once, how much to ask), Na cozinha agora, Gasto, Mais ajustes closed')
  await blur(p)
  await press(p, 'm'); await settle(p, 300) // m opens Mais ajustes from the body
  check(await p.evaluate(() => document.querySelector('#sx-sd-det')?.open === true), 'm should open Mais ajustes')
  await shot(p, 'chef-mais', theme, 'Chef: Mais ajustes open (leitura por outro modelo, autonomia, agentes, Checks encontrados)')
  await press(p, 'm'); await settle(p, 300)
  check(await p.evaluate(() => document.querySelector('#sx-sd-det')?.open === false), 'm again should close Mais ajustes')
  await blur(p)
  await press(p, '1'); await settle(p, 500) // from the page body the digits go to "Quanto me perguntar"
  check(await p.evaluate(() => document.querySelector('#sx-sd-ask [aria-checked=true]')?.dataset.v === 'essencial'), 'key 1 from the body should pick "Só o essencial"')
  await press(p, '2'); await settle(p, 500)
  check(await p.evaluate(() => document.querySelector('#sx-sd-ask [aria-checked=true]')?.dataset.v === 'plano'), 'key 2 from the body should pick "Me mostra o plano"')
  await blur(p)
  await press(p, 'j'); await settle(p, 200) // j from the body lands on the first room of the kitchen; Enter opens it
  check(await p.evaluate(() => !!document.activeElement?.closest('.sx-sd-room')), 'j from the body should land on a kitchen row')
  await press(p, 'Enter'); await settle(p, 500)
  check(/^(room|pedido|review|lapidar|mesa):/.test(await screenKey(p)), `Enter on a kitchen row should open the room, got ${await screenKey(p)}`)
})
// an agent the chef proposed: the Andar's "Aprovar" lands on Chef > Mais ajustes, open on the proposal with Aprovar and Recusar
screen('chef-proposta', async ({ app, theme }) => withBoard(app, (j) => { j.molds = [{ name: 'testes-de-tela', description: 'Escreve testes de tela para cada fatia que muda a interface.', tools: ['Read', 'Edit', 'Bash'], model: 'sonnet', prompt: 'Escreva testes de tela.', at: Date.now() - MIN }] }, async (p) => {
  await go(p, { tab: 'tasks', task: null }, 'tasks')
  await waitFor(p, '.an-need [data-nk=mold]')
  await click(p, '.an-need [data-nk=mold]')
  await waitFor(p, '#sx-sd-props')
  check(await p.evaluate(() => document.querySelector('#sx-sd-det')?.open === true && !!document.querySelector('[data-prop="testes-de-tela"] [data-mold=approve]')), 'chef-proposta: Mais ajustes opens on the proposal with Aprovar')
  await p.evaluate(() => document.querySelector('#sx-sd-props')?.scrollIntoView({ block: 'start' }))
  await settle(p, 300)
  await shot(p, 'chef-proposta', theme, 'Chef: Mais ajustes open on an agent the chef proposed, Aprovar (apricot) and Recusar')
}))
screen('first-run', async ({ app, theme }) => {
  const p = app.home
  await click(p, '#nav-home'); await waitFor(p, '.hm-open[data-slug="recipe-box"]')
  await click(p, '.hm-open[data-slug="recipe-box"]')
  const q = await app.waitForProjectPage('recipe-box')
  watch(q)
  await setTheme(q, theme)
  await waitFor(q, '.sx')
  await go(q, { tab: 'tasks', task: null }, 'first-run')
  check(await q.evaluate(() => !!document.querySelector('#bal-tx') && !document.querySelector('[data-act=first]')), 'first-run: the balcão is the door, there is no Nova feature button')
  await shot(q, 'first-run', theme, 'First run: the empty Andar, one room, the balcão under it as the one door')
})

// ---- keyboard path (only with --only keys): Tab and arrows on the Andar, Enter, Esc returns to the room, w, n, a arms Accept. Nothing is merged or sent. ----
const check = (cond, msg) => { if (!cond) throw new Error(`keys: ${msg}`) }
const active = (p) => p.evaluate(() => { const a = document.activeElement; return a ? { row: a.dataset?.row ?? '', cls: a.className, tag: a.tagName, doo: a.dataset?.do ?? '' } : null })
const screenKey = (p) => p.evaluate(() => document.querySelector('.sx-screen')?.dataset.screen)
screen('keys', async ({ app, theme }) => {
  const p = await atlas(app)
  await tasksTab(p)
  await waitFor(p, '.an-room')
  const room = () => p.evaluate(() => document.activeElement?.dataset?.task ?? '')
  await blur(p); await press(p, 'j'); await settle(p, 120) // from the page, a nav key lands on the roving room
  const r1 = await p.evaluate(() => document.activeElement?.closest('.an-room')?.dataset.task ?? '')
  check(r1, 'the roving tab stop should be a room')
  await press(p, 'ArrowRight'); await settle(p, 120)
  check((await room()) && (await room()) !== r1, 'ArrowRight should move to the next room')
  const r2 = await room()
  await press(p, 'Enter'); await settle(p, 500)
  check((await screenKey(p)).replace(/^(task|room|review|pedido):/, '') === r2, `Enter should open ${r2}, got ${await screenKey(p)}`)
  await press(p, 'Escape'); await settle(p, 500)
  check((await screenKey(p)) === 'tasks', 'Esc should return to the Andar')
  check((await room()) === r2, `Esc should put focus on room ${r2}, got ${await room()}`)
  await blur(p)
  await press(p, 'w'); await settle(p, 500)
  check(/^(task|room|pedido):T-\d+$/.test(await screenKey(p)), `w should open the first room that needs you, got ${await screenKey(p)}`)
  await press(p, 'Escape'); await settle(p, 500)
  await blur(p)
  await press(p, 'n'); await settle(p, 300) // the balcão (P4b): n from the body focuses it, Enter sends, Esc gives the focus back to the rooms
  check(await p.evaluate(() => document.activeElement?.id === 'bal-tx'), 'n should focus the balcão')
  await press(p, 'Enter'); await settle(p, 200) // empty: nothing is sent
  check(await p.evaluate(() => document.activeElement?.id === 'bal-tx' && !document.querySelector('.an-room[data-task="T-30"]')), 'Enter on an empty balcão should send nothing')
  await press(p, 'Escape'); await settle(p, 200)
  check(await p.evaluate(() => !!document.activeElement?.closest('.an-room')), 'Esc should give the focus back to the rooms')
  await blur(p)
  await go(p, { tab: 'studio', task: null }, 'studio'); await blur(p) // n from any screen of Sessions goes to the Andar
  await press(p, 'n'); await settle(p, 400)
  check((await screenKey(p)) === 'tasks' && (await p.evaluate(() => document.activeElement?.id)) === 'bal-tx', 'n from the Studio should go to the Andar and focus the balcão')
  await press(p, 'Escape'); await settle(p, 200)
  await blur(p)
  await go(p, { tab: 'tasks', task: 'T-14' }, 'room:T-14') // the Sala: h and l from the page body land on a desk and walk the desks, Esc goes back to the Andar
  await press(p, 'l'); await settle(p, 150)
  check((await active(p))?.cls.includes('rm-desk'), 'l from the body should land on a desk of the Sala')
  const d1 = await p.evaluate(() => document.activeElement?.dataset?.i)
  const last = await p.evaluate(() => document.activeElement?.dataset?.i === String(document.querySelectorAll('.rm-desk').length - 1)) // the landing is the working desk, the last one: walk back
  await press(p, last ? 'h' : 'l'); await settle(p, 150)
  check((await p.evaluate(() => document.activeElement?.dataset?.i)) !== d1, 'l and h should move between the desks')
  await press(p, 'Enter'); await settle(p, 400) // Enter on a desk opens its Mesa; i lands in the note field; Esc goes back to the Sala with focus on that desk
  check(/^mesa:T-14:/.test(await screenKey(p)), `Enter on a desk should open the Mesa, got ${await screenKey(p)}`)
  const ag = (await screenKey(p)).split(':')[2]
  await blur(p)
  await press(p, 'Escape'); await settle(p, 400)
  check((await screenKey(p)) === 'room:T-14', 'Esc in the Mesa should go back to the Sala')
  check((await p.evaluate(() => document.activeElement?.dataset?.a)) === ag, 'the Sala should put focus back on the desk of the Mesa')
  await press(p, 'Escape'); await settle(p, 400)
  check((await screenKey(p)) === 'tasks', 'Esc in the Sala should go back to the Andar')
  await blur(p)
  await go(p, { tab: 'tasks', task: 'T-18', agent: 'brain' }, 'mesa:T-18:brain'); await blur(p) // i from the page body focuses the note field of a Mesa that takes notes
  await press(p, 'i'); await settle(p, 150)
  check((await p.evaluate(() => document.activeElement?.className ?? '')).includes('ms-in'), 'i from the body should focus the note field of the Mesa')
  // V7, the pedido (from the page body): 1 2 3 pick, o is Outra coisa, m opens the note to the brain, Esc goes back to the Andar. Enter and a would answer or approve for real, so they are not pressed here
  await go(p, { tab: 'tasks', task: 'T-17' }, 'pedido:T-17'); await blur(p)
  const on = () => p.evaluate(() => [...document.querySelectorAll('.pd-opt')].findIndex((x) => x.getAttribute('aria-checked') === 'true'))
  check((await on()) === 0, 'the pedido should start on the recommended answer')
  await press(p, '2'); await settle(p, 120)
  check((await on()) === 1, '2 from the body should pick the second answer')
  await press(p, 'o'); await settle(p, 150)
  check((await p.evaluate(() => document.activeElement?.dataset?.fk ?? '')) === 'pd-otherin', 'o should open Outra coisa and focus its field')
  await press(p, 'Escape'); await settle(p, 150); await blur(p)
  await press(p, 'Escape'); await settle(p, 400)
  check((await screenKey(p)) === 'tasks', 'Esc on the pedido should go back to the Andar')
  await go(p, { tab: 'tasks', task: 'T-15' }, 'pedido:T-15'); await blur(p)
  await press(p, 'm'); await settle(p, 150)
  check((await p.evaluate(() => document.activeElement?.dataset?.fk ?? '')) === 'pd-note', 'm from the body should open the note to the brain')
  await press(p, 'Escape'); await settle(p, 150) // the first Esc leaves the field, the second closes the note, the third goes back
  await press(p, 'Escape'); await settle(p, 150)
  check(await p.evaluate(() => !document.querySelector('[data-fk=pd-note]')), 'Esc should close the note')
  await blur(p); await press(p, 'Escape'); await settle(p, 400)
  check((await screenKey(p)) === 'tasks', 'Esc on the plan should go back to the Andar')
  // P2a, the problem card (from the page body). t is the retry of the card; a capture listener swallows the click so no worker starts
  await go(p, { tab: 'tasks', task: 'T-20' }, 'room:T-20'); await waitFor(p, '.rm-prob[data-k=timeout]'); await blur(p)
  await p.evaluate(() => { window.__retry = 0; window.__swallow = (e) => { if (e.target.closest('[data-act=retry]')) { window.__retry++; e.stopImmediatePropagation(); e.preventDefault() } }; document.addEventListener('click', window.__swallow, true) })
  await press(p, 't'); await settle(p, 200)
  await p.evaluate(() => document.removeEventListener('click', window.__swallow, true))
  check((await p.evaluate(() => window.__retry)) === 1, 't from the body should press Tentar de novo of the card')
  check((await screenKey(p)) === 'room:T-20', 't must stay in the Sala')
  await go(p, { tab: 'tasks', task: 'T-22' }, 'room:T-22'); await waitFor(p, '.rm-prob .rm-more:not([hidden])'); await blur(p)
  const title = () => p.evaluate(() => document.querySelector('.rm-prob h3').textContent)
  const t1 = await title()
  check(/\+1 outro/.test(await p.evaluate(() => document.querySelector('.rm-more').textContent)), 'a room with two problems says +1 outro')
  await press(p, 'p'); await settle(p, 250)
  const t2 = await title()
  check(t2 !== t1, `p from the body should show the other problem (still "${t1}")`)
  await press(p, 'p'); await settle(p, 250)
  check((await title()) === t1, 'p again should come back to the first problem')
  // the permission: y only arms the button, Esc cancels, Enter answers (the demo ask is not live, so main says it is not waiting any more)
  await go(p, { tab: 'tasks', task: 'T-16' }, 'room:T-16'); await waitFor(p, '.rm-prob[data-k=permission]'); await blur(p)
  await p.evaluate(() => { document.querySelector('#sx-live').textContent = '' })
  await press(p, 'y'); await settle(p, 200)
  check((await p.evaluate(() => { const a = document.activeElement; return a?.dataset?.ans === 'allow' && a.dataset.armed === '1' })), 'y from the body should arm Deixar uma vez, not answer')
  check(!/não está mais esperando/.test(await p.evaluate(() => document.querySelector('#sx-live').textContent)), 'y alone must not answer the permission')
  await press(p, 'Escape'); await settle(p, 200)
  check(await p.evaluate(() => !document.querySelector('[data-armed]')) && (await screenKey(p)) === 'room:T-16', 'Esc should cancel the armed button and stay in the Sala')
  await blur(p); await press(p, 'y'); await settle(p, 150); await press(p, 'Enter'); await settle(p, 500)
  check(/não está mais esperando/.test(await p.evaluate(() => document.querySelector('#sx-live').textContent)), 'Enter on the armed button should answer')
  await blur(p); await press(p, 'Escape'); await settle(p, 400)
  check((await screenKey(p)) === 'tasks', 'Esc in the Sala should go back to the Andar')
  const q = await recipe(app) // the Review: a accepts (a toast with Desfazer, the merge waits), Desfazer cancels, r opens the line, Esc closes it, then Esc leaves
  await go(q, { tab: 'tasks', task: null }, 'tasks')
  await go(q, { tab: 'tasks', task: 'T-19' }, 'review:T-19')
  await press(q, 'a'); await settle(q, 400)
  check(/Desfazer/.test(await q.evaluate(() => document.querySelector('.k-toast')?.textContent ?? '')), 'a on the Review should show a toast with Desfazer')
  check((await screenKey(q)) === 'review:T-19', 'a alone must not leave the room: the merge waits')
  const tb = await q.evaluate(() => { const r = document.querySelector('.k-toast')?.getBoundingClientRect(); const f = document.querySelector('[data-do=accept]')?.getBoundingClientRect(); return r && f ? { bottom: r.bottom, footTop: f.top } : null })
  check(tb && tb.bottom < tb.footTop - 200, 'the toast must stay in the tab row, far above the Review footer')
  await shot(q, 'review-toast', theme, 'Review: the toast of Aceitar sits in the tab row, clear of the footer')
  await blur(q); await press(q, 'z'); await settle(q, 500) // Desfazer from the body, by key
  check(await q.evaluate(() => !document.querySelector('[data-do=accept]').disabled), 'z should undo the accept and bring Aceitar back')
  await blur(q); await press(q, 'r'); await settle(q, 200)
  check((await q.evaluate(() => document.activeElement?.dataset?.fk ?? '')) === 'rv-note', 'r from the body should focus the note line')
  await press(q, 'Escape'); await settle(q, 200)
  check((await screenKey(q)) === 'review:T-19' && (await q.evaluate(() => !document.querySelector('[data-fk=rv-note]'))), 'Esc in the line should only close it')
  await press(q, 'Escape'); await settle(q, 300)
  check((await screenKey(q)) === 'tasks', 'Esc on the Review should go back to the Andar')
  // the Lapidar button lives on the Review; the key l would start real work, so it is not pressed here
  // Lapidar (B12): from the body Esc goes back and c stops it ("Chega"); the board file is put back afterwards
  const file = join(app.projectsRoot, 'pixel-garden', '.urus', 'board.json')
  const orig = readFileSync(file, 'utf8')
  try {
    await go(q, { tab: 'tasks', task: 'T-17' }, 'lapidar:T-17')
    await waitFor(q, '.lp-stops'); await blur(q); await press(q, 'Escape'); await settle(q, 300)
    check((await screenKey(q)) === 'tasks', 'Esc on the Lapidar should go back to the Andar')
    await go(q, { tab: 'tasks', task: 'T-17' }, 'lapidar:T-17')
    await waitFor(q, '.lp-stops'); await blur(q); await press(q, 'c'); await settle(q, 600)
    // every queued slice leaves (the fixture's running slice is only on the demo overlay): all done, so the room lands in the Review
    check((await screenKey(q)) === 'review:T-17', 'c on the Lapidar should stop it and land in the Review')
    check(await q.evaluate(async () => { const b = await window.urus.boardGet('pixel-garden'); return b.value.cards.filter((c) => c.taskId === 'T-17' && c.status === 'ready').length === 0 }), 'c should take the queued slices out of the queue')
  } finally {
    writeFileSync(file, orig)
    // the board file was rewritten behind the app's back: a refused act (empty command) makes it read the file from disk and push it
    await q.evaluate(() => window.urus.boardAct('pixel-garden', { a: 'previewOk', task: 'T-23', command: '' }).catch(() => {})); await settle(q, 400)
  }
  console.log('keys ok')
})

// ---- run ----
const failures = []
for (const theme of themes) {
  const app = await launch({ port, label: 'sessions', build })
  build = false
  app.theme = theme
  watch(app.home)
  try {
    seedAtlas(app.projectsRoot)
    seedRecipe(app.projectsRoot)
    await setTheme(app.home, theme)
    for (const s of S) {
      if (only ? !only.includes(s.name) : s.name === 'keys') continue
      try { await s.f({ app, theme }) } catch (e) {
        failures.push(`${s.name}-${theme}: ${e.message.split('\n')[0]}`)
        console.log('FAILED', s.name, theme, e.message.split('\n')[0])
        try { await (app.proj ?? app.home).screenshot({ path: join(out, `FAILED-${s.name}-${theme}.png`) }) } catch { /* ignore */ }
        try { await press(app.proj ?? app.home, 'Escape') } catch { /* ignore */ }
      }
    }
  } finally {
    await app.close()
  }
}
writeFileSync(join(out, 'index.md'), `# Sessions screenshots, 1440x900\n\n${rows.join('\n')}\n${failures.length ? `\n## Not reached\n${failures.map((f) => `- ${f}`).join('\n')}\n` : ''}`)
console.log(failures.length ? `Done with ${failures.length} failure(s)` : 'Done')
