// Test-only demo overlay. A worker that runs or a permission that waits is live state: it cannot come from board.json
// (startup recovery turns running cards into failed ones), so the screenshot script cannot seed it from disk.
// With the environment variable URUS_DEMO=1, main reads <project>/.urus/demo-live.json and lays it over the snapshot it sends.
// Nothing else changes: no board file is written, no worker starts. Without the variable this file is never read.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AskDto, Card } from '../../shared/board'

export interface DemoLive {
  cards: Record<string, Partial<Pick<Card, 'status' | 'now' | 'started' | 'costUsd' | 'reason' | 'shots'>>>
  asks: AskDto[]
  running: string | null // card id the runner works on
  reviewing: string[] // task ids a reviewer reads
  shooting: string[] // task ids whose photo is being taken
  worktrees: string[] // task ids whose work folder counts as ready
  brain: string // task id the brain writes a plan for
  stops: Record<string, string> // task id -> the pt-BR line of a brain that stopped without a plan
}

export const demoOn = (): boolean => process.env.URUS_DEMO === '1'

export function readDemo(dir: string): DemoLive | null {
  if (!demoOn()) return null
  try {
    const j = JSON.parse(readFileSync(join(dir, '.urus', 'demo-live.json'), 'utf8')) as Partial<DemoLive>
    const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
    const cards = j.cards && typeof j.cards === 'object' && !Array.isArray(j.cards) ? j.cards : {}
    return { cards, asks: Array.isArray(j.asks) ? j.asks : [], running: typeof j.running === 'string' ? j.running : null, reviewing: strs(j.reviewing), shooting: strs(j.shooting), worktrees: strs(j.worktrees), brain: typeof j.brain === 'string' ? j.brain : '', stops: j.stops && typeof j.stops === 'object' && !Array.isArray(j.stops) ? Object.fromEntries(Object.entries(j.stops).filter(([, v]) => typeof v === 'string')) : {} }
  } catch { return null }
}

export const withDemo = (cards: Card[], d: DemoLive): Card[] => cards.map((c) => (d.cards[c.id] ? { ...c, ...d.cards[c.id] } : c))
