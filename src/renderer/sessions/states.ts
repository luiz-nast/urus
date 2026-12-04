// STUB (builder "states"): small state components the other screens import. Signatures are fixed; bodies are placeholders.
import type { StepView } from '../../shared/sessions'
import { renderKeep } from './parts'
import type { Ctx, ScreenHandle } from './ctx'

/** First run (no task yet): leads with the composer; "Make the first commit" is the primary when the project has no commit. The shell shows it in place of Tasks. */
export function mountFirstRun(ctx: Ctx): ScreenHandle {
  const paint = (): void => { renderKeep(ctx.el, `<div class="sx-card" data-screen-stub="first-run"><h2>Describe your first task</h2></div>`) }
  paint()
  return { update: paint, destroy: () => ctx.el.replaceChildren() }
}
/** The "check failed" panel of a step that gave up after two rounds: cause, what each try did, three actions. Mounted by the Task view inside its Review section. */
export function mountCheckFailed(el: HTMLElement, _ctx: Ctx, p: { task: string; step: string }): { destroy(): void } {
  el.innerHTML = `<div class="sx-card" data-screen-stub="check-failed">Check failed ${p.step}</div>`
  return { destroy: () => el.replaceChildren() }
}
/** The merge-conflict panel: files, Open in editor, Abort merge (confirmed), "Nothing was lost". Mounted by the Task view and by the wall. */
export function mountConflict(el: HTMLElement, _ctx: Ctx, p: { task: string }): { destroy(): void } {
  el.innerHTML = `<div class="sx-card" data-screen-stub="conflict">Merge conflict ${p.task}</div>`
  return { destroy: () => el.replaceChildren() }
}
/** Discard a task: a kit dialog that names the work folder and the branch and says the owner's files are untouched. Acts with { a: 'discardTask' } on confirm. */
export function confirmDiscard(_ctx: Ctx, _task: string): void { /* stub */ }
/** The notice on a step that restarted fresh after its second send back; '' when it did not. */
export function restartNotice(step: StepView): string { return step.restarted ? '<p class="dim">Restarted fresh.</p>' : '' }
/** board.json is damaged: "Your work is safe" and what to do. */
export function boardError(message: string): string { return `<div class="sx-card" data-screen-stub="board-error">${message}</div>` }
/** Placeholder rows while the first snapshot loads. */
export function skeleton(kind: 'wall' | 'rows' | 'task'): string { return `<div class="sx-card" data-screen-stub="skeleton-${kind}"><span class="k-skel"></span></div>` }
/** The list filter matches nothing. */
export function emptyFilter(o: { query: string; chip: string }): string { return `<div class="sx-calm">Nothing matches ${o.query || o.chip}</div>` }
