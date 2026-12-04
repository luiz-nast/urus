import { describe, expect, it } from 'vitest'
import { ageText, displayPath, money, waitingText } from '../src/shared/format'

describe('money', () => {
  it('uses two decimals, never four', () => {
    expect(money(0.84)).toBe('$0.84')
    expect(money(0.8412)).toBe('$0.84')
    expect(money(12.4)).toBe('$12.40')
    expect(money(1234.5)).toBe('$1,234.50')
  })
  it('handles zero, tiny and bad input', () => {
    expect(money(0)).toBe('$0.00')
    expect(money(0.0004)).toBe('<$0.01')
    expect(money(NaN)).toBe('$0.00')
  })
})

describe('displayPath', () => {
  const o = { project: 'C:\\Users\\ana\\atlas', home: 'C:\\Users\\ana' }
  it('is project-relative inside the project', () => {
    expect(displayPath('C:\\Users\\ana\\atlas\\src\\a.ts', o)).toBe('src/a.ts')
    expect(displayPath('c:/users/ana/atlas', o)).toBe('.')
  })
  it('uses ~ under home', () => {
    expect(displayPath('C:\\Users\\ana\\notes\\x.md', o)).toBe('~/notes/x.md')
    expect(displayPath('C:\\Users\\ana', { home: o.home })).toBe('~')
  })
  it('infers the home folder when none is given', () => {
    expect(displayPath('C:\\Users\\ana\\Temp\\x\\a.ts')).toBe('~/Temp/x/a.ts')
    expect(displayPath('/home/ana/code/a.ts')).toBe('~/code/a.ts')
  })
  it('does not treat a sibling prefix as inside', () => {
    expect(displayPath('C:\\Users\\ana\\atlas2\\a.ts', o)).toBe('~/atlas2/a.ts')
  })
  it('shortens everything else', () => {
    expect(displayPath('D:\\data\\big\\orders.parquet', o)).toBe('\u2026/big/orders.parquet')
    expect(displayPath('D:\\x.txt', o)).toBe('D:/x.txt')
  })
})

describe('ageText', () => {
  const now = 10_000_000
  it('reads naturally', () => {
    expect(ageText(now - 5_000, now)).toBe('just now')
    expect(ageText(now - 11 * 60_000, now)).toBe('11 min')
    expect(ageText(now - 3 * 3_600_000, now)).toBe('3 h')
    expect(ageText(now - 2 * 86_400_000, now)).toBe('2 d')
    expect(waitingText(now - 11 * 60_000, now)).toBe('waiting 11 min')
  })
})
