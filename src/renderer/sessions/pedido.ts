// The room that waits for the owner before it opens (design: Entrada, answered): the brain's question as a card with the recommended answer marked,
// or the plan in N slices with the proof of each and the one primary button. Answers go through the same board acts as the old Task view:
// answer, startNow, approvePlan; "Mudar o plano" is a note to the brain thread. Pure markup in pedidoHTML().
// Keys work from the page body: 1 2 3 pick, o is "Outra coisa", Enter answers, f is "Faz assim mesmo", Enter or a is "Pode fazer", m changes the plan, Esc goes back to the Andar.
import './entrada.css'
import './pedido.css'
import { renderMarkdown } from '../../shared/markdown'
import { buildPedido, type PedidoView } from '../../shared/pedido'
import { av, esc, kbdHTML } from '../kit'
import type { Ctx, ScreenHandle } from './ctx'
import { renderKeep } from './parts'
import { confirmDiscard } from './states'

export interface Ui { pick: number; note: boolean } // pick: index of the option, -1 is "Outra coisa"
const cut = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const md = (s: string): string => renderMarkdown(s.replace(/^\s*-{3,}\s*$/gm, ''))
const MAX_KEYS = 9

/** The option the owner sees marked at first: the one the brain recommends. */
export const recOf = (v: PedidoView): number => Math.max(0, v.ask?.options.findIndex((o) => o.rec) ?? 0)

/** Pure markup of the screen. */
export function pedidoHTML(v: PedidoView, ui: Ui, busy = false): string {
  const ask = v.ask
  const q = ask ? `<div class="en-q pd-q"><p id="pd-qt">${esc(ask.text)}<small>${esc(v.head)}</small></p>
      <div class="en-opts" role="radiogroup" aria-labelledby="pd-qt">${ask.options.map((o, i) => `<button type="button" class="en-opt pd-opt" role="radio" aria-checked="${ui.pick === i}" tabindex="${ui.pick === i ? 0 : -1}" data-do="pick" data-i="${i}" data-fk="pd-o${i}">${esc(o.text)}${o.rec ? '<span class="rec">Recomendada</span>' : ''}${i < MAX_KEYS ? kbdHTML(String(i + 1)) : ''}</button>`).join('')}<button type="button" class="en-opt pd-opt" role="radio" aria-checked="${ui.pick < 0}" tabindex="${ui.pick < 0 ? 0 : -1}" data-do="pick" data-i="-1" data-fk="pd-other">Outra coisa${kbdHTML('o')}</button></div></div>
      ${ui.pick < 0 ? `<div class="pd-row"><input class="sx-field" data-keep data-fk="pd-otherin" aria-label="Sua resposta, com as suas palavras" placeholder="Responda com as suas palavras" maxlength="1000"></div>` : ''}
      ${v.summary ? `<section class="en-plan pd-sum" aria-label="O plano até agora"><h3>O plano até agora</h3><div class="pd-md">${md(v.summary)}</div></section>` : ''}` : ''
  const plan = v.plan.length ? `<section class="en-plan pd-plan" aria-labelledby="pd-ph"><h3 id="pd-ph">${esc(v.head)}</h3><ol>${v.plan.map((p) => `<li${p.fresh ? ' class="fresh"' : ''}><i>${p.n}</i><span>${esc(p.title)}${p.fresh ? '<b class="pd-new">comando novo</b>' : ''}</span><em>${p.command ? (p.fresh ? 'prova: veja o comando abaixo' : `prova: ${esc(cut(p.command, 46))}`) : 'sem prova ainda: o teste é você'}</em>${p.fresh ? `<div class="pd-cmd"><code>${esc(p.command)}</code><span>O Urus não achou este comando no projeto: o chef escreveu. Ele roda no seu computador quando você aprova.</span></div>` : ''}</li>`).join('')}</ol></section>
      ${v.summary ? `<section class="en-plan pd-sum" aria-label="Em palavras simples"><h3>Em palavras simples</h3><div class="pd-md">${md(v.summary)}</div></section>` : ''}
      ${v.assumptions.length || v.risks.length ? `<section class="en-plan pd-sum" aria-label="Suposições e riscos">${v.assumptions.length ? `<p class="en-sup"><b>Suposições</b>${v.assumptions.map(esc).join('<span class="pd-dot" aria-hidden="true"> · </span>')}</p>` : ''}${v.risks.length ? `<p class="en-sup"><b>Riscos</b>${v.risks.map(esc).join('<span class="pd-dot" aria-hidden="true"> · </span>')}</p>` : ''}</section>` : ''}` : ''
  const note = ui.note ? `<div class="pd-row"><input class="sx-field" data-keep data-fk="pd-note" aria-label="O que mudar no plano" placeholder="O que o chef deve mudar no plano?" maxlength="500"><button type="button" class="k-btn" data-do="note-go">Mandar ao chef</button></div>` : ''
  const acts = ask
    ? `<button type="button" class="en-go" data-do="answer" data-fk="pd-go"${busy ? ' aria-disabled="true"' : ''}>Responder${kbdHTML('Enter')}</button><button type="button" class="k-btn lg" data-do="start-now">Faz assim mesmo${kbdHTML('f')}</button><span class="en-hint">Faz assim mesmo aceita as respostas marcadas, e o chef planeja com o que tem.</span>`
    : `<button type="button" class="en-go" data-do="approve" data-fk="pd-go"${busy ? ' aria-disabled="true"' : ''}>Pode fazer${kbdHTML('Enter')}</button><button type="button" class="k-btn lg" data-do="note" aria-expanded="${ui.note}">Mudar o plano${kbdHTML('m')}</button><button type="button" class="k-btn lg ghost" data-do="discard">Começar de novo</button><span class="en-hint">Só leitura até você aprovar.</span>`
  return `<div class="rm-crumb"><button type="button" class="rm-back" data-do="back" data-fk="pd-back" aria-label="Voltar ao Andar (Esc)"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M8 1L3 6l5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>Andar</button><h1>${esc(v.title)}</h1><code>${esc(v.branch)}</code><span class="an-pill" data-k="needs">${esc(v.label)}</span></div>
  <div class="en-col pd-col">
    <div class="en-note">${av('brain', 'waiting', 30, { label: false })}<span>${ask ? 'Li o código em silêncio. Só pergunto o que muda o plano, e já marquei o que eu escolheria.' : 'Li o código em silêncio. Este é o plano que eu faria, uma prova por fatia.'}</span></div>
    ${q}${plan}${note}
    <div class="pd-guide"><p><b>Agora:</b> ${esc(v.now)}</p><p><b>E agora?</b> ${esc(v.next)}</p></div>
    <div class="en-acts">${acts}</div>
  </div>`
}

