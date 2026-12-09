// The Sessions shell: sub-tabs Escritório, Vitrine, Time, Memória, Pergunte; the floor band; routing to a Task view; the intake sheet; keys by region.
// One store (store.ts) feeds every screen. Screens are mounted and destroyed here, one at a time, and only talk to the shell through Ctx (ctx.ts).
import './sessions.css'
import './floor.css'
import './thread.css'
import './tasks.css'
import './andar.css'
import './mesa.css'
import './review.css'
import './lapidar.css'
import './vitrine.css'
import './task.css'
import './studio.css'
import './memory.css'
import './ask.css'
import './states.css'
import type { UrusApi } from '../../shared/api'
import type { Who } from '../../shared/andar'
import { whenBack } from '../../shared/chat'
import { buildPedido } from '../../shared/pedido'
import { isReviewRoom } from '../../shared/pronto'
import { polishing } from '../../shared/tasks'
import { icon } from '../icons'
import { esc, kbdHTML, showToast } from '../kit'
import { mountAndar } from './andar'
import { mountAsk } from './ask'
import type { Ctx, IntakeHandle, MountFn, ScreenHandle } from './ctx'
import { mountFloor, type FloorHandle, type FloorVariant } from './floor'
import { mountIntake } from './intake'
import { mountLapidar } from './lapidar'
import { isSeat, mountMesa } from './mesa'
import { mountMemory } from './memory'
import { mountPedido } from './pedido'
import { face, money, tickTimers, typing } from './parts'
import { mountReview } from './review'
import { mountRoom } from './room'
import { boardError, mountFirstRun, skeleton } from './states'
import { SessionsStore, TABS, TAB_LABEL, type SessionsHost, type Tab } from './store'
import { mountStudio } from './studio'
import { mountVitrine } from './vitrine'
import { mountTask } from './task'
import { openWallDrawer } from './tasks'

export type { SessionsHost } from './store'

const TAB_KEY: Record<string, Tab> = { t: 'tasks', v: 'vitrine', s: 'studio', m: 'memory', a: 'ask' }
const HINTS: Record<Tab, [string, string][]> = {
  tasks: [['h j k l', 'andar pelas salas'], ['Enter', 'abrir a sala'], ['w', 'o que precisa de você'], ['n', 'nova feature']],
  vitrine: [['1 2 3', 'filtrar por área'], ['w', 'a sala que espera'], ['g t', 'escritório'], ['n', 'nova feature']],
  studio: [['h l', 'entre as mesas'], ['Enter', 'abrir a mesa'], ['g t', 'escritório'], ['n', 'nova feature']],
  memory: [['a', 'adicionar a sugestão'], ['d', 'descartar'], ['n', 'nova feature']],
  ask: [['i', 'escrever'], ['t', 'virar sala'], ['n', 'nova feature'], ['g t', 'escritório']],
}
const FIRST_HINTS: [string, string][] = [['n', 'nova feature']]
const TASK_HINTS: [string, string][] = [['j k', 'etapas'], ['w', 'o que precisa de você'], ['Esc', 'voltar ao andar']]
const ROOM_HINTS: [string, string][] = [['t', 'tentar de novo, se parou'], ['h l', 'entre as mesas'], ['Enter', 'abrir a mesa'], ['1 2 3 4', 'uma mesa'], ['Esc', 'voltar ao andar']]
const ASK_HINTS: [string, string][] = [['1 2 3', 'escolher a resposta'], ['o', 'outra coisa'], ['Enter', 'responder'], ['Esc', 'voltar ao andar']]
const PLAN_HINTS: [string, string][] = [['a', 'aprovar e abrir a sala'], ['m', 'mudar o plano'], ['Esc', 'voltar ao andar']]
const MESA_HINTS: [string, string][] = [['i', 'mandar um recado'], ['Esc', 'voltar à sala']]
const LAPIDAR_HINTS: [string, string][] = [['c', 'chega, tá bom assim'], ['Esc', 'voltar ao andar']]
const REVIEW_HINTS: [string, string][] = [['a', 'aceitar'], ['l', 'lapidar até ficar bom'], ['r', 'refazer com nota'], ['x', 'descartar'], ['Esc', 'voltar ao andar']]

