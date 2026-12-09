// Shared helpers for the live acceptance run (real app, real Claude). Scenario scripts connect over CDP to the app that start.mjs keeps alive.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import puppeteer from 'puppeteer-core'

export const PORT = 9336
export const SHOTS = resolve('.shots/live4')
export const STATE = resolve('scripts/live4/state.json') // written by start.mjs: { root, projectsRoot, proj, ... }
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export const state = () => JSON.parse(readFileSync(STATE, 'utf8'))
// LIVE4_SEED=velha seeds an empty tic-tac-toe project; scripts that only connect read the slug start.mjs wrote
export const SLUG = process.env.LIVE4_SEED === 'velha' ? 'jogo-da-velha' : process.env.LIVE4_SEED ? 'receitas' : (existsSync(STATE) && JSON.parse(readFileSync(STATE, 'utf8')).slug) || 'receitas'
mkdirSync(SHOTS, { recursive: true })

const RESULTS = resolve('scripts/live4/results.jsonl')
/** One line per assertion: scenario, name, ok, detail. Read back by the final report. */
export function record(scn, name, ok, detail = '') {
  appendFileSync(RESULTS, JSON.stringify({ scn, name, ok: !!ok, detail: String(detail).slice(0, 600), at: Date.now() }) + '\n')
  console.log(`${ok ? 'PASS' : 'FAIL'} [${scn}] ${name}${detail ? ' :: ' + String(detail).slice(0, 300) : ''}`)
  return !!ok
}
export function bug(scn, title, evidence) {
  appendFileSync(RESULTS, JSON.stringify({ scn, bug: title, evidence: String(evidence).slice(0, 800), at: Date.now() }) + '\n')
  console.log(`BUG [${scn}] ${title} :: ${String(evidence).slice(0, 300)}`)
}

export async function conn() {
  const b = await puppeteer.connect({ browserURL: `http://127.0.0.1:${PORT}`, defaultViewport: null })
  const pages = await b.pages()
  const home = pages.find((p) => p.url().includes('index.html') && !p.url().includes('project='))
  const proj = pages.find((p) => p.url().includes(`project=${SLUG}`))
  if (proj && !proj.__w) {
    proj.__w = true
    proj.__errs = []
    proj.on('console', (m) => { if (m.type() === 'error') { const t = m.text().slice(0, 300); proj.__errs.push(t); appendFileSync(resolve('scripts/live4/console.log'), `${new Date().toISOString()} ${t}\n`) } })
    proj.on('pageerror', (e) => { const t = String(e.message).slice(0, 300); proj.__errs.push(t); appendFileSync(resolve('scripts/live4/console.log'), `${new Date().toISOString()} PAGEERROR ${t}\n`) })
  }
  return { b, home, proj, pages }
}
export async function click(page, sel, text, timeout = 8000) {
  const h = await page.waitForFunction((s, t) => {
    const el = [...document.querySelectorAll(s)].find((e) => e.offsetParent !== null && !e.disabled && (!t || e.textContent.trim().includes(t)))
    if (!el) return null
    el.scrollIntoView({ block: 'nearest' }); return el
  }, { timeout }, sel, text)
  const box = await h.asElement().boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}
