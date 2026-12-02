import { describe, expect, it } from 'vitest'
import { linesToSend, pastePlan, payload, sentMessage } from '../src/shared/send'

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
