import { test, expect } from 'vitest'
import { nestedKind, nestedView, treeLines } from '../src/shared/nested'

test('nestedKind from type names', () => {
  expect(nestedKind('MAP(BIGINT, UBIGINT)')).toBe('map')
  expect(nestedKind('STRUCT("a" INTEGER)')).toBe('struct')
  expect(nestedKind('BIGINT[]')).toBe('list')
  expect(nestedKind('INTEGER[3]')).toBe('list')
  expect(nestedKind('VARCHAR')).toBeNull()
})

test('scalars stay scalars', () => {
  expect(nestedView('12', 'BIGINT')).toEqual({ kind: 'scalar' })
  expect(nestedView(null, 'BIGINT[]')).toEqual({ kind: 'scalar' })
})

test('list: first chips then +N', () => {
  expect(nestedView(['0', '1', '2'], 'BIGINT[]')).toEqual({ kind: 'list', chips: ['0', '1', '2'], more: 0 })
  expect(nestedView(['a', 'b', 'c', 'd', 'e', 'f'], 'VARCHAR[]')).toEqual({ kind: 'list', chips: ['a', 'b', 'c', 'd'], more: 2 })
})

test('struct: key/value pairs', () => {
  expect(nestedView({ a: 1, b: 'x', c: null }, 'STRUCT(a INTEGER, b VARCHAR, c INTEGER)')).toEqual({ kind: 'struct', pairs: [{ k: 'a', v: '1' }, { k: 'b', v: 'x' }, { k: 'c', v: 'NULL' }], more: 0 })
})

test('map of numbers (histogram) becomes bars scaled to the tallest', () => {
  const h = [{ key: '0', value: '1' }, { key: '1', value: '4' }, { key: '2', value: '2' }]
  const v = nestedView(h, 'MAP(BIGINT, UBIGINT)')
  expect(v).toMatchObject({ kind: 'bars', more: 0 })
  if (v.kind !== 'bars') throw new Error('not bars')
  expect(v.bars.map((b) => b.h)).toEqual([0.25, 1, 0.5])
  expect(v.bars[1]).toMatchObject({ key: '1', value: '4' })
})

test('bars: capped at 48, zero keeps a stub, negatives use magnitude', () => {
  const many = Array.from({ length: 60 }, (_, i) => ({ key: String(i), value: String(i) }))
  const v = nestedView(many, 'MAP(INTEGER, INTEGER)')
  if (v.kind !== 'bars') throw new Error('not bars')
  expect(v.bars).toHaveLength(48)
  expect(v.more).toBe(12)
  expect(v.bars[0].h).toBeGreaterThan(0)
  const neg = nestedView([{ key: 'a', value: '-2' }, { key: 'b', value: '1' }], 'MAP(VARCHAR, INTEGER)')
  if (neg.kind !== 'bars') throw new Error('not bars')
  expect(neg.bars.map((b) => b.h)).toEqual([1, 0.5])
})

test('map with non numeric values is key -> value pairs', () => {
  expect(nestedView([{ key: 'a', value: 'x' }, { key: 'b', value: '2' }], 'MAP(VARCHAR, VARCHAR)')).toEqual({ kind: 'map', pairs: [{ k: 'a', v: 'x' }, { k: 'b', v: '2' }], more: 0 })
  expect(nestedView([], 'MAP(VARCHAR, INTEGER)')).toEqual({ kind: 'map', pairs: [], more: 0 })
})

test('treeLines: indented, maps with arrows, nested structures', () => {
  expect(treeLines([{ key: 'a', value: '1' }], 'MAP(VARCHAR, INTEGER)')).toEqual([{ depth: 0, text: 'map (1)' }, { depth: 1, text: 'a → 1' }])
  expect(treeLines({ x: ['1', '2'], y: null }, 'STRUCT(x INTEGER[], y INTEGER)')).toEqual([
    { depth: 0, text: 'struct (2)' }, { depth: 1, text: 'x: list (2)' }, { depth: 2, text: '[0] 1' }, { depth: 2, text: '[1] 2' }, { depth: 1, text: 'y: NULL' },
  ])
  const big = treeLines(Array.from({ length: 900 }, (_, i) => String(i)), 'INTEGER[]', 50)
  expect(big.length).toBeLessThanOrEqual(52)
  expect(big[big.length - 1].text).toBe('…')
})
