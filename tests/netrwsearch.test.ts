import { expect, test } from 'vitest'
import { findMatch } from '../src/shared/search'
import { clampFont, clampRatio, DEFAULT_RATIO, lineHeight, nextFont, termFont } from '../src/shared/layout'
import { netrwAction } from '../src/shared/netrwkeys'

const N = ['../', 'src', 'README.md', 'package.json', 'package-lock.json', 'Notes.txt']

test('findMatch: forward from the selection, case-insensitive substring', () => {
  expect(findMatch(N, 'pack', 0, 1)).toBe(3)
  expect(findMatch(N, 'PACK', 3, 1)).toBe(4)
  expect(findMatch(N, 'json', 3, 1)).toBe(4) // after the selection, not at it
})

test('findMatch: wraps in both directions', () => {
  expect(findMatch(N, 'pack', 4, 1)).toBe(3) // wraps to the start
  expect(findMatch(N, 'pack', 3, -1)).toBe(4) // wraps to the end
  expect(findMatch(N, 'src', 1, 1)).toBe(1) // the only match is the selection: found after a full turn
})

test('findMatch: backward and misses', () => {
  expect(findMatch(N, 'e', 5, -1)).toBe(4)
  expect(findMatch(N, 'zzz', 0, 1)).toBe(-1)
  expect(findMatch(N, '', 0, 1)).toBe(-1)
  expect(findMatch([], 'a', 0, 1)).toBe(-1)
})

test('clampRatio keeps both panes at 240px or more', () => {
  expect(clampRatio(0.05, 1000)).toBeCloseTo(0.24)
  expect(clampRatio(0.95, 1000)).toBeCloseTo(0.76)
  expect(clampRatio(0.4, 1000)).toBe(0.4)
  expect(clampRatio(0.9, 400)).toBe(0.5) // too narrow for two minimums
  expect(clampRatio(NaN, 1000)).toBe(DEFAULT_RATIO)
  expect(clampRatio(0.3, 0)).toBe(DEFAULT_RATIO)
})

test('font size: 10..28, step 1, reset to the default', () => {
  expect(nextFont(14, 'in')).toBe(15)
  expect(nextFont(28, 'in')).toBe(28)
  expect(nextFont(10, 'out')).toBe(10)
  expect(nextFont(20, 'reset')).toBe(14)
  expect(clampFont(99)).toBe(28)
  expect(clampFont(NaN)).toBe(14)
  expect(termFont(14)).toBe(13)
  expect(lineHeight(14)).toBe(24)
  expect(lineHeight(21)).toBe(36)
})

test('netrw keys: Ctrl-J toggles the terminal, / ? n N search, printable keys are swallowed', () => {
  const k = (key: string, o: Partial<{ ctrl: boolean; meta: boolean; alt: boolean; inPanel: boolean }> = {}) =>
    netrwAction({ key, ctrl: false, meta: false, alt: false, inPanel: false, ...o })
  expect(k('j', { ctrl: true })).toBe('terminal')
  expect(k('o', { ctrl: true })).toBe('pass')
  expect(k('/')).toBe('search')
  expect(k('?')).toBe('searchBack')
  expect(k('n')).toBe('next')
  expect(k('N')).toBe('prev')
  expect(k('j')).toBe('down')
  expect(k(':')).toBe('pass')
  expect(k('x')).toBe('swallow')
  expect(k('Escape')).toBe('pass')
  expect(k('j', { ctrl: true, inPanel: true })).toBe('pass')
})
