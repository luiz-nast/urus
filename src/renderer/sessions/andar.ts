// The Andar: the Escritório tab. One room per open task (plaque, desks, pips of "Pronto quando", one "Agora:" line),
// and the "Precisa de você" panel with "E agora?". Pure markup in andarHTML(); mountAndar() draws, roves focus and handles clicks and w.
import './andar.css'
import { buildAndar, type Andar, type AndarNeed, type AndarRoom, type Pip, type Seat } from '../../shared/andar'
import { av, esc, kbdHTML } from '../kit'
import { mountBalcao } from './balcao'
import type { Ctx, ScreenHandle } from './ctx'

const NAV = new Set(['h', 'j', 'k', 'l', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])

export const PIP: Record<Pip, [string, string]> = { ok: ['✓', 'feito'], run: ['•', 'rodando'], todo: ['', 'ainda não'], bad: ['✕', 'travou'] }
const DOOR = '<span class="an-door" aria-hidden="true"></span>'

function seat(s: Seat): string {
  return `<div class="an-seat" data-a="${s.agent}" data-s="${s.state}"><div class="an-dk">${av(s.agent, s.state, 64, { label: false })}<span class="top"></span><span class="lap"></span><span class="leg l"></span><span class="leg r"></span></div><div class="an-nm"><b>${esc(s.name)}</b><span>${esc(s.line)}</span></div></div>`
}

const queue = (q: string[]): string => (q.length ? `<div class="an-queue"><b>Na fila da noite</b>${q.slice(0, 3).map((x) => `<span class="an-slip">${esc(x)}</span>`).join('')}${q.length > 3 ? `<span>e mais ${q.length - 3}</span>` : ''}</div>` : '')

function room(r: AndarRoom): string {
  const pips = r.pips.map((p) => `<i data-s="${p}" role="img" title="${PIP[p][1]}" aria-label="${PIP[p][1]}">${PIP[p][0]}</i>`).join('')
  const label = `${r.title}, ${r.label}${r.you ? ', precisa de você' : ''}. Agora: ${r.now}`
  return `<div class="an-room" role="button" tabindex="-1" data-task="${esc(r.id)}"${r.you ? ' data-you' : ''} aria-label="${esc(label)}">
    ${r.you ? '<span class="an-bang" aria-hidden="true">!</span>' : ''}
    <div class="an-wall"><div class="an-plq">${DOOR}<b title="${esc(r.title)}">${esc(r.title)}</b><code>${esc(r.branch)}</code><span class="an-pill" data-k="${r.room}">${esc(r.label)}</span></div></div>
    <div class="an-flr"><div class="an-seats">${r.seats.map(seat).join('')}${queue(r.queue)}</div>
      <div class="an-foot"><div class="an-prg"><span class="an-pg">${pips}</span><span>Pronto quando: ${esc(r.ready)}</span></div><p class="an-now"><b>Agora:</b> ${esc(r.now)}</p></div></div></div>`
}

function need(n: AndarNeed, i: number): string {
  return `<div class="an-need">${av(n.agent, 'idle', 40, { label: false })}<div><b>${esc(n.title)}</b><p>${esc(n.line)}</p></div><button type="button" class="an-btn${i === 0 ? ' pr' : ''}" data-need="${esc(n.taskId)}" data-card="${esc(n.cardId)}" data-kind="${n.verb}" data-nk="${n.kind}">${n.verb}</button></div>`
}

const sala = (n: number): string => `${n} ${n === 1 ? 'sala fechada' : 'salas fechadas'}`
/** Pure markup of the floor. */
export function andarHTML(a: Andar): string {
  const calm = !a.needs.length
  const closed = calm
    ? a.closed.length ? `<p class="an-sub">${sala(a.closed.length)} hoje, já na Vitrine</p>${a.closed.map((c) => `<div class="an-closed">${DOOR}<span>${esc(c.title)}</span><time>hoje</time></div>`).join('')}` : ''
    : a.closed.length ? `<div class="an-closed">${DOOR}<span>${sala(a.closed.length)} hoje, já na Vitrine</span></div>` : ''
  const panel = `<aside class="an-panel" aria-label="${calm ? 'Tudo em dia' : 'Precisa de você'}"><h2>${calm ? 'Tudo em dia' : 'Precisa de você'}</h2>${a.needs.map(need).join('')}<p class="an-eg"><b>E agora?</b> ${esc(a.next)}</p>${closed}<p class="an-hint">Tecla ${kbdHTML('w')} vai pro que precisa de você.</p></aside>`
  return `<div class="an-floor"${a.rooms.length > 5 ? ' data-many' : ''} role="group" aria-label="O andar">${a.rooms.map(room).join('')}${panel}</div>`
}

