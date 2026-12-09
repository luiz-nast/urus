// The studio floor: one desk per agent, live line, timer, cost, and the apricot ring on whoever waits for the owner.
// Three sizes of the same thing: the band (Tasks, 160 px), the mini strip (Memory and Ask, 96 px) and the compact strip inside a task (72 px).
// floorHTML() is pure and also used by Studio for its big floor. mountFloor() draws, ticks and handles clicks and keys.
import type { Desk } from '../../shared/sessions'
import { av, esc, lamp } from '../kit'
import type { Ctx } from './ctx'
import { sicon } from './icons'
import { NEED_LABEL, ago, age, kbd, money, mmss, tickTimers } from './parts'
import { STAGE_LABEL } from '../../shared/tasks'

export type FloorVariant = 'band' | 'mini' | 'strip'

const SKY = '<svg class="sky" viewBox="0 0 1400 84" preserveAspectRatio="none" aria-hidden="true"><path d="M0 84V60h60V44h40v22h50V52h70v14h60V38h40v28h80V56h60v10h90V46h50v20h70V58h60V40h40v26h80V54h60v12h70V48h50v36h40V62h60V44h30v22h80V52h60v14h70V40h50v44z"/></svg>'
const IDLE: Record<Desk['agent'], string> = { brain: 'Parado', builder: 'Mesa livre', reviewer: 'Parado', scout: 'Parado' }

const aria = (d: Desk, line: string) => `${d.name}: ${line}`
const lineOf = (d: Desk, last: string): string => d.line || (d.agent === 'scout' && last ? last : IDLE[d.agent])

// ---- one desk, big (band and Studio) ----
export function deskTile(d: Desk, o: { last?: string; now?: number; keyed?: boolean } = {}): string {
  const line = lineOf(d, o.last ?? '')
  const wait = d.state === 'waiting'
  const board = d.board.length ? `<div class="wbs" aria-label="O quadro do cérebro"><b>O quadro do cérebro</b>${d.board.map((b) => `<span data-k="${b.kind}">${esc(b.text)}</span>`).join('')}</div>` : ''
  const stks = d.stickies.length ? `<div class="stks" aria-label="Fatias">${d.stickies.map((s) => `<i class="${s === 'done' ? 'd' : s === 'cur' ? 'c' : ''}"></i>`).join('')}</div>` : ''
  const tm = d.since ? `<span class="tm"><span data-since="${d.since}">${mmss((o.now ?? Date.now()) - d.since)}</span></span>` : ''
  return `<div class="fl-bk" data-a="${d.agent}" data-s="${d.state}" data-desk="${esc(d.key)}" data-task="${esc(d.taskId)}" tabindex="-1" role="button" aria-label="${esc(aria(d, line))}">
    <div class="st">${board}${av(d.agent, d.state, 56, { label: false })}${lamp(42)}<span class="tbl"></span>${stks}<span class="mug"></span></div>
    <div class="ml"><span class="r1"><b class="nm">${esc(d.name)}</b>${d.taskId ? `<span class="k-chip mono">${esc(d.taskId)}</span>` : ''}${tm}${d.cost ? `<span class="k-cost">${esc(money(d.cost))}</span>` : ''}</span><span class="fl-l${wait ? ' w' : ''}" title="${esc(line)}">${esc(line)}</span></div></div>`
}

// ---- one desk, small (mini strip) ----
function miniDesk(d: Desk, last: string, now: number): string {
  const line = lineOf(d, last)
  return `<div class="fl-dk" data-a="${d.agent}" data-s="${d.state}" data-desk="${esc(d.key)}" data-task="${esc(d.taskId)}" tabindex="-1" role="button" aria-label="${esc(aria(d, line))}">${av(d.agent, d.state, 44, { label: false })}<div class="col"><span class="mt"><span class="nm">${esc(d.name)}</span>${d.taskId ? `<span class="k-chip mono">${esc(d.taskId)}</span>` : ''}${d.since ? `<span class="tm" data-since="${d.since}">${mmss(now - d.since)}</span>` : ''}</span><span class="lb${d.state === 'waiting' ? ' w' : ''}">${esc(line)}</span></div></div>`
}

// ---- the compact strip inside a task ----
/** The agent that owns the next move of a task nobody works on: a calm desk that says what the task waits for. */
export interface Idle { agent: Desk['agent']; line: string; since: number; waiting: boolean }
function strip(desks: Desk[], task: string, need: number, last: string, now: number, idle?: Idle): string {
  const real = desks.find((d) => d.taskId === task && d.agent !== 'scout')
  const home = !real && idle ? desks.find((d) => d.agent === idle.agent) : undefined
  const mine: Desk | undefined = real ?? (home && idle ? { ...home, taskId: task, state: idle.waiting ? 'waiting' : 'idle', line: idle.line, since: idle.since, stickies: [], cost: 0, board: [] } : undefined)
  const line = mine ? lineOf(mine, last) : ''
  const dots = mine?.stickies.length ? `<span class="fl-stk" role="img" aria-label="Fatias">${mine.stickies.map((s) => `<i class="${s === 'done' ? 'd' : s === 'cur' ? 'c' : ''}"></i>`).join('')}</span>` : ''
  const cast = desks.filter((d) => d.key !== mine?.key).map((d) => `<span class="fl-sm" data-a="${d.agent}" data-s="${d.state}" data-desk="${esc(d.key)}" data-task="${esc(d.taskId)}" tabindex="-1" role="button" aria-label="${esc(aria(d, lineOf(d, last)))}">${av(d.agent, d.state, 28, { label: false })}</span>`).join('')
  return `<div class="fl-strip" role="group" aria-label="O estúdio">${mine ? `<div class="fl-me" data-a="${mine.agent}" data-s="${mine.state}" data-desk="${esc(mine.key)}" data-task="${esc(mine.taskId)}" tabindex="-1" role="button" aria-label="${esc(aria(mine, line))}">${av(mine.agent, mine.state, 44, { label: false })}<div class="col"><span class="mt"><span class="nm">${esc(mine.name)}</span>${mine.since ? `<span class="tm" data-since="${mine.since}">${mmss(now - mine.since)}</span>` : ''}</span><span class="lb${mine.state === 'waiting' ? ' w' : ''}">${esc(line)}</span></div></div>` : '<span class="fl-none">Ninguém está trabalhando nesta sala</span>'}${dots}<span class="fl-cast" aria-label="O resto do estúdio">${cast}</span>${need ? `<button type="button" class="k-btn sm ow" data-fl="wall">${sicon('wall', 14)}${need} ${need === 1 ? 'precisa' : 'precisam'} de você${kbd('w')}</button>` : ''}</div>`
}

