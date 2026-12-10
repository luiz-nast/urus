// The Sala: the scene of one room that works. On top the "Pronto quando" board, the TV (the last photo comes later) and the mural;
// below the desks by role with "Abrir mesa", the queue of slices and the two lines "Agora:" and "E agora?".
// A problem of the room (check failed, timeout, conflict, finding, permission...) takes the place of the two lines: the card of problem.ts, never over the desks.
// A room that is over or shelved is only read (parked offers Retomar). The header menu holds Parar, Estacionar and Descartar sala.
// Pure markup in roomHTML(); mountRoom() draws, moves focus between desks and handles clicks.
import './room.css'
import { buildRoom, speakerName, type Msg, type RoomView, type Speaker } from '../../shared/room'
import type { Pip, Seat } from '../../shared/andar'
import { av, esc, kbdHTML } from '../kit'
import type { Ctx, ScreenHandle } from './ctx'
import { PIP } from './andar'
import { clock } from './parts'
import { mountProblem } from './problem'
import { confirmDiscard } from './states'

const NAV = new Set(['h', 'l', 'ArrowLeft', 'ArrowRight'])
const MISS = '#miss' // the file could not be read: do not ask again
const shots = new Map<string, string>() // data URLs of the photos already read, by room and file
let lastDesk = { id: '', a: '' } // the desk of the Mesa we just left, with its room: the Sala puts focus back on it
const WORD: Record<Pip, string> = { ok: 'feito', run: 'rodando', todo: 'ainda não', bad: 'travou' }
// the four marks of the board, pixel squares with a glyph inside so colour is never alone
const TK: Record<Pip, string> = {
  ok: '<rect width="12" height="12" fill="var(--bd-ok)"/><rect x="2" y="6" width="2" height="2" fill="#fff"/><rect x="4" y="8" width="2" height="2" fill="#fff"/><rect x="6" y="6" width="2" height="2" fill="#fff"/><rect x="8" y="4" width="2" height="2" fill="#fff"/>',
  run: '<rect width="12" height="12" fill="var(--bd-run)"/><rect x="4" y="3" width="2" height="6" fill="#fff"/><rect x="6" y="4" width="2" height="4" fill="#fff"/><rect x="8" y="5" width="1" height="2" fill="#fff"/>',
  todo: '<rect x="1" y="1" width="10" height="10" fill="none" stroke="var(--bd-todo)" stroke-width="2"/>',
  bad: '<rect width="12" height="12" fill="var(--bd-bad)"/><rect x="3" y="3" width="2" height="2" fill="#fff"/><rect x="5" y="5" width="2" height="2" fill="#fff"/><rect x="7" y="7" width="2" height="2" fill="#fff"/><rect x="7" y="3" width="2" height="2" fill="#fff"/><rect x="3" y="7" width="2" height="2" fill="#fff"/>',
}
export const tk = (p: Pip): string => `<svg class="rm-tk" viewBox="0 0 12 12" role="img" aria-label="${WORD[p]}">${TK[p]}</svg>`

function who(s: Speaker, size = 20): string {
  return s === 'you' ? '<span class="rm-you" aria-hidden="true">V</span>' : av(s, 'idle', size, { label: false })
}
function msg(m: Msg): string {
  return `<div class="rm-msg${m.hl ? ' hl' : ''}"><span class="mi">${who(m.from)}</span><div><i>${esc(clock(m.at))}</i> <b>${esc(speakerName(m.from))} → ${esc(speakerName(m.to))}</b><span>${esc(m.text)}</span></div></div>`
}
function desk(s: Seat, i: number): string {
  return `<button type="button" class="rm-desk" data-i="${i}" data-a="${s.agent}" aria-label="Abrir a mesa: ${esc(s.name)}, ${esc(s.line)}"><div class="an-seat" data-a="${s.agent}" data-s="${s.state}"><div class="an-dk">${av(s.agent, s.state, 104, { label: false })}<span class="top"></span><span class="lap"></span><span class="leg l"></span><span class="leg r"></span></div><div class="an-nm"><b>${esc(s.name)}</b><span>${esc(s.line)}</span></div></div><span class="rm-open">Abrir mesa ›</span></button>`
}

