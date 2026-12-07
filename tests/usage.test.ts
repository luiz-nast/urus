import { describe, expect, it } from 'vitest'
import { parsePlanUsage } from '../src/main/claude/usage'

const now = 1_000_000_000_000
const file = (samples: unknown[]) => JSON.stringify({ version: 1, samples })

describe('parsePlanUsage', () => {
  it('takes the newest reading, with the session when the app wrote one', () => {
    const u = parsePlanUsage(file([{ t: now - 5000, org: 'a', u: { sd: 74, fh: 12 } }, { t: now - 9000, org: 'a', u: { sd: 70 } }]), now)
    expect(u).toEqual({ week: 74, session: 12, at: now - 5000 })
  })
  it('has no session when the newest reading has none', () => {
    expect(parsePlanUsage(file([{ t: now - 1, org: 'a', u: { sd: 13 } }]), now)?.session).toBeNull()
  })
  it('is null for a reading older than a week, a damaged file and an empty one', () => {
    expect(parsePlanUsage(file([{ t: now - 8 * 86_400_000, org: 'a', u: { sd: 90 } }]), now)).toBeNull()
    expect(parsePlanUsage('{nope', now)).toBeNull()
    expect(parsePlanUsage(file([]), now)).toBeNull()
  })
})
