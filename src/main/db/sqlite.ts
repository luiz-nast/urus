import { DatabaseSync } from 'node:sqlite'
import { existsSync } from 'node:fs'
import { MAX_ROWS, type SchemaTable } from '../../shared/db'
import type { Driver, RawResult } from './common'

// One short-lived handle per operation; node:sqlite is synchronous, so no pool is worth it.
function open(file: string): DatabaseSync {
  if (!file || !existsSync(file)) throw new Error(`File not found: ${file || '(no file chosen)'}`)
  return new DatabaseSync(file)
}
const use = <T>(file: string, fn: (db: DatabaseSync) => T): Promise<T> => {
  let db: DatabaseSync | null = null
  try { db = open(file); return Promise.resolve(fn(db)) } catch (e) { return Promise.reject(e) } finally { db?.close() }
}

export const sqliteDriver = (file: string): Driver => ({
  test: () => use(file, (db) => 'SQLite ' + (db.prepare('SELECT sqlite_version() AS v').get() as { v: string }).v),

  schema: () => use(file, (db) => {
    const objs = db.prepare("SELECT name, type FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string; type: string }[]
    return objs.map<SchemaTable>((o) => ({
      name: o.name,
      kind: o.type === 'view' ? 'view' : 'table',
      columns: (db.prepare(`PRAGMA table_info("${o.name.replaceAll('"', '""')}")`).all() as { name: string; type: string; pk: number }[])
        .map((c) => ({ name: c.name, type: c.type || '', pk: c.pk > 0 })),
    }))
  }),

  query: (sql) => use(file, (db): RawResult => {
    const st = db.prepare(sql)
    st.setReadBigInts(true)
    st.setReturnArrays(true)
    const columns = st.columns().map((c) => ({ name: c.name, type: (c.type ?? '').toLowerCase() }))
    const rows: unknown[][] = []
    let truncated = false
    // iterate, not all(): stop reading at the cap
    for (const r of st.iterate() as Iterable<unknown[]>) {
      if (rows.length >= MAX_ROWS) { truncated = true; break }
      rows.push(r)
    }
    return { columns, rows, truncated }
  }),
})
