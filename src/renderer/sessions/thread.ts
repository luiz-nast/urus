// A chat thread: the feed (messages, tool lines, permission asks, result footers) and an optional composer.
// Extracted from the old sessions.ts. Used by Brief (the brain thread of a task) and Ask. The kit face replaces the letter avatar.
import type { Item } from '../../shared/chat'
import type { SessionSnap } from '../../shared/claude'
import { esc, renderMarkdown } from '../../shared/markdown'
import { isBrainOpening } from '../../shared/sessions'
import { av, kbdHTML } from '../kit'
import type { Ctx } from './ctx'
import { sicon } from './icons'
import { money } from './parts'

export interface ThreadOpts {
  /** who talks: the brain thread of a task, or the scout of Ask */
  who: 'brain' | 'scout'
  /** false: a read-only feed (a finished brief) */
  composer: boolean
  placeholder?: string
  /** HTML shown while the thread has no items; default is a short invitation */
  empty?: string
}
export interface ThreadHandle {
  readonly el: HTMLElement
  /** show another session (or none). Loads it through the store. */
  set(id: string | null): void
  /** forward the store's update(why, id) here */
  update(id: string | undefined): void
  focusInput(): void
  /** y a n answer a waiting permission ask of this thread. Forward keys the screen did not use. */
  keys(e: KeyboardEvent): boolean
  /** the thread has a permission ask that waits */
  readonly asking: boolean
  destroy(): void
}

