import { test, expect } from 'vitest'
import { splitStatements, statementAt } from '../src/shared/sql'
import { isNumericType, previewSql, sortRows } from '../src/shared/db'

test('splitStatements ignores ; in quotes and comments', () => {
  const s = "SELECT 'a;b', \"c;d\"; -- x; y\nSELECT 2 /* ; */; SELECT 3"
  expect(splitStatements(s).map((x) => x.text)).toEqual(["SELECT 'a;b', \"c;d\";", '-- x; y\nSELECT 2 /* ; */;', 'SELECT 3'])
  expect(splitStatements("SELECT 'it''s; ok'").length).toBe(1)
  expect(splitStatements('  ;; -- only a comment\n').length).toBe(0)
})

test('statementAt picks the statement under the cursor', () => {
  const sql = 'DELETE FROM t;\nSELECT 1;\n\nSELECT 2'
  expect(statementAt(sql, 3)).toBe('DELETE FROM t;')
  expect(statementAt(sql, 14)).toBe('DELETE FROM t;') // right after its ;
  expect(statementAt(sql, 20)).toBe('SELECT 1;')
  expect(statementAt(sql, sql.length)).toBe('SELECT 2')
  expect(statementAt(sql, 25)).toBe('SELECT 1;') // blank gap: the one before
  expect(statementAt('   ', 1)).toBe('')
  expect(statementAt('SELECT 1', 0)).toBe('SELECT 1')
})

test('sortRows: numbers numeric, strings by locale, NULL last both ways', () => {
  const rows = [[10, 'b'], [2, 'a'], [null, null], [1, 'C']]
  expect(sortRows(rows, 0, 1).map((r) => r[0])).toEqual([1, 2, 10, null])
  expect(sortRows(rows, 0, -1).map((r) => r[0])).toEqual([10, 2, 1, null])
  expect(sortRows(rows, 1, 1).map((r) => r[1])).toEqual(['a', 'b', 'C', null])
  expect(sortRows([['item10'], ['item9']], 0, 1)).toEqual([['item9'], ['item10']])
  expect(rows[0][0]).toBe(10)
})

test('sortRows: numeric text (BIGINT, DECIMAL) sorts by value', () => {
  const r = [['-5'], ['-10'], ['9'], ['100']]
  expect(sortRows(r, 0, 1, 'BIGINT').map((x) => x[0])).toEqual(['-10', '-5', '9', '100'])
  expect(sortRows(r, 0, 1).map((x) => x[0])).toEqual(['-10', '-5', '9', '100'])
  expect(sortRows([['1.5'], ['1.10'], ['1.05']], 0, 1, 'DECIMAL(5,2)').map((x) => x[0])).toEqual(['1.05', '1.10', '1.5'])
  expect(sortRows([['170141183460469231731687303715884105727'], ['9']], 0, 1, 'HUGEINT').map((x) => x[0])).toEqual(['9', '170141183460469231731687303715884105727'])
  expect(sortRows([['b'], ['a'], [null]], 0, -1, 'VARCHAR').map((x) => x[0])).toEqual(['b', 'a', null])
})

test('isNumericType', () => {
  for (const t of ['BIGINT', 'HUGEINT', 'UBIGINT', 'INTEGER', 'DECIMAL(5,2)', 'DOUBLE', 'FLOAT', 'TINYINT']) expect(isNumericType(t), t).toBe(true)
  for (const t of ['VARCHAR', 'DATE', 'MAP(BIGINT, UBIGINT)', 'INTEGER[]', 'INTERVAL', '']) expect(isNumericType(t), t).toBe(false)
})

test('previewSql quotes odd names and schemas', () => {
  expect(previewSql(null, 'users')).toBe('SELECT * FROM users LIMIT 100;')
  expect(previewSql(null, 'odd "name')).toBe('SELECT * FROM "odd ""name" LIMIT 100;')
  expect(previewSql('sales', 'my table')).toBe('SELECT * FROM sales."my table" LIMIT 100;')
})
