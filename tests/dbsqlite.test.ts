import { test, expect, beforeAll, afterAll } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { sqliteDriver } from '../src/main/db/sqlite'
import { loadSchema, runQuery, testConnection } from '../src/main/db'
import { cell } from '../src/main/db/common'
import { previewSql, sortRows } from '../src/shared/db'

let dir: string
let file: string
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'urus-sqlite-'))
  file = join(dir, 'test.db')
  const db = new DatabaseSync(file)
  db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, score REAL);
    CREATE TABLE "odd ""name" (a INT);
    CREATE VIEW top_users AS SELECT name FROM users;
    INSERT INTO users (name, score) VALUES ('Ada', 9.5), ('Bruno', NULL), ('Chen', 3);
    CREATE TABLE big (n INTEGER); WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM c WHERE x<1500) INSERT INTO big SELECT x FROM c;`)
  db.close()
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

test('test returns the version', async () => {
  const r = await testConnection(sqliteDriver(file))
  expect(r).toMatchObject({ kind: 'ok' })
  expect(r.kind === 'ok' && r.version).toMatch(/^SQLite 3\./)
})

test('test reports a missing file instead of creating it', async () => {
  const r = await testConnection(sqliteDriver(join(dir, 'nope.db')))
  expect(r).toMatchObject({ kind: 'error' })
})

test('schema: tables, views, columns with types and primary-key flag', async () => {
  const r = await loadSchema(sqliteDriver(file))
  if (r.kind !== 'ok') throw new Error(r.message)
  const users = r.tables.find((t) => t.name === 'users')!
  expect(users.kind).toBe('table')
  expect(users.columns).toEqual([
    { name: 'id', type: 'INTEGER', pk: true },
    { name: 'name', type: 'TEXT', pk: false },
    { name: 'score', type: 'REAL', pk: false },
  ])
  expect(r.tables.find((t) => t.name === 'top_users')?.kind).toBe('view')
  expect(r.tables.find((t) => t.name === 'odd "name')?.columns).toHaveLength(1)
})

test('query: columns with type names, rows, timing', async () => {
  const r = await runQuery(sqliteDriver(file), 'SELECT id, name, score, id * 2 AS twice FROM users ORDER BY id')
  if (r.kind !== 'ok') throw new Error(r.message)
  expect(r.columns).toEqual([
    { name: 'id', type: 'integer' }, { name: 'name', type: 'text' }, { name: 'score', type: 'real' }, { name: 'twice', type: '' },
  ])
  expect(r.rows).toEqual([[1, 'Ada', 9.5, 2], [2, 'Bruno', null, 4], [3, 'Chen', 3, 6]])
  expect(r.truncated).toBe(false)
  expect(typeof r.ms).toBe('number')
})

test('query with no rows returns the columns and an empty list', async () => {
  const r = await runQuery(sqliteDriver(file), 'SELECT * FROM users WHERE id < 0')
  expect(r).toMatchObject({ kind: 'ok', rows: [], truncated: false })
  expect(r.kind === 'ok' && r.columns).toHaveLength(3)
})

test('rows are capped at 1000 with truncated', async () => {
  const r = await runQuery(sqliteDriver(file), 'SELECT n FROM big')
  expect(r).toMatchObject({ kind: 'ok', truncated: true })
  expect(r.kind === 'ok' && r.rows.length).toBe(1000)
  const exact = await runQuery(sqliteDriver(file), 'SELECT n FROM big WHERE n <= 1000')
  expect(exact).toMatchObject({ kind: 'ok', truncated: false })
})

test('errors come back as values, never thrown', async () => {
  expect(await runQuery(sqliteDriver(file), 'SELEC nope')).toMatchObject({ kind: 'error', message: expect.stringContaining('syntax error') })
  expect(await runQuery(sqliteDriver(file), 'SELECT * FROM missing')).toMatchObject({ kind: 'error', message: expect.stringContaining('no such table') })
  expect(await runQuery(sqliteDriver(file), '   ')).toMatchObject({ kind: 'error' })
})

test('cell makes values serialisable', () => {
  expect(cell(new Date('2026-01-02T03:04:05Z'))).toBe('2026-01-02T03:04:05.000Z')
  expect(cell(Buffer.from([1, 2, 3]))).toBe('<3 bytes>')
  expect(cell(12n)).toBe(12)
  expect(cell(9007199254740993n)).toBe('9007199254740993')
  expect(cell(undefined)).toBeNull()
  expect(cell({ a: 1 })).toBe('{"a":1}')
})

test('sortRows: numbers numeric, strings by locale, NULL last both ways', () => {
  const rows = [[10, 'b'], [2, 'a'], [null, null], [1, 'C']]
  expect(sortRows(rows, 0, 1).map((r) => r[0])).toEqual([1, 2, 10, null])
  expect(sortRows(rows, 0, -1).map((r) => r[0])).toEqual([10, 2, 1, null])
  expect(sortRows(rows, 1, 1).map((r) => r[1])).toEqual(['a', 'b', 'C', null])
  expect(sortRows([['item10'], ['item9']], 0, 1)).toEqual([['item9'], ['item10']])
  expect(rows[0][0]).toBe(10) // input untouched
})

test('previewSql quotes odd names per engine and uses TOP on SQL Server', () => {
  expect(previewSql('sqlite', 'users')).toBe('SELECT * FROM users LIMIT 100;')
  expect(previewSql('sqlite', 'odd "name')).toBe('SELECT * FROM "odd ""name" LIMIT 100;')
  expect(previewSql('mysql', 'my table')).toBe('SELECT * FROM `my table` LIMIT 100;')
  expect(previewSql('sqlserver', 'sales.orders')).toBe('SELECT TOP 100 * FROM sales.orders;')
  expect(previewSql('postgres', 'Mixed.Case')).toBe('SELECT * FROM Mixed.Case LIMIT 100;')
})

test('errText digs into AggregateError and falls back to the code', async () => {
  const { errText } = await import('../src/main/db/common')
  expect(errText(new AggregateError([Object.assign(new Error(''), { code: 'ECONNREFUSED' })], ''))).toBe('ECONNREFUSED')
  expect(errText(Object.assign(new Error(''), { code: 'ETIMEDOUT' }))).toBe('ETIMEDOUT')
  expect(errText('plain')).toBe('plain')
  expect(errText(new Error(''))).toBe('Unknown error')
})
