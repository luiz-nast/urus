import { existsSync } from 'node:fs'
import { DuckDBInstance, type DuckDBConnection } from '@duckdb/node-api'
import { MAX_ROWS, type Cell, type QueryResult, type SchemaResult, type SchemaTable, type TestResult } from '../../shared/db'
import { splitStatements } from '../../shared/sql'
import { aliasFor, attachSql, EXTENSION, quoteId, scrub, sqlStr, type Target } from './connstr'

export type Attachable = Target & { id: string; name: string }
type Rows = Cell[][]

// One in-memory DuckDB for the whole app. Saved connections are ATTACHed under a safe alias,
// so queries can join across them. Operations run one at a time (USE and ATTACH are session state).
export class DuckSession {
  private conn: Promise<DuckDBConnection> | null = null
  private loaded = new Set<string>()
  private attached = new Map<string, { alias: string; sig: string }>()
  private secrets = new Set<string>()
  private chain: Promise<unknown> = Promise.resolve()
  private seq = 0

  constructor(private onStatus: (message: string) => void = () => {}) {}

  private lock<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn)
    this.chain = run.catch(() => {})
    return run
  }

  private get c(): Promise<DuckDBConnection> {
    return (this.conn ??= DuckDBInstance.create(':memory:').then((i) => i.connect()))
  }

  private async rows(sql: string): Promise<Rows> {
    return (await (await this.c).runAndReadAll(sql)).getRowsJson() as Rows
  }

  // DuckDB errors echo connection strings: nothing leaves here with a password in it.
  private msg(e: unknown): string {
    const m = e instanceof Error ? e.message : String(e)
    return scrub(m, this.secrets) || 'Unknown error'
  }

  private async ensureExt(t: Target): Promise<void> {
    const ext = EXTENSION[t.engine]
    if (!ext || this.loaded.has(ext.name)) return
    const c = await this.c
    this.onStatus(`Installing ${ext.name} extension…`)
    await c.run(ext.install)
    await c.run(`LOAD ${ext.name}`)
    this.loaded.add(ext.name)
    this.onStatus('')
  }

  // ATTACH would quietly create a new empty file for a typo'd path
  private checkFile(t: Target): void {
    if ((t.engine === 'duckdb' || t.engine === 'sqlite') && !existsSync(t.file)) throw new Error(`File not found: ${t.file || '(no file chosen)'}`)
  }

  private remember(t: Target): void { if (t.password) this.secrets.add(t.password) }

  // Attach (or re-attach after the settings changed) and return the alias.
  private async attach(t: Attachable): Promise<string> {
    this.remember(t)
    const sig = JSON.stringify([t.engine, t.file, t.host, t.port, t.database, t.user, t.password])
    const old = this.attached.get(t.id)
    if (old?.sig === sig) return old.alias
    this.checkFile(t)
    const c = await this.c
    if (old) { await c.run('USE memory'); await c.run(`DETACH DATABASE IF EXISTS ${quoteId(old.alias)}`); this.attached.delete(t.id) }
    await this.ensureExt(t)
    const alias = old?.alias ?? aliasFor(t.name, [...this.attached.values()].map((a) => a.alias))
    await c.run(attachSql(t, alias))
    this.attached.set(t.id, { alias, sig })
    return alias
  }

  test(t: Target): Promise<TestResult> {
    return this.lock(async () => {
      const t0 = performance.now()
      this.remember(t)
      const alias = `urus_test_${++this.seq}`
      let on = false
      try {
        this.checkFile(t)
        await this.ensureExt(t)
        const c = await this.c
        await c.run(attachSql(t, alias)); on = true
        await c.run(`SELECT count(*) FROM duckdb_tables() WHERE database_name = ${sqlStr(alias)}`)
        const version = String((await this.rows('SELECT version()'))[0][0])
        return { kind: 'ok', version: `DuckDB ${version}`, ms: Math.round(performance.now() - t0) }
      } catch (e) {
        this.onStatus('')
        return { kind: 'error', message: this.msg(e) }
      } finally {
        if (on) await (await this.c).run(`DETACH DATABASE IF EXISTS ${quoteId(alias)}`).catch(() => {})
      }
    })
  }

  detach(id: string): Promise<void> {
    return this.lock(async () => {
      const a = this.attached.get(id)
      if (!a) return
      this.attached.delete(id)
      const c = await this.c
      await c.run('USE memory').catch(() => {})
      await c.run(`DETACH DATABASE IF EXISTS ${quoteId(a.alias)}`).catch(() => {})
    })
  }

  schema(t: Attachable): Promise<SchemaResult> {
    return this.lock(async () => {
      try {
        const alias = await this.attach(t)
        const db = sqlStr(alias)
        const hide = new Set(['main', 'public', 'dbo', t.database])
        const skip = "('information_schema','pg_catalog','sys','INFORMATION_SCHEMA')"
        const tabs = await this.rows(`SELECT schema_name, table_name FROM duckdb_tables() WHERE database_name = ${db} AND schema_name NOT IN ${skip} AND NOT internal`)
        const views = await this.rows(`SELECT schema_name, view_name FROM duckdb_views() WHERE database_name = ${db} AND schema_name NOT IN ${skip} AND NOT internal`)
        const cols = await this.rows(`SELECT schema_name, table_name, column_name, data_type FROM duckdb_columns() WHERE database_name = ${db} AND schema_name NOT IN ${skip} AND NOT internal ORDER BY schema_name, table_name, column_index`)
        let pks: Rows
        try { pks = await this.rows(`SELECT schema_name, table_name, constraint_column_names FROM duckdb_constraints() WHERE database_name = ${db} AND constraint_type = 'PRIMARY KEY'`) } catch {
          pks = (await this.rows(`SELECT table_schema, table_name, [column_name] FROM information_schema.key_column_usage WHERE table_catalog = ${db}`).catch(() => [])) as Rows
        }
        const pkSet = new Set(pks.flatMap(([s, tb, names]) => (names as string[]).map((n) => `${s}\0${tb}\0${n}`)))
        const out = new Map<string, SchemaTable>()
        const add = (s: string, name: string, kind: 'table' | 'view') => out.set(`${s}\0${name}`, { schema: hide.has(s) ? null : s, name, kind, columns: [] })
        for (const [s, n] of tabs) add(String(s), String(n), 'table')
        for (const [s, n] of views) add(String(s), String(n), 'view')
        for (const [s, n, col, type] of cols) out.get(`${s}\0${n}`)?.columns.push({ name: String(col), type: String(type), pk: pkSet.has(`${s}\0${n}\0${col}`) })
        // scanners such as SQLite do not list view columns in duckdb_columns(): ask for them, a few views at most
        for (const [key, tb] of [...out].filter(([, x]) => x.kind === 'view' && x.columns.length === 0).slice(0, 50)) {
          const [s, n] = key.split('\0')
          const d = await this.rows(`DESCRIBE ${quoteId(alias)}.${'"' + s.replaceAll('"', '""') + '"'}.${'"' + n.replaceAll('"', '""') + '"'}`).catch(() => [])
          tb.columns = d.map((r) => ({ name: String(r[0]), type: String(r[1]), pk: false }))
        }
        const tables = [...out.values()].sort((a, b) => (a.schema ?? '').localeCompare(b.schema ?? '') || a.name.localeCompare(b.name))
        return { kind: 'ok', alias, tables }
      } catch (e) { this.onStatus(''); return { kind: 'error', message: this.msg(e) } }
    })
  }

  // Runs every statement; the last one's rows are the result (capped at MAX_ROWS, one more is read to know about truncation).
  query(t: Attachable | null, sql: string): Promise<QueryResult> {
    return this.lock(async () => {
      const stmts = splitStatements(typeof sql === 'string' ? sql : '')
      if (stmts.length === 0) return { kind: 'error', message: 'Nothing to run: the query is empty' }
      const t0 = performance.now()
      try {
        const c = await this.c
        if (t) await c.run(`USE ${quoteId(await this.attach(t))}`)
        for (const s of stmts.slice(0, -1)) await c.run(s.text)
        const r = await c.runAndReadUntil(stmts[stmts.length - 1].text, MAX_ROWS + 1)
        const all = r.getRowsJson() as Rows
        const types = r.columnTypes().map(String)
        return {
          kind: 'ok',
          columns: r.columnNames().map((name, i) => ({ name, type: types[i] ?? '' })),
          rows: all.slice(0, MAX_ROWS),
          truncated: all.length > MAX_ROWS,
          ms: Math.max(0, Math.round(performance.now() - t0)),
        }
      } catch (e) { this.onStatus(''); return { kind: 'error', message: this.msg(e) } }
    })
  }

  async close(): Promise<void> {
    const c = await this.conn?.catch(() => null)
    c?.closeSync()
    this.conn = null
  }
}
