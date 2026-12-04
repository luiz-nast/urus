// Screenshot harness for the real Urus app (before/after design work).
//   node scripts/shoot.mjs --out .shots/before [--label now] [--only a,b] [--theme dark|light|both] [--no-build] [--port 9333]
// Output: <out>/<name>-<theme>.png (1440x900) and <out>/index.md. Everything is driven with real mouse and keyboard on the built app.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { launch, VIEWPORT } from './lib/urus-app.mjs'

const args = process.argv.slice(2)
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d }
const label = opt('label', 'now')
const out = resolve(opt('out', join('.shots', label)))
const only = opt('only', '') ? opt('only', '').split(',') : null
const themeArg = opt('theme', 'both')
const themes = themeArg === 'both' ? ['dark', 'light'] : [themeArg]
const port = Number(opt('port', '9333'))
let build = !args.includes('--no-build')
mkdirSync(out, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const rows = []   // index.md lines
const unreachable = []
const errors = new WeakMap() // page -> console errors since last shot
const watch = (page) => {
  if (errors.has(page)) return
  errors.set(page, [])
  page.on('console', (m) => { if (m.type() === 'error') errors.get(page).push(m.text().slice(0, 160)) })
  page.on('pageerror', (e) => errors.get(page).push(String(e.message).slice(0, 160)))
}

// ---- input helpers: real mouse and keyboard ----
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
const waitFor = (page, sel, timeout = 8000) => page.waitForSelector(sel, { visible: true, timeout })
const type = (page, text) => page.keyboard.type(text, { delay: 8 })
const press = (page, k) => page.keyboard.press(k)
const chord = async (page, mod, k) => { await page.keyboard.down(mod); await page.keyboard.press(k); await page.keyboard.up(mod) }
const settle = (page, ms = 250) => page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
async function setTheme(page, t) { const cur = await page.evaluate(() => document.documentElement.dataset.theme); if (cur !== t) await click(page, '#themebtn'); await settle(page, 150) }

async function shot(page, name, theme, shows) {
  await settle(page, 200)
  await page.setViewport(VIEWPORT)
  const file = `${name}-${theme}.png`
  await page.screenshot({ path: join(out, file) })
  const errs = [...new Set(errors.get(page) ?? [])]
  errors.set(page, [])
  rows.push(`- ${file}: ${shows}. Console errors: ${errs.length ? errs.join(' | ') : 'none'}`)
  console.log('shot', file)
}

// ---- screens: each returns the page it shot and a description; cleanup runs after the shot ----
const S = []
const screen = (name, f) => S.push({ name, f })

// Home window ---------------------------------------------------------------
screen('home-projects', async ({ app, theme }) => {
  const p = app.home
  await click(p, '#nav-home'); await waitFor(p, '.hm-card'); await waitFor(p, '.hm-srow')
  await p.mouse.move(720, 4); await settle(p, 300) // park the pointer so no card shows hover
  await shot(p, 'home-projects', theme, 'Home window, Projects tab: needs-you / doing-now strip and 7 projects on 3 shelves')
})
screen('home-new-project', async ({ app, theme }) => {
  const p = app.home
  await click(p, '#nav-home'); await waitFor(p, '#hm-new')
  await click(p, '#hm-new'); await waitFor(p, '.k-dlg'); await type(p, 'Weekend scraper')
  await click(p, '#np-s'); await waitFor(p, '.k-pop')
  await shot(p, 'home-new-project', theme, 'New project dialog with a name typed and the kit Shelf select open')
  await press(p, 'Escape'); await press(p, 'Escape')
})
screen('home-shelf-menu', async ({ app, theme }) => {
  const p = app.home
  await click(p, '[data-act="shmenu"]'); await waitFor(p, '.pmenu')
  await shot(p, 'home-shelf-menu', theme, 'Shelf actions menu open on the first shelf')
  await press(p, 'Escape')
})
screen('claude-settings', async ({ app, theme }) => {
  const p = app.home
  await click(p, '#open-settings'); await waitFor(p, '.k-dlg')
  await shot(p, 'claude-settings', theme, 'Claude settings dialog (gear): sign-in mode, API key, budget')
  await click(p, '#ds-t-budgets'); await settle(p, 200)
  await shot(p, 'claude-settings-budgets', theme, 'Claude settings: Budgets tab')
  await click(p, '#ds-t-mcp'); await settle(p, 200)
  await shot(p, 'claude-settings-mcp', theme, 'Claude settings: Other apps tab')
  await click(p, '#ds-t-look'); await settle(p, 200)
  await shot(p, 'claude-settings-look', theme, 'Claude settings: Appearance tab')
  await press(p, 'Escape')
})
screen('editor', async ({ app, theme }) => {
  const p = app.home
  await click(p, '#nav-editor'); await waitFor(p, '.cm-content')
  await click(p, '.cm-content')
  await press(p, 'G'); await press(p, 'o'); await type(p, '// TODO: group revenue by currency'); await press(p, 'Escape') // dirty tab
  await click(p, '.trow', 'queries.sql'); await waitFor(p, '.tabs [role="tab"][aria-selected="true"]')
  await click(p, '.tabs [role="tab"]', 'orders_report.ts'); await settle(p, 300)
  await click(p, '.cm-content'); await press(p, 'g'); await press(p, 'g')
  await shot(p, 'editor', theme, 'Home window Editor: orders_report.ts (modified) and queries.sql tabs, file tree open')
})
screen('editor-visual', async ({ app, theme }) => {
  const p = app.home
  await press(p, 'g'); await press(p, 'g'); for (let i = 0; i < 5; i++) await press(p, 'j')
  await press(p, 'V'); for (let i = 0; i < 5; i++) await press(p, 'j')
  await p.waitForFunction(() => document.querySelector('.modepill .lb')?.textContent.toLowerCase().includes('visual'), { timeout: 4000 })
  await shot(p, 'editor-visual', theme, 'Visual line mode with 6 lines selected; status pill in Visual colour')
  await press(p, 'Escape')
})
screen('editor-terminal', async ({ app, theme }) => {
  const p = app.home
  await click(p, '#r-term'); await waitFor(p, '.term .xterm')
  await sleep(1200) // shell prompt
  await type(p, 'node -e "console.log(process.version)"'); await press(p, 'Enter')
  await p.waitForFunction(() => /v\d+\.\d+\.\d+/.test(document.querySelector('.term .xterm-rows')?.textContent ?? '') , { timeout: 8000 }).catch(() => {})
  await shot(p, 'editor-terminal', theme, 'Editor with the terminal panel open on the right after running a command')
  await click(p, '#r-term'); await settle(p, 200)
})
screen('netrw', async ({ app, theme }) => {
  const p = app.home
  await click(p, '.cm-content'); await press(p, 'Escape'); await type(p, '-')
  await waitFor(p, '.netrw [data-ne]')
  await shot(p, 'netrw', theme, 'Netrw directory buffer for the workspace folder')
})
screen('picker', async ({ app, theme }) => {
  const p = app.home
  await chord(p, 'Control', 'o'); await waitFor(p, '.picker input'); await type(p, 'ord')
  await waitFor(p, '.picker .res [role="option"], .picker .res .row, .picker .res > *')
  await shot(p, 'picker', theme, 'Go-to-file picker (Ctrl-O) with query "ord" and file preview')
  await press(p, 'Escape')
})
screen('editor-whichkey', async ({ app, theme }) => {
  const p = app.home
  await click(p, '.tabs [role="tab"]', 'orders_report.ts') // which-key only shows on a file, not the netrw buffer
  await click(p, '.cm-content'); await press(p, 'Escape'); await press(p, 'g')
  await waitFor(p, '.whichkey')
  await shot(p, 'editor-whichkey', theme, 'Which-key popover after g in Normal mode, key hints in the status bar')
  await press(p, 'Escape')
})
screen('palette', async ({ app, theme }) => {
  const p = app.home
  await click(p, '.cm-content'); await press(p, 'Escape')
  await chord(p, 'Control', 'k'); await waitFor(p, '.pal input')
  await shot(p, 'palette', theme, 'Command palette (Ctrl-K) in the Editor, empty query: what applies here')
  await type(p, 'go'); await settle(p, 200)
  await shot(p, 'palette-query', theme, 'Palette with query "go": matches first, then rows that do not apply with the reason')
  await press(p, 'Escape')
})
screen('help', async ({ app, theme }) => {
  const p = app.home
  await press(p, 'F1'); await waitFor(p, '.hp-gs')
  await shot(p, 'help', theme, 'Shortcut sheet (F1) in the Editor: this view first, then everywhere')
  await press(p, 'Escape')
})
screen('databases', async ({ app, theme }) => {
  const p = app.home
  await click(p, '#nav-db'); await waitFor(p, '#db-new')
  await click(p, '#db-new'); await waitFor(p, '#f-name')
  await type(p, 'Demo warehouse')
  await click(p, '[data-ty="duckdb"]'); await click(p, '#f-file'); await type(p, app.duckFile)
  await click(p, '#f-save'); await waitFor(p, '[data-tb]', 15000)
  await click(p, '#db-new'); await waitFor(p, '#f-name') // a second card that stays offline
  await type(p, 'Local scratch')
  await click(p, '[data-ty="duckdb"]'); await click(p, '#f-file'); await type(p, app.duckFile.replace('demo.duckdb', 'scratch.duckdb'))
  await click(p, '#f-save'); await settle(p, 300)
  await p.reload(); await p.setViewport({ width: VIEWPORT.width, height: VIEWPORT.height - 1, deviceScaleFactor: 1 }); await p.setViewport(VIEWPORT); await waitFor(p, '#nav-db'); await click(p, '#nav-db') // reconnect: only the first card is live, the scratch one stays offline
  await waitFor(p, '[data-tb]', 15000)
  await click(p, '[data-tb]', 'orders'); await settle(p, 200)
  await click(p, '.sqled .cm-content'); await press(p, 'Escape')
  for (const k of ['g', 'g', 'd', 'G', 'i']) await press(p, k) // drop the generated SELECT, then insert
  await type(p, "select c.country, count(*) as orders,\nround(sum(o.total), 2) as revenue,\nhistogram(o.status) as by_status,\nhistogram(floor(o.total / 50) * 50) as spend,\n[1, 2, 3] as l, {'a': 1, 'b': 'x'} as s\nfrom orders o join customers c on c.id = o.customer_id\ngroup by 1 order by revenue desc")
  await chord(p, 'Control', 'Enter')
  await waitFor(p, '#gridsc td', 15000)
  await press(p, 'Escape'); await press(p, '0') // scroll the long query back to its start
  await shot(p, 'databases', theme, 'Databases: DuckDB connection, schema tree, SQL editor and a result grid with list, struct and histogram cells')
  await p.focus('th[data-sort="2"]'); await press(p, 'p'); await waitFor(p, '#prof .stats')
  await shot(p, 'databases-profile', theme, 'Databases with the column profile panel open on revenue (press p on a header)')
  await press(p, 'Escape')
})

// House kit (the kit sheet opens through a window event; see src/renderer/kitdemo.ts) ----
screen('kit', async ({ app, theme }) => {
  const p = app.home
  await p.evaluate(() => window.dispatchEvent(new Event('urus:kit'))); await waitFor(p, '.k-dlg .ava')
  await settle(p, 300)
  await shot(p, 'kit', theme, 'House kit sheet: avatars, buttons, select, segmented, switch, chips, dot, cost, empty, lamps')
})
screen('kit-more', async ({ app, theme }) => {
  const p = app.home
  await p.evaluate(() => { const b = document.querySelector('.k-scrim.page .k-db'); b.scrollTop = b.scrollHeight }); await settle(p, 150)
  await shot(p, 'kit-more', theme, 'House kit sheet scrolled to the bottom: dialog and drawer previews, avatar sizes')
  await p.evaluate(() => { document.querySelector('.k-scrim.page .k-db').scrollTop = 0 })
})
screen('kit-select', async ({ app, theme }) => {
  const p = app.home
  await p.focus('#kd-sel'); await press(p, 'ArrowDown'); await waitFor(p, '.k-pop'); await press(p, 'ArrowDown')
  await shot(p, 'kit-select', theme, 'Popover select open with a disabled row that says why; second row active')
  await press(p, 'Escape'); await settle(p, 100)
  const open = await p.$('.k-pop'); if (open) throw new Error('select did not close on Esc')
  if (!(await p.$('.k-dlg'))) throw new Error('Esc closed the dialog instead of the select')
})
screen('kit-tooltip', async ({ app, theme }) => {
  const p = app.home
  await p.evaluate(() => document.activeElement?.blur()); const b = await p.waitForSelector('.k-dlg [data-tip]'); const r = await b.boundingBox()
  await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await waitFor(p, '.k-tip')
  await shot(p, 'kit-tooltip', theme, 'Tooltip with chord kbd over an icon button')
  await p.mouse.move(5, 5)
})
screen('kit-drawer', async ({ app, theme }) => {
  const p = app.home
  await click(p, '#kd-undo'); await click(p, '#kd-drw'); await waitFor(p, '.k-drw')
  await shot(p, 'kit-drawer', theme, 'Drawer over the kit dialog, toast with Undo behind')
  await press(p, 'Escape'); await press(p, 'Escape'); await settle(p, 150)
  if (await p.$('.k-scrim')) throw new Error('overlays did not close')
})

// Project window ------------------------------------------------------------
async function projectPage(app) {
  if (app.proj) return app.proj
  const p = app.home
  await click(p, '#nav-home'); await waitFor(p, '.hm-open[data-slug="atlas-api"]')
  await click(p, '.hm-open[data-slug="atlas-api"]')
  app.proj = await app.waitForProjectPage('atlas-api')
  watch(app.proj)
  await setTheme(app.proj, app.theme)
  await waitFor(app.proj, '.ss')
  return app.proj
}
screen('project-chat', async ({ app, theme }) => {
  const p = await projectPage(app)
  await settle(p, 600)
  await shot(p, 'project-chat', theme, 'Project window atlas-api, Sessions > Chat (no chats yet), brain/desk strip')
})
screen('project-agents', async ({ app, theme }) => {
  const p = await projectPage(app)
  await click(p, '#st-agents'); await waitFor(p, '#ss-agents .mold')
  await shot(p, 'project-agents', theme, 'Sessions > Agents: studio floor and the three molds (builder, reviewer, scout)')
})
screen('project-kanban', async ({ app, theme }) => {
  const p = await projectPage(app)
  await click(p, '#st-kanban'); await waitFor(p, '#ss-kanban .kc')
  await shot(p, 'project-kanban', theme, 'Sessions > Kanban wall. Doing/Needs seeds are recovered to Failed on load (by design); other states present')
})
screen('project-kanban-parked', async ({ app, theme }) => {
  const p = await projectPage(app)
  await click(p, '#ss-kanban .parked summary'); await waitFor(p, '#ss-kanban .parked .pk > *')
  await shot(p, 'project-kanban-parked', theme, 'Kanban with the Parked drawer open: Blocked and Failed cards with their reasons')
  await click(p, '#ss-kanban .parked summary'); await settle(p, 150)
})
screen('project-card', async ({ app, theme }) => {
  const p = await projectPage(app)
  await click(p, '.kc[data-id="C-7"]'); await waitFor(p, '.cdr')
  await shot(p, 'project-card', theme, 'Card drawer on C-7 (Review): goal, acceptance, evidence, files, history')
  await press(p, 'Escape'); await settle(p, 200)
})
screen('project-search', async ({ app, theme }) => {
  const p = await projectPage(app)
  await click(p, '#st-chat'); await settle(p, 150)
  await p.evaluate(() => document.activeElement?.blur()); await chord(p, 'Control', 'o')
  await waitFor(p, '.picker input'); await type(p, 'refund')
  await waitFor(p, '.picker .res mark', 10000)
  await shot(p, 'project-search', theme, 'Project search (Ctrl-O) for "refund": file and content hits grouped by file with preview')
  await press(p, 'Escape')
})
screen('project-editor', async ({ app, theme }) => {
  const p = await projectPage(app)
  await click(p, '#nav-editor'); await waitFor(p, '.trow')
  await click(p, '.trow', 'src'); await sleep(300)
  await click(p, '.trow', 'routes'); await sleep(300)
  await click(p, '.trow', 'orders.ts'); await waitFor(p, '.cm-content')
  await settle(p, 400)
  await shot(p, 'project-editor', theme, 'Project window Editor: atlas-api tree expanded, src/routes/orders.ts open')
})

// ---- run ----
const failures = []
for (const theme of themes) {
  const app = await launch({ port, label, build })
  build = false
  app.theme = theme
  watch(app.home)
  try {
    await setTheme(app.home, theme)
    for (const s of S) {
      if (only && !only.includes(s.name)) continue
      // project screens need the earlier home flow only for opening the project, which projectPage does itself
      try { await s.f({ app, theme }) } catch (e) {
        failures.push(`${s.name}-${theme}: ${e.message.split('\n')[0]}`)
        console.log('FAILED', s.name, theme, e.message.split('\n')[0])
        const pg = s.name.startsWith('project') && app.proj ? app.proj : app.home
        try { await pg.screenshot({ path: join(out, `FAILED-${s.name}-${theme}.png`) }) } catch { /* ignore */ }
        try { await press(pg, 'Escape') } catch { /* ignore */ }
      }
    }
  } finally {
    await app.close()
  }
}
writeFileSync(join(out, 'index.md'), `# Urus screenshots (${label}), 1440x900\n\n${rows.join('\n')}\n${failures.length ? `\n## Not reached\n${failures.map((f) => `- ${f}`).join('\n')}\n` : ''}`)
console.log(failures.length ? `Done with ${failures.length} failure(s)` : 'Done')