/** Pure markup of the floor. `last`: the line of the idle scout ("Última conversa há 12 min"). */
export function floorHTML(desks: Desk[], v: FloorVariant, o: { task?: string; need?: number; last?: string; now?: number; idle?: Idle } = {}): string {
  const now = o.now ?? Date.now()
  const last = o.last ?? ''
  if (v === 'strip') return strip(desks, o.task ?? '', o.need ?? 0, last, now, o.idle)
  if (v === 'mini') return `<div class="fl-band mini" role="group" aria-label="O estúdio">${desks.map((d) => miniDesk(d, last, now)).join('')}</div>`
  return `<div class="fl-band" role="group" aria-label="O estúdio">${SKY}${desks.map((d) => deskTile(d, { last, now })).join('')}</div>`
}

export interface FloorHandle {
  /** redraw for the variant and the open task ('' for none); call whenever the store changes */
  update(variant: FloorVariant | null, task?: string): void
  tick(): void
  destroy(): void
}

/** The roving region: one tab stop, arrows or h l move, Enter or Space opens what the desk works on. */
export function mountFloor(el: HTMLElement, ctx: Ctx, o: { onWall(): void }): FloorHandle {
  let variant: FloorVariant | null = 'band'
  let task = ''
  let sig = ''
  const lastChat = (): string => {
    const r = ctx.store.askRows()[0]
    return r ? `Última conversa ${ago(r.modified)}` : ''
  }
  function idleOf(): Idle | undefined {
    const v = task ? ctx.store.view(task) : undefined
    if (!v) return undefined
    const need = v.needs[0]
    const agent: Idle['agent'] = v.stage === 'shaping' ? 'brain' : v.stage === 'review' || v.stage === 'needs' ? 'reviewer' : 'builder'
    const line = need ? `Espera você: ${NEED_LABEL[need.kind].toLowerCase()}` : v.stage === 'done' ? 'Integrada. Nada a fazer.' : v.stage === 'ready' ? 'Espera uma mesa livre' : v.now || STAGE_LABEL[v.stage]
    return { agent, line, since: 0, waiting: !!need }
  }
  function paint(): void {
    el.hidden = variant === null
    if (variant === null) { el.replaceChildren(); sig = ''; return }
    const s = ctx.store.snap
    const html = floorHTML(ctx.store.desks(), variant, { task, need: s?.needs.length ?? 0, last: lastChat(), idle: idleOf() })
    const key = html.replace(/>\d+:\d\d</g, '><') // the clock ticks on its own: it must not make a redraw
    if (key === sig) return
    const had = el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.desk : undefined
    sig = key
    el.innerHTML = html
    el.dataset.v = variant
    const stops = [...el.querySelectorAll<HTMLElement>('[data-desk]')]
    stops.forEach((x, i) => { x.tabIndex = i === 0 ? 0 : -1 })
    if (had) { const n = el.querySelector<HTMLElement>(`[data-desk="${CSS.escape(had)}"]`); if (n) { stops.forEach((x) => { x.tabIndex = -1 }); n.tabIndex = 0; n.focus({ preventScroll: true }) } }
  }
  function open(d: HTMLElement | null): void {
    if (!d) return
    const t = d.dataset.task
    if (t) ctx.go({ tab: 'tasks', task: t })
    else if (d.dataset.a === 'scout') ctx.go({ tab: 'ask' })
    else ctx.go({ tab: 'studio' })
  }
  const click = (e: Event): void => {
    const t = e.target as HTMLElement
    if (t.closest('[data-fl=wall]')) { o.onWall(); return }
    open(t.closest<HTMLElement>('[data-desk]'))
  }
  const keys = (e: KeyboardEvent): void => {
    const d = (e.target as HTMLElement).closest<HTMLElement>('[data-desk]')
    if (!d) return
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(d); return }
    const stops = [...el.querySelectorAll<HTMLElement>('[data-desk]')]
    const i = stops.indexOf(d)
    const to = e.key === 'ArrowRight' || e.key === 'l' ? i + 1 : e.key === 'ArrowLeft' || e.key === 'h' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? stops.length - 1 : -2
    if (to === -2) return
    e.preventDefault(); e.stopPropagation()
    const n = stops[Math.max(0, Math.min(stops.length - 1, to))]
    stops.forEach((x) => { x.tabIndex = -1 })
    n.tabIndex = 0
    n.focus()
  }
  el.addEventListener('click', click)
  el.addEventListener('keydown', keys)
  return {
    update(v, t = '') { variant = v; task = t; paint() },
    tick() { tickTimers(el) },
    destroy() { el.removeEventListener('click', click); el.removeEventListener('keydown', keys); el.replaceChildren() },
  }
}

