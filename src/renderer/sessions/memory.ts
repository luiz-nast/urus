// STUB (builder "studio-memory"): Memory.
import { renderKeep } from './parts'
import type { Ctx, ScreenHandle } from './ctx'

export function mountMemory(ctx: Ctx): ScreenHandle {
  const paint = (): void => { renderKeep(ctx.el, `<div class="sx-card" data-screen-stub="memory"><h2>Memory</h2></div>`) }
  paint()
  return { update: paint, destroy: () => ctx.el.replaceChildren() }
}
