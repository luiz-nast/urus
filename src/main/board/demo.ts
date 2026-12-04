// Test-only demo overlay. A worker that runs or a permission that waits is live state: it cannot come from board.json
// (startup recovery turns running cards into failed ones), so the screenshot script cannot seed it from disk.
// With the environment variable URUS_DEMO=1, main reads <project>/.urus/demo-live.json and lays it over the snapshot it sends.
// Nothing else changes: no board file is written, no worker starts. Without the variable this file is never read.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AskDto, Card } from '../../shared/board'

export interface DemoLive {
  cards: Record<string, Partial<Pick<Card, 'status' | 'now' | 'started' | 'costUsd' | 'reason'>>>
  asks: AskDto[]
  running: string | null // card id the runner works on
  reviewing: string[] // task ids a reviewer reads
  worktrees: string[] // task ids whose work folder counts as ready
  brain: string // task id the brain writes a plan for
}

export const demoOn = (): boolean => process.env.URUS_DEMO === '1'

export function readDemo(dir: string): DemoLive | null {
  if (!demoOn()) return null
  try {
    const j = JSON.parse(readFileSync(join(dir, '.urus', 'demo-live.json'), 'utf8')) as Partial<DemoLive>
    return { cards: j.cards ?? {}, asks: Array.isArray(j.asks) ? j.asks : [], running: j.running ?? null, reviewing: j.reviewing ?? [], worktrees: j.worktrees ?? [], brain: j.brain ?? '' }
  } catch { return null }
}

export const withDemo = (cards: Card[], d: DemoLive): Card[] => cards.map((c) => (d.cards[c.id] ? { ...c, ...d.cards[c.id] } : c))
