import { describe, expect, test } from 'vitest'
import { suggest } from '../src/renderer/sessions/intake'
import { shortTitle } from '../src/shared/tasks'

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

describe('shortTitle', () => {
  test('stops at the first strong punctuation', () => {
    expect(shortTitle('Busca por ingrediente: uma caixa de texto no topo da página filtra a lista e…')).toBe('Busca por ingrediente')
    expect(shortTitle('Troca o botão. Depois ajusta a cor')).toBe('Troca o botão')
    expect(shortTitle('Modo escuro - igual ao do Windows')).toBe('Modo escuro')
  })
  test('without punctuation it keeps about 6 whole words and marks the cut', () => {
    expect(shortTitle('adicionar um filtro de tempo de preparo nas receitas')).toBe('adicionar um filtro de tempo de…')
    expect(shortTitle('Modo escuro')).toBe('Modo escuro')
  })
  test('never cuts a word, keeps dots inside words, uses the first line', () => {
    expect(shortTitle('Atualizar para v2.0 hoje')).toBe('Atualizar para v2.0 hoje')
    expect(shortTitle('\n  Primeira linha\nsegunda')).toBe('Primeira linha')
    expect(shortTitle('a'.repeat(100)).length).toBeLessThanOrEqual(60)
    expect(shortTitle('')).toBe('')
  })
})
