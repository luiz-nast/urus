// The problem card of the Sala: in the strip under the desks, never over them. One problem at a time (the most urgent, or the slice the owner picked),
// "+N outro" and p for the next. It reuses the panels of states.ts (check failed, conflict, restart notice) and adds the small ones: permission, no repository, stopped chef.
// Keys work from the page body: t tentar de novo, r recado, s ver o que falhou, e editar o check, o resolver o conflito, y s x a permission (the key only arms, Enter answers), p next.
import { problemsOf, type Problem } from '../../shared/route'
import type { StepView } from '../../shared/sessions'
import { av, esc } from '../kit'
import type { Ctx } from './ctx'
import { kbd, renderKeep } from './parts'
import { mountCheckFailed, mountConflict, restartNotice } from './states'

const KIND_LABEL: Record<Problem['kind'], string> = { check: 'Check falhou', timeout: 'Tempo limite', error: 'O dev parou', nocommit: 'Sem commit', nested: 'Repositório de fora', conflict: 'Conflito', finding: 'Achado grave', permission: 'Pede licença', stopped: 'O chef parou' }
const ASK: Record<string, [string, string, string]> = { allow: ['y', 'Deixar uma vez', 'deixar uma vez'], always: ['s', 'Sempre neste projeto', 'deixar sempre neste projeto'], deny: ['x', 'Não deixar', 'não deixar'] }

export interface ProblemHandle {
  /** the card, to be put in the strip of the Sala */
  el: HTMLElement
  /** how many problems the room has now */
  count(): number
  update(): void
  keys(e: KeyboardEvent): boolean
  back(): boolean
  destroy(): void
}