export function mountPedido(ctx: Ctx, id: string): ScreenHandle {
  const el = ctx.el
  const ui: Ui = { pick: 0, note: false }
  let forKey = ''
  let busy = false
  const box = document.createElement('div')
  box.className = 'an en pd'
  el.replaceChildren(box)
  const q = <T extends HTMLElement>(s: string): T | null => box.querySelector<T>(s)
  const view = (): PedidoView | null => { const s = ctx.store.snap; return s ? buildPedido(s, id) : null }

  function paint(): void {
    const v = view()
    if (!v) return
    const key = `${v.kind}:${v.ask?.text ?? v.plan.map((p) => p.id).join(',')}`
    if (key !== forKey) { forKey = key; ui.pick = recOf(v); ui.note = false } // a new question: the brain's choice is marked again
    renderKeep(box, pedidoHTML(v, ui, busy))
  }

  async function run(a: Parameters<Ctx['act']>[0], o?: Parameters<Ctx['act']>[1]): Promise<void> {
    if (busy) return
    busy = true; paint()
    try { await ctx.act(a, o) } finally { busy = false; if (box.isConnected) paint() }
  }
  async function answer(): Promise<void> {
    const v = view()
    const text = ui.pick < 0 ? (q<HTMLInputElement>('[data-fk=pd-otherin]')?.value ?? '').trim() : v?.ask?.options[ui.pick]?.text ?? ''
    if (!text) { ctx.say('Escreva uma resposta ou escolha uma.'); q<HTMLElement>('[data-fk=pd-otherin]')?.focus(); return }
    await run({ a: 'answer', task: id, text }, { quiet: true })
  }
  const approve = (): Promise<void> => run({ a: 'approvePlan', task: id, ids: (view()?.plan ?? []).map((p) => p.id) })
  async function sendNote(): Promise<void> {
    const inp = q<HTMLInputElement>('[data-fk=pd-note]')
    const text = inp?.value.trim() ?? ''
    const sid = ctx.store.task(id)?.sessionId
    if (!text) { ctx.say('Escreva o que mudar primeiro.'); inp?.focus(); return }
    if (!sid) { ctx.say('Essa sala não tem chef.'); return }
    const r = await ctx.store.send(sid, text)
    if (r.ok) { ui.note = false; paint(); ctx.toast({ text: 'Recado enviado pro chef. Ele ajusta o plano.' }) }
  }
  function pick(i: number, focus = true): void {
    ui.pick = i; paint()
    if (focus) q<HTMLElement>(i < 0 ? '[data-fk=pd-otherin]' : `[data-fk=pd-o${i}]`)?.focus()
  }
  const openNote = (): void => { ui.note = true; paint(); q<HTMLElement>('[data-fk=pd-note]')?.focus() }

  const click = (e: Event): void => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')
    if (!b || b.getAttribute('aria-disabled') === 'true') return
    switch (b.dataset.do) {
      case 'back': ctx.go({ task: null }); break
      case 'pick': pick(Number(b.dataset.i)); break
      case 'answer': void answer(); break
      case 'start-now': void run({ a: 'startNow', task: id }, { quiet: true }); break
      case 'approve': void approve(); break
      case 'note': if (ui.note) { ui.note = false; paint() } else openNote(); break
      case 'note-go': void sendNote(); break
      case 'discard': confirmDiscard(ctx, id); break
    }
  }
  const keydown = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement
    if (e.key === 'Enter' && !e.isComposing && t.dataset.fk === 'pd-otherin') { e.preventDefault(); void answer(); return }
    if (e.key === 'Enter' && !e.isComposing && t.dataset.fk === 'pd-note') { e.preventDefault(); void sendNote(); return }
    const r = t.closest<HTMLElement>('[role=radio]')
    const to = r ? ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key] : undefined
    if (to) {
      e.preventDefault(); e.stopPropagation()
      const all = [...box.querySelectorAll<HTMLElement>('.pd-opt')]
      const i = (all.indexOf(r!) + to + all.length) % all.length
      pick(i === all.length - 1 ? -1 : i)
    }
  }
  el.addEventListener('click', click)
  el.addEventListener('keydown', keydown)
  paint()

  return {
    update() { paint() },
    keys(e) {
      const v = view()
      if (!v) return false
      if (v.ask) {
        const n = e.key.length === 1 && e.key >= '1' && e.key <= '9' ? Number(e.key) - 1 : -2
        if (n >= 0 && n < v.ask.options.length) { pick(n, false); return true }
        if (e.key === 'o' || n === v.ask.options.length) { pick(-1); return true }
        const free = document.activeElement === document.body || !!document.activeElement?.closest('.pd-opt')
        if (e.key === 'Enter' && !e.repeat && free) { void answer(); return true } // held down on the row that opened this screen it must not decide
        if (e.key === 'f') { void run({ a: 'startNow', task: id }, { quiet: true }); return true }
      } else {
        if (e.key === 'a' || (e.key === 'Enter' && !e.repeat && document.activeElement === document.body)) { void approve(); return true }
        if (e.key === 'm') { openNote(); return true }
      }
      return false
    },
    back() {
      if (ui.note) { ui.note = false; paint(); q<HTMLElement>('[data-do=note]')?.focus(); return true }
      return false
    },
    focus() { (q('.pd-opt[aria-checked=true]') ?? q('[data-fk=pd-back]'))?.focus({ preventScroll: true }) },
    destroy() { el.removeEventListener('click', click); el.removeEventListener('keydown', keydown); el.replaceChildren() },
  }
}
