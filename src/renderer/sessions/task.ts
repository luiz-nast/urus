// STUB (builder "task"): the Task view (stage rail, Brief, Plan, Steps, Review, send back, Learned).
import { renderKeep } from './parts'
import type { Ctx, ScreenHandle } from './ctx'

export function mountTask(ctx: Ctx, taskId: string): ScreenHandle {
  const paint = (): void => {
    const t = ctx.store.task(taskId)
    const v = ctx.store.view(taskId)
    renderKeep(ctx.el, `<div class="sx-card" data-screen-stub="task"><h2>${taskId} ${t?.title ?? ''}</h2><p class="dim">${v ? `${v.stage}, ${v.steps.length} steps` : 'Loading'}</p></div>`)
  }
  paint()
  return { update: paint, destroy: () => ctx.el.replaceChildren() }
}