export function mountProblem(ctx: Ctx, id: string, o: { onSee(cardId: string): void; onReview(): void }): ProblemHandle {
  const el = document.createElement('div')
  el.className = 'rm-pbox'
  const store = ctx.store
  let off = 0 // which of the problems shows: p walks them
  let key = ''
  let inner: { destroy(): void } | null = null
  let armed: HTMLElement | null = null
  let busy = false
  const list = (): Problem[] => (store.snap ? problemsOf(store.snap, id, store.sel.step) : [])
  const cur = (ps = list()): Problem | undefined => ps[off % Math.max(1, ps.length)]
  const idOf = (p: Problem): string => `${p.kind}:${p.cardId}:${p.askId}`
  const step = (p: Problem): StepView | undefined => store.view(id)?.steps.find((s) => s.id === p.cardId)

  function disarm(): void { if (armed) { armed.removeAttribute('data-armed'); armed = null; el.querySelector<HTMLElement>('.rm-phint')?.setAttribute('hidden', '') } }
  function ownHTML(p: Problem): string {
    if (p.kind === 'permission') {
      const a = store.snap?.asks.find((x) => x.id === p.askId)
      const btn = (ans: string): string => `<button type="button" class="an-btn${ans === 'allow' ? ' pr' : ans === 'deny' ? ' ghost' : ''}" data-ans="${ans}" data-fk="pm-${ans}"${p.askId ? '' : ' disabled'}>${ASK[ans][1]}${kbd(ASK[ans][0])}</button>`
      return `${a?.detail ? `<p class="rm-cmd"><code title="${esc(a.detail)}">${esc(a.detail)}</code></p>` : ''}<div class="cf-acts">${btn('allow')}${btn('always')}${btn('deny')}</div><p class="cf-hint rm-phint" role="status" hidden></p>`
    }
    if (p.kind === 'stopped') return `<div class="cf-acts"><button type="button" class="an-btn pr" data-do="replan" data-fk="pm-replan">Tentar de novo${kbd('t')}</button></div>`
    return `<div class="cf-acts"><button type="button" class="an-btn pr${busy ? ' load' : ''}" data-do="repo" data-fk="pm-repo"${busy ? ' disabled' : ''}>Criar repositório aqui</button></div>` // nested
  }

  function mountInner(p: Problem): void {
    inner?.destroy(); inner = null; armed = null
    const host = el.querySelector<HTMLElement>('[data-host]')!
    host.replaceChildren()
    if (p.kind === 'conflict') inner = mountConflict(host, ctx, { task: id, compact: true })
    else if (p.kind === 'permission' || p.kind === 'stopped' || p.kind === 'nested') renderKeep(host, ownHTML(p))
    else inner = mountCheckFailed(host, ctx, { task: id, step: p.cardId, kind: p.kind, onSee: () => o.onSee(p.cardId), onReview: o.onReview })
  }

  function paint(): void {
    const ps = list()
    const p = cur(ps)
    if (!p) { inner?.destroy(); inner = null; key = ''; el.replaceChildren(); return }
    if (off >= ps.length) off = 0
    const k = idOf(p)
    if (k !== key) {
      key = k
      const hadFocus = el.contains(document.activeElement)
      el.innerHTML = `<section class="rm-prob" data-k="${p.kind}" role="group" aria-labelledby="rm-pt"><header><span class="pw">${av(p.who, 'waiting', 28, { label: false })}</span><h3 id="rm-pt"></h3><span class="rm-pk"></span><button type="button" class="an-btn sm rm-more" data-do="next" hidden></button></header>
        <p class="rm-pl"><b>Agora:</b> <span data-t="now"></span></p><p class="rm-pl"><b>E agora?</b> <span data-t="next"></span></p><div class="rm-pnote"></div><div data-host></div></section>`
      mountInner(p)
      if (hadFocus) el.querySelector<HTMLElement>('[data-fk]')?.focus({ preventScroll: true })
    }
    const set = (s: string, t: string): void => { const n = el.querySelector<HTMLElement>(s); if (n && n.textContent !== t) n.textContent = t }
    set('#rm-pt', p.title); set('.rm-pk', KIND_LABEL[p.kind]); set('[data-t=now]', p.now); set('[data-t=next]', p.next)
    const more = ps.length - 1
    const mb = el.querySelector<HTMLElement>('.rm-more')!
    mb.hidden = more <= 0
    mb.innerHTML = more > 0 ? `+${more} ${more === 1 ? 'outro' : 'outros'}${kbd('p')}` : ''
    const sv = step(p)
    const note = el.querySelector<HTMLElement>('.rm-pnote')!
    const html = sv ? restartNotice(sv) : ''
    if (note.dataset.sig !== html) { note.innerHTML = html; note.dataset.sig = html }
    if (p.kind === 'permission') { const h = el.querySelector<HTMLElement>('[data-host]')!; const want = ownHTML(p); if (h.dataset.sig !== want && !armed) renderKeep(h, want) }
  }

  // the card is lifted out and put back when the Sala repaints: that blur is not the owner leaving the button, so look again after the repaint
  const onBlur = (e: Event): void => { const b = e.currentTarget as HTMLElement; setTimeout(() => { if (armed === b && document.activeElement !== b) disarm() }, 0) }
  const answer = (ans: string, askId: string): void => { disarm(); void store.answer(askId, ans as 'allow' | 'always' | 'deny') }
  const click = (e: Event): void => {
    const t = e.target as HTMLElement
    const p = cur()
    if (!p) return
    if (t.closest('[data-do=next]')) { off++; key = ''; paint(); el.querySelector<HTMLElement>('[data-fk]')?.focus({ preventScroll: true }); return }
    const a = t.closest<HTMLElement>('[data-ans]')
    if (a && p.askId) { answer(a.dataset.ans!, p.askId); return }
    if (t.closest('[data-do=replan]')) { void store.retryPlan(id); return }
    if (t.closest('[data-do=repo]')) {
      busy = true; paint()
      void ctx.act({ a: 'initGit', here: true }).then((r) => (r.ok && p.cardId ? ctx.act({ a: 'retry', id: p.cardId }) : r)).finally(() => { busy = false; key = ''; paint() })
    }
  }
  el.addEventListener('click', click)
  paint()

  return {
    el,
    count: () => list().length,
    update: paint,
    keys(e) {
      const p = cur()
      if (!p || e.ctrlKey || e.altKey || e.metaKey) return false
      const k = e.key
      if (k === 'p' && list().length > 1) { off++; key = ''; paint(); el.querySelector<HTMLElement>('[data-fk]')?.focus({ preventScroll: true }); return true }
      if (p.kind === 'stopped' && k === 't') { void store.retryPlan(id); return true }
      if (p.kind === 'permission' && p.askId) {
        const ans = Object.keys(ASK).find((x) => ASK[x][0] === k)
        const b = ans ? el.querySelector<HTMLElement>(`[data-ans=${ans}]`) : null
        if (!ans || !b) return false
        disarm()
        b.focus(); b.dataset.armed = '1'; armed = b
        const h = el.querySelector<HTMLElement>('.rm-phint')
        if (h) { h.textContent = `Aperte Enter para ${ASK[ans][2]}. Esc cancela.`; h.hidden = false }
        ctx.say(`Aperte Enter para ${ASK[ans][2]}. Esc cancela.`)
        b.addEventListener('blur', onBlur) // the same function: one listener
        return true // the key only arms the button: a stray y never lets anyone run anything
      }
      return false
    },
    back() { if (armed) { const b = armed; disarm(); b.blur(); return true } return false },
    destroy() { el.removeEventListener('click', click); inner?.destroy(); el.remove() },
  }
}
