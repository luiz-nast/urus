import { expect, test } from 'vitest'
import { chefDev } from '../src/shared/ptbr'
import { msgOf } from '../src/shared/room'

test('old stored text is shown with chef and dev; the stored text is not touched', () => {
  expect(chefDev('Builder começou')).toBe('Dev começou')
  expect(chefDev('O cérebro propõe um plano')).toBe('O chef propõe um plano')
  expect(chefDev('Voltou ao builder com o revisor')).toBe('Voltou ao dev com a leitura')
  expect(chefDev('Claude is still replying. Wait, or press Stop.')).toBe('O chef ainda está respondendo. Espere ou aperte Parar.')
  expect(chefDev('Wants to run git rm -r src/routes/v0')).toBe('Quer rodar git rm -r src/routes/v0')
  const e = { at: 1, status: 'inbox', note: 'x', from: 'brain' as const, to: 'builder' as const }
  expect(msgOf({ title: 'S' }, { ...e, note: 'O builder pega a fatia' }, 1)?.text).toBe('O dev pega a fatia')
  expect(e.note).toBe('x')
})

test('what an agent wrote and any command stay as they came', () => {
  expect(chefDev('Rodando o check: npm run test:builder')).toBe('Rodando o check: npm run test:builder')
  expect(chefDev('Quer rodar rm -r src/builder')).toBe('Quer rodar rm -r src/builder')
  expect(chefDev('Running check: npm run test:builder')).toBe('Rodando o check: npm run test:builder')
  const e = { at: 1, status: 'review', note: 'Um ponto: builder.ts não trata o erro em src/builder/x.ts', from: 'reviewer' as const, to: 'builder' as const }
  expect(msgOf({ title: 'S' }, e, 1)?.text).toBe(e.note)
})

test('an old English check line gets the pt-BR words', () => {
  expect(chefDev('Running check: npm run typecheck')).toBe('Rodando o check: npm run typecheck')
})

test('the reviewer policy reads risky by default, off only when saved', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { readReviewer, writeReviewer } = await import('../src/main/claude/meta')
  const d = mkdtempSync(join(tmpdir(), 'urus-rev-'))
  try {
    expect(readReviewer(d)).toBe('risky')
    writeReviewer(d, 'off'); expect(readReviewer(d)).toBe('off')
    writeReviewer(d, 'risky'); expect(readReviewer(d)).toBe('risky')
  } finally { rmSync(d, { recursive: true, force: true }) }
})
