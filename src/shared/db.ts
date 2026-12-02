export type Engine = 'postgres' | 'mysql' | 'sqlite' | 'sqlserver'
export const ENGINES: Engine[] = ['postgres', 'mysql', 'sqlite', 'sqlserver']
export const DEFAULT_PORT: Record<Engine, number | null> = { postgres: 5432, mysql: 3306, sqlite: null, sqlserver: 1433 }
export const MAX_ROWS = 1000

export type Cell = string | number | boolean | null

// What the renderer sees: never the password, only whether one is stored.
export interface ConnectionDto {
  id: string
  name: string
  engine: Engine
  host: string
  port: number | null
  database: string
  user: string
  file: string // sqlite only
  hasPassword: boolean
}

// password: undefined keeps the stored one, a string replaces it, null clears it.
export interface ConnectionInput extends Omit<ConnectionDto, 'id' | 'hasPassword'> {
  id?: string
  password?: string | null
}

export interface SchemaColumn { name: string; type: string; pk: boolean }
export interface SchemaTable { name: string; kind: 'table' | 'view'; columns: SchemaColumn[] }
export interface QueryColumn { name: string; type: string }

export type SaveResult = { kind: 'ok'; connection: ConnectionDto } | { kind: 'error'; message: string }
export type TestResult = { kind: 'ok'; version: string; ms: number } | { kind: 'error'; message: string }
export type SchemaResult = { kind: 'ok'; tables: SchemaTable[] } | { kind: 'error'; message: string }
export type QueryResult =
  | { kind: 'ok'; columns: QueryColumn[]; rows: Cell[][]; truncated: boolean; ms: number }
  | { kind: 'error'; message: string }

// Numbers numeric, strings by locale (digits natural), NULL always last. Returns a new array.
export function sortRows(rows: Cell[][], col: number, dir: 1 | -1): Cell[][] {
  const cmp = (a: Cell, b: Cell): number => {
    if (typeof a === 'number' && typeof b === 'number') return a - b
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' })
  }
  return rows.slice().sort((r1, r2) => {
    const a = r1[col], b = r2[col]
    if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1
    return cmp(a, b) * dir
  })
}

// "SELECT * FROM t" starter for a clicked table; quotes names that are not plain identifiers.
export function previewSql(engine: Engine, table: string): string {
  const [open, close] = engine === 'mysql' ? ['`', '`'] : engine === 'sqlserver' ? ['[', ']'] : ['"', '"']
  const plain = /^[A-Za-z_]\w*$/
  const name = table.split('.').map((p) => (plain.test(p) ? p : open + p.replaceAll(close, close + close) + close)).join('.')
  return engine === 'sqlserver' ? `SELECT TOP 100 * FROM ${name};` : `SELECT * FROM ${name} LIMIT 100;`
}
