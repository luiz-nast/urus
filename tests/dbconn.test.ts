import { test, expect } from 'vitest'
import { aliasFor, attachSql, isSafeAlias, mysqlString, postgresString, quoteId, scrub, sqlserverString, sqlStr, type Target } from '../src/main/db/connstr'

const t = (o: Partial<Target> = {}): Target => ({ name: 'x', engine: 'postgres', host: 'db.local', port: 5432, database: 'app', user: 'me', file: '', password: 'pw', ...o })

test('aliasFor makes safe, unique identifiers', () => {
  expect(aliasFor('My Sales DB!')).toBe('my_sales_db')
  expect(aliasFor('Café Ünico')).toBe('cafe_unico')
  expect(aliasFor('2024 data')).toBe('db_2024_data')
  expect(aliasFor('')).toBe('db_')
  expect(aliasFor('memory')).toBe('memory_db')
  expect(aliasFor('sales', ['sales', 'sales_2'])).toBe('sales_3')
  expect(aliasFor('x"; DROP DATABASE y; --')).toBe('x_drop_database_y')
  for (const n of ['a b', '"', "'; --", '日本語', 'a'.repeat(200)]) expect(isSafeAlias(aliasFor(n))).toBe(true)
})

test('quoteId refuses anything that is not a safe alias', () => {
  expect(quoteId('sales_1')).toBe('"sales_1"')
  expect(() => quoteId('a"b')).toThrow()
  expect(() => quoteId('1a')).toThrow()
  expect(() => quoteId('')).toThrow()
})

test('postgres string escapes backslash and quote', () => {
  expect(postgresString(t({ password: "p'a\\ss word" }))).toBe("host='db.local' port='5432' dbname='app' user='me' password='p\\'a\\\\ss word'")
  expect(postgresString(t({ database: '', user: '', password: null }))).toBe("host='db.local' port='5432'")
})

test('mysql and sql server strings', () => {
  expect(mysqlString(t({ engine: 'mysql', port: 3306, password: "a'b" }))).toBe("host='db.local' port='3306' database='app' user='me' password='a\\'b'")
  expect(sqlserverString(t({ engine: 'sqlserver', port: 1433, password: 'plain' }))).toBe('Server=db.local,1433;Database=app;User Id=me;Password=plain')
  expect(sqlserverString(t({ engine: 'sqlserver', port: null, password: "a;b'c=" }))).toBe("Server=db.local;Database=app;User Id=me;Password='a;b''c='")
})

test('attachSql wraps the string as a literal and quotes the alias', () => {
  expect(sqlStr("it's")).toBe("'it''s'")
  expect(attachSql(t({ password: "a'b" }), 'pg')).toBe(`ATTACH 'host=''db.local'' port=''5432'' dbname=''app'' user=''me'' password=''a\\''b''' AS "pg" (TYPE postgres)`)
  expect(attachSql(t({ engine: 'sqlite', file: "C:\\d'x.db" }), 'lt')).toBe(`ATTACH 'C:\\d''x.db' AS "lt" (TYPE sqlite)`)
  expect(attachSql(t({ engine: 'duckdb', file: 'a.duckdb' }), 'dk')).toBe(`ATTACH 'a.duckdb' AS "dk" (TYPE duckdb)`)
  expect(() => attachSql(t(), 'a"; DROP')).toThrow()
})

test('scrub removes the password in every form', () => {
  const pw = "s3cr'et\\x"
  const err = `Unable to connect to Postgres at "${postgresString(t({ password: pw }))}": boom. also ${pw} and ${pw.replaceAll("'", "''")}`
  const out = scrub(err, [pw])
  expect(out).not.toContain('s3cr')
  expect(out).toContain('password=***')
  expect(scrub('Server=a;Password=abc;User Id=u', [])).toBe('Server=a;Password=***;User Id=u')
  expect(scrub("password='a b' host=x", [])).toBe('password=*** host=x')
  expect(scrub('nothing here', ['', null, undefined])).toBe('nothing here')
})
