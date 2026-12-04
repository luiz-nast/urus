// STUB (builder "ask-intake"): the intake sheet (Quick, Plan, Interview; "Make this a task" from Ask). Always mounted by the shell in `el`
// (the .sx-sheet layer); it is hidden until open() is called. Esc and the scrim close it; focus goes back to what opened it.
import type { Ctx, IntakeHandle, IntakeOpts } from './ctx'

export function mountIntake(el: HTMLElement, _ctx: Ctx): IntakeHandle {
  let on = false
  return {
    open(_o?: IntakeOpts) { on = true; el.hidden = false },
    close() { on = false; el.hidden = true },
    get isOpen() { return on },
  }
}
