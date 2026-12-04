import { describe, expect, test } from 'vitest'
import { parseFindings } from '../src/shared/review'
import { verdictOf } from '../src/shared/sessions'
import { findingBullets, parseStat, passText, rowMatches } from '../src/shared/taskparts'

const f = (summary: string, extra: object = {}) => ({ file: 'src/a.ts', line: 4, summary, severity: 'high' as const, ...extra })

describe('parseStat', () => {
  test('reads rows and splits the bar by the + and - marks', () => {
    expect(parseStat(' src/a.ts | 10 ++++++----\n 2 files changed, 10 insertions(+)')).toEqual([{ file: 'src/a.ts', add: 6, del: 4 }])
  })
  test('a row with no marks counts as all added; text without rows gives none', () => {
    expect(parseStat(' x.png | 3 ')).toEqual([{ file: 'x.png', add: 3, del: 0 }])
    expect(parseStat('nothing here')).toEqual([])
  })
})

describe('findingBullets', () => {
  test('one bullet per ticked finding, in order, with file and line', () => {
    const fs = [f('A'), f('B', { file: '', line: 0 }), f('C')]
    expect(findingBullets(fs, [2, 1])).toBe('- B\n- C (src/a.ts, line 4)')
  })
  test('skips a dismissed finding and an index past the end', () => {
    expect(findingBullets([f('A', { dismissed: true })], [0, 5])).toBe('')
  })
})

describe('dismissed findings', () => {
  test('leave the verdict: a dismissed high finding is not open', () => {
    const step = (fs: ReturnType<typeof f>[]) => ({ check: { command: 'npm test', output: '', ok: true, at: 1 }, findings: fs, status: 'review' as const })
    expect(verdictOf([step([f('A')])]).open).toBe(1)
    expect(verdictOf([step([f('A', { dismissed: true })])]).primary).toBe('accept')
  })
  test('parseFindings keeps the flag only when reading our own file', () => {
    const j = JSON.stringify([{ file: 'a', line: 1, summary: 's', severity: 'high', dismissed: true }])
    expect(parseFindings(j)?.[0].dismissed).toBeUndefined()
    expect(parseFindings(j, true)?.[0].dismissed).toBe(true)
  })
})

describe('passText', () => {
  test('says what the command proves', () => {
    expect(passText('npm run typecheck')).toMatch(/compiles/)
    expect(passText('pnpm test')).toMatch(/tests pass/)
    expect(passText('npm run lint')).toMatch(/linter/)
    expect(passText('npm run build')).toMatch(/builds/)
    expect(passText('make ship')).toBe('The command succeeds.')
  })
})

describe('rowMatches', () => {
  const r = { id: 'T-12', title: 'Keep sessions in the store', now: 'Review: 1 finding', group: 'review', needs: 1 }
  test('chip: all, needs, or the stage of the row', () => {
    expect(rowMatches(r, 'all', '')).toBe(true)
    expect(rowMatches(r, 'needs', '')).toBe(true)
    expect(rowMatches({ ...r, needs: 0 }, 'needs', '')).toBe(false)
    expect(rowMatches(r, 'review', '')).toBe(true)
    expect(rowMatches(r, 'running', '')).toBe(false)
  })
  test('text looks in id, title and the line of the row, any case', () => {
    expect(rowMatches(r, 'all', ' t-12 ')).toBe(true)
    expect(rowMatches(r, 'all', 'STORE')).toBe(true)
    expect(rowMatches(r, 'all', 'finding')).toBe(true)
    expect(rowMatches(r, 'all', 'webhook')).toBe(false)
    expect(rowMatches(r, 'running', 'store')).toBe(false)
  })
})
