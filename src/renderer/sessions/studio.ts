// STUB (builder "studio-memory"): Studio. Uses floorHTML(desks, 'band') for its big floor.
import { renderKeep } from './parts'
import type { Ctx, ScreenHandle } from './ctx'

export function mountStudio(ctx: Ctx): ScreenHandle {
  const paint = (): void => { renderKeep(ctx.el, `<div class="sx-card" data-screen-stub="studio"><h2>Studio</h2></div>`) }
  paint()
  return { update: paint, destroy: () => ctx.el.replaceChildren() }
}
