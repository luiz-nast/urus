// What Accept and Discard do to git. Urus checks the board rule first, then runs git, then changes the board:
// a git failure leaves the board as it was.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { accept, BoardError, find, type Showcase } from '../../shared/board'
import { acceptTask, clearConflict, discardTask, findTask, markConflict, setWorktree, stepsOf } from '../../shared/tasks'
import { changelogLine, SHOWCASE_DIR } from '../../shared/vitrine'
import { SHOT_DIR } from './shots'
import type { RepoGit } from './git'
import type { BoardService } from './service'

export type AcceptTaskResult = { kind: 'merged'; warning?: string } | { kind: 'conflict'; files: string[] }

export class TaskLifecycle {
  constructor(private svc: BoardService, private git: RepoGit, private helpers?: { cancel(taskId: string): Promise<void>; showcase?(taskId: string): Promise<{ line: string; area: string } | null> }) {}

  private quitting = false // set by flush(): no model call while the app is closing, the title stands in
  /** True while an accept is waiting out its grace period. */
  get pending(): boolean { return this.later.size > 0 }
  private get board() { return this.svc.board }
  private hasWorktree(t: { id: string; worktree: string }): boolean { return !!t.worktree && existsSync(this.git.worktreePath(t.id)) }

  // Accept a step: its work becomes one commit on the task branch
  async acceptStep(id: string): Promise<void> {
    const c = find(this.board, id)
    if (c.status !== 'review') throw new BoardError(`${c.id} não está esperando revisão`)
    const t = findTask(this.board, c.taskId)
    if (this.hasWorktree(t)) {
      // another step of the task that is not accepted yet owns the rest of the changes: commit only this step's files; what is left goes with the last step
      const busy = this.board.cards.some((x) => x.taskId === t.id && x.id !== c.id && (x.status === 'doing' || x.status === 'needs' || x.status === 'review'))
      await this.git.commit(this.git.worktreePath(t.id), `${c.id}: ${c.title}`, busy ? c.files : undefined)
    }
    this.svc.mutate((b) => { accept(b, id) })
  }

  // The Vitrine entry: the line (the cheap model's, else the title), the "pronto quando" lines and the photos, copied out of the work folder before it goes.
  private async showcaseOf(taskId: string): Promise<Showcase> {
    const t = findTask(this.board, taskId)
    const cs = stepsOf(this.board, t).filter((c) => c.status !== 'inbox')
    const said = (this.quitting ? null : await this.helpers?.showcase?.(taskId)) ?? { line: t.title, area: 'Geral' }
    const keep = (name: string | undefined, as: string): string => {
      if (!name || !this.hasWorktree(t)) return ''
      try {
        const dir = join(this.svc.dir, ...SHOWCASE_DIR.split('/'))
        mkdirSync(dir, { recursive: true })
        writeFileSync(join(dir, '.gitignore'), '*\n') // photos stay out of the commits, like the room's own
        copyFileSync(join(this.git.worktreePath(t.id), SHOT_DIR, name), join(dir, as))
        return as
      } catch { return '' } // no photo is not an error
    }
    const last = [...cs].reverse().find((c) => c.shots)
    return { ...said, at: Date.now(), lines: cs.map((c) => c.title), before: keep(cs.find((c) => c.shots?.before)?.shots?.before, `${t.id}-before.png`), after: keep(last?.shots?.after, `${t.id}-after.png`) }
  }

  // Accept a task: merge --no-ff into the branch it started from, then remove the worktree and the branch.
  // A conflict leaves the merge open in the owner's checkout and puts the task in Needs you.
  async acceptTask(taskId: string): Promise<AcceptTaskResult> {
    const probe = structuredClone(this.board)
    acceptTask(probe, taskId) // the board rule: the task is open and every step is Done
    const t = findTask(this.board, taskId)
    await this.helpers?.cancel(taskId) // a reviewer still reading the folder would lock it
    const sc = await this.showcaseOf(taskId)
    const merged = (b: Parameters<Parameters<BoardService['mutate']>[0]>[0]) => { acceptTask(b, taskId).showcase = sc }
    if (!t.branch || !t.base) { this.svc.mutate(merged); return { kind: 'merged' } } // never had a worktree
    if (this.hasWorktree(t)) await this.git.commit(this.git.worktreePath(t.id), `${t.id}: remaining changes`)
    // shortcut: a conflict merge gets no CHANGELOG line (the owner commits it), upgrade by writing the line into the working tree when the merge stops
    if (!(await this.git.isMerged(t.branch))) { // already merged: the owner resolved the conflict and committed it themselves
      const r = await this.git.merge(t.branch, t.base, `Merge ${t.branch}: ${t.title}`, changelogLine(t.id, sc.at, sc))
      if (r.kind === 'conflict') {
        const list = r.files.length ? r.files.join(', ') : 'some files'
        this.svc.mutate((b) => { markConflict(b, taskId, `A mesclagem em ${t.base} parou num conflito em ${list}. Resolva no editor e faça o commit, ou cancele a mesclagem.`, Date.now(), r.files) })
        return r
      }
    }
    this.svc.mutate(merged)
    try {
      await this.git.remove(this.git.worktreePath(t.id), t.branch)
      this.svc.mutate((b) => { setWorktree(b, taskId, { branch: '', worktree: '' }) })
      return { kind: 'merged' }
    } catch (e) { return { kind: 'merged', warning: `Mesclada, mas a pasta de trabalho não foi apagada: ${(e as Error).message}` } }
  }