export class SessionsView {
  private store: SessionsStore
  private q: <T extends HTMLElement>(s: string) => T
  private floor: FloorHandle
  private intake!: IntakeHandle
  private cur: ScreenHandle | null = null
  private key = ''
  private chord = false

  constructor(private root: HTMLElement, api: UrusApi, slug: string, host: SessionsHost = { openFile: () => {} }) {
    this.store = new SessionsStore(api, slug, host)
    root.innerHTML = `<div class="sx" data-tab="tasks">
      <div class="sr-only" id="sx-live" role="status" aria-live="polite" aria-atomic="true"></div>
      <header class="sx-sub">
        <div class="sx-tabs" role="tablist" aria-label="Sessions">${TABS.map((t) => `<button type="button" role="tab" id="sx-t-${t}" data-tab="${t}" aria-selected="${t === 'tasks'}" tabindex="${t === 'tasks' ? 0 : -1}">${TAB_LABEL[t]}<span class="k-chip need" data-need hidden></span></button>`).join('')}</div>
        <div class="sx-spend" id="sx-spend"></div>
        <button type="button" class="k-btn sm" id="sx-new">${icon('plus', 14)}Nova feature${kbdHTML('n')}</button>
      </header>
      <div class="sx-trust" id="sx-trust" role="status" hidden></div>
      <div class="sx-floor" id="sx-floor"></div>
      <div class="sx-body" id="sx-body"></div>
      <div class="sx-sheet" id="sx-sheet" hidden></div>
    </div>`
    this.q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
    this.store.live = (m) => { this.q('#sx-live').textContent = m }
    this.floor = mountFloor(this.q('#sx-floor'), this.ctxFor(this.q('#sx-floor')), { onWall: () => openWallDrawer(this.ctxFor(this.q('#sx-body'))) })
    this.intake = mountIntake(this.q('#sx-sheet'), this.ctxFor(this.q('#sx-sheet')))

    const tabs = this.q('.sx-tabs')
    tabs.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-tab]'); if (b) this.store.select({ tab: b.dataset.tab as Tab, task: null }) })
    tabs.addEventListener('keydown', (e) => {
      const to = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!to) return
      e.preventDefault()
      const i = TABS.indexOf(this.store.sel.tab)
      const n = TABS[(i + to + TABS.length) % TABS.length]
      this.store.select({ tab: n, task: null })
      this.q(`#sx-t-${n}`).focus()
    })
    this.q('#sx-new').onclick = () => this.intake.open()
    this.q('#sx-body').addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-retry]')) void this.store.refresh() }) // boardError's Try again
    document.addEventListener('keydown', (e) => this.keys(e)) // on the document: after a click on the page background focus is on <body>
    this.store.on((why, id) => this.changed(why, id))
    // design review hook: scripts/shoot-sessions.mjs routes with this event; it only moves the selection of this window
    window.addEventListener('urus:sessions', (e) => { const d = (e as CustomEvent).detail; if (d && typeof d === 'object') this.store.select(d) })
    setInterval(() => { if (this.root.offsetParent === null) return; this.floor.tick(); this.cur?.tick?.(); const slot = document.getElementById('st-slot'); if (slot) tickTimers(slot) }, 1000)
  }

  /** Called when the Sessions view is shown (and after Settings): loads, then draws. */
  async activate(): Promise<void> {
    this.paintAll()
    await this.store.start()
    this.paintAll()
  }

  // ---- context for the screens ----
  private ctxFor(el: HTMLElement): Ctx {
    const s = this.store
    const view = this
    return {
      store: s, el,
      act: (a, o) => s.act(a, o),
      go: (p) => s.select(p),
      say: (m) => s.say(m),
      toast: showToast,
      get intake() { return view.intake },
      openFile: (rel, line) => {
        // rel comes from model output and from files a repo can plant: only a path inside the project opens
        if (/^([a-zA-Z]:|[\\/])/.test(rel) || rel.split(/[\\/]/).includes('..')) { s.say('Esse arquivo está fora do projeto.'); return }
        s.host.openFile(rel, line)
      },
    }
  }

  // ---- what to show ----
  private screenKey(): string {
    const { sel } = this.store
    const snap = this.store.snap
    if (!this.store.loaded && !snap) return 'loading'
    if (!snap) return 'error'
    if (sel.tab === 'tasks' && snap.corrupt) return 'error'
    if (sel.tab === 'tasks' && sel.task) {
      if (!snap.tasks.some((t) => t.id === sel.task)) return 'tasks'
      if (snap.tasks.some((t) => t.id === sel.task && polishing(t) && snap.views[t.id]?.needs.every((n) => n.kind === 'review'))) return `lapidar:${sel.task}` // Lapidar goes round: the rounds, not the Review (a need of the owner comes first)
      if (buildPedido(snap, sel.task)) return `pedido:${sel.task}` // the room waits for the owner before it opens: the brain's question or the plan
      if (isReviewRoom(snap, sel.task)) return `review:${sel.task}` // nothing left to settle: Aceitar, Refazer com nota or Descartar
      if (!this.isRoom(sel.task)) return `task:${sel.task}` // a room that waits for a plan, question or review keeps the Task view; a stopped brain shows in the Sala until the Entrada and the Review
      return isSeat(sel.agent) ? `mesa:${sel.task}:${sel.agent}` : `room:${sel.task}` // a room that works opens the Sala, a desk of it the Mesa
    }
    if (sel.tab === 'tasks' && snap.tasks.length === 0) return 'first-run'
    return sel.tab
  }

  private isRoom(id: string): boolean {
    const v = this.store.snap?.views[id]
    return v?.room === 'working' || !!v?.needs.some((n) => n.kind === 'stopped')
  }

  private variant(): { v: FloorVariant | null; task: string } {
    const k = this.key
    if (k.startsWith('task:')) return { v: 'strip', task: k.slice(5) }
    if (k === 'loading' || k === 'error') return { v: 'band', task: '' }
    if (k === 'first-run' || k === 'studio' || k === 'vitrine' || k === 'tasks' || k.startsWith('room:') || k.startsWith('mesa:') || k.startsWith('review:') || k.startsWith('lapidar:') || k.startsWith('pedido:')) return { v: null, task: '' } // Studio, the Andar, the Sala and the Mesa draw their own floor
    return { v: 'mini', task: '' }
  }

  private mount(focus = false): void {
    const key = this.screenKey()
    if (key === this.key) return
    this.cur?.destroy()
    this.cur = null
    this.key = key
    const el = document.createElement('div')
    el.className = 'sx-screen'
    el.dataset.screen = key
    this.q('#sx-body').replaceChildren(el)
    const ctx = this.ctxFor(el)
    const snap = this.store.snap
    try {
      if (key === 'loading') el.innerHTML = skeleton('rows')
      else if (key === 'error') el.innerHTML = boardError(this.store.failed ?? snap?.corrupt ?? 'Não deu para ler o quadro.')
      else {
        const m: MountFn | undefined = ({ tasks: mountAndar, 'first-run': mountFirstRun, studio: mountStudio, vitrine: mountVitrine, memory: mountMemory, ask: mountAsk } as Record<string, MountFn>)[key]
        this.cur = key.startsWith('task:') ? mountTask(ctx, key.slice(5)) : key.startsWith('room:') ? mountRoom(ctx, key.slice(5)) : key.startsWith('review:') ? mountReview(ctx, key.slice(7)) : key.startsWith('pedido:') ? mountPedido(ctx, key.slice(7)) : key.startsWith('lapidar:') ? mountLapidar(ctx, key.slice(8)) : key.startsWith('mesa:') ? mountMesa(ctx, key.split(':')[1], key.split(':')[2]) : m(ctx)
      }
    } catch (e) {
      el.innerHTML = `<div class="sx-calm"><h2>Esta tela não carregou</h2><p class="dim">${esc(e instanceof Error ? e.message : String(e))}</p></div>`
    }
    const f = this.variant()
    this.floor.update(f.v, f.task)
    if (focus) this.cur?.focus?.()
  }

  // ---- reacting to the store ----
  private changed(why: string, id?: string): void {
    if (why === 'route') {
      const was = this.key
      this.mount(true)
      this.paintAll()
      if (was === this.key) this.cur?.update('route')
      return
    }
    if (why === 'thread') { const was = this.key; this.mount(); if (was !== this.key) this.paintSlot(); this.cur?.update('thread', id); return } // a streaming reply fires this many times a second: the footer and the floor do not change with it
    if (why === 'board' || why === 'rows') {
      const sel = this.store.sel
      if (sel.task && this.store.snap && !this.store.task(sel.task)) { this.store.select({ task: null }); return } // the task is gone (discarded)
      this.mount()
      const f = this.variant()
      this.floor.update(f.v, f.task)
    }
    this.cur?.update(why as 'board', id)
    this.paintAll()
  }

  private paintAll(): void {
    const s = this.store
    const tab = s.sel.tab
    this.q('.sx').dataset.tab = tab
    for (const t of TABS) {
      const b = this.q(`#sx-t-${t}`)
      const on = t === tab
      b.setAttribute('aria-selected', String(on))
      b.tabIndex = on ? 0 : -1
    }
    const n = s.need()
    const chip = this.q('#sx-t-tasks [data-need]')
    chip.hidden = n === 0
    chip.textContent = String(n)
    chip.setAttribute('aria-label', `${n} ${n === 1 ? 'precisa' : 'precisam'} de você`)
    const snap = s.snap
    const budget = s.settings?.projectBudget ?? s.settings?.budgetDefault ?? 0
    const u = snap?.usage
    const age = u ? Date.now() - u.at : 0
    const until = s.limitUntil()
    this.q('#sx-spend').innerHTML = until
      ? `<span title="Lido das mensagens do Claude. Custo de hoje: ${esc(money(snap?.spent ?? 0))}">Limite ${esc(s.limitName())} até ${esc(whenBack(until))}</span><span class="k-meter warm" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" aria-label="O limite do Claude foi atingido"><i style="width:100%"></i></span>`
      : u
      ? `<span title="Lido do app do Claude. Custo de hoje: ${esc(money(snap!.spent))}">Semana ${Math.round(u.week)}% usada${u.session !== null ? ` · 5 h ${Math.round(u.session)}%` : ''}${age > 3_600_000 ? ` <span class="dim">(há ${age > 86_400_000 ? `${Math.floor(age / 86_400_000)} d` : `${Math.floor(age / 3_600_000)} h`})</span>` : ''}</span><span class="k-meter${u.week > 80 ? ' warm' : ''}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(u.week)}" aria-label="Parte do plano semanal do Claude já usada"><i style="width:${Math.min(100, Math.round(u.week))}%"></i></span>`
      : snap
      ? `<span>${budget ? 'Gasto' : 'Hoje:'} ${esc(money(snap.spent))}${budget ? ` de ${esc(money(budget))}` : ''}</span>${budget ? `<span class="k-meter${snap.spent / budget > 0.8 ? ' warm' : ''}" role="meter" aria-valuemin="0" aria-valuemax="${budget}" aria-valuenow="${snap.spent.toFixed(2)}" aria-label="Gasto de hoje contra o orçamento do projeto"><i style="width:${Math.min(100, Math.round((snap.spent / budget) * 100))}%"></i></span>` : ''}`
      : ''
    this.paintTrust()
    this.paintSlot()
  }

  private paintTrust(): void {
    const el = this.q('#sx-trust')
    const untrusted = this.store.snap?.trusted === false
    el.hidden = !untrusted
    if (!untrusted || el.firstElementChild) return
    el.innerHTML = `<span>Este projeto veio de fora do Urus. As configurações .claude (hooks, servidores MCP, permissões) e os checks ficam desligados até você confiar.</span><button type="button" class="k-btn sm" id="sx-trust-go">Confiar neste projeto</button>`
    this.q('#sx-trust-go').onclick = async () => {
      const r = await this.store.api.projectTrust(this.store.slug)
      if (r.kind !== 'ok') { this.store.say(r.message); return }
      el.replaceChildren()
      this.store.say('Projeto confiável. As novas salas carregam as configurações .claude e rodam os checks.')
      await this.store.refresh()
    }
  }

  // the footer slot of the project window: what the busiest desk does, and the keys of the screen that shows
  private paintSlot(): void {
    const slot = document.getElementById('st-slot')
    if (!slot || this.root.offsetParent === null) return
    const d = this.store.desks().find((x) => x.state === 'working') ?? this.store.desks().find((x) => x.state === 'waiting')
    const hints = this.key.startsWith('task:') ? TASK_HINTS : this.key.startsWith('mesa:') ? MESA_HINTS.filter(([k]) => k !== 'i' || this.root.querySelector('.ms-in:not([disabled])')) : this.key.startsWith('room:') ? ROOM_HINTS.filter(([k]) => k !== 't' || this.root.querySelector('[data-do=retry]')) : this.key.startsWith('review:') ? REVIEW_HINTS : this.key.startsWith('pedido:') ? (this.root.querySelector('[data-do=approve]') ? PLAN_HINTS : ASK_HINTS) : this.key.startsWith('lapidar:') ? LAPIDAR_HINTS : this.key === 'first-run' ? FIRST_HINTS : HINTS[this.store.sel.tab]
    const state = d ? `${face(d.agent, d.state === 'waiting' ? 'waiting' : 'working', 22, false)}<span>${esc(d.name)}: ${esc(d.line)}${d.since ? ` <span data-since="${d.since}"></span>` : ''}${d.cost ? ` ${esc(money(d.cost))}` : ''}</span>` : '<span>O estúdio está quieto</span>'
    slot.innerHTML = `<span class="sx-slot" id="sx-slot-host">${state}${hints.map(([k, t]) => `<span class="hint">${kbdHTML(...k.split(' '))}${esc(t)}</span>`).join('')}</span>`
    tickTimers(slot)
  }

  // ---- keys ----
  private escape(e: KeyboardEvent): void {
    if (this.intake.isOpen) { this.intake.close(); e.preventDefault(); return }
    if (typing(e.target)) { (e.target as HTMLElement).blur(); e.preventDefault(); return } // in a field Esc only leaves the field
    if (this.cur?.back?.()) { e.preventDefault(); return }
    if (this.store.sel.task) { this.store.select({ task: null }); e.preventDefault() } // the Tasks screen puts focus back on the row
  }

  private keys(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.isComposing || this.root.offsetParent === null) return // another view is showing
    if (document.querySelector('.k-scrim,.hm-scrim,.scrim')) return // a dialog or drawer has the keys
    if (e.key === 'Escape') { this.escape(e); return }
    if (this.intake.isOpen && this.intake.key(e)) return // focus on the body: Ctrl+Enter and 1/2 still reach the Entrada
    if (e.ctrlKey || e.altKey || e.metaKey || typing(e.target)) { this.chord = false; return }
    const k = e.key
    if (this.chord) {
      this.chord = false
      const to = TAB_KEY[k]
      if (to) { e.preventDefault(); this.store.select({ tab: to, task: null }) }
      return
    }
    if (this.intake.isOpen) return
    if (k === 'g') { this.chord = true; setTimeout(() => { this.chord = false }, 900); return }
    if (this.cur?.keys?.(e)) { e.preventDefault(); return }
    if (k === 'n') { e.preventDefault(); this.intake.open() }
  }
}
