import type { ConnectionInput, QueryResult, SchemaResult, TestResult } from '../../shared/db'
import { cell, errText, type Driver } from './common'
import { postgresDriver, mysqlDriver, sqlserverDriver } from './engines'
import { sqliteDriver } from './sqlite'

export type Target = Omit<ConnectionInput, 'password'> & { password: string | null }

export function driverFor(t: Target): Driver {
  switch (t.engine) {
    case 'sqlite': return sqliteDriver(t.file)
    case 'postgres': return postgresDriver(t)
    case 'mysql': return mysqlDriver(t)
    case 'sqlserver': return sqlserverDriver(t)
  }
}

const since = (t0: number) => Math.max(0, Math.round(performance.now() - t0))

// Errors become values: nothing here throws across IPC.
export async function testConnection(d: Driver): Promise<TestResult> {
  const t0 = performance.now()
  try { return { kind: 'ok', version: await d.test(), ms: since(t0) } } catch (e) { return { kind: 'error', message: errText(e) } }
}
export async function loadSchema(d: Driver): Promise<SchemaResult> {
  try { return { kind: 'ok', tables: await d.schema() } } catch (e) { return { kind: 'error', message: errText(e) } }
}
export async function runQuery(d: Driver, sql: string): Promise<QueryResult> {
  if (typeof sql !== 'string' || sql.trim() === '') return { kind: 'error', message: 'Nothing to run: the query is empty' }
  const t0 = performance.now()
  try {
    const r = await d.query(sql)
    return { kind: 'ok', columns: r.columns, rows: r.rows.map((row) => row.map(cell)), truncated: r.truncated, ms: since(t0) }
  } catch (e) { return { kind: 'error', message: errText(e) } }
}
