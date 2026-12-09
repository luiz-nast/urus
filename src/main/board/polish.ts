// Lapidar: the loop after the plan. The lenses look at the app, the brain makes up to 3 slices from what they found, the runner does them (builder, check, reviewer).
// It stops at POLISH_MAX rounds, with no important point, when the room budget is used up, when the owner says enough, or when a slice needs the owner. The accept is always the owner's.
import type { PolishStop } from '../../shared/board'
import { isGrave } from '../../shared/review'
import { checkFailed, polishRound, polishing, startPolish, stepsOf, stopPolish } from '../../shared/tasks'
import type { BoardService } from './service'

export interface PolishDeps {
  svc: BoardService
  look(taskId: string): Promise<string[] | null> // up to 3 important points of the lenses; [] when there are none; null when nobody could look
  kick(): void // the runner picks the new slices up
  budget(taskId: string): number // dollars the room may spend in all
}

export class Polisher {
  private busy = new Set<string>()
  constructor(private d: PolishDeps) {}

  start(taskId: string): void {
    this.d.svc.mutate((b) => { startPolish(b, taskId) })
    void this.step(taskId)
  }

  stop(taskId: string, why: PolishStop = 'luiz'): void {
    this.d.svc.mutate((b) => { stopPolish(b, taskId, why) })
  }

  // Called when a slice of the room has been photographed and seen by the lenses. Goes on only when the whole round is in.
  async settled(taskId: string): Promise<void> { await this.step(taskId) }

  private async step(taskId: string): Promise<void> {
    if (this.busy.has(taskId)) return
    this.busy.add(taskId)
    try {
      const b0 = this.d.svc.board
      const t0 = b0.tasks.find((x) => x.id === taskId)
      if (!t0 || !polishing(t0)) return
      const cs = stepsOf(b0, t0).filter((c) => c.status !== 'inbox')
      if (cs.some((c) => c.status === 'failed' || c.status === 'needs' || c.status === 'blocked' || checkFailed(c) || c.findings.some((f) => isGrave(f)))) return this.stop(taskId, 'stuck') // a slice that needs the owner or a check that stayed red, a grave finding
      if (cs.some((c) => c.status !== 'review' && c.status !== 'done')) return // the round is still being worked
      if (t0.polish!.round >= t0.polish!.max) return this.stop(taskId, 'rounds')
      if (cs.reduce((s, c) => s + c.costUsd, 0) >= this.d.budget(taskId)) return this.stop(taskId, 'budget')
      const points = await this.d.look(taskId).catch(() => null)
      const t = this.d.svc.board.tasks.find((x) => x.id === taskId)
      if (!t || !polishing(t)) return // "Chega" came while the lenses looked
      if (!points) return this.stop(taskId, 'stuck')
      if (!points.length) return this.stop(taskId, 'clean')
      this.d.svc.mutate((b) => { polishRound(b, taskId, points) })
      this.d.kick()
    } catch { /* a board that cannot be written: the owner sees the room as it was */ } finally { this.busy.delete(taskId) }
  }
}