/** Pure markup of the room scene. */
export interface RoomUi { problem: boolean; menu: boolean }
const menuHTML = (r: RoomView, open: boolean): string => `<div class="rm-menuw"><button type="button" class="an-btn" data-do="menu" data-fk="rm-menu" aria-haspopup="menu" aria-expanded="${open}">Sala<span aria-hidden="true">▾</span></button>${open ? `<div class="rm-menu" role="menu" aria-label="Ações da sala">${r.running ? '<button type="button" role="menuitem" data-do="stop" data-fk="rm-mi0">Parar o dev</button>' : ''}${r.ro === 'parked' ? '' : '<button type="button" role="menuitem" data-do="park" data-fk="rm-mi1">Estacionar a sala</button>'}<button type="button" role="menuitem" class="warn" data-do="discard" data-fk="rm-mi2">Descartar sala</button></div>` : ''}</div>`
export function roomHTML(r: RoomView, shotSrc = '', missed = false, ui: RoomUi = { problem: false, menu: false }): string {
  const n = r.seats.length
  const done = r.pips.filter((p) => p === 'ok').length
  const pg = r.pips.map((p) => `<i data-s="${p}" role="img" title="${WORD[p]}" aria-label="${WORD[p]}">${PIP[p][0]}</i>`).join('')
  const lines = r.lines.length ? r.lines.map((l) => `<div class="l">${tk(l.st)}<span>${esc(l.text)}</span><em>${WORD[l.st]}</em></div>`).join('') : `<div class="l">${tk('todo')}<span>${r.retry ? 'O chef parou antes de escrever as linhas.' : 'O chef ainda escreve as linhas.'}</span><em>${WORD.todo}</em></div>`
  const b = r.balloon
  const bi = b ? r.seats.findIndex((s) => s.agent === b.from) : -1
  const bj = b ? r.seats.findIndex((s) => s.agent === b.to) : -1
  const link = b && bi >= 0 && bj >= 0 ? `style="left:${((Math.min(bi, bj) + 0.5) / n) * 100}%;width:${(Math.abs(bi - bj) / n) * 100}%"` : ''
  return `<div class="rm-crumb"><button type="button" class="rm-back" data-do="back" aria-label="Voltar ao Andar"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M8 1L3 6l5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>Andar</button><h1>${esc(r.title)}</h1><code>${esc(r.branch)}</code><span class="an-pill" data-k="${r.room}">${esc(r.label)}</span>${r.sub ? `<span class="rm-sub">${esc(r.sub)}</span>` : ''}${r.ro === 'done' ? '<span class="rm-sub">só leitura</span>' : `<span class="rm-hint">Clique numa mesa pra ver o que ela faz</span>${r.ro === 'parked' ? `<button type="button" class="an-btn pr" data-do="resume" data-fk="rm-resume">Retomar ${kbdHTML('t')}</button>` : ''}${r.swap === 'talk' ? `<button type="button" class="an-btn" data-do="talk" data-fk="rm-talk">Na verdade, vamos conversar ${kbdHTML('c')}</button>` : r.swap === 'now' ? `<button type="button" class="an-btn" data-do="now" data-fk="rm-now">Faz já ${kbdHTML('f')}</button>` : ''}${menuHTML(r, ui.menu)}`}</div>
  <div class="rm-box"><div class="rm-wall">
    <section class="rm-wb" aria-label="Pronto quando"><h2>Pronto quando</h2>${lines}${r.pips.length ? `<div class="rm-wbp"><span class="an-pg">${pg}</span><span>${done} de ${r.pips.length} ${r.pips.length === 1 ? 'linha pronta' : 'linhas prontas'}</span></div>` : ''}<p>Quem confere cada linha é o check, rodado pelo Urus.</p></section>
    <div class="rm-tvw${r.previewAsk ? ' ask' : ''}">${r.tv && shotSrc ? `<div class="rm-tv has"><img src="${shotSrc}" alt="Foto da tela da sala"></div>` : `<div class="rm-tv" role="img" aria-label="TV sem foto ainda"><span>${r.shooting ? 'Tirando a foto…' : r.tv && !missed ? 'abrindo a foto' : 'sem foto ainda'}</span></div>`}<p>${r.tv ? esc(r.tv.cap) : 'Ainda não tem foto'}</p>${r.previewAsk ? `<button type="button" class="rm-pv" data-do="preview" data-cmd="${esc(r.previewAsk)}" aria-label="Deixar o Urus subir o app pra tirar foto, com o comando ${esc(r.previewAsk)}">Deixar o Urus subir o app pra foto<code>${esc(r.previewAsk)}</code></button>` : ''}</div>
    <section class="rm-mural" aria-label="Mural: a conversa da sala"><h2>Mural: a conversa da sala</h2>${r.mural.length ? r.mural.map(msg).join('') : '<p class="rm-none">Ainda ninguém falou nesta sala.</p>'}</section>
  </div>
  <div class="rm-flr"><div class="rm-desks" style="grid-template-columns:repeat(${n},1fr)">${b && link ? `<div class="rm-link" aria-hidden="true" ${link}></div><div class="rm-bal" aria-hidden="true" ${link}><p>${esc(b.text)}</p></div>` : ''}${r.seats.map(desk).join('')}</div>
    ${r.pips.length === 1 ? '' : `<div class="rm-sl"><b>Fatias</b>${r.slices.map((s, i) => `${i ? '<span class="arr" aria-hidden="true"></span>' : ''}<div class="sl" data-st="${s.st}"><span class="n">${s.n}</span>${esc(s.title)} <em>${s.tag}</em></div>`).join('')}</div>`}
    ${ui.problem ? '<div class="rm-pslot"></div>' : `<div class="rm-guide"><span><b>Agora:</b> ${esc(r.now)}</span><span><b>E agora?</b> ${esc(r.next)}</span></div>`}</div></div>`
}

