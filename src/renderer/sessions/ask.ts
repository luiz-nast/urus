// STUB (builder "ask-intake"): the Ask chat. Uses mountThread from ./thread and opens ctx.intake with the brief from briefFromChat().
import { renderKeep } from './parts'
import type { Ctx, ScreenHandle } from './ctx'

export function mountAsk(ctx: Ctx): ScreenHandle {
  const paint = (): void => { renderKeep(ctx.el, `<div class="sx-card" data-screen-stub="ask"><h2>Ask</h2></div>`) }
  paint()
  return { update: paint, destroy: () => ctx.el.replaceChildren() }
}
