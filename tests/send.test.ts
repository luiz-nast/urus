import { describe, expect, it } from 'vitest'
import { lineRange, linesToSend, pastePlan, payload, sentMessage } from '../src/shared/send'

describe('linesToSend', () => {
  it('keeps code, skips blank and comment-only lines', () => {
    const r = linesToSend('Get-Date\n\n# note\n  // c\n-- sql\nREM x\nrem\nrems\n  dir')
    expect(r.send).toEqual(['Get-Date', 'rems', '  dir'])
    expect(r.skipped).toBe(6)
  })
  it('handles CRLF', () => expect(linesToSend('a\r\nb').send).toEqual(['a', 'b']))
  it('nothing sendable', () => expect(linesToSend('# a\n\n')).toEqual({ send: [], skipped: 3 }))
})

describe('payload', () => {
  it('ends every line with CR', () => expect(payload(['a', 'b'])).toBe('a\rb\r'))
})

describe('sentMessage', () => {
  it('singular and plural', () => {
    expect(sentMessage(1, 0)).toBe('Sent 1 line')
    expect(sentMessage(3, 0)).toBe('Sent 3 lines')
  })
  it('mentions skipped', () => expect(sentMessage(2, 1)).toBe('Sent 2 lines, skipped 1 blank or comment'))
})

describe('pastePlan', () => {
  it('trailing newline is linewise', () => expect(pastePlan('a\nb\n')).toEqual({ linewise: true, text: 'a\nb\n' }))
  it('plain text is charwise', () => expect(pastePlan('abc')).toEqual({ linewise: false, text: 'abc' }))
  it('normalises CRLF', () => expect(pastePlan('a\r\n')).toEqual({ linewise: true, text: 'a\n' }))
  it('empty clipboard does nothing', () => expect(pastePlan('')).toBeNull())
})

describe('lineRange', () => {
  const text = 'ab\ncd\nef'
  const doc = { lineAt: (p: number) => { const from = text.lastIndexOf('\n', p - 1) + 1; const nl = text.indexOf('\n', p); return { from, to: nl < 0 ? text.length : nl } } }
  it('single line', () => expect(lineRange(doc, 4, 4)).toEqual([3, 5]))
  it('spans lines', () => expect(lineRange(doc, 1, 7)).toEqual([0, 8]))
  it('end at line start excludes that line', () => expect(lineRange(doc, 0, 3)).toEqual([0, 2]))
})
