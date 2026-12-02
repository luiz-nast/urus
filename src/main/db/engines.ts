import pg from 'pg'
import mysql from 'mysql2/promise'
import { Types as MyTypes } from 'mysql2'
import sql from 'mssql'
import type { ConnectionInput } from '../../shared/db'
import { capRows, groupSchema, TIMEOUT_MS, type Driver, type RawResult } from './common'

// Server engines: one connection per operation, closed in finally. No pool (shortcut: add one if latency shows).
type Opts = Omit<ConnectionInput, 'password'> & { password: string | null }

const PG_TYPES: Record<number, string> = {
  16: 'bool', 17: 'bytea', 18: 'char', 20: 'int8', 21: 'int2', 23: 'int4', 25: 'text', 26: 'oid', 114: 'json', 700: 'float4', 701: 'float8',
  1042: 'bpchar', 1043: 'varchar', 1082: 'date', 1083: 'time', 1114: 'timestamp', 1184: 'timestamptz', 1186: 'interval', 1700: 'numeric',
  2950: 'uuid', 3802: 'jsonb', 1007: 'int4[]', 1009: 'text[]',
}
export const pgTypeName = (oid: number): string => PG_TYPES[oid] ?? `oid:${oid}`

const INFO_SCHEMA = (where: string, pk: string) => `
  SELECT c.table_schema, c.table_name, t.table_type, c.column_name, c.data_type, ${pk}
  FROM information_schema.columns c
  JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name
  WHERE ${where} ORDER BY c.table_schema, c.table_name, c.ordinal_position`
const PK_EXISTS = `CASE WHEN EXISTS (SELECT 1 FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage k ON k.constraint_name = tc.constraint_name AND k.table_schema = tc.table_schema AND k.table_name = tc.table_name
    WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema = c.table_schema AND tc.table_name = c.table_name AND k.column_name = c.column_name)
  THEN 1 ELSE 0 END AS pk`

export const postgresDriver = (o: Opts): Driver => {
  const run = async <T>(fn: (c: pg.Client) => Promise<T>): Promise<T> => {
    const c = new pg.Client({ host: o.host, port: o.port ?? 5432, database: o.database || undefined, user: o.user || undefined, password: o.password ?? undefined, connectionTimeoutMillis: TIMEOUT_MS })
    await c.connect()
    try { return await fn(c) } finally { await c.end().catch(() => {}) }
  }
  const q = (c: pg.Client, text: string) => c.query({ text, rowMode: 'array' })
  return {
    test: () => run(async (c) => String((await q(c, 'SELECT version()')).rows[0][0])),
    schema: () => run(async (c) => groupSchema((await q(c, INFO_SCHEMA("c.table_schema NOT IN ('pg_catalog','information_schema')", PK_EXISTS))).rows, 'public')),
    query: (text) => run(async (c): Promise<RawResult> => {
      const raw = await q(c, text)
      const r = Array.isArray(raw) ? raw[raw.length - 1] : raw // a multi-statement text answers with one result each
      return { columns: (r.fields ?? []).map((f: pg.FieldDef) => ({ name: f.name, type: pgTypeName(f.dataTypeID) })), ...capRows(r.rows as unknown[][]) }
    }),
  }
}

const MY_NAMES: Record<number, string> = Object.fromEntries(Object.entries(MyTypes).map(([k, v]) => [v as number, k.toLowerCase()]))

export const mysqlDriver = (o: Opts): Driver => {
  const run = async <T>(fn: (c: mysql.Connection) => Promise<T>): Promise<T> => {
    const c = await mysql.createConnection({ host: o.host, port: o.port ?? 3306, database: o.database || undefined, user: o.user || undefined, password: o.password ?? undefined, connectTimeout: TIMEOUT_MS, rowsAsArray: true })
    try { return await fn(c) } finally { await c.end().catch(() => {}) }
  }
  return {
    test: () => run(async (c) => 'MySQL ' + String(((await c.query('SELECT VERSION()'))[0] as unknown as unknown[][])[0][0])),
    schema: () => run(async (c) => {
      const [rows] = await c.query(INFO_SCHEMA('c.table_schema = DATABASE()', "CASE WHEN c.column_key = 'PRI' THEN 1 ELSE 0 END AS pk"))
      return groupSchema(rows as unknown as unknown[][], o.database)
    }),
    query: (text) => run(async (c): Promise<RawResult> => {
      const [res, fields] = await c.query(text)
      if (!Array.isArray(res) || !Array.isArray(fields)) return { columns: [], rows: [], truncated: false } // INSERT/UPDATE: a header, no rows
      return { columns: (fields as mysql.FieldPacket[]).map((f) => ({ name: f.name, type: MY_NAMES[(f as unknown as { columnType: number }).columnType] ?? '' })), ...capRows(res as unknown as unknown[][]) }
    }),
  }
}

export const sqlserverDriver = (o: Opts): Driver => {
  const run = async <T>(fn: (p: sql.ConnectionPool) => Promise<T>): Promise<T> => {
    // trustServerCertificate: dev/LAN servers rarely have a trusted certificate; tighten if this goes beyond that
    const pool = new sql.ConnectionPool({ server: o.host, port: o.port ?? 1433, database: o.database || undefined, user: o.user || undefined, password: o.password ?? undefined, connectionTimeout: TIMEOUT_MS, requestTimeout: 30000, options: { trustServerCertificate: true, encrypt: true } })
    await pool.connect()
    try { return await fn(pool) } finally { await pool.close().catch(() => {}) }
  }
  const rows = async (p: sql.ConnectionPool, text: string): Promise<{ rows: unknown[][]; columns: Record<string, any> }> => {
    const req = p.request() as any
    req.arrayRowMode = true
    const r = await req.query(text)
    return { rows: (r.recordset ?? []) as unknown[][], columns: r.recordset?.columns ?? {} }
  }
  return {
    test: () => run(async (p) => String((await rows(p, 'SELECT @@VERSION')).rows[0][0]).split('\n')[0]),
    schema: () => run(async (p) => groupSchema((await rows(p, INFO_SCHEMA("c.table_schema NOT IN ('sys','INFORMATION_SCHEMA')", PK_EXISTS))).rows, 'dbo')),
    query: (text) => run(async (p): Promise<RawResult> => {
      const r = await rows(p, text)
      const cols = (Object.values(r.columns) as any[]).sort((a, b) => a.index - b.index)
      return { columns: cols.map((c) => ({ name: c.name, type: String(c.type?.declaration ?? c.type?.name ?? '').toLowerCase() })), ...capRows(r.rows) }
    }),
  }
}
