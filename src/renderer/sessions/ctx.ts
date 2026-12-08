// The contract between the Sessions shell (index.ts) and the screens. Types only.
import type { BoardAct, TaskMode } from '../../shared/board'
import type { ToastOpts } from '../kit'
import type { ActResult, Selection, SessionsStore, Why } from './store'

/** What a screen module returns from its mount function. */
export interface ScreenHandle {
  /** the store changed; redraw what you show (keep focus, drafts and scroll: see renderKeep in parts.ts) */
  update(why: Why, id?: string): void
  /** a key the shell did not take. Return true when you used it. Single letters only reach you outside text fields. */
  keys?(e: KeyboardEvent): boolean
  /** Esc: close your innermost layer (a panel, a menu) and return true; false lets the shell go up one level */
  back?(): boolean
  /** put focus where the screen starts (the shell calls it after mounting from the keyboard) */
  focus?(): void
  /** once a second while the view is visible, to refresh elapsed times (tickTimers in parts.ts does the common case) */
  tick?(): void
  destroy(): void
}

export interface IntakeOpts {
  mode?: TaskMode
  title?: string
  brief?: string
  /** set when the sheet opens from Ask: what was carried over */
  from?: { summary: string; files: string[]; asked: number }
}
export interface IntakeHandle { open(o?: IntakeOpts): void; close(): void; key(e: KeyboardEvent): boolean; readonly isOpen: boolean }

export interface Ctx {
  store: SessionsStore
  /** the element the screen draws in */
  el: HTMLElement
  /** run a board act: toasts and announces the answer, returns whether it worked */
  act(a: BoardAct, o?: { quiet?: boolean; undo?: () => void }): Promise<ActResult>
  /** change the selection: a tab, a task, the list filter */
  go(patch: Partial<Selection>): void
  /** announce to screen readers (polite) */
  say(msg: string): void
  toast(o: ToastOpts): void
  /** the intake sheet (Quick, Plan, Interview), always mounted by the shell */
  intake: IntakeHandle
  /** open a project file in the Editor view; rel is project-relative with "/" */
  openFile(rel: string, line?: number): void
}
export type MountFn = (ctx: Ctx) => ScreenHandle
