import { basicSetup, EditorView } from 'codemirror'
import { EditorState, Prec } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { autocompletion } from '@codemirror/autocomplete'
import { sql } from '@codemirror/lang-sql'
import { getCM, vim } from '@replit/codemirror-vim'
import type { UrusApi } from '../shared/api'
import { DEFAULT_PORT, isFileEngine, isNumericType, previewSql, quoteIdent, sortRows, type Cell, type ConnectionDto, type ConnectionInput, type Engine, type QueryResult, type SchemaTable } from '../shared/db'
import { nestedView, treeLines, type Nested } from '../shared/nested'
import { chipText, colWidth, filterNames, isNumCol, profileColumn, pushRecent, queryName, sparkBins, toCsv, totals, type Recent } from '../shared/dbgrid'
import { ageText, displayPath } from '../shared/format'
import { statementAt } from '../shared/sql'
import { icon } from './icons'
import { dotHTML, emptyHTML, esc, kbdHTML, tip } from './kit'
import { modeInfo, type ModeKey } from './status'
import { urusTheme } from './theme'

export interface DbHooks {
  mode(key: ModeKey, label: string): void
  cmd(open: boolean): void // the ex prompt of the SQL editor is open
  toast(bold: string, rest?: string): void
  status(html: string): void // left part of the status bar while Databases is shown
}

const ENGINES: Record<Engine, { n: string; b: string; c: string }> = {
  duckdb: { n: 'DuckDB', b: 'Dk', c: '--butter' },
  postgres: { n: 'Postgres', b: 'Pg', c: '--sky' },
  mysql: { n: 'MySQL', b: 'My', c: '--apricot' },
  sqlite: { n: 'SQLite', b: 'Lt', c: '--mint' },
  sqlserver: { n: 'SQL Server', b: 'Ms', c: '--rose' },
}

const target = (e: Event) => e.target as HTMLElement
// 1875 -> 1,875 for measures; ids and anything that does not read as a plain number stay as they are
const groupDigits = (v: Cell): string => { const n = typeof v === 'number' ? v : typeof v === 'string' && /^-?\d{1,15}(\.\d+)?$/.test(v) ? Number(v) : NaN; return Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : String(v) }

type Schema = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ok'; alias: string; tables: SchemaTable[] }
const tkey = (t: SchemaTable) => (t.schema ? t.schema + '.' : '') + t.name
const RECENT_KEY = 'urus.db.recent'
const loadRecent = (): Recent[] => { try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((r) => typeof r?.sql === 'string' && typeof r?.at === 'number') : [] } catch { return [] } }
interface Draft extends ConnectionInput { hasPassword: boolean }

export class DbView {
  private conns: ConnectionDto[] = []
  private loaded = false
  private sel: string | null = null
  private schemas = new Map<string, Schema>()
  private open = new Map<string, Set<string>>() // expanded tables per connection
  private sqlText = new Map<string, string>() // per-connection SQL, in memory only
  private result: (QueryResult & { conn: string; pks: Set<string> }) | { kind: 'idle' } | { kind: 'running' } = { kind: 'idle' }
  private sort: { i: number; d: 1 | -1 } | null = null
  private runId = 0
  private status = '' // main's progress text, e.g. "Installing postgres extension…"
  private statusSink: ((m: string) => void) | null = null
  private shown: Cell[][] = [] // rows as drawn (after sorting): popovers read from here
  private pop: { el: HTMLElement; from: HTMLElement } | null = null
  private el: { conns: HTMLElement; schema: HTMLElement; schemaH: HTMLElement; grid: HTMLElement; foot: HTMLElement; conn: HTMLElement; drawer: HTMLElement; run: HTMLButtonElement; add: HTMLButtonElement; filter: HTMLInputElement; state: HTMLElement; prof: HTMLElement; recent: HTMLElement; tn: HTMLElement; explain: HTMLButtonElement; profBtn: HTMLButtonElement }
  private ed: EditorView
  private filter = ''
  private counts = new Map<string, number>() // row counts by connection + table, known after a count(*)
  private prof: number | null = null // column index shown in the profile panel
  private recent: Recent[] = loadRecent()
  private modeBound = false
  private drawerFrom: HTMLElement | null = null