const drafts = new Map<string, string>() // by session id: survives a redraw and a trip to another tab
const secs = (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`)
const MODELS = ['opus', 'haiku'] as const
const modelOf = (s: SessionSnap): string => (s.state.model.includes('haiku') || s.model === 'haiku' ? 'haiku' : s.state.model.includes('opus') || s.model === 'opus' ? 'opus' : 'sonnet')

function itemHTML(it: Item, prev: Item | undefined, s: SessionSnap, who: ThreadOpts['who'], open: Set<string>): string {
  switch (it.k) {
    case 'user': return who === 'brain' && isBrainOpening(it.text) ? '<div class="sx-notice">O Urus entregou seu pedido ao cérebro.</div>' : `<div class="sx-msg me"><div class="tx">${esc(it.text)}</div></div>` // the brain's own instructions are not the owner's words
    case 'text': {
      const first = !prev || prev.k === 'user' || prev.k === 'result'
      const md = renderMarkdown(it.text)
      const caret = '<span class="caret" aria-hidden="true"></span>'
      const body = `<div class="tx">${!it.streaming ? md : md.endsWith('</p>') ? md.slice(0, -4) + caret + '</p>' : md + caret}</div>`
      const m = modelOf(s)
      return first
        ? `<div class="sx-msg">${av(who, 'idle', 30, { label: false })}<div class="col"><div class="who">${who === 'brain' ? 'O cérebro' : 'O scout'} <span class="k-chip mono">${(MODELS as readonly string[]).includes(m) ? m : 'sonnet'}</span></div>${body}</div></div>`
        : `<div class="sx-msg cont"><div class="col">${body}</div></div>`
    }
    case 'tool': {
      const out = [it.detail && it.detail !== it.summary.replace(/^\w+ /, '') ? `<li>${esc(it.detail)}</li>` : '', it.out ? `<li>${esc(it.out)}</li>` : ''].join('')
      return `<details class="sx-tool ${it.status}" data-id="${esc(it.id)}"${open.has(it.id) ? ' open' : ''}><summary>${sicon('chev', 14, 'c')}<span class="sm">${esc(it.summary)}</span>${it.status === 'running' ? '<span class="dim">rodando</span>' : ''}</summary>${out ? `<ul>${out}</ul>` : ''}</details>`
    }
    case 'ask': {
      const plan = it.tool === 'ExitPlanMode'
      const code = plan ? `<div class="ob tx">${renderMarkdown(it.detail)}</div>` : it.detail ? `<code class="sx-code">${esc(it.detail)}</code>` : ''
      if (it.status !== 'pending') {
        const t = { allowed: 'Permitido uma vez', always: 'Sempre permitido neste projeto', denied: 'Negado' }[it.status]
        return `<div class="sx-obj done" role="group" aria-label="Pedido de permissão, respondido"><div class="oh">${sicon(it.status === 'denied' ? 'xmark' : 'check', 16)}<span class="ot">${esc(it.title)}</span><span class="dim">${t}</span></div>${code}</div>`
      }
      return `<div class="sx-obj need" role="group" aria-label="Pedido de permissão"><div class="oh">${sicon('lock', 16)}<span class="ot">${esc(plan ? 'O cérebro propõe um plano' : it.title)}</span></div>${code}
        <div class="oa"><button type="button" class="k-btn sm pri" data-ask="${esc(it.id)}" data-ans="allow">${plan ? 'Aprovar o plano' : 'Permitir uma vez'}${kbdHTML('y')}</button><button type="button" class="k-btn sm" data-ask="${esc(it.id)}" data-ans="always">Sempre neste projeto${kbdHTML('l')}</button><button type="button" class="k-btn sm ghost" data-ask="${esc(it.id)}" data-ans="deny">Negar${kbdHTML('n')}</button><input data-note="${esc(it.id)}" aria-label="Diga ao Claude por quê (opcional)" placeholder="Diga ao Claude por quê (opcional)" maxlength="200"><span class="th-hint" role="status" hidden></span></div></div>`
    }
    case 'result': return it.ok
      ? `<div class="sx-rfoot"><span>${esc(money(it.cost))} até agora</span><span>${it.turns} ${it.turns === 1 ? 'turno' : 'turnos'}</span><span>${secs(it.ms)}</span></div>`
      : `<div class="sx-rfoot bad"><span>${esc(it.text)}</span><span>${esc(money(it.cost))} até agora</span></div>`
    case 'notice': return `<div class="sx-notice${it.level === 'error' ? ' err' : ''}">${esc(it.text)}</div>`
  }
}

export function mountThread(el: HTMLElement, ctx: Ctx, o: ThreadOpts): ThreadHandle {
  el.classList.add('sx-th')
  el.innerHTML = `<div class="sx-feed" tabindex="-1" aria-label="Conversa"><div class="fin"></div></div>${o.composer
    ? `<div class="sx-compose"><div class="cin"><textarea rows="1" aria-label="Mensagem" placeholder="${esc(o.placeholder ?? 'Escreva uma mensagem')}" data-fk="th-in"></textarea><span class="act"></span></div></div>`
    : ''}`
  const feed = el.querySelector<HTMLElement>('.sx-feed')!
  const fin = el.querySelector<HTMLElement>('.fin')!
  const inp = el.querySelector<HTMLTextAreaElement>('textarea')
  const act = el.querySelector<HTMLElement>('.act')
  const els = new Map<string, { el: HTMLElement; sig: string }>()
  const openTools = new Set<string>()
  let sid: string | null = null
  let stick = true
  let want = 0

  const grow = () => { if (inp) { inp.style.height = 'auto'; inp.style.height = Math.min(140, inp.scrollHeight) + 'px' } }
  const snap = (): SessionSnap | undefined => (sid ? ctx.store.threads.get(sid) : undefined)

  function paintAct(): void {
    if (!act) return
    const run = snap()?.state.running ?? false
    const k = run ? 'stop' : 'send'
    if (act.dataset.k === k) return
    act.dataset.k = k
    const had = act.contains(document.activeElement)
    act.innerHTML = run ? `<button type="button" class="k-btn pri" data-th="stop">${sicon('stop', 16)}Parar</button>` : `<button type="button" class="k-btn pri" data-th="send">${sicon('send', 16)}Enviar${kbdHTML('Enter')}</button>`
    if (had) inp?.focus()
  }

  function paint(): void {
    const s = snap()
    paintAct()
    if (!s) { fin.replaceChildren(); return }
    const order: HTMLElement[] = []
    s.state.items.forEach((it, i) => {
      const html = itemHTML(it, s.state.items[i - 1], s, o.who, openTools)
      let e = els.get(it.id)
      if (!e) { e = { el: document.createElement('div'), sig: '' }; e.el.dataset.iid = it.id; els.set(it.id, e) }
      if (e.sig !== html) { e.el.innerHTML = html; e.sig = html }
      order.push(e.el)
    })
    if (!s.state.items.length) {
      const hint = document.createElement('div')
      hint.className = 'sx-calm'
      hint.innerHTML = o.empty ?? `<p>O Claude trabalha dentro da pasta deste projeto e não muda nada a partir daqui.</p><p class="dim">Sem login? Entre com claude num terminal ou adicione uma chave de API em Configurações.</p>`
      order.push(hint)
    }
    if (!(fin.children.length === order.length && order.every((x, i) => fin.children[i] === x))) fin.replaceChildren(...order)
    if (stick) feed.scrollTop = feed.scrollHeight
  }

  async function send(): Promise<void> {
    if (!inp || !sid) return
    const text = inp.value.trim()
    if (!text) return
    if (snap()?.state.running) { ctx.say('O Claude ainda está respondendo. Aperte Parar para interromper.'); return }
    inp.value = ''
    drafts.delete(sid)
    grow()
    stick = true
    const r = await ctx.store.send(sid, text)
    if (!r.ok && inp) { inp.value = text; grow() }
  }

  const onClick = (e: Event): void => {
    const t = e.target as HTMLElement
    const a = t.closest<HTMLElement>('[data-ans]')
    if (a) { const note = a.dataset.ans === 'deny' ? el.querySelector<HTMLInputElement>(`[data-note="${a.dataset.ask}"]`)?.value : undefined; void ctx.store.answer(a.dataset.ask!, a.dataset.ans as 'allow' | 'always' | 'deny', note); return }
    const b = t.closest<HTMLElement>('[data-th]')
    if (b?.dataset.th === 'send') void send()
    else if (b?.dataset.th === 'stop' && sid) void ctx.store.stopThread(sid)
  }
  el.addEventListener('click', onClick)
  feed.addEventListener('scroll', () => { stick = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 60 })
  feed.addEventListener('toggle', (e) => {
    const d = e.target as HTMLDetailsElement
    if (d.dataset?.id) { if (d.open) openTools.add(d.dataset.id); else openTools.delete(d.dataset.id) }
  }, true)
  inp?.addEventListener('input', () => { grow(); if (sid) drafts.set(sid, inp.value) })
  inp?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void send() }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); inp.blur(); feed.focus() }
  })

  const pending = (): Extract<Item, { k: 'ask' }> | undefined => snap()?.state.items.find((i): i is Extract<Item, { k: 'ask' }> => i.k === 'ask' && i.status === 'pending')

  return {
    el,
    set(id) {
      if (inp && sid) drafts.set(sid, inp.value)
      sid = id
      els.clear(); fin.replaceChildren(); stick = true
      if (inp) { inp.value = id ? drafts.get(id) ?? '' : ''; grow() }
      const token = ++want
      if (id) void ctx.store.openThread(id).then(() => { if (token === want) paint() })
      else paint()
    },
    update(id) { if (!id || id === sid) paint() },
    focusInput() { inp?.focus() },
    keys(e) {
      const p = pending()
      if (!p || e.ctrlKey || e.altKey || e.metaKey || !['y', 'l', 'n'].includes(e.key)) return false
      // a key only arms the button: Enter answers. A stray letter must never grant a permission rule.
      const ans = e.key === 'y' ? 'allow' : e.key === 'l' ? 'always' : 'deny'
      const b = el.querySelector<HTMLElement>(`[data-ask="${CSS.escape(p.id)}"][data-ans="${ans}"]`)
      if (!b) return false
      e.preventDefault()
      b.focus()
      const h = b.parentElement?.querySelector<HTMLElement>('.th-hint')
      const say = `Aperte Enter para ${ans === 'allow' ? 'permitir uma vez' : ans === 'always' ? 'permitir sempre neste projeto' : 'negar'}. Esc cancela.`
      if (h) { h.textContent = say; h.hidden = false; b.addEventListener('blur', () => { h.hidden = true }, { once: true }) }
      ctx.say(say)
      return true
    },
    get asking() { return !!pending() },
    destroy() { if (inp && sid) drafts.set(sid, inp.value); el.removeEventListener('click', onClick); el.classList.remove('sx-th'); el.replaceChildren() },
  }
}
