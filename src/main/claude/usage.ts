import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { PlanUsage } from '../../shared/board'

const WEEK = 7 * 86_400_000

// The Claude desktop app writes how much of the plan is used (percent of the week, percent of the 5 hour session)
// to this file. It holds no login and no token: Urus only reads the numbers.
export const planUsageFile = (): string => join(process.env.APPDATA || join(homedir(), '.config'), 'Claude', 'plan-usage-history.json')

/** The newest reading of the file, or null when there is none or it is older than a week (that week has reset). */
export function parsePlanUsage(text: string, now: number): PlanUsage | null {
  try {
    const rows = (JSON.parse(text) as { samples: { t: number; u?: { sd?: unknown; fh?: unknown } }[] }).samples
      .filter((s) => typeof s.t === 'number' && typeof s.u?.sd === 'number')
    const last = rows.sort((a, b) => a.t - b.t).pop()
    if (!last || now - last.t > WEEK) return null
    return { week: last.u!.sd as number, session: typeof last.u!.fh === 'number' ? last.u!.fh : null, at: last.t }
  } catch { return null }
}

let hit: { at: number; v: PlanUsage | null } | null = null
/** Read at most once a minute: the snapshot is built many times a second while agents work. */
export function readPlanUsage(now = Date.now()): PlanUsage | null {
  if (hit && now - hit.at < 60_000) return hit.v
  let v: PlanUsage | null = null
  try { v = parsePlanUsage(readFileSync(planUsageFile(), 'utf8'), now) } catch { /* no desktop app, no reading */ }
  hit = { at: now, v }
  return v
}
