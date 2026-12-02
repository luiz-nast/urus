import { MAX_ROWS, type Cell, type QueryColumn, type SchemaTable } from '../../shared/db'

// Everything a driver returns before it is made serialisable.
export interface RawResult { columns: QueryColumn[]; rows: unknown[][]; truncated: boolean }
export interface Driver {
  test(): Promise<string> // server version
  schema(): Promise<SchemaTable[]>
  query(sql: string): Promise<RawResult>
}

export function cell(v: unknown): Cell {
  if (v === null || v === undefined) return null
  if (typeof v === 'string' || typeof v === 'boolean') return v
  if (typeof v === 'number') return Number.isFinite(v) ? v : String(v)
  if (typeof v === 'bigint') return v >= BigInt(Number.MIN_SAFE_INTEGER) && v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v.toString()
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? 'Invalid Date' : v.toISOString()
  if (v instanceof Uint8Array) return `<${v.byteLength} bytes>`
  try { return JSON.stringify(v) } catch { return String(v) }
}

// pg reports a refused connection as an AggregateError with an empty message (one cause per address tried)
export const errText = (e: unknown): string => {
  const x = e as { message?: string; code?: string; errors?: { message?: string; code?: string }[] }
  const subs = x?.errors?.map((y) => y.message || y.code).filter(Boolean).join('; ')
  return (typeof e === 'string' ? e : x?.message || subs || x?.code) || 'Unknown error'
}

// Keeps the first MAX_ROWS rows of an already fetched result (shortcut: pg/mysql/mssql load it all first).
export function capRows(rows: unknown[][]): { rows: unknown[][]; truncated: boolean } {
  return rows.length > MAX_ROWS ? { rows: rows.slice(0, MAX_ROWS), truncated: true } : { rows, truncated: false }
}

// Flat information_schema rows -> tables. Row: [schema, table, tableType, column, type, isPk]
export function groupSchema(rows: unknown[][], hideSchema: string | null): SchemaTable[] {
  const out = new Map<string, SchemaTable>()
  for (const [schema, table, ttype, col, type, pk] of rows) {
    const name = schema === hideSchema || schema == null ? String(table) : `${schema}.${table}`
    let t = out.get(name)
    if (!t) out.set(name, (t = { name, kind: /view/i.test(String(ttype)) ? 'view' : 'table', columns: [] }))
    t.columns.push({ name: String(col), type: String(type), pk: pk === true || pk === 1 || pk === '1' })
  }
  return [...out.values()]
}

export const TIMEOUT_MS = 8000