  // Accept with a grace period: nothing touches git until `ms` has passed, so undo only cancels the timer.
  // hold(true) stops the clock (the owner is reading the toast), hold(false) lets the rest of it run. `done` hears how it ended.
  private later = new Map<string, { timer: ReturnType<typeof setTimeout> | null; left: number; since: number; done: (r: AcceptTaskResult | Error) => void }>()
  acceptLater(taskId: string, ms: number, done: (r: AcceptTaskResult | Error) => void): void {
    const t = findTask(this.board, taskId)
    const cs = stepsOf(this.board, t).filter((c) => c.status !== 'inbox')
    if (t.state !== 'open' || t.conflict || !cs.length || cs.some((c) => c.status !== 'review' && c.status !== 'done')) throw new BoardError(`${t.id} não está pronta para aceitar`)
    this.undoAccept(taskId)
    this.later.set(taskId, { timer: null, left: ms, since: 0, done })
    this.arm(taskId)
  }
  private arm(taskId: string): void {
    const e = this.later.get(taskId)
    if (!e) return
    e.since = Date.now()
    e.timer = setTimeout(() => { void this.fire(taskId) }, e.left)
  }
  private async fire(taskId: string): Promise<void> {
    const e = this.later.get(taskId)
    if (!e) return
    this.later.delete(taskId)
    try {
      for (const c of stepsOf(this.board, findTask(this.board, taskId))) if (c.status === 'review') await this.acceptStep(c.id)
      e.done(await this.acceptTask(taskId))
    } catch (x) { e.done(x instanceof Error ? x : new Error(String(x))) }
  }
  /** The app is quitting: every accept still waiting merges now, and this resolves when they are all done. */
  async flush(): Promise<void> {
    this.quitting = true
    await Promise.all([...this.later.keys()].map((id) => { const e = this.later.get(id); if (e?.timer) clearTimeout(e.timer); return this.fire(id) }))
  }
  hold(taskId: string, on: boolean): void {
    const e = this.later.get(taskId)
    if (!e) return
    if (on && e.timer) { clearTimeout(e.timer); e.timer = null; e.left -= Date.now() - e.since }
    else if (!on && !e.timer) this.arm(taskId)
  }
  /** False when there was nothing waiting: the merge already ran. */
  undoAccept(taskId: string): boolean {
    const e = this.later.get(taskId)
    if (!e) return false
    if (e.timer) clearTimeout(e.timer)
    this.later.delete(taskId)
    return true
  }

  async abortMerge(taskId: string): Promise<void> {
    const t = findTask(this.board, taskId)
    if (!t.conflict) throw new BoardError(`${t.id} não tem mesclagem para cancelar`)
    await this.git.abortMerge(t.branch)
    this.svc.mutate((b) => { clearConflict(b, taskId) })
  }

  // Discard a task: its steps and worktree go, and the branch too (keep: it stays under urus/kept/ for 7 days). The caller has asked the owner.
  async discardTask(taskId: string, keep = false): Promise<void> {
    discardTask(structuredClone(this.board), taskId) // the board rule: nothing of it is running
    const t = findTask(this.board, taskId)
    await this.helpers?.cancel(taskId)
    if (t.conflict && t.branch) await this.git.abortMerge(t.branch)
    if (t.worktree || t.branch) await this.git.remove(this.git.worktreePath(t.id), `urus/${t.id}`, keep) // the places are fixed by the task id, never read from the file
    this.svc.mutate((b) => { discardTask(b, taskId) })
  }
}
