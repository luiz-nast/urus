import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { ASKING_LEVELS, askingPlan, autonomyFor, chefSummary, SPEND, spendOf, usd } from '../src/shared/chef'
import { ASKING, triagePrompt } from '../src/shared/triagem'
import type { TriageRoute } from '../src/shared/board'

describe('autonomyFor: what a room copy gets when nothing is saved', () => {
  test('plano and essencial give edits; tudo asks; an untrusted project always asks; a saved edits stays', () => {
    expect(autonomyFor(null, 'plano', true)).toBe('edits')
    expect(autonomyFor(null, 'essencial', true)).toBe('edits')
    expect(autonomyFor(null, 'tudo', true)).toBe('ask')
    for (const level of ASKING) expect(autonomyFor('ask', level, true)).toBe('ask') // the owner's explicit Perguntar beats the level
    expect(autonomyFor('edits', 'tudo', true)).toBe('edits')
    for (const level of ASKING) expect(autonomyFor('edits', level, false)).toBe('ask')
  })
})

describe('Quanto me perguntar: level x route', () => {
  test('every level and route gives a plan, and the three levels are the ones the owner sees', () => {
    expect(ASKING_LEVELS.map((l) => l.id)).toEqual([...ASKING])
    for (const level of ASKING) for (const route of ['ja', 'conversar'] as TriageRoute[]) for (const trusted of [true, false]) expect(askingPlan(level, route, trusted)).toBeTruthy()
  })
  test('Me pergunta tudo beats faço já: no triage, always a conversation, the autonomy stays as it is', () => {
    for (const route of ['ja', 'conversar'] as TriageRoute[]) expect(askingPlan('tudo', route, true)).toEqual({ skipTriage: true, mode: 'interview', deep: true, autoApprove: false, autonomy: null })
  })
  test('Me mostra o plano: the triage route, a conversation may ask, edits in the room copy only when the project is trusted', () => {
    expect(askingPlan('plano', 'ja', true)).toEqual({ skipTriage: false, mode: 'quick', deep: false, autoApprove: false, autonomy: 'edits' })
    expect(askingPlan('plano', 'conversar', true)).toEqual({ skipTriage: false, mode: 'interview', deep: true, autoApprove: false, autonomy: 'edits' })
    expect(askingPlan('plano', 'ja', false).autonomy).toBeNull()
  })
  test('Só o essencial: a conversation goes straight to the plan (the chef recommends), a small one still starts at once', () => {
    expect(askingPlan('essencial', 'conversar', true)).toMatchObject({ mode: 'interview', deep: false })
    expect(askingPlan('essencial', 'ja', true)).toMatchObject({ mode: 'quick', deep: false })
  })
  test('no level approves a plan, a new check or an agent command by itself', () => {
    for (const level of ASKING) for (const route of ['ja', 'conversar'] as TriageRoute[]) expect(askingPlan(level, route, true).autoApprove).toBe(false)
  })
  test('only Só o essencial leans the triage to faço já', () => {
    expect(triagePrompt('x')).not.toContain('few questions')
    expect(triagePrompt('x', true)).toContain('few questions')
  })
})

describe('Quanto gastar por pedido', () => {
  test('the three levels are 1/3, 2/5 and 5/15; a saved value outside them is Personalizado', () => {
    expect(SPEND.map((s) => [s.card, s.room])).toEqual([[1, 3], [2, 5], [5, 15]])
    expect(spendOf(1, 3)).toBe('pouco'); expect(spendOf(2, 5)).toBe('normal'); expect(spendOf(5, 15)).toBe('muito')
    expect(spendOf(2, 6)).toBe('custom'); expect(spendOf(3, 5)).toBe('custom')
  })
  test('the summary line and the dollar format', () => {
    expect(usd(2)).toBe('US$ 2'); expect(usd(0.5)).toBe('US$ 0,50')
    expect(chefSummary({ card: 2, parallel: 2, asking: 'plano' })).toBe('Hoje: até US$ 2 por pedido, 2 salas juntas, te mostro o plano antes.')
    expect(chefSummary({ card: 1, parallel: 1, asking: 'tudo' })).toBe('Hoje: até US$ 1 por pedido, 1 sala por vez, te pergunto tudo.')
  })
})

describe('asking and reviewer on disk', () => {
  test('asking defaults to plano, survives a round trip, junk reads as plano; a reviewer saved as off stays off', async () => {
    const { readAsking, writeAsking, readReviewer, writeReviewer } = await import('../src/main/claude/meta')
    const d = mkdtempSync(join(tmpdir(), 'urus-chef-'))
    expect(readAsking(d)).toBe('plano')
    writeAsking(d, 'tudo'); expect(readAsking(d)).toBe('tudo')
    writeAsking(d, 'essencial'); expect(readAsking(d)).toBe('essencial')
    writeAsking(d, 'plano'); expect(readAsking(d)).toBe('plano')
    mkdirSync(join(d, '.urus'), { recursive: true })
    writeFileSync(join(d, '.urus', 'project.json'), JSON.stringify({ asking: 'sempre', reviewer: 'off' }))
    expect(readAsking(d)).toBe('plano')
    expect(readReviewer(d)).toBe('off') // only the default changed to risky; an explicit off is kept
    writeReviewer(d, 'always'); expect(readReviewer(d)).toBe('always')
  })
})