export const press = (page, k) => page.keyboard.press(k)
export const type = (page, text) => page.keyboard.type(text, { delay: 4 })
export async function shot(page, name) {
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
  await page.screenshot({ path: join(SHOTS, `${name}.png`) })
  console.log('shot', name)
}
export const txt = (page, sel) => page.evaluate((s) => document.querySelector(s)?.innerText ?? null, sel)
export const screenKey = (p) => p.evaluate(() => document.querySelector('.sx-screen')?.dataset.screen ?? null)
export const bodyText = (p) => p.evaluate(() => document.querySelector('.sx')?.innerText ?? document.body.innerText)
/** Read-only state for assertions: the board snapshot as main sends it. */
export const board = async (p) => (await p.evaluate((slug) => window.urus.boardGet(slug), SLUG)).value
export const taskOf = async (p, id) => (await board(p)).tasks.find((t) => t.id === id)
export const cardsOf = async (p, id) => (await board(p)).cards.filter((c) => c.taskId === id)
export async function waitUntil(p, fn, { timeout = 120000, every = 1000, label = 'condition' } = {}) {
  const end = Date.now() + timeout
  let last
  while (Date.now() < end) {
    last = await fn()
    if (last) return last
    await sleep(every)
  }
  throw new Error(`timeout waiting for ${label}`)
}
export const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=Live4', '-c', 'user.email=live4@urus.invalid', ...a], { cwd, encoding: 'utf8', windowsHide: true }).trim()
export const projDir = () => join(state().projectsRoot, SLUG)
/** Total dollars shown on the board: sum of card costs plus the task-brain threads are not in the board, so the spend watchdog uses `spent` of the snapshot too. */
export async function spent(p) {
  const s = await board(p)
  return { today: s.spent, cards: s.cards.reduce((n, c) => n + (c.costUsd || 0), 0) }
}
export function exists(f) { return existsSync(f) }
export { writeFileSync, readFileSync }

/** Visible permission asks anywhere on the screen: [{ask, ans[], where}] */
export const visibleAsks = (p) => p.evaluate(() => {
  const by = {}
  for (const b of document.querySelectorAll('[data-ask]')) {
    if (!b.offsetParent) continue
    const id = b.dataset.ask
    by[id] ??= { ask: id, ans: [], where: b.closest('.sx-wall, .wall, [class*=wall], .sx-drawer, .tk-step, .tk-sec')?.className ?? '', text: (b.closest('[role=group], .wl, .tk-step, li, article, div')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 200) }
    by[id].ans.push(b.dataset.ans)
  }
  return Object.values(by)
})
/** Answer the first visible ask in place by really clicking its button (allow once by default). */
export async function answerAsk(p, shotName, ans = 'allow') {
  const asks = await visibleAsks(p)
  if (!asks.length) return null
  if (shotName) await shot(p, shotName)
  const a = asks[0]
  await click(p, `[data-ask="${a.ask}"][data-ans="${ans}"]`)
  return a
}
/** Spend watchdog: refuse to go on past the hard cap. */
export async function guard(p, cap = 2.7) {
  const s = await spent(p)
  const t = Math.max(s.today, s.cards)
  if (t > cap) throw new Error(`spend watchdog: ${t.toFixed(2)} > ${cap}`)
  return t
}
export const dirty = (cwd) => git(cwd, 'status', '--porcelain')
/** Ctrl+Enter, the keyboard path that the intake and the send back panel offer. */
export async function ctrlEnter(p) { await p.keyboard.down('Control'); await p.keyboard.press('Enter'); await p.keyboard.up('Control') }

/** Permission notes on the Tasks wall: [{need, title}] */
export const wallPerms = (p) => p.evaluate(() => [...document.querySelectorAll('.sx-wall .sx-note[data-kind=permission]')].filter((n) => n.offsetParent).map((n) => ({ need: n.dataset.need, title: n.querySelector('h3')?.textContent + ' | ' + n.querySelector('p')?.textContent })))
export async function answerWall(p, ans = 'allow', shotName) {
  const w = await wallPerms(p)
  if (!w.length) return null
  if (shotName) await shot(p, shotName)
  await click(p, `.sx-wall .sx-note[data-need="${w[0].need}"] [data-do=ask][data-ans=${ans}]`)
  return w[0]
}

/** Answer whatever permission ask is on screen, wall or task view, with a real click. Returns the text or null. */
export async function answerAny(p, shotName) {
  const w = await wallPerms(p)
  if (w.length) return (await answerWall(p, 'allow', shotName))?.title ?? 'wall'
  const a = await visibleAsks(p)
  if (a.length) { if (shotName) await shot(p, shotName); await click(p, `[data-ask="${a[0].ask}"][data-ans="allow"]`); return 'step: ' + a[0].text }
  return null
}

/** Click a Sessions tab (tasks, studio, memory, ask) like the owner would. */
export async function tab(p, name) { await click(p, `button[data-tab="${name}"]`); await sleep(900) }
