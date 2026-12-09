// The balcão: the one door of Sessions. A line under the floor, "Fala com o chef sobre <projeto>…". Enter sends, Shift+Enter breaks the line.
// The room shows up at once (main creates it before the triage answers); the field clears and keeps the focus for the next idea.
// It never takes focus on its own: `n` focuses it (index.ts), Esc gives the focus back to the rooms. The text typed and not sent survives a redraw.
import './balcao.css'
import { av, esc, kbdHTML } from '../kit'
import type { Ctx } from './ctx'
import { SessionsStore } from './store'

let draft = '' // typed and not sent: a screen change does not lose it
let refocus = 0 // after a send the screen may be swapped (first run to Andar): the new field takes the focus back, for a moment only

export interface Counter { focus(): void; destroy(): void }

/** The project name the owner sees in the window (the chip in the title bar), else the folder. */
const nameOf = (slug: string): string => document.querySelector('#pchip .nm')?.textContent?.trim() || document.querySelector('.proj .pn')?.textContent?.trim() || slug

export function mountBalcao(host: HTMLElement, ctx: Ctx, o: { leave(): void; sent?(id: string): void }): Counter {
  host.className = 'bal-w'
  host.innerHTML = `<form class="bal" aria-label="Balcão do chef">
    ${av('brain', 'idle', 32, { label: false })}
    <label class="bal-f"><span class="sr-only">Fala com o chef</span>
      <textarea id="bal-tx" rows="1" maxlength="4000" spellcheck="false" aria-keyshortcuts="n" placeholder="Fala com o chef sobre ${esc(nameOf(ctx.store.slug))}…"></textarea>
      <span class="bal-n" aria-hidden="true">${kbdHTML('n')}</span><span class="bal-h" aria-hidden="true">${kbdHTML('Enter')} manda, ${kbdHTML('Shift', 'Enter')} nova linha</span></label>
    <button type="submit" class="an-btn bal-go" aria-label="Mandar ao chef">Mandar</button>
    <p class="bal-err" role="alert" hidden></p>
  </form>`
  const tx = host.querySelector<HTMLTextAreaElement>('#bal-tx')!
  const err = host.querySelector<HTMLElement>('.bal-err')!
  const grow = (): void => { tx.style.height = 'auto'; tx.style.height = `${Math.min(96, tx.scrollHeight)}px` }
  const fail = (m: string): void => { err.hidden = !m; err.textContent = m }
  tx.value = draft
  grow()
  if (refocus > Date.now()) tx.focus({ preventScroll: true })

  async function send(): Promise<void> {
    const text = tx.value.trim()
    if (!text) { ctx.say('Escreva o que você quer feito.'); return }
    tx.value = ''; draft = ''; grow(); fail('') // clear first: a second Enter cannot send the same idea twice
    refocus = Date.now() + 1500
    const r = await ctx.act({ a: 'balcao', text }, { quiet: true })
    if (!r.ok) {
      refocus = 0
      if (tx.isConnected && !tx.value) { tx.value = text; draft = text; grow(); fail(`${r.msg} Seu texto foi mantido.`) }
      return
    }
    const id = SessionsStore.taskIdOf(r.msg)
    if (id) o.sent?.(id)
  }

  const input = (): void => { draft = tx.value; grow(); fail('') }
  const key = (e: KeyboardEvent): void => {
    if (e.isComposing) return
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); void send(); return }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); o.leave() }
  }
  const submit = (e: Event): void => { e.preventDefault(); void send() }
  tx.addEventListener('input', input)
  tx.addEventListener('keydown', key)
  host.querySelector('form')!.addEventListener('submit', submit)
  return {
    focus() { tx.focus({ preventScroll: true }) },
    destroy() { host.replaceChildren() },
  }
}
