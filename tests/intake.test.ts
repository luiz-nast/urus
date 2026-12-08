import { describe, expect, test } from 'vitest'
import { suggest } from '../src/renderer/sessions/intake'

describe('Entrada suggest', () => {
  test('a short wording ask nudges to quick, in pt-BR too', () => {
    expect(suggest('trocar o título do botão', 'feature')).toBe('quick')
    expect(suggest('fix typo in README', 'feature')).toBe('quick')
    expect(suggest('', 'feature')).toBeNull()
  })
  test('a long brief in quick nudges to feature, never the reverse by length', () => {
    expect(suggest('x'.repeat(230), 'quick')).toBe('feature')
    expect(suggest('refazer o login com OAuth e sessão', 'feature')).toBeNull()
  })
})