  constructor(private root: HTMLElement, private api: UrusApi, private hooks: DbHooks) {
    root.innerHTML = `
      <section class="panel dbl" aria-label="Connections and tables">
        <h2>Connections <button class="k-btn sm" id="db-new" ${tip('New connection')}>${icon('plus', 16)}New</button></h2>
        <div class="conns" id="conns" role="list"></div>
        <h3 class="dbh"><span id="sch-h">Tables</span><span class="cnt" id="tbl-n"></span></h3>
        <div class="filt"><span class="gl">${icon('search', 14)}</span><input id="db-filter" placeholder="Filter tables" aria-label="Filter tables" spellcheck="false" autocomplete="off">${kbdHTML('/')}</div>
        <div class="schema" id="schema"></div>
        <div class="recent" id="recent" aria-label="Recent queries"></div>
      </section>
      <section class="q">
        <div class="qbox l1">
          <div class="sqled" role="group" aria-label="SQL query"></div>
          <div class="bar"><button class="k-btn pri" id="q-run">${icon('play', 16)}Run ${kbdHTML('Ctrl-Enter')}</button><button class="k-btn" id="q-explain" ${tip('Show the query plan')}>Explain</button><span class="sp"></span><span id="q-conn">No connection</span></div>
        </div>
        <div class="res">
          <div class="grid l1">
            <div class="resh"><b>Result</b><span id="res-state"></span><span class="sp"></span><button class="k-btn sm ghost" id="db-profile" ${tip('Profile a column', 'p')} hidden>${icon('grid', 14)}Profile</button></div>
            <div class="sc" id="gridsc"></div>
            <div class="foot" id="gridfoot" role="status"></div>
          </div>
          <aside class="prof l2" id="prof" aria-label="Column profile" hidden></aside>
        </div>
      </section>
      <div class="drawer" id="drawer" role="dialog" aria-label="Connection" hidden></div>`
    const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
    this.el = { conns: q('#conns'), schema: q('#schema'), schemaH: q('#sch-h'), grid: q('#gridsc'), foot: q('#gridfoot'), conn: q('#q-conn'), drawer: q('#drawer'), run: q('#q-run'), add: q('#db-new'), filter: q('#db-filter'), state: q('#res-state'), prof: q('#prof'), recent: q('#recent'), tn: q('#tbl-n'), explain: q('#q-explain'), profBtn: q('#db-profile') }
    this.ed = new EditorView({
      parent: q('.sqled'),
      state: EditorState.create({
        // the keymap goes before vim() so Ctrl-Enter works in every mode; completion only on Ctrl-Space, or its popup would eat the first Esc
        extensions: [Prec.highest(keymap.of([{ key: 'Ctrl-Enter', run: () => { void this.run(); return true } }])), vim(), autocompletion({ activateOnTyping: false }), basicSetup, sql(), EditorView.lineWrapping, urusTheme],
      }),
    })
    q('.sqled').addEventListener('focusin', (e) => hooks.cmd(target(e).closest('.cm-vim-panel') !== null))
    q('.sqled').addEventListener('focusout', () => hooks.cmd(false))
    this.el.run.onclick = () => { void this.run() }
    this.el.explain.onclick = () => { void this.run(true) }
    this.el.filter.addEventListener('input', () => { this.filter = this.el.filter.value; this.renderSchema() })
    this.el.filter.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (this.filter) { this.el.filter.value = ''; this.filter = ''; this.renderSchema() } else this.ed.focus() } })
    // "/" jumps to the table filter from anywhere in the view except a text field or the editor
    root.addEventListener('keydown', (e) => {
      const t = target(e)
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !t.closest('input,textarea,.cm-editor,[contenteditable]')) { e.preventDefault(); this.el.filter.focus(); this.el.filter.select() }
    })
    this.el.recent.addEventListener('click', (e) => { const r = target(e).closest<HTMLElement>('[data-rq]'); if (r) { this.setSql(this.recent[Number(r.dataset.rq)]?.sql ?? ''); this.ed.focus() } })
    this.el.profBtn.onclick = () => { if (this.prof !== null) this.closeProfile(true); else this.openProfile(this.sort?.i ?? 0) }
    this.el.prof.addEventListener('click', (e) => { if (target(e).closest('#prof-x')) this.closeProfile(true) })
    this.el.prof.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.closeProfile(true) } })
    this.el.foot.addEventListener('click', (e) => { if (target(e).closest('#db-export')) void this.exportCsv() })
    this.el.add.onclick = () => this.form(null)
    this.el.conns.addEventListener('click', (e) => {
      const ed = target(e).closest<HTMLElement>('[data-ed]')
      if (ed) return this.form(this.conns.find((c) => c.id === ed.dataset.ed) ?? null)
      const c = target(e).closest<HTMLElement>('[data-c]')
      if (c) this.select(c.dataset.c!)
    })
    this.el.conns.addEventListener('keydown', (e) => {
      const c = target(e)
      if ((e.key === 'Enter' || e.key === ' ') && c.dataset.c) { e.preventDefault(); this.select(c.dataset.c) }
    })
    this.el.schema.addEventListener('click', (e) => {
      if (target(e).closest('#db-retry') && this.sel) return void this.loadSchema(this.sel)
      const t = target(e).closest<HTMLElement>('[data-tb]')
      if (t) this.toggleTable(t.dataset.tb!)
    })
    this.el.schema.addEventListener('keydown', (e) => {
      const t = target(e)
      if ((e.key === 'Enter' || e.key === ' ') && t.dataset.tb) { e.preventDefault(); this.toggleTable(t.dataset.tb) }
    })
    const sortBy = (th: HTMLElement) => {
      const i = Number(th.dataset.sort)
      this.sort = this.sort?.i === i ? { i, d: this.sort.d === 1 ? -1 : 1 } : { i, d: 1 }
      this.renderGrid()
      if (this.prof !== null) this.openProfile(i)
      this.el.grid.querySelector<HTMLElement>(`[data-sort="${i}"]`)?.focus()
    }
    this.el.grid.addEventListener('click', (e) => { const th = target(e).closest<HTMLElement>('[data-sort]'); if (th) sortBy(th) })
    this.el.grid.addEventListener('keydown', (e) => {
      const th = target(e)
      if ((e.key === 'Enter' || e.key === ' ') && th.dataset.sort) { e.preventDefault(); sortBy(th) }
      if (e.key === 'p' && th.dataset.sort && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); this.openProfile(Number(th.dataset.sort), th) }
    })
    this.el.drawer.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.closeForm() } })
    this.el.grid.addEventListener('click', (e) => { const n = target(e).closest<HTMLElement>('[data-n]'); if (n) this.popover(n) })
    this.el.grid.addEventListener('keydown', (e) => {
      const n = target(e)
      if ((e.key === 'Enter' || e.key === ' ') && n.dataset.n) { e.preventDefault(); this.popover(n) }
    })
    document.addEventListener('pointerdown', (e) => { if (this.pop && !this.pop.el.contains(e.target as Node)) this.closePop(false) })
    api.onDbStatus((m) => {
      this.status = m
      this.statusSink?.(m)
      if (this.result.kind === 'running') this.renderGrid()
      if (this.sel && this.schemas.get(this.sel)?.state === 'loading') this.renderSchema()
    })
    this.renderAll()
  }

  /** True when the DOM node is the SQL editor (vim ex commands are global; vim.ts asks). */
  ownsEditor(node: Element | null | undefined): boolean { return !!node && this.ed.dom.contains(node) }

  // Shown: first time loads the saved connections; always reports the SQL editor's mode and focuses it.
  async activate(): Promise<void> {
    if (!this.modeBound) {
      const cm = getCM(this.ed)
      if (cm) {
        cm.on('vim-mode-change', (e: { mode: string; subMode?: string }) => { const m = modeInfo(e.mode, e.subMode); this.hooks.mode(m.key, m.label) })
        this.modeBound = true
      }
    }
    this.hooks.mode('normal', 'Normal')
    if (!this.loaded) {
      this.loaded = true
      this.conns = await this.api.dbList().catch(() => [])
      if (!this.sel && this.conns[0]) this.select(this.conns[0].id)
      else this.renderAll()
    }
    this.ed.focus()
  }

  private get current(): ConnectionDto | undefined { return this.conns.find((c) => c.id === this.sel) }

  private select(id: string): void {
    if (this.sel) this.sqlText.set(this.sel, this.ed.state.doc.toString())
    this.sel = id
    this.setSql(this.sqlText.get(id) ?? '')
    this.result = { kind: 'idle' }
    this.sort = null
    this.prof = null
    this.runId++
    this.el.run.disabled = false
    this.el.explain.disabled = false // a run that is now stale will not get to do it
    if (!this.schemas.has(id)) void this.loadSchema(id)
    this.renderAll()
  }

  private setSql(text: string): void {
    this.ed.dispatch({ changes: { from: 0, to: this.ed.state.doc.length, insert: text } })
  }

  private async loadSchema(id: string): Promise<void> {
    this.schemas.set(id, { state: 'loading' })
    this.renderSchema()
    const r = await this.api.dbSchema(id).catch((e) => ({ kind: 'error' as const, message: String(e?.message ?? e) }))
    this.schemas.set(id, r.kind === 'ok' ? { state: 'ok', alias: r.alias, tables: r.tables } : { state: 'error', message: r.message })
    if (!this.open.has(id)) this.open.set(id, new Set())
    this.renderConns()
    this.renderSchema()
    const c = this.conns.find((x) => x.id === id)
    // file databases count fast; a server could be asked to scan a huge table, so those count only when opened
    if (r.kind === 'ok' && c && isFileEngine(c.engine)) for (const t of r.tables.filter((x) => x.kind !== 'view').slice(0, 24)) await this.loadCount(id, t)
  }

  private toggleTable(name: string): void {
    const id = this.sel
    const c = this.current
    const sch = id ? this.schemas.get(id) : undefined
    const tb = sch?.state === 'ok' ? sch.tables.find((x) => tkey(x) === name) : undefined
    if (!id || !c || !tb) return
    const set = this.open.get(id) ?? this.open.set(id, new Set()).get(id)!
    const opening = !set.has(name)
    if (opening) set.add(name); else set.delete(name)
    this.renderSchema()
    this.el.schema.querySelector<HTMLElement>(`[data-tb="${CSS.escape(name)}"]`)?.focus()
    if (opening) { this.setSql(previewSql(tb.schema, tb.name)); void this.run().then(() => this.loadCount(id, tb)) }
  }

  // ---- running ----
  private async run(explain = false): Promise<void> {
    const c = this.current // none is fine: the session still reads files by path
    const { from, to, head } = this.ed.state.selection.main
    const picked = this.ed.state.sliceDoc(from, to)
    // a selection runs as written (several statements allowed); otherwise only the statement under the cursor
    const text = picked.trim() ? picked : statementAt(this.ed.state.doc.toString(), head)
    const sent = explain && !/^\s*explain\b/i.test(text) ? 'EXPLAIN ' + text.trim().replace(/;\s*$/, '') : text
    const id = ++this.runId
    if (c) this.sqlText.set(c.id, this.ed.state.doc.toString())
    this.result = { kind: 'running' }
    this.el.run.disabled = true
    this.el.explain.disabled = true
    this.renderGrid()
    const r = await this.api.dbQuery(c?.id ?? null, sent).catch((e): QueryResult => ({ kind: 'error', message: String(e?.message ?? e) }))
    if (id !== this.runId) return // another run or a connection switch took over
    this.el.run.disabled = false
    this.el.explain.disabled = false
    this.sort = null
    this.result = { ...r, conn: c?.name ?? 'No connection', pks: c ? this.pkColumns(c.id, text) : new Set() }
    if (r.kind === 'ok' && !explain) { this.recent = pushRecent(this.recent, text, Date.now()); try { localStorage.setItem(RECENT_KEY, JSON.stringify(this.recent)) } catch { /* private mode: the list lives for this session */ } }
    this.renderGrid()
    this.renderRecent()
  }

  // Row count of an opened table, asked once; failures leave the count unknown.
  private async loadCount(id: string, t: SchemaTable): Promise<void> {
    const key = id + '|' + tkey(t)
    if (this.counts.has(key)) return
    const r = await this.api.dbQuery(id, `SELECT count(*) FROM ${(t.schema ? [t.schema, t.name] : [t.name]).map(quoteIdent).join('.')}`).catch(() => null)
    const n = r?.kind === 'ok' ? Number(r.rows[0]?.[0]) : NaN
    if (Number.isFinite(n) && this.sel === id) { this.counts.set(key, n); this.renderSchema() }
  }

  // Result columns named like a primary key of a table the query mentions get the key marker.
  private pkColumns(id: string, text: string): Set<string> {
    const s = this.schemas.get(id)
    const out = new Set<string>()
    if (s?.state !== 'ok') return out
    const words = new Set(text.toLowerCase().match(/[\w.]+/g) ?? [])
    for (const t of s.tables) if (words.has(t.name.toLowerCase()) || words.has(tkey(t).toLowerCase())) for (const col of t.columns) if (col.pk) out.add(col.name)
    return out
  }

  // ---- rendering ----
  private renderAll(): void { this.renderConns(); this.renderSchema(); this.renderGrid(); this.renderRecent() }

  /** Re-send the status bar content: the shell clears it whenever the view changes. */
  paintStatus(): void {
    const c = this.current
    const st = c ? this.schemas.get(c.id)?.state : undefined
    const r = this.result
    const conn = !c ? '<span class="it">No connection</span>'
      : `<span class="it"><b>${esc(c.name)}</b> <span class="mut">(${ENGINES[c.engine].n})</span></span><span class="it">${st === 'ok' ? dotHTML('ready', 'Connected') + 'Connected' : st === 'loading' ? dotHTML('working', 'Connecting') + 'Connecting' : st === 'error' ? dotHTML('failed', 'Could not connect') + 'Could not connect' : dotHTML('off', 'Not connected') + 'Not connected'}</span>`
    const res = r.kind === 'ok' ? `<span class="it t"><b class="tab">${r.rows.length.toLocaleString('en-US')}</b>${r.rows.length === 1 ? 'row' : 'rows'}</span><span class="it t"><b class="tab">${r.ms}</b>ms</span>` : r.kind === 'running' ? '<span class="it">Running</span>' : r.kind === 'error' ? '<span class="it err">Query failed</span>' : ''
    this.hooks.status(conn + res)
  }

  private renderRecent(): void {
    const now = Date.now()
    this.el.recent.innerHTML = this.recent.length === 0 ? '' : `<h3 class="dbh">Recent queries</h3>` + this.recent.slice(0, 4).map((r, i) =>
      `<button class="rq" data-rq="${i}" title="${esc(r.sql)}"><span class="q1">${esc(queryName(r.sql))}</span><span class="age">${esc(ageText(r.at, now))}</span></button>`).join('')
  }

  private renderConns(): void {
    this.el.conns.innerHTML = this.conns.length === 0
      ? emptyHTML({ title: 'No connections yet', hint: 'Press New to add one.' })
      : this.conns.map((c) => {
        const T = ENGINES[c.engine]
        const where = isFileEngine(c.engine) ? displayPath(c.file) : c.host + (c.database ? ' / ' + c.database : '')
        const st = this.schemas.get(c.id)?.state
        const status = st === 'ok' ? dotHTML('ready', 'Connected') + 'Connected' : st === 'loading' ? dotHTML('working', 'Connecting') + 'Connecting' : st === 'error' ? dotHTML('failed', 'Could not connect') + 'Could not connect' : dotHTML('off', 'Not connected') + 'Not connected'
        const right = st === 'ok' ? `<span class="k-chip eng">${T.n}</span>` : `<button type="button" class="k-btn sm" ${tip(st === 'error' ? 'Try again' : 'Connect to ' + c.name)}>${st === 'loading' ? 'Connecting' : st === 'error' ? 'Retry' : 'Connect'}</button>`
        return `<div class="conn l2${c.id === this.sel ? ' on' : ''}" data-c="${esc(c.id)}" tabindex="0" role="listitem" aria-current="${c.id === this.sel}" title="${esc(c.engine === 'duckdb' || c.engine === 'sqlite' ? c.file : where)}"><span class="dtile" aria-hidden="true">${icon('db', 20)}</span><span class="txt"><span class="nm">${esc(c.name)}</span><span class="sub st-${st ?? 'off'}">${status}</span></span>${right}<button class="cedit" data-ed="${esc(c.id)}" aria-label="Edit ${esc(c.name)}" ${tip('Edit connection')}>${icon('edit')}</button></div>`
      }).join('')
    const c = this.current
    const sc = c ? this.schemas.get(c.id) : undefined
    this.el.conn.textContent = c ? (sc?.state === 'ok' ? `${c.name} · ${sc.alias}` : c.name) : 'No connection'
    this.paintStatus()
  }

  private renderSchema(): void {
    const c = this.current
    const s = c ? this.schemas.get(c.id) : undefined
    this.el.tn.textContent = s?.state === 'ok' ? String(s.tables.length) : ''
    if (!c) this.el.schema.innerHTML = emptyHTML({ title: 'No connection', hint: 'Pick or add a connection, or query a file by its path.' })
    else if (!s || s.state === 'loading') this.el.schema.innerHTML = `<div class="empty"><span class="spin" role="status" aria-label="Loading schema"></span>${this.status ? `<span>${esc(this.status)}</span>` : ''}</div>`
    else if (s.state === 'error') this.el.schema.innerHTML = emptyHTML({ title: 'Could not connect', hint: s.message, action: '<button class="k-btn" id="db-retry">Retry</button>' })
    else {
      const open = this.open.get(c.id) ?? new Set<string>()
      const list = filterNames(s.tables, this.filter)
      this.el.schema.innerHTML = list.length === 0 ? emptyHTML({ title: s.tables.length ? 'No table matches' : 'No tables', hint: s.tables.length ? `Nothing named like "${this.filter}".` : `Alias ${s.alias}` }) : list.map((t) => {
        const k = tkey(t)
        const o = open.has(k)
        const n = this.counts.get(c.id + '|' + k)
        const tail = t.kind === 'view' ? '<span class="rc">view</span>' : n === undefined ? '' : `<span class="rc">${n.toLocaleString('en-US')} rows</span>`
        return `<div class="trow" data-tb="${esc(k)}" tabindex="0" role="button" aria-expanded="${o}">${icon('chev', 0, 'chev' + (o ? ' open' : ''))}${icon('grid')}<b>${esc(k)}</b>${tail}</div>`
          + (o ? t.columns.map((col) => `<div class="col"><span class="pk">${col.pk ? 'key' : ''}</span>${esc(col.name)}<span class="ty">${esc(col.type)}</span></div>`).join('') : '')
      }).join('')
    }
  }

  private setState(kind: 'idle' | 'running' | 'ok' | 'error'): void {
    this.el.state.innerHTML = kind === 'ok' ? '<span class="k-chip ok">Finished</span>' : kind === 'running' ? '<span class="k-chip warm">Running</span>' : kind === 'error' ? '<span class="k-chip bad">Failed</span>' : ''
  }

  private renderGrid(): void {
    this.closePop(false)
    const r = this.result
    const { grid: sc, foot: ft } = this.el
    this.setState(r.kind === 'idle' ? 'idle' : r.kind === 'running' ? 'running' : r.kind === 'error' ? 'error' : 'ok')
    this.el.profBtn.hidden = r.kind !== 'ok' || r.rows.length === 0
    if (r.kind === 'idle') {
      sc.innerHTML = emptyHTML({ title: 'Results show up here', hint: 'Pick a table on the left, or write a query.' })
      ft.textContent = this.current ? 'Ready' : 'Pick a connection, then a table.'
    } else if (r.kind === 'running') {
      sc.innerHTML = `<div class="empty"><span class="spin" role="status" aria-label="Running"></span>${this.status ? `<span>${esc(this.status)}</span>` : ''}</div>`
      ft.textContent = this.status || 'Running'
    } else if (r.kind === 'error') {
      sc.innerHTML = emptyHTML({ title: 'Query failed', hint: r.message })
      ft.innerHTML = '<span class="err">Error</span>'
    } else if (r.rows.length === 0) {
      sc.innerHTML = emptyHTML({ title: 'No rows came back', hint: 'The query ran fine, nothing matched.' })
      ft.innerHTML = `<span>0 rows</span><span>${r.ms} ms</span><span>${esc(r.conn)}</span>`
    } else {
      const rows: Cell[][] = this.sort ? sortRows(r.rows, this.sort.i, this.sort.d, r.columns[this.sort.i]?.type) : r.rows
      this.shown = rows
      const numeric = r.columns.map((c, i) => isNumCol(c, r.rows, i))
      const widths = r.columns.map((c, i) => colWidth(c.name, rows.slice(0, 50).map((row) => this.cellText(row[i], c.type))))
      const aria = (i: number) => (this.sort?.i === i ? (this.sort.d > 0 ? 'ascending' : 'descending') : 'none')
      const sums = totals(rows, numeric)
      const total = rows.length > 1 && sums.some((x) => x !== undefined)
        ? `<tfoot><tr class="tot"><td class="rn"${sums[0] === undefined ? ' colspan="2"' : ''}>Total</td>${sums.slice(sums[0] === undefined ? 1 : 0).map((x) => `<td class="${x === undefined ? '' : 'r'}">${x === undefined ? '' : esc(x.toLocaleString('en-US', { maximumFractionDigits: 2 }))}</td>`).join('')}</tr></tfoot>` : ''
      sc.innerHTML = `<table style="width:${48 + widths.reduce((a, b) => a + b, 0)}px"><colgroup><col style="width:48px">${widths.map((w) => `<col style="width:${w}px">`).join('')}</colgroup><thead><tr><th class="r">#</th>${r.columns.map((c, i) => `<th data-sort="${i}" tabindex="0" aria-sort="${aria(i)}" class="${numeric[i] ? 'r' : ''}${this.prof === i ? ' pf' : ''}" title="${esc(c.name + (c.type ? ' ' + c.type : ''))}"><span class="hn">${r.pks.has(c.name) ? '<span class="pkk">key</span>' : ''}${esc(c.name)}<svg class="srt" viewBox="0 0 10 14" aria-hidden="true"><path class="u" d="M5 1 1.5 5.5h7z"/><path class="d" d="M5 13 1.5 8.5h7z"/></svg></span>${c.type ? `<small>${esc(c.type.length > 24 ? c.type.slice(0, 23) + '…' : c.type)}</small>` : ''}</th>`).join('')}</tr></thead><tbody>${rows.map((row, n) => `<tr><td class="rn">${n + 1}</td>${row.map((v, i) => this.cellHtml(v, r.columns[i]?.type ?? '', numeric[i], n, i, /(^|_)id$/i.test(r.columns[i]?.name ?? ''))).join('')}</tr>`).join('')}<tr class="fill" aria-hidden="true"><td colspan="${r.columns.length + 1}"></td></tr></tbody>${total}</table>`
      ft.innerHTML = `<b>${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'row' : 'rows'}</b><span>${r.ms} ms</span>${r.truncated ? '<span>First 1,000 rows shown</span>' : ''}<button class="k-btn sm ghost" id="db-export" ${tip('Copy the rows as CSV')}>${icon('send', 14)}Export (CSV to clipboard)</button><span class="sp"></span><span class="hint">Click a header to sort. Press ${kbdHTML('p')} to profile a column.</span>`
    }
    this.syncProfile()
    this.paintStatus()
  }

  private cellText(v: Cell, type = ''): string {
    if (typeof v === 'string') return v.split('\n')[0]
    if (v === null) return 'NULL'
    if (typeof v !== 'object') return String(v)
    return this.sparkOf(v, type) ? 'x'.repeat(14) : chipText(v) ?? ''
  }

  // Bars for a histogram-like cell: a MAP of numbers, or a list of 5+ numbers.
  private sparkOf(v: Cell, type = ''): { h: number; tip: string }[] | null {
    const view = nestedView(v, type)
    if (view.kind === 'bars' && view.bars.every((b) => /^-?\d+(\.\d+)?$/.test(b.key))) return view.bars.map((b) => ({ h: b.h, tip: b.key + ': ' + b.value }))
    if (Array.isArray(v) && v.length >= 5 && v.every((x) => typeof x === 'number')) return sparkBins(v as number[]).map((h, i) => ({ h, tip: String(i + 1) }))
    return null
  }

  private cellHtml(v: Cell, type: string, numeric: boolean, n: number, i: number, isId = false): string {
    if (v === null) return '<td><span class="nul">NULL</span></td>'
    if (typeof v === 'string' && (v.includes('\n') || v.length > 240)) return `<td class="nest" data-n="${n}:${i}" tabindex="0" role="button" aria-haspopup="dialog" aria-label="Show full text">${esc(v.split('\n')[0])}</td>`
    if (typeof v !== 'object') return `<td class="${numeric ? 'r' : ''}">${esc(numeric && !isId ? groupDigits(v) : v)}</td>`
    const open = `<td class="nest" data-n="${n}:${i}" tabindex="0" role="button" aria-haspopup="dialog" aria-label="Show full value, ${Array.isArray(v) ? 'list' : 'record'}">`
    const bars = this.sparkOf(v, type)
    if (bars) return `${open}<span class="spark" role="img" aria-label="Histogram, ${bars.length} bars">${bars.map((b) => `<i style="height:${Math.round(b.h * 100)}%" title="${esc(b.tip)}"></i>`).join('')}</span></td>`
    const m = nestedView(v, type) // a MAP of numbers with words as keys (histogram of a status): "paid 1,125 · pending 374"
    if (m.kind === 'bars') {
      const parts = m.bars.slice(0, 2).map((x) => `<span>${esc(x.key)} <b>${esc(groupDigits(x.value))}</b></span>`)
      const rest = m.bars.length - 2 + m.more
      if (rest > 0) parts.push(`<span>+${rest}</span>`)
      return `${open}<span class="nch" title="${esc(m.bars.map((x) => `${x.key}: ${x.value}`).join(', '))}">${parts.join('<span aria-hidden="true">·</span>')}</span></td>`
    }
    return `${open}<span class="nch">${esc(chipText(v) ?? '')}</span></td>`
  }

  // ---- column profile (computed from the loaded rows) ----
  private syncProfile(): void {
    const r = this.result
    if (this.prof === null || r.kind !== 'ok' || r.rows.length === 0 || this.prof >= r.columns.length) { this.prof = null; this.el.prof.hidden = true; return }
    const i = this.prof
    const col = r.columns[i]
    const p = profileColumn(r.rows, i, col.type, Math.min(12, Math.max(3, r.rows.length)))
    const unique = p.top.length > 0 && p.top.every((t) => t.count === 1)
    const f = (v: string | null) => (v === null ? 'none' : esc(/^-?\d+(\.\d+)?$/.test(v) ? Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }) : v.length > 18 ? v.slice(0, 17) + '…' : v))
    this.el.prof.hidden = false
    this.el.prof.innerHTML = `<div class="ph"><b>${esc(col.name)}</b><button class="k-x" id="prof-x" aria-label="Close profile" ${tip('Close', 'Esc')}>${icon('x', 14)}</button></div>${col.type ? `<span class="k-chip mono">${esc(col.type)}</span>` : ''}
      <div class="stats"><div><small>Nulls</small><b>${p.nulls}</b></div><div><small>Distinct</small><b>${p.distinct}</b></div><div><small>Min</small><b>${f(p.min)}</b></div><div><small>Max</small><b>${f(p.max)}</b></div></div>
      ${p.bins.length ? `<h4>Distribution</h4><div class="dist" role="img" aria-label="Distribution of ${esc(col.name)}">${p.bins.map((h) => `<i style="height:${Math.max(3, Math.round(h * 100))}%"></i>`).join('')}</div><div class="edges"><span>${f(p.min)}</span><span>${f(p.max)}</span></div>` : ''}
      <h4>Top values</h4>${unique ? '<span class="k-hint">All values unique.</span>' : p.top.length ? p.top.map((t) => `<div class="tv"><span class="v" title="${esc(t.value)}">${esc(t.value)}</span><span class="k-meter"><i style="width:${Math.round(t.share * 100)}%"></i></span><span class="c">${t.count}</span></div>`).join('') : '<span class="k-hint">All values are NULL.</span>'}
      <span class="k-hint">From the ${p.total.toLocaleString('en-US')} loaded rows.</span>`
    this.el.grid.querySelectorAll('th.pf').forEach((t) => t.classList.remove('pf'))
    this.el.grid.querySelector(`th[data-sort="${i}"]`)?.classList.add('pf')
  }

  private openProfile(i: number, from?: HTMLElement): void {
    this.prof = i
    this.syncProfile()
    if (!from && !this.el.prof.hidden) { this.el.prof.tabIndex = -1; this.el.prof.focus() }
  }

  private closeProfile(refocus: boolean): void {
    const i = this.prof
    this.prof = null
    this.syncProfile()
    this.el.grid.querySelectorAll('th.pf').forEach((t) => t.classList.remove('pf'))
    if (refocus) (this.el.grid.querySelector<HTMLElement>(`[data-sort="${i}"]`) ?? this.el.profBtn).focus()
  }

  private async exportCsv(): Promise<void> {
    const r = this.result
    if (r.kind !== 'ok') return
    try {
      await navigator.clipboard.writeText(toCsv(r.columns, this.sort ? this.shown : r.rows))
      this.hooks.toast('Copied', ` ${r.rows.length} rows as CSV`)
    } catch { this.hooks.toast('Could not copy', ' The clipboard refused the write') }
  }

  // Full value as an indented tree under the clicked cell. Esc or a click outside closes it; Esc returns focus to the cell.
  private popover(td: HTMLElement): void {
    this.closePop(false)
    const r = this.result
    if (r.kind !== 'ok' || !td.dataset.n) return
    const [n, i] = td.dataset.n.split(':').map(Number)
    const type = r.columns[i]?.type ?? ''
    const lines = treeLines(this.shown[n]?.[i] ?? null, type)
    const el = document.createElement('div')
    el.className = 'pop'
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-label', `${r.columns[i]?.name ?? 'Value'} (${type})`)
    el.tabIndex = -1
    el.innerHTML = `<div class="ph"><b>${esc(r.columns[i]?.name ?? '')}</b><span class="ty">${esc(type)}</span><kbd>Esc</kbd></div><div class="pt">${lines.map((l) => `<div style="padding-left:${l.depth * 16}px">${esc(l.text)}</div>`).join('')}</div>`
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.closePop(true) } })
    document.body.appendChild(el)
    const b = td.getBoundingClientRect()
    el.style.left = Math.max(8, Math.min(b.left, innerWidth - el.offsetWidth - 8)) + 'px'
    el.style.top = Math.max(8, Math.min(b.bottom + 6, innerHeight - el.offsetHeight - 8)) + 'px'
    this.pop = { el, from: td }
    el.focus()
  }

  private closePop(refocus: boolean): void {
    if (!this.pop) return
    const { el, from } = this.pop
    this.pop = null
    el.remove()
    if (refocus && from.isConnected) from.focus()
  }

  // ---- connection form ----
  private form(c: ConnectionDto | null): void {
    this.drawerFrom = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const d: Draft = c
      ? { id: c.id, name: c.name, engine: c.engine, host: c.host, port: c.port, database: c.database, user: c.user, file: c.file, hasPassword: c.hasPassword }
      : { name: '', engine: 'duckdb', host: '', port: null, database: '', user: '', file: '', hasPassword: false }
    let typed: string | undefined // undefined = untouched
    let clear = false
    const dr = this.el.drawer
    dr.hidden = false
    const field = (id: string) => dr.querySelector<HTMLInputElement>('#' + id)
    const read = () => {
      d.name = field('f-name')?.value ?? d.name
      if (isFileEngine(d.engine)) d.file = field('f-file')?.value ?? d.file
      else {
        d.host = field('f-host')?.value ?? d.host
        const p = (field('f-port')?.value ?? '').trim()
        d.port = p === '' ? null : Number(p)
        d.database = field('f-db')?.value ?? d.database
        d.user = field('f-user')?.value ?? d.user
      }
      const pw = field('f-pw')?.value
      if (pw) { typed = pw; clear = false }
    }
    const input = (): ConnectionInput => {
      read()
      const { hasPassword: _h, ...rest } = d
      return { ...rest, password: clear ? null : typed }
    }
    const draw = () => {
      const sq = isFileEngine(d.engine)
      const pwHint = clear ? 'Saved password will be removed' : d.hasPassword ? 'Saved, type to replace' : 'Optional'
      dr.innerHTML = `<h3>${c ? 'Edit connection' : 'New connection'}</h3>
        <div class="types" role="group" aria-label="Engine">${(Object.keys(ENGINES) as Engine[]).map((k) => `<button data-ty="${k}" aria-pressed="${k === d.engine}"><span class="dbadge" style="--c:var(${ENGINES[k].c});width:24px;height:24px;border-radius:8px;font-size:10px">${ENGINES[k].b}</span>${ENGINES[k].n}</button>`).join('')}</div>
        <label class="fld">Name<input id="f-name" value="${esc(d.name)}" placeholder="My database"></label>
        ${sq ? `<label class="fld">Database file<input id="f-file" value="${esc(d.file)}" placeholder="${d.engine === 'duckdb' ? 'C:\\data\\warehouse.duckdb' : 'C:\\data\\app.db'}" spellcheck="false"></label>`
          : `<div class="fld two"><label class="fld">Host<input id="f-host" value="${esc(d.host)}" spellcheck="false"></label><label class="fld">Port<input id="f-port" inputmode="numeric" value="${d.port ?? ''}"></label></div>
        <label class="fld">Database<input id="f-db" value="${esc(d.database)}" spellcheck="false"></label>
        <div class="fld two even"><label class="fld">User<input id="f-user" value="${esc(d.user)}" spellcheck="false"></label><label class="fld">Password<input id="f-pw" type="password" autocomplete="new-password" placeholder="${pwHint}"></label></div>
        ${d.hasPassword && !clear ? '<div><button class="k-btn sm" id="f-clearpw">Remove saved password</button></div>' : ''}`}
        <div class="testrow"><button class="k-btn sm" id="f-test">${icon('send', 16)}Test connection</button><span class="testres" id="testres" role="status"></span></div>
        <div class="acts">${c ? '<button class="k-btn sm warn" id="f-del">Delete</button>' : ''}<span class="sp"></span><button class="k-btn sm" id="f-cancel">Cancel</button><button class="k-btn pri" id="f-save">Save</button></div>`
      const res = dr.querySelector<HTMLElement>('#testres')!
      dr.querySelectorAll<HTMLElement>('[data-ty]').forEach((b) => (b.onclick = () => {
        read()
        const next = b.dataset.ty as Engine
        if (next === d.engine) return
        if (d.port === DEFAULT_PORT[d.engine]) d.port = DEFAULT_PORT[next]
        if (!isFileEngine(next) && !d.host) d.host = 'localhost'
        d.engine = next
        draw()
        dr.querySelector<HTMLElement>(`[data-ty="${next}"]`)?.focus()
      }))
      const clearBtn = dr.querySelector<HTMLElement>('#f-clearpw')
      if (clearBtn) clearBtn.onclick = () => { read(); clear = true; typed = undefined; draw(); field('f-pw')?.focus() }
      dr.querySelector<HTMLElement>('#f-cancel')!.onclick = () => this.closeForm()
      dr.querySelector<HTMLElement>('#f-test')!.onclick = async () => {
        res.className = 'testres'
        res.innerHTML = '<span class="spin"></span> Connecting'
        this.statusSink = (m) => { if (m) res.textContent = m }
        const r = await this.api.dbTest(input()).catch((e) => ({ kind: 'error' as const, message: String(e?.message ?? e) }))
        this.statusSink = null
        res.className = 'testres ' + (r.kind === 'ok' ? 'ok' : 'bad')
        res.textContent = r.kind === 'ok' ? `Connected in ${r.ms} ms, ${r.version.length > 48 ? r.version.slice(0, 48) + '…' : r.version}` : r.message
      }
      dr.querySelector<HTMLElement>('#f-save')!.onclick = async () => {
        const r = await this.api.dbSave(input()).catch((e) => ({ kind: 'error' as const, message: String(e?.message ?? e) }))
        if (r.kind === 'error') { res.className = 'testres bad'; res.textContent = r.message; return }
        const saved = r.connection
        this.conns = await this.api.dbList().catch(() => this.conns)
        this.schemas.delete(saved.id) // settings may have changed: reconnect
        this.closeForm()
        if (this.sel === saved.id) { void this.loadSchema(saved.id); this.renderAll() } else this.select(saved.id)
        this.hooks.toast('Saved', ' ' + saved.name)
      }
      const del = dr.querySelector<HTMLElement>('#f-del')
      if (del && c) {
        del.onclick = async () => {
          if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Click again to delete'; return }
          try { await this.api.dbDelete(c.id) } catch (e) {
            const res = dr.querySelector<HTMLElement>('#testres')!
            res.className = 'testres bad'
            res.textContent = String((e as Error)?.message ?? e)
            del.dataset.sure = ''
            del.textContent = 'Delete'
            return
          }
          this.conns = await this.api.dbList().catch(() => [])
          for (const m of [this.schemas, this.open, this.sqlText]) m.delete(c.id)
          this.closeForm()
          this.sel = null
          this.result = { kind: 'idle' }
          this.setSql('')
          if (this.conns[0]) this.select(this.conns[0].id); else this.renderAll()
        }
      }
    }
    draw()
    field('f-name')!.focus()
  }

  private closeForm(): void {
    this.el.drawer.hidden = true
    const back = this.drawerFrom
    this.drawerFrom = null
    ;(back?.isConnected ? back : this.el.add).focus()
  }
}
