import { describe, expect, test, vi } from 'vitest'
import { autoApprove, type AutoApprove } from '../src/main/board/autoapprove'

const base = (o: Partial<AutoApprove> = {}): AutoApprove => ({ wait: async () => {}, shaping: () => true, idle: async () => true, proposed: () => ['C-1', 'C-2'], approve: vi.fn(), kick: vi.fn(async () => {}), tries: 5, safe: () => true, ...o })

describe('autoApprove', () => {
  test('idle with proposed steps approves them and kicks', async () => {
    const d = base()
    expect(await autoApprove(d)).toBe('approved')
    expect(d.approve).toHaveBeenCalledWith(['C-1', 'C-2'])
    expect(d.kick).toHaveBeenCalled()
  })
  test('waits while the brain is busy', async () => {
    let n = 0
    const d = base({ idle: async () => ++n > 2 })
    expect(await autoApprove(d)).toBe('approved')
    expect(n).toBe(3)
  })
  test('idle with no steps gives up', async () => {
    const d = base({ proposed: () => [] })
    expect(await autoApprove(d)).toBe('no-plan')
    expect(d.approve).not.toHaveBeenCalled()
  })
  test('a check the owner has not seen keeps the plan waiting', async () => {
    const d = base({ safe: () => false })
    expect(await autoApprove(d)).toBe('unsafe')
    expect(d.approve).not.toHaveBeenCalled()
    expect(d.kick).not.toHaveBeenCalled()
  })
  test('a state change stops it', async () => {
    const d = base({ shaping: () => false })
    expect(await autoApprove(d)).toBe('moved')
    expect(d.approve).not.toHaveBeenCalled()
  })
  test('never idle times out; a throw is reported', async () => {
    expect(await autoApprove(base({ idle: async () => false }))).toBe('timeout')
    expect(await autoApprove(base({ approve: () => { throw new Error('x') } }))).toBe('failed')
  })
})
