import { test, expect, beforeAll, afterAll } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { DuckDBInstance } from '@duckdb/node-api'
import { DuckSession, type Attachable } from '../src/main/db/duck'

let dir: string
let sqliteFile: string
let duckFile: string
const s = new DuckSession()
const target = (o: Partial<Attachable>): Attachable => ({ id: 'a', name: 'Test', engine: 'sqlite', host: '', port: null, database: '', user: '', file: '', password: null, ...o })
const lt = () => target({ id: 'lt', name: 'My SQLite', engine: 'sqlite', file: sqliteFile })
const dk = () => target({ id: 'dk', name: 'Warehouse', engine: 'duckdb', file: duckFile })
const ok = <T extends { kind: string }>(r: T) => { if (r.kind !== 'ok') throw new Error(JSON.stringify(r)); return r as Extract<T, { kind: 'ok' }> }

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'urus-duck-'))
  sqliteFile = join(dir, 'test.db')
  duckFile = join(dir, 'wh.duckdb')
  const db = new DatabaseSync(sqliteFile)
  db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, score REAL);
    CREATE TABLE pair (a INT, b INT, PRIMARY KEY (a, b));
    CREATE VIEW top_users AS SELECT name FROM users;
    INSERT INTO users (name, score) VALUES ('Ada', 9.5), ('Bruno', NULL), ('Chen', 3);`)
  db.close()
  const inst = await DuckDBInstance.create(duckFile)
  const c = await inst.connect()
  await c.run('CREATE TABLE sales (id INTEGER PRIMARY KEY, amount DECIMAL(10,2), tags VARCHAR[]); INSERT INTO sales VALUES (1, 10.50, [\'a\',\'b\']), (2, 3.25, NULL)')
  c.closeSync()
  inst.closeSync()
}, 60000)
afterAll(async () => { await s.close(); rmSync(dir, { recursive: true, force: true }) })

test('test attaches under a temporary alias and detaches again', async () => {
  const r = ok(await s.test(lt()))
  expect(r.version).toMatch(/^DuckDB v/)
  const names = ok(await s.query(null, 'SELECT database_name FROM duckdb_databases()')).rows.flat()
  expect(names.some((n) => String(n).startsWith('urus_test'))).toBe(false)
})

test('test reports a missing file and a bad path as errors', async () => {
  expect(await s.test(target({ engine: 'duckdb', file: join(dir, 'nope', 'x.duckdb') }))).toMatchObject({ kind: 'error' })
  expect(await s.test(target({ engine: 'sqlite', file: join(dir, 'nope.db') }))).toMatchObject({ kind: 'error' })
})

test('schema of a SQLite file: tables, view, types, primary keys (also composite)', async () => {
  const r = ok(await s.schema(lt()))
  expect(r.alias).toBe('my_sqlite')
  const users = r.tables.find((t) => t.name === 'users')!
  expect(users).toMatchObject({ kind: 'table', schema: null })
  expect(users.columns.map((c) => [c.name, c.pk])).toEqual([['id', true], ['name', false], ['score', false]])
  expect(r.tables.find((t) => t.name === 'pair')!.columns.map((c) => c.pk)).toEqual([true, true])
  const v = r.tables.find((t) => t.name === 'top_users')!
  expect(v.kind).toBe('view')
  expect(v.columns.map((c) => c.name)).toEqual(['name'])
})

test('schema of a DuckDB file', async () => {
  const r = ok(await s.schema(dk()))
  const sales = r.tables.find((t) => t.name === 'sales')!
  expect(sales.columns).toEqual([
    { name: 'id', type: 'INTEGER', pk: true }, { name: 'amount', type: 'DECIMAL(10,2)', pk: false }, { name: 'tags', type: 'VARCHAR[]', pk: false },
  ])
})

test('query resolves unqualified names in the selected connection, and joins across both', async () => {
  const a = ok(await s.query(lt(), 'SELECT name FROM users ORDER BY id'))
  expect(a.rows).toEqual([['Ada'], ['Bruno'], ['Chen']])
  const b = ok(await s.query(dk(), 'SELECT amount FROM sales ORDER BY id'))
  expect(b.rows).toEqual([['10.50'], ['3.25']]) // DECIMAL arrives as text
  expect(b.columns).toEqual([{ name: 'amount', type: 'DECIMAL(10,2)' }])
  const j = ok(await s.query(dk(), 'SELECT u.name, sl.amount FROM my_sqlite.users u JOIN sales sl ON sl.id = u.id ORDER BY 1'))
  expect(j.rows).toEqual([['Ada', '10.50'], ['Bruno', '3.25']])
})

test('histogram() column type and value shape', async () => {
  const r = ok(await s.query(null, "SELECT histogram(x) AS h, list(x) AS l, {'a': 1} AS s FROM range(4) t(x)"))
  expect(r.columns.map((c) => c.type)).toEqual(['MAP(BIGINT, UBIGINT)', 'BIGINT[]', 'STRUCT("a" INTEGER)'])
  expect(r.rows[0][0]).toEqual([{ key: '0', value: '1' }, { key: '1', value: '1' }, { key: '2', value: '1' }, { key: '3', value: '1' }])
  expect(r.rows[0][1]).toEqual(['0', '1', '2', '3'])
  expect(r.rows[0][2]).toEqual({ a: 1 })
})

test('rows are capped at 1000 with truncated', async () => {
  const r = ok(await s.query(null, 'SELECT x FROM range(5000) t(x)'))
  expect(r.rows).toHaveLength(1000)
  expect(r.truncated).toBe(true)
  const exact = ok(await s.query(null, 'SELECT x FROM range(1000) t(x)'))
  expect(exact).toMatchObject({ truncated: false })
  expect(exact.rows).toHaveLength(1000)
  expect(typeof exact.ms).toBe('number')
})

test('empty result keeps its columns; several statements run, the last one answers', async () => {
  const e = ok(await s.query(lt(), 'SELECT * FROM users WHERE id < 0'))
  expect(e.rows).toEqual([])
  expect(e.columns).toHaveLength(3)
  const m = ok(await s.query(null, 'CREATE TEMP TABLE z AS SELECT 1 AS n; SELECT n + 1 AS n FROM z'))
  expect(m.rows).toEqual([[2]])
})

test('errors come back as values, never thrown', async () => {
  expect(await s.query(null, 'SELEC nope')).toMatchObject({ kind: 'error', message: expect.stringContaining('syntax error') })
  expect(await s.query(lt(), 'SELECT * FROM missing')).toMatchObject({ kind: 'error' })
  expect(await s.query(null, '   ')).toMatchObject({ kind: 'error' })
})

test('a failed connection never leaks the password', async () => {
  const bad = target({ id: 'pg', name: 'Bad PG', engine: 'postgres', host: '127.0.0.1', port: 1, database: 'x', user: 'u', password: "sup3r'secret" })
  const r = await s.test(bad)
  expect(r.kind).toBe('error')
  expect(JSON.stringify(r)).not.toContain('sup3r')
  const sc = await s.schema(bad)
  expect(sc.kind).toBe('error')
  expect(JSON.stringify(sc)).not.toContain('sup3r')
}, 60000)

test('detach removes the alias', async () => {
  ok(await s.schema(lt()))
  await s.detach('lt')
  const names = ok(await s.query(null, 'SELECT database_name FROM duckdb_databases()')).rows.flat()
  expect(names).not.toContain('my_sqlite')
})
