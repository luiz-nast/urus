export type Engine = 'duckdb' | 'sqlite' | 'postgres' | 'mysql' | 'sqlserver'
export const ENGINES: Engine[] = ['duckdb', 'sqlite', 'postgres', 'mysql', 'sqlserver']
export const DEFAULT_PORT: Record<Engine, number | null> = { duckdb: null, sqlite: null, postgres: 5432, mysql: 3306, sqlserver: 1433 }
export const isFileEngine = (e: Engine): boolean => e === 'duckdb' || e === 'sqlite'
export const MAX_ROWS = 1000

// DuckDB's JSON form of a value: BIGINT/HUGEINT/DECIMAL/dates arrive as strings, LIST as array, STRUCT as object, MAP as [{key, value}].
export type Cell = string | number | boolean | null | Cell[] | { [k: string]: Cell }

// What the renderer sees: never the password, only whether one is stored.
export interface ConnectionDto {
  id: string
  name: string
  engine: Engine
  host: string
  port: number | null
  database: string
  user: string
  file: string // duckdb and sqlite only
  hasPassword: boolean
}

// password: undefined keeps the stored one, a string replaces it, null clears it.
export interface ConnectionInput extends Omit<ConnectionDto, 'id' | 'hasPassword'> {
  id?: string
  password?: string | null
}

export interface SchemaColumn { name: string; type: string; pk: boolean }
// schema: null for the catalog's default schema (main/public), so names stay short.
export interface SchemaTable { schema: string | null; name: string; kind: 'table' | 'view'; columns: SchemaColumn[] }
export interface QueryColumn { name: string; type: string }

export type SaveResult = { kind: 'ok'; connection: ConnectionDto } | { kind: 'error'; message: string }
export type TestResult = { kind: 'ok'; version: string; ms: number } | { kind: 'error'; message: string }
export type SchemaResult = { kind: 'ok'; alias: string; tables: SchemaTable[] } | { kind: 'error'; message: string }
export type QueryResult =
  | { kind: 'ok'; columns: QueryColumn[]; rows: Cell[][]; truncated: boolean; ms: number }
  | { kind: 'error'; message: string }

const NUM_TYPE = /^(U?(TINY|SMALL|BIG|HUGE)?INT(EGER)?\d*|FLOAT\d*|DOUBLE|REAL|DECIMAL|NUMERIC)(\(|$)/i
export const isNumericType = (type: string): boolean => NUM_TYPE.test(type.trim())
const NUM_TEXT = /^-?\d+(\.\d+)?$/
const INT_TEXT = /^-?\d+$/

function cmp(a: Cell, b: Cell, numeric: boolean): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  const x = typeof a === 'string' ? a : JSON.stringify(a), y = typeof b === 'string' ? b : JSON.stringify(b)
  if (numeric || (NUM_TEXT.test(x) && NUM_TEXT.test(y))) {
    // BIGINT/HUGEINT text is compared exactly; decimals through Number
    if (INT_TEXT.test(x) && INT_TEXT.test(y)) { const d = BigInt(x) - BigInt(y); return d < 0n ? -1 : d > 0n ? 1 : 0 }
    const nx = Number(x), ny = Number(y)
    if (!Number.isNaN(nx) && !Number.isNaN(ny)) return nx - ny
  }
  return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' })
}

// Numeric columns (by DuckDB type, or when both cells look like numbers) compare as numbers, strings by locale, NULL always last. Returns a new array.
export function sortRows(rows: Cell[][], col: number, dir: 1 | -1, type = ''): Cell[][] {
  const numeric = isNumericType(type)
  return rows.slice().sort((r1, r2) => {
    const a = r1[col], b = r2[col]
    if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1
    return cmp(a, b, numeric) * dir
  })
}

const plain = /^[A-Za-z_]\w*$/
export const quoteIdent = (s: string): string => (plain.test(s) ? s : '"' + s.replaceAll('"', '""') + '"')

// "SELECT * FROM t" starter for a clicked table; quotes names that are not plain identifiers.
export function previewSql(schema: string | null, table: string): string {
  return `SELECT * FROM ${(schema ? [schema, table] : [table]).map(quoteIdent).join('.')} LIMIT 100;`
}
