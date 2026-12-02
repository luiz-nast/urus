import { basicSetup, EditorView } from 'codemirror'
import { EditorState, Prec } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { autocompletion } from '@codemirror/autocomplete'
import { sql } from '@codemirror/lang-sql'
import { getCM, vim } from '@replit/codemirror-vim'
import type { UrusApi } from '../shared/api'
import { DEFAULT_PORT, isFileEngine, isNumericType, previewSql, sortRows, type Cell, type ConnectionDto, type ConnectionInput, type Engine, type QueryResult, type SchemaTable } from '../shared/db'
import { nestedView, treeLines, type Nested } from '../shared/nested'
import { statementAt } from '../shared/sql'
import { icon } from './icons'
import { modeInfo, type ModeKey } from './status'
import { urusTheme } from './theme'

export interface DbHooks {
  mode(key: ModeKey, label: string): void
  cmd(open: boolean): void // the ex prompt of the SQL editor is open
  toast(bold: string, rest?: string): void
}

const ENGINES: Record<Engine, { n: string; b: string; c: string }> = {
  duckdb: { n: 'DuckDB', b: 'Dk', c: '--butter' },
  postgres: { n: 'Postgres', b: 'Pg', c: '--sky' },
  mysql: { n: 'MySQL', b: 'My', c: '--apricot' },
  sqlite: { n: 'SQLite', b: 'Lt', c: '--mint' },
  sqlserver: { n: 'SQL Server', b: 'Ms', c: '--rose' },
}

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const target = (e: Event) => e.target as HTMLElement

