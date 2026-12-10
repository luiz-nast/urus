// What main sends a project window: the board plus everything the Sessions screens need, derived in one place.
// Pure: the caller reads files and git and passes the results in.
import { loopNumbers } from '../../shared/tasks'
import type { AskDto, Board, BoardSnap, PlanUsage } from '../../shared/board'
import { detectChecks } from '../../shared/checks'
import type { Autonomy, ReviewPolicy } from '../../shared/review'
import type { Asking } from '../../shared/triagem'
import { buildViews, claudeMdView, spentToday } from '../../shared/sessions'
import { DEFAULT_BUDGET } from '../claude/settings'
import { withDemo, type DemoLive } from './demo'

export interface SnapInput {
  board: Board
  corrupt: string | null
  asks: AskDto[]
  running: string | null
  queued: number
  cardCap: number
  roomCap?: number // the budget of one room, default 5
  asking?: Asking
  parallel: number
  reviewer: ReviewPolicy
  autonomy: Autonomy
  trusted: boolean
  commits: boolean
  reviewing: string[]
  shooting: string[]
  hasPreview: boolean
  worktreeReady(taskId: string): boolean
  files: Record<string, string> // package.json, pyproject.toml ... for detectChecks
  claudeMd: string | null
  demo: DemoLive | null // test-only, see demo.ts
  chatSpent?: number // dollars of chats today (Ask and task brains)
  usage?: PlanUsage | null
  thinking?: string[] // task ids whose chef is still replying: its plan is not offered yet (live run: "plano de 1 fatia" while the 2nd was being written)
  stops?: Record<string, string> // pt-BR line of each brain that stopped without a plan, by task id
  now?: number
}

export function buildSnap(i: SnapInput): BoardSnap {
  const d = i.demo
  const cards = d ? withDemo(i.board.cards, d) : i.board.cards
  const asks = d ? [...i.asks, ...d.asks] : i.asks
  const b = { tasks: i.board.tasks, cards, molds: i.board.molds }
  const { views, needs } = buildViews(b, asks, { worktreeReady: (t) => !!t.worktree && (i.worktreeReady(t.id) || !!d?.worktrees.includes(t.id)) }, i.stops, i.thinking)
  return {
    tasks: i.board.tasks, loop: loopNumbers(b), cards, molds: i.board.molds, suggestions: i.board.suggestions, asks, corrupt: i.corrupt,
    running: d?.running ?? i.running, queued: i.queued, cardCap: i.cardCap, roomCap: i.roomCap ?? DEFAULT_BUDGET, asking: i.asking ?? 'plano', parallel: i.parallel, reviewer: i.reviewer, autonomy: i.autonomy,
    views, needs, reviewing: d ? d.reviewing : i.reviewing, shooting: d ? d.shooting : i.shooting, thinking: i.thinking ?? [], hasPreview: i.hasPreview, checks: detectChecks(i.files), claudeMd: claudeMdView(i.claudeMd, i.board.tasks),
    commits: i.commits, trusted: i.trusted, spent: spentToday(b, i.now, i.chatSpent), usage: i.usage ?? null,
  }
}
