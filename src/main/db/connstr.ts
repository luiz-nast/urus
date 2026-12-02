import type { ConnectionInput } from '../../shared/db'

// A saved connection with its decrypted password. Main only: this never crosses IPC.
export type Target = Omit<ConnectionInput, 'password'> & { password: string | null }

const ALIAS = /^[A-Za-z_][A-Za-z0-9_]{0,62}$/
const RESERVED = new Set(['memory', 'system', 'temp', 'main'])
export const isSafeAlias = (s: string): boolean => ALIAS.test(s)

// "My Sales DB!" -> my_sales_db. Unique against `taken`; always passes isSafeAlias.
export function aliasFor(name: string, taken: Iterable<string> = []): string {
  const used = new Set([...taken].map((t) => t.toLowerCase()))
  let base = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40)
  if (!base || /^\d/.test(base)) base = 'db_' + base
  if (RESERVED.has(base)) base += '_db'
  let a = base, n = 2
  while (used.has(a)) a = `${base}_${n++}`
  return a
}

export const quoteId = (s: string): string => {
  if (!isSafeAlias(s)) throw new Error('Unsafe database alias')
  return '"' + s + '"'
}
export const sqlStr = (s: string): string => "'" + s.replaceAll("'", "''") + "'"

// libpq (and DuckDB's MySQL scanner) key='value': inside quotes only \ and ' need a backslash.
const kv = (v: string): string => "'" + v.replaceAll('\\', '\\\\').replaceAll("'", "\\'") + "'"
const pairs = (o: [string, string | number | null | undefined][]): string =>
  o.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => `${k}=${kv(String(v))}`).join(' ')

export const postgresString = (t: Target): string =>
  pairs([['host', t.host], ['port', t.port], ['dbname', t.database], ['user', t.user], ['password', t.password]])
export const mysqlString = (t: Target): string =>
  pairs([['host', t.host], ['port', t.port], ['database', t.database], ['user', t.user], ['password', t.password]])

// ADO style for the mssql extension: a value with ; ' " = or edge spaces is single-quoted with '' doubling.
const ado = (v: string): string => (/[;'"=]|^\s|\s$/.test(v) ? "'" + v.replaceAll("'", "''") + "'" : v)
export const sqlserverString = (t: Target): string =>
  [`Server=${ado(t.host + (t.port ? ',' + t.port : ''))}`, t.database && `Database=${ado(t.database)}`, t.user && `User Id=${ado(t.user)}`, t.password && `Password=${ado(t.password)}`].filter(Boolean).join(';')

// The extension each engine needs, and the INSTALL statement for it.
export const EXTENSION: Partial<Record<Target['engine'], { name: string; install: string }>> = {
  sqlite: { name: 'sqlite', install: 'INSTALL sqlite' },
  postgres: { name: 'postgres', install: 'INSTALL postgres' },
  mysql: { name: 'mysql', install: 'INSTALL mysql' },
  sqlserver: { name: 'mssql', install: 'INSTALL mssql FROM community' },
}

// ATTACH statement for a target under `alias` (validated and quoted).
export function attachSql(t: Target, alias: string): string {
  const q = quoteId(alias)
  switch (t.engine) {
    case 'duckdb': return `ATTACH ${sqlStr(t.file)} AS ${q} (TYPE duckdb)`
    case 'sqlite': return `ATTACH ${sqlStr(t.file)} AS ${q} (TYPE sqlite)`
    case 'postgres': return `ATTACH ${sqlStr(postgresString(t))} AS ${q} (TYPE postgres)`
    case 'mysql': return `ATTACH ${sqlStr(mysqlString(t))} AS ${q} (TYPE mysql)`
    case 'sqlserver': return `ATTACH ${sqlStr(sqlserverString(t))} AS ${q} (TYPE mssql)`
    default: throw new Error('Unknown database engine')
  }
}

// DuckDB echoes the whole connection string in its errors. Remove the password in every form it can take.
export function scrub(text: string, secrets: Iterable<string | null | undefined>): string {
  let out = text.replace(/\b(password|pwd)\s*=\s*('(?:[^'\\]|\\.|'')*'|[^\s;'"]+)/gi, '$1=***')
  for (const s of secrets) {
    if (!s || s.length < 3) continue // shorter ones are caught by the pattern above
    const forms = new Set([s, s.replaceAll("'", "''"), s.replaceAll('\\', '\\\\').replaceAll("'", "\\'"), s.replaceAll('\\', '\\\\').replaceAll("'", "\\''")])
    for (const f of forms) out = out.split(f).join('***')
  }
  return out
}
