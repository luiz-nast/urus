// STUB (builder "tasks"): the Tasks screen. Draws a placeholder so the shell mounts; replace the body, keep the exports.
import { renderKeep } from './parts'
import type { Ctx, ScreenHandle } from './ctx'

/** Needs-you wall as a drawer (key w inside a task, the "N need you" chip of the strip). Opens the kit drawer; Esc closes it and returns focus. */
export function openWallDrawer(_ctx: Ctx): void { /* stub */ }

export function mountTasks(ctx: Ctx): ScreenHandle {
  const paint = (): void => {
    const s = ctx.store.snap
    renderKeep(ctx.el, `<div class="sx-card" data-screen-stub="tasks"><h2>Tasks</h2><p class="dim">${s ? `${s.tasks.length} tasks, ${s.needs.length} need you` : 'Loading'}</p></div>`)
  }
  paint()
  return { update: paint, destroy: () => ctx.el.replaceChildren() }
}
