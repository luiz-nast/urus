import { test, expect } from 'vitest'
import { fuzzyMatch, rankFiles } from '../src/shared/fuzzy'

test('subsequence, case-insensitive; no match gives null', () => {
  expect(fuzzyMatch('SRCAPP', 'src/renderer/app.ts')?.idx).toEqual([0, 1, 2, 13, 14, 15])
  expect(fuzzyMatch('xyz', 'src/app.ts')).toBeNull()
  expect(fuzzyMatch('tsa', 'app.ts')).toBeNull() // order matters
})

test('empty query matches everything with score 0', () => {
  expect(fuzzyMatch('', 'a.ts')).toEqual({ score: 0, idx: [] })
})

test('basename beats directory match', () => {
  const r = rankFiles('tab', ['tab/readme.md', 'src/tabs.ts'])
  expect(r[0].path).toBe('src/tabs.ts')
})

test('consecutive and shorter name win', () => {
  const r = rankFiles('app', ['tests/app.test.ts', 'docs/approach.md', 'src/app.ts', 'src/a_p_p.ts'])
  expect(r.map((x) => x.path)).toEqual(['src/app.ts', 'docs/approach.md', 'tests/app.test.ts', 'src/a_p_p.ts'])
})

test('word-start matches beat scattered ones', () => {
  const r = rankFiles('fb', ['fxxxb.ts', 'foo_bar.ts'])
  expect(r[0].path).toBe('foo_bar.ts')
})

test('picks the later word-start occurrence when it keeps the rest matchable', () => {
  expect(fuzzyMatch('ab', 'xa_ab')?.idx).toEqual([3, 4])
})

test('rankFiles limits results and keeps order for empty query', () => {
  expect(rankFiles('', ['b', 'a', 'c'], 2).map((x) => x.path)).toEqual(['b', 'a'])
})