type Schema = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ok'; alias: string; tables: SchemaTable[] }
const tkey = (t: SchemaTable) => (t.schema ? t.schema + '.' : '') + t.name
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
  private el: { conns: HTMLElement; schema: HTMLElement; schemaH: HTMLElement; grid: HTMLElement; foot: HTMLElement; conn: HTMLElement; drawer: HTMLElement; run: HTMLButtonElement; add: HTMLButtonElement }
  private ed: EditorView
  private modeBound = false
  private drawerFrom: HTMLElement | null = null

  constructor(private root: HTMLElement, private api: UrusApi, private hooks: DbHooks) {
    root.innerHTML = `
      <section class="panel" aria-label="Connections">
        <h2>Connections <button class="smallbtn" id="db-new">${icon('plus', 16)}New</button></h2>
        <div class="conns" id="conns" role="list"></div>
      </section>
      <section class="panel" aria-label="Schema">
        <h2 id="sch-h">Schema</h2>
        <div class="schema" id="schema"></div>
      </section>
      <section class="q">
        <div class="qbox">
          <div class="sqled" role="group" aria-label="SQL query"></div>
          <div class="bar"><button class="primary" id="q-run">${icon('play', 16)}Run</button><kbd>Ctrl-Enter</kbd><span class="sp"></span><span id="q-conn">No connection</span></div>
        </div>
        <div class="grid"><div class="sc" id="gridsc"></div><div class="foot" id="gridfoot" role="status"></div></div>
      </section>
      <div class="drawer" id="drawer" role="dialog" aria-label="Connection" hidden></div>`
    const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
    this.el = { conns: q('#conns'), schema: q('#schema'), schemaH: q('#sch-h'), grid: q('#gridsc'), foot: q('#gridfoot'), conn: q('#q-conn'), drawer: q('#drawer'), run: q('#q-run'), add: q('#db-new') }
    this.ed = new EditorView({
      parent: q('.sqled'),
      state: EditorState.create({
        // the keymap goes before vim() so Ctrl-Enter works in every mode; completion only on Ctrl-Space, or its popup would eat the first Esc
        extensions: [Prec.highest(keymap.of([{ key: 'Ctrl-Enter', run: () => { void this.run(); return true } }])), vim(), autocompletion({ activateOnTyping: false }), basicSetup, sql(), urusTheme],
      }),
    })
    q('.sqled').addEventListener('focusin', (e) => hooks.cmd(target(e).closest('.cm-vim-panel') !== null))
    q('.sqled').addEventListener('focusout', () => hooks.cmd(false))
    this.el.run.onclick = () => { void this.run() }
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
      this.el.grid.querySelector<HTMLElement>(`[data-sort="${i}"]`)?.focus()
    }
    this.el.grid.addEventListener('click', (e) => { const th = target(e).closest<HTMLElement>('[data-sort]'); if (th) sortBy(th) })
    this.el.grid.addEventListener('keydown', (e) => {
      const th = target(e)
      if ((e.key === 'Enter' || e.key === ' ') && th.dataset.sort) { e.preventDefault(); sortBy(th) }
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
    this.runId++
    this.el.run.disabled = false // a run that is now stale will not get to do it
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
    if (opening) { this.setSql(previewSql(tb.schema, tb.name)); void this.run() }
  }

  // ---- running ----
  private async run(): Promise<void> {
    const c = this.current // none is fine: the session still reads files by path
    const { from, to, head } = this.ed.state.selection.main
    const picked = this.ed.state.sliceDoc(from, to)
    // a selection runs as written (several statements allowed); otherwise only the statement under the cursor
    const text = picked.trim() ? picked : statementAt(this.ed.state.doc.toString(), head)
    const id = ++this.runId
    if (c) this.sqlText.set(c.id, this.ed.state.doc.toString())
    this.result = { kind: 'running' }
    this.el.run.disabled = true
    this.renderGrid()
    const r = await this.api.dbQuery(c?.id ?? null, text).catch((e): QueryResult => ({ kind: 'error', message: String(e?.message ?? e) }))
    if (id !== this.runId) return // another run or a connection switch took over
    this.el.run.disabled = false
    this.sort = null
    this.result = { ...r, conn: c?.name ?? 'No connection', pks: c ? this.pkColumns(c.id, text) : new Set() }
    this.renderGrid()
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
  private renderAll(): void { this.renderConns(); this.renderSchema(); this.renderGrid() }

  private renderConns(): void {
    this.el.conns.innerHTML = this.conns.length === 0
      ? '<div class="empty" style="height:auto;padding:40px 16px"><b>No connections yet</b><span>Press New to add one.</span></div>'
      : this.conns.map((c) => {
        const T = ENGINES[c.engine]
        const where = isFileEngine(c.engine) ? c.file : c.host + (c.database ? ' / ' + c.database : '')
        const live = this.schemas.get(c.id)?.state === 'ok'
        return `<div class="conn${c.id === this.sel ? ' on' : ''}" data-c="${esc(c.id)}" tabindex="0" role="listitem" aria-current="${c.id === this.sel}"><span class="dbadge" style="--c:var(${T.c})">${T.b}</span><span class="txt"><div class="nm">${esc(c.name)}</div><div class="sub">${T.n}, ${esc(where)}</div></span>${live ? '<span class="live">connected</span>' : ''}<button class="ed" data-ed="${esc(c.id)}" aria-label="Edit ${esc(c.name)}">${icon('edit')}</button></div>`
      }).join('')
    const c = this.current
    const sc = c ? this.schemas.get(c.id) : undefined
    this.el.conn.textContent = c ? (sc?.state === 'ok' ? `${c.name} · ${sc.alias}` : c.name) : 'No connection'
  }

  private renderSchema(): void {
    const c = this.current
    const s = c ? this.schemas.get(c.id) : undefined
    this.el.schemaH.textContent = 'Schema'
    if (!c) this.el.schema.innerHTML = '<div class="empty"><b>No connection</b><span>Pick or add a connection, or query a file by its path.</span></div>'
    else if (!s || s.state === 'loading') this.el.schema.innerHTML = `<div class="empty"><span class="spin" role="status" aria-label="Loading schema"></span>${this.status ? `<span>${esc(this.status)}</span>` : ''}</div>`
    else if (s.state === 'error') this.el.schema.innerHTML = `<div class="empty"><b class="bad" style="color:var(--coral)">Could not connect</b><span style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(s.message)}</span><button class="primary" id="db-retry" style="margin-top:10px">Retry</button></div>`
    else {
      const open = this.open.get(c.id) ?? new Set<string>()
      this.el.schema.innerHTML = `<div class="trow" style="color:var(--text-3);cursor:default">${icon('db')}Tables (${s.tables.length}), alias&nbsp;<code>${esc(s.alias)}</code></div>` + s.tables.map((t) => {
        const k = tkey(t)
        const o = open.has(k)
        return `<div class="trow" data-tb="${esc(k)}" tabindex="0" role="button" aria-expanded="${o}">${icon('chev', 0, 'chev' + (o ? ' open' : ''))}${icon('grid')}<b style="font-weight:600;color:var(--text)">${esc(k)}</b>${t.kind === 'view' ? '<span class="vw">view</span>' : ''}</div>`
          + (o ? t.columns.map((col) => `<div class="col"><span class="${col.pk ? 'pk' : ''}">${col.pk ? 'key' : ''}</span>${esc(col.name)}<span class="ty">${esc(col.type)}</span></div>`).join('') : '')
      }).join('')
    }
  }

  private renderGrid(): void {
    this.closePop(false)
    const r = this.result
    const { grid: sc, foot: ft } = this.el
    if (r.kind === 'idle') {
      sc.innerHTML = '<div class="empty"><b>Results show up here</b><span>Pick a table on the left, or write a query.</span></div>'
      ft.textContent = this.current ? 'Ready' : 'Pick a connection, then a table.'
    } else if (r.kind === 'running') {
      sc.innerHTML = `<div class="empty"><span class="spin" role="status" aria-label="Running"></span>${this.status ? `<span>${esc(this.status)}</span>` : ''}</div>`
      ft.textContent = this.status || 'Running'
    } else if (r.kind === 'error') {
      sc.innerHTML = `<div class="empty"><b class="bad">Query failed</b><span>${esc(r.message)}</span></div>`
      ft.innerHTML = '<span class="err">Error</span>'
    } else if (r.rows.length === 0) {
      sc.innerHTML = '<div class="empty" style="min-height:100%"><b>No rows came back</b><span>The query ran fine, nothing matched.</span></div>'
      ft.innerHTML = `<span>0 rows in ${r.ms} ms</span><span>${esc(r.conn)}</span>`
    } else {
      const rows: Cell[][] = this.sort ? sortRows(r.rows, this.sort.i, this.sort.d, r.columns[this.sort.i]?.type) : r.rows
      this.shown = rows
      const numeric = r.columns.map((c, i) => isNumericType(c.type) || (!c.type && typeof r.rows.find((row) => row[i] !== null)?.[i] === 'number'))
      const aria = (i: number) => (this.sort?.i === i ? (this.sort.d > 0 ? 'ascending' : 'descending') : 'none')
      sc.innerHTML = `<table><thead><tr><th class="r">#</th>${r.columns.map((c, i) => `<th data-sort="${i}" tabindex="0" aria-sort="${aria(i)}" class="${numeric[i] ? 'r' : ''}">${r.pks.has(c.name) ? '<span class="pkk" title="Primary key">key</span>' : ''}${esc(c.name)}${c.type ? `<span class="ty" title="${esc(c.type)}">${esc(c.type.length > 24 ? c.type.slice(0, 23) + '…' : c.type)}</span>` : ''}${icon('chev', 0, 'srt')}</th>`).join('')}</tr></thead><tbody>${rows.map((row, n) => `<tr><td class="rn">${n + 1}</td>${row.map((v, i) => this.cellHtml(v, r.columns[i]?.type ?? '', numeric[i], n, i)).join('')}</tr>`).join('')}</tbody></table>`
      ft.innerHTML = `<span>${rows.length} ${rows.length === 1 ? 'row' : 'rows'} in ${r.ms} ms</span>${r.truncated ? '<span>First 1,000 rows shown</span>' : ''}<span>${esc(r.conn)}</span><span>Click a column header to sort</span>`
    }
  }

  private cellHtml(v: Cell, type: string, numeric: boolean, n: number, i: number): string {
    if (v === null) return '<td><span class="nul">NULL</span></td>'
    if (typeof v !== 'object') return `<td class="${numeric ? 'r' : ''}">${esc(v)}</td>`
    const view: Nested = nestedView(v, type)
    const open = `<td class="nest" data-n="${n}:${i}" tabindex="0" role="button" aria-haspopup="dialog" aria-label="Show full value, ${view.kind === 'bars' ? 'histogram' : view.kind}">`
    const more = (k: number) => (k > 0 ? `<span class="more">+${k}</span>` : '')
    switch (view.kind) {
      case 'list': return `${open}<span class="chips">${view.chips.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}${more(view.more)}</span></td>`
      case 'bars': return `${open}<span class="spark" role="img" aria-label="${view.bars.length + view.more} values">${view.bars.map((b) => `<i style="height:${Math.round(b.h * 100)}%" title="${esc(b.key + ': ' + b.value)}"></i>`).join('')}</span>${more(view.more)}</td>`
      case 'scalar': return `<td>${esc(String(v))}</td>`
      default: return `${open}<span class="chips">${view.pairs.map((p) => `<span class="kv"><b>${esc(p.k)}</b>${view.kind === 'map' ? ' → ' : ': '}${esc(p.v)}</span>`).join('')}${more(view.more)}</span></td>`
    }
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
        ${d.hasPassword && !clear ? '<div><button class="smallbtn" id="f-clearpw">Remove saved password</button></div>' : ''}`}
        <div class="testrow"><button class="smallbtn" id="f-test">${icon('send', 16)}Test connection</button><span class="testres" id="testres" role="status"></span></div>
        <div class="acts">${c ? '<button class="smallbtn danger" id="f-del">Delete</button>' : ''}<span class="sp"></span><button class="smallbtn" id="f-cancel">Cancel</button><button class="primary" id="f-save">Save</button></div>`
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