export function mountRoom(ctx: Ctx, id: string): ScreenHandle {
  const el = ctx.el
  let sig = ''
  let menu = false
  const desks = (): HTMLElement[] => [...el.querySelectorAll<HTMLElement>('button.rm-desk')]
  // the problem card lives outside the repaint of the scene: it keeps what the owner typed and its focus, and is put back in its slot
  const prob = mountProblem(ctx, id, {
    onSee: (cardId) => { const seat = ctx.store.snap && buildRoom(ctx.store.snap, id)?.seats.find((x) => x.agent === 'builder' || x.agent === 'scout'); ctx.go({ task: id, agent: seat ? seat.agent : 'builder', step: cardId }) }, // Ver o que falhou: the Mesa of the dev, open on the output of the check
    onReview: () => ctx.go({ task: id, review: true }),
  })

  function paint(): void {
    const s = ctx.store.snap
    const r = s && buildRoom(s, id)
    if (!r) return
    prob.update()
    const sid = ctx.store.task(id)?.sessionId
    if (sid && s.views[id]?.stage === 'shaping' && !ctx.store.threads.has(sid)) void ctx.store.openThread(sid) // a stopped chef is read from its thread by the store
    const key = r.tv ? `${id}/${r.tv.file}/${r.tv.at}` : ''
    if (key && !shots.has(key)) { shots.set(key, ''); void ctx.store.api.shotGet(ctx.store.slug, id, r.tv!.file).then((x) => { if (x.kind === 'ok' && x.value) { shots.set(key, x.value) } else shots.set(key, MISS); sig = ''; paint() }).catch(() => { shots.set(key, MISS); sig = ''; paint() }) }
    const got = shots.get(key) ?? ''
    const has = prob.count() > 0
    const html = roomHTML(r, got === MISS ? '' : got, got === MISS, { problem: has, menu })
    if (html === sig) return
    const act = document.activeElement as HTMLElement | null
    const had = act?.closest<HTMLElement>('.rm-desk')?.dataset.i
    const back = act?.classList.contains('rm-back') && el.contains(act)
    const fk = act && el.contains(act) && !prob.el.contains(act) ? act.dataset.fk : undefined
    const inProb = !!act && prob.el.contains(act)
    sig = html
    prob.el.remove() // keep the card alive: the scene is redrawn around it
    el.innerHTML = `<div class="an rm">${html}</div>`
    el.querySelector('.rm-pslot')?.replaceWith(prob.el)
    if (inProb) act!.focus({ preventScroll: true })
    else if (had) desks()[Number(had)]?.focus({ preventScroll: true })
    else if (back) el.querySelector<HTMLElement>('.rm-back')?.focus({ preventScroll: true })
    else if (fk) el.querySelector<HTMLElement>(`[data-fk="${CSS.escape(fk)}"]`)?.focus({ preventScroll: true })
  }
  const retry = (): void => { void ctx.store.retryPlan(id) }
  const setMenu = (on: boolean): void => { menu = on; sig = ''; paint(); if (on) el.querySelector<HTMLElement>('[data-fk=rm-mi0],[data-fk=rm-mi1]')?.focus(); else el.querySelector<HTMLElement>('[data-fk=rm-menu]')?.focus() }
  const click = (e: Event): void => {
    const t = e.target as HTMLElement
    if (menu && !t.closest('.rm-menuw')) { menu = false; sig = ''; paint() }
    if (t.closest('[data-do=back]')) { ctx.go({ task: null }); return }
    if (t.closest('[data-do=retry]')) { retry(); return }
    if (t.closest('[data-do=menu]')) { setMenu(!menu); return }
    if (t.closest('[data-do=resume]')) { void ctx.act({ a: 'park', task: id, on: false }); return }
    if (t.closest('[data-do=talk]')) { void ctx.act({ a: 'talk', task: id }); return }
    if (t.closest('[data-do=now]')) { void ctx.act({ a: 'startNow', task: id }); return }
    if (t.closest('[data-do=park]')) { menu = false; void ctx.act({ a: 'park', task: id, on: true }); return }
    if (t.closest('[data-do=discard]')) { menu = false; sig = ''; paint(); confirmDiscard(ctx, id); return }
    if (t.closest('[data-do=stop]')) { menu = false; sig = ''; paint(); const c = ctx.store.snap?.cards.find((x) => x.taskId === id && x.status === 'doing'); if (c) void ctx.act({ a: 'stop', id: c.id }); return }
    if (t.closest('[data-do=preview]')) { void ctx.store.act({ a: 'previewOk', task: id, command: t.closest<HTMLElement>('[data-do=preview]')!.dataset.cmd ?? '' }); return }
    const d = t.closest<HTMLElement>('button.rm-desk')
    if (d) { lastDesk = { id, a: d.dataset.a ?? '' }; ctx.go({ task: id, agent: lastDesk.a }) }
  }
  const keydown = (e: KeyboardEvent): void => {
    const m = (e.target as HTMLElement).closest<HTMLElement>('.rm-menu')
    if (m && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { // the menu walks with the arrows
      const all = [...m.querySelectorAll<HTMLElement>('[role=menuitem]')]
      const to = all.indexOf(e.target as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)
      e.preventDefault(); e.stopPropagation()
      all[(to + all.length) % all.length]?.focus()
      return
    }
    const d = (e.target as HTMLElement).closest<HTMLElement>('.rm-desk')
    if (!d || !NAV.has(e.key)) return
    const all = desks()
    const to = all.indexOf(d) + (e.key === 'l' || e.key === 'ArrowRight' ? 1 : -1)
    e.preventDefault(); e.stopPropagation()
    all[Math.max(0, Math.min(all.length - 1, to))].focus()
  }
  el.addEventListener('click', click)
  el.addEventListener('keydown', keydown)
  paint()
  if (prob.count()) requestAnimationFrame(() => prob.el.scrollIntoView({ block: 'end' })) // a room with a problem opens on the desks and the card: that is where the owner has to act
  return {
    update() { paint() },
    keys(e) {
      if (prob.keys(e)) return true
      if (e.key === 't' && el.querySelector('[data-do=resume]')) { void ctx.act({ a: 'park', task: id, on: false }); return true }
      if (e.key === 'c' && el.querySelector('[data-do=talk]')) { void ctx.act({ a: 'talk', task: id }); return true }
      if (e.key === 'f' && el.querySelector('[data-do=now]')) { void ctx.act({ a: 'startNow', task: id }); return true }
      const all = desks()
      if (!all.length) return false
      const on = (document.activeElement as HTMLElement | null)?.closest('.rm-desk')
      if (NAV.has(e.key) && !on) { this.focus?.(); return true } // from the page body: land on a desk first
      const n = Number(e.key)
      if (n >= 1 && n <= all.length) { all[n - 1].focus(); return true }
      return false
    },
    back() { if (prob.back()) return true; if (menu) { setMenu(false); return true } return false },
    focus() { (desks().find((d) => lastDesk.id === id && d.dataset.a === lastDesk.a) ?? desks().find((d) => d.querySelector('[data-s=working]')) ?? desks()[0])?.focus({ preventScroll: true }); lastDesk = { id: '', a: '' } },
    destroy() { prob.destroy(); el.removeEventListener('click', click); el.removeEventListener('keydown', keydown); el.replaceChildren() },
  }
}