export function mountAndar(ctx: Ctx): ScreenHandle {
  const el = ctx.el
  // the floor is redrawn on every board change; the balcão under it is mounted once, so what is typed in it is never lost
  const wrap = document.createElement('div')
  wrap.className = 'an an-wrap'
  const floor = document.createElement('div')
  floor.className = 'an-host'
  const counter = document.createElement('div')
  wrap.append(floor, counter)
  el.replaceChildren(wrap)
  let sig = ''
  let fresh = '' // the room just made at the balcão: scrolled into view once it is drawn
  const stops = (): HTMLElement[] => [...el.querySelectorAll<HTMLElement>('.an-room')]
  const bal = mountBalcao(counter, ctx, { leave: () => handle.focus?.(), sent: (id) => { fresh = id; reveal() } })

  function paint(): void {
    const s = ctx.store.snap
    if (!s) return
    const html = andarHTML(buildAndar(s))
    if (html === sig) return
    const ae = floor.contains(document.activeElement) ? document.activeElement as HTMLElement : null
    const had = ae?.dataset.task
    const hadBtn = ae?.classList.contains('an-btn') ? `.an-btn[data-need="${CSS.escape(ae.dataset.need ?? '')}"][data-nk="${CSS.escape(ae.dataset.nk ?? '')}"]` : ''
    sig = html
    floor.innerHTML = html
    const r = stops()
    r.forEach((x, i) => { x.tabIndex = i === 0 ? 0 : -1 })
    if (hadBtn) el.querySelector<HTMLElement>(hadBtn)?.focus({ preventScroll: true })
    if (had) { const n = el.querySelector<HTMLElement>(`.an-room[data-task="${CSS.escape(had)}"]`); if (n) { r.forEach((x) => { x.tabIndex = -1 }); n.tabIndex = 0; n.focus({ preventScroll: true }) } }
    reveal()
  }
  function reveal(): void {
    const n = fresh ? el.querySelector<HTMLElement>(`.an-room[data-task="${CSS.escape(fresh)}"]`) : null
    if (n) { fresh = ''; n.scrollIntoView({ block: 'nearest' }) }
  }
  const open = (id: string, step = ''): void => ctx.go({ task: id, step })
  function goNeed(b: HTMLElement): void {
    const id = b.dataset.need ?? ''
    if (id) open(id, b.dataset.card ?? '')
    else ctx.go({ tab: b.dataset.nk === 'mold' ? 'studio' : 'ask', task: null })
  }
  const click = (e: Event): void => {
    const t = e.target as HTMLElement
    const b = t.closest<HTMLElement>('[data-kind]')
    if (b) { goNeed(b); return }
    const r = t.closest<HTMLElement>('.an-room')
    if (r?.dataset.task) open(r.dataset.task)
  }
  const keydown = (e: KeyboardEvent): void => {
    const r = (e.target as HTMLElement).closest<HTMLElement>('.an-room')
    if (!r) return
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(r.dataset.task!); return }
    const all = stops()
    const i = all.indexOf(r)
    const down = e.key === 'ArrowDown' || e.key === 'j'
    const vert = down || e.key === 'ArrowUp' || e.key === 'k'
    // up/down: the nearest room (by column) in the next row up or down; the panel can take a column, so a row has 2 or 3 rooms
    const rows = vert ? all.filter((x) => (down ? x.offsetTop > r.offsetTop : x.offsetTop < r.offsetTop)) : []
    const row = rows.length ? (down ? Math.min : Math.max)(...rows.map((x) => x.offsetTop)) : 0
    const col = rows.filter((x) => x.offsetTop === row).sort((a, b) => Math.abs(a.offsetLeft - r.offsetLeft) - Math.abs(b.offsetLeft - r.offsetLeft))[0]
    const to = e.key === 'ArrowRight' || e.key === 'l' ? i + 1 : e.key === 'ArrowLeft' || e.key === 'h' ? i - 1 : vert ? (col ? all.indexOf(col) : i) : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : -9
    if (to === -9) return
    e.preventDefault(); e.stopPropagation()
    const n = all[Math.max(0, Math.min(all.length - 1, to))]
    all.forEach((x) => { x.tabIndex = -1 })
    n.tabIndex = 0
    n.focus()
  }
  el.addEventListener('click', click)
  el.addEventListener('keydown', keydown)
  paint()
  const handle: ScreenHandle = {
    update() { paint() },
    keys(e) {
      // h j k l and the arrows from outside the floor (landing, a tab click, a blur): land on the roving room first
      if (NAV.has(e.key) && !(document.activeElement as HTMLElement | null)?.closest('.an-room')) { this.focus?.(); return true }
      if (e.key !== 'w') return false
      const b = el.querySelector<HTMLElement>('[data-kind]') // the top item of the panel: the most blocking need
      if (b) { goNeed(b); return true }
      ctx.say('Nada precisa de você agora.')
      return true
    },
    focus() {
      const want = ctx.store.sel.focus
      const n = (want && el.querySelector<HTMLElement>(`.an-room[data-task="${CSS.escape(want)}"]`)) || stops()[0]
      if (!n) return
      stops().forEach((x) => { x.tabIndex = -1 })
      n.tabIndex = 0
      n.focus({ preventScroll: true })
    },
    destroy() { bal.destroy(); el.removeEventListener('click', click); el.removeEventListener('keydown', keydown); el.replaceChildren() },
  }
  return handle
}
