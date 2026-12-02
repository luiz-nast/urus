import { describe, expect, it } from 'vitest'
import { fades, isError, modeInfo, parseSet } from '../src/renderer/status'

describe('messages', () => {
  it('errors stay, others fade, empty does not', () => {
    expect(isError('E37: No write since last change (add ! to override)')).toBe(true)
    expect(isError('"a.txt" 3L written')).toBe(false)
    expect(isError('WARNING: x')).toBe(false)
    expect(fades('"a.txt" 3L written')).toBe(true)
    expect(fades('E32: No file name')).toBe(false)
    expect(fades('')).toBe(false)
  })
})

describe('modeInfo', () => {
  it('maps vim modes', () => {
    expect(modeInfo('normal')).toEqual({ key: 'normal', label: 'Normal' })
    expect(modeInfo('visual', 'linewise')).toEqual({ key: 'vline', label: 'Visual line' })
    expect(modeInfo('visual').key).toBe('visual')
    expect(modeInfo('replace').key).toBe('replace')
  })
})

describe('parseSet', () => {
  it('sets theme', () => {
    expect(parseSet('background=light')).toEqual({ kind: 'theme', theme: 'light' })
    expect(parseSet('bg=dark')).toEqual({ kind: 'theme', theme: 'dark' })
    expect(parseSet('bg = dark')).toEqual({ kind: 'theme', theme: 'dark' })
  })
  it('queries', () => {
    expect(parseSet('background?')).toEqual({ kind: 'query' })
    expect(parseSet('bg')).toEqual({ kind: 'query' })
  })
  it('rejects bad values, ignores other options', () => {
    expect(parseSet('bg=blue')).toEqual({ kind: 'error', message: 'E474: Invalid argument: bg=blue' })
    expect(parseSet('tabstop=4')).toEqual({ kind: 'other' })
    expect(parseSet(null)).toEqual({ kind: 'other' })
  })
})
