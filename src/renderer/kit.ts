// House kit (round 3): popover select, segmented, chip radio, switch, tooltip with chord, toast,
// dialog and drawer with one shared focus trap, kbd, status dot, cost pill, empty state, agent avatars.
// Markup helpers return strings (the app renders with innerHTML); behaviour is delegated from the
// document by installKit(), so anything rendered later works without mounting. CSS lives in kit.css.
import { money } from '../shared/format'
import { icon } from './icons'

export { money }

export const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

// ---------- one focus trap ----------
const FOCUSABLE = 'button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
const tabbable = (box: HTMLElement): HTMLElement[] => [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null || x === document.activeElement)

/** Keep Tab and Shift-Tab inside `box`. Call from a keydown handler; ignores other keys. */
export function trapTab(e: KeyboardEvent, box: HTMLElement): void {
  if (e.key !== 'Tab') return
  const f = tabbable(box)
  if (!f.length) { e.preventDefault(); box.focus(); return }
  const a = f[0], b = f[f.length - 1], cur = document.activeElement
  if (!box.contains(cur)) { e.preventDefault(); a.focus() }
  else if (e.shiftKey && cur === a) { e.preventDefault(); b.focus() }
  else if (!e.shiftKey && cur === b) { e.preventDefault(); a.focus() }
}

// ---------- kbd, dot, cost, empty ----------
/** kbdHTML('Ctrl', 'K') */
export const kbdHTML = (...keys: string[]): string => keys.map((k) => `<kbd>${esc(k)}</kbd>`).join('')
const chordHTML = (chord: string): string => kbdHTML(...chord.split(/\s+/).filter(Boolean))

export type DotKind = 'ready' | 'working' | 'wait' | 'failed' | 'off'
const DOT_LABEL: Record<DotKind, string> = { ready: 'Ready', working: 'Working', wait: 'Needs you', failed: 'Failed', off: 'Off' }
/** Colour never stands alone: pass the label next to it, or it is announced from the role. */
export const dotHTML = (kind: DotKind, label = DOT_LABEL[kind]): string => `<span class="k-dot" data-k="${kind}" role="img" aria-label="${esc(label)}"></span>`
/** $0.84, never 4 decimals */
export const costPill = (n: number): string => `<span class="k-cost">${esc(money(n))}</span>`
export function emptyHTML(o: { title: string; hint?: string; agent?: Agent; action?: string }): string {
  return `<div class="k-empty">${o.agent ? av(o.agent, 'idle', 48) : ''}<h3>${esc(o.title)}</h3>${o.hint ? `<span class="k-hint">${esc(o.hint)}</span>` : ''}${o.action ?? ''}</div>`
}

// ---------- popover select ----------
export interface SelOpt { value: string; label: string; hint?: string; group?: string; disabled?: boolean; /** shown as "Not available here, because ..." */ reason?: string }
export interface SelectSpec { id?: string; label: string; options: SelOpt[]; value: string; placeholder?: string; disabled?: boolean; cls?: string }

const optsOf = (btn: HTMLElement): SelOpt[] => { try { return JSON.parse(btn.dataset.opts ?? '[]') as SelOpt[] } catch { return [] } }
/** Markup for the trigger. Read the value with selectValue(); listen for `change` (bubbles). */
export function selectHTML(o: SelectSpec): string {
  const cur = o.options.find((x) => x.value === o.value)
  return `<button type="button" class="k-sel${o.cls ? ' ' + o.cls : ''}"${o.id ? ` id="${esc(o.id)}"` : ''} role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(o.label)}" data-value="${esc(o.value)}" data-opts="${esc(JSON.stringify(o.options))}"${o.disabled ? ' disabled' : ''}><span class="v${cur ? '' : ' ph'}">${esc(cur?.label ?? o.placeholder ?? 'Choose')}</span>${icon('chevd', 14)}</button>`
}
export const selectValue = (btn: HTMLElement): string => btn.dataset.value ?? ''
/** Set the value and label from code (does not fire change). */
export function selectSet(btn: HTMLElement, value: string, options?: SelOpt[]): void {
  if (options) btn.dataset.opts = JSON.stringify(options)
  const cur = optsOf(btn).find((x) => x.value === value)
  btn.dataset.value = value
  const v = btn.querySelector('.v')
  if (v) { v.textContent = cur?.label ?? 'Choose'; v.classList.toggle('ph', !cur) }
}

interface OpenSel { btn: HTMLElement; pop: HTMLElement; opts: SelOpt[]; active: number; buf: string; bufT: number }
let openSel: OpenSel | null = null
let selSeq = 0

function renderPop(s: OpenSel): void {
  let last: string | undefined
  const rows: string[] = []
  s.opts.forEach((o, i) => {
    if (o.group && o.group !== last) rows.push(`<div class="k-grp" role="presentation">${esc(o.group)}</div>`)
    last = o.group
    const sub = o.disabled && o.reason ? `Not available here, because ${o.reason}` : o.hint
    rows.push(`<div class="k-opt" role="option" id="${s.pop.id}-${i}" data-i="${i}" aria-selected="${o.value === s.btn.dataset.value}"${o.disabled ? ' aria-disabled="true"' : ''}${i === s.active ? ' data-active="true"' : ''}><span>${esc(o.label)}</span>${sub ? `<span class="k-hint">${esc(sub)}</span>` : ''}</div>`)
  })
  s.pop.innerHTML = rows.join('')
  s.btn.setAttribute('aria-activedescendant', `${s.pop.id}-${s.active}`)
  s.pop.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' })
}
function place(s: OpenSel): void {
  const r = s.btn.getBoundingClientRect()
  s.pop.style.minWidth = `${Math.max(200, r.width)}px`
  const h = s.pop.offsetHeight
  const below = innerHeight - r.bottom - 8
  const top = below >= Math.min(h, 200) || r.top < h ? r.bottom + 4 : r.top - h - 4
  s.pop.style.top = `${Math.max(8, Math.min(top, innerHeight - h - 8))}px`
  s.pop.style.left = `${Math.max(8, Math.min(r.left, innerWidth - s.pop.offsetWidth - 8))}px`
}
function openSelect(btn: HTMLElement, typed = ''): void {
  if (openSel?.btn === btn) return closeSelect()
  closeSelect()
  const opts = optsOf(btn)
  if (!opts.length || (btn as HTMLButtonElement).disabled) return
  const pop = document.createElement('div')
  pop.className = 'k-pop'
  pop.id = `k-pop-${++selSeq}`
  pop.setAttribute('role', 'listbox')
  pop.setAttribute('aria-label', btn.getAttribute('aria-label') ?? '')
  const sel = opts.findIndex((o) => o.value === btn.dataset.value && !o.disabled)
  const s: OpenSel = { btn, pop, opts, active: sel >= 0 ? sel : Math.max(0, opts.findIndex((o) => !o.disabled)), buf: '', bufT: 0 }
  openSel = s
  document.body.append(pop)
  btn.setAttribute('aria-expanded', 'true')
  btn.setAttribute('aria-controls', pop.id)
  renderPop(s)
  place(s)
  if (typed) typeAhead(s, typed)
}
function closeSelect(refocus = false): void {
  const s = openSel
  if (!s) return
  openSel = null
  s.pop.remove()
  s.btn.setAttribute('aria-expanded', 'false')
  s.btn.removeAttribute('aria-activedescendant')
  if (refocus) s.btn.focus()
}
function move(s: OpenSel, to: number | 'next' | 'prev' | 'first' | 'last'): void {
  const ok = (i: number): boolean => i >= 0 && i < s.opts.length && !s.opts[i].disabled
  let i = s.active
  if (to === 'first') i = s.opts.findIndex((_, k) => ok(k))
  else if (to === 'last') { i = s.opts.length - 1; while (i >= 0 && !ok(i)) i-- }
  else if (typeof to === 'number') i = to
  else { const d = to === 'next' ? 1 : -1; let k = s.active + d; while (k >= 0 && k < s.opts.length && !ok(k)) k += d; if (ok(k)) i = k }
  if (!ok(i)) return
  s.active = i
  renderPop(s)
}
function typeAhead(s: OpenSel, ch: string): void {
  clearTimeout(s.bufT)
  s.buf += ch.toLowerCase()
  s.bufT = window.setTimeout(() => { s.buf = '' }, 700)
  const from = s.buf.length > 1 ? s.active : s.active + 1
  const n = s.opts.length
  for (let k = 0; k < n; k++) {
    const i = (from + k) % n
    if (!s.opts[i].disabled && s.opts[i].label.toLowerCase().startsWith(s.buf)) { s.active = i; renderPop(s); return }
  }
}
function choose(s: OpenSel, i: number): void {
  const o = s.opts[i]
  if (!o || o.disabled) return
  const btn = s.btn
  const changed = btn.dataset.value !== o.value
  selectSet(btn, o.value)
  closeSelect(true)
  if (changed) btn.dispatchEvent(new Event('change', { bubbles: true }))
}

function selKeys(e: KeyboardEvent): void {
  const t = e.target as HTMLElement
  const s = openSel
  if (s) {
    if (t !== s.btn && !s.pop.contains(t)) { closeSelect(); return }
    const k = e.key
    const stop = (): void => { e.preventDefault(); e.stopImmediatePropagation() }
    if (k === 'Escape') { stop(); closeSelect(true) }
    else if (k === 'ArrowDown') { stop(); move(s, 'next') }
    else if (k === 'ArrowUp') { stop(); move(s, 'prev') }
    else if (k === 'Home') { stop(); move(s, 'first') }
    else if (k === 'End') { stop(); move(s, 'last') }
    else if (k === 'PageDown') { stop(); move(s, Math.min(s.opts.length - 1, s.active + 8)) }
    else if (k === 'PageUp') { stop(); move(s, Math.max(0, s.active - 8)) }
    else if (k === 'Enter' || (k === ' ' && !s.buf)) { stop(); choose(s, s.active) }
    else if (k === 'Tab') closeSelect()
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { stop(); typeAhead(s, k) }
    return
  }
  const btn = t.closest<HTMLElement>('.k-sel')
  if (!btn || t !== btn) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSelect(btn) }
  else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); openSelect(btn, e.key) }
}

// ---------- segmented control and chip radio (one radiogroup) ----------
export interface GroupItem { value: string; label: string; hint?: string; disabled?: boolean }
export interface GroupSpec { id?: string; label: string; items: GroupItem[]; value: string; /** 'seg' (default) or 'chips' for cards with a hint line */ kind?: 'seg' | 'chips' }
export function groupHTML(o: GroupSpec): string {
  const chips = o.kind === 'chips'
  const first = o.items.find((i) => i.value === o.value && !i.disabled) ?? o.items.find((i) => !i.disabled)
  const btns = o.items.map((i) => `<button type="button" class="${chips ? 'k-chiprad' : ''}" role="radio" aria-checked="${i.value === o.value}" data-v="${esc(i.value)}" tabindex="${i === first ? 0 : -1}"${i.disabled ? ' disabled' : ''}>${chips ? `<b>${esc(i.label)}</b>${i.hint ? `<small>${esc(i.hint)}</small>` : ''}` : esc(i.label)}</button>`).join('')
  return `<div class="${chips ? 'k-chips' : 'k-seg'}"${o.id ? ` id="${esc(o.id)}"` : ''} role="radiogroup" aria-label="${esc(o.label)}" data-kgroup>${btns}</div>`
}
export const groupValue = (g: HTMLElement): string => g.querySelector<HTMLElement>('[aria-checked=true]')?.dataset.v ?? ''
function groupPick(g: HTMLElement, b: HTMLElement, focus: boolean): void {
  const was = groupValue(g)
  g.querySelectorAll<HTMLElement>('[role=radio]').forEach((x) => { const on = x === b; x.setAttribute('aria-checked', String(on)); x.tabIndex = on ? 0 : -1 })
  if (focus) b.focus()
  if (was !== b.dataset.v) g.dispatchEvent(new Event('change', { bubbles: true }))
}
function groupKeys(e: KeyboardEvent): void {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-kgroup] [role=radio]')
  if (!b) return
  const g = b.closest<HTMLElement>('[data-kgroup]')!
  const all = [...g.querySelectorAll<HTMLElement>('[role=radio]:not([disabled])')]
  const i = all.indexOf(b)
  const to = ({ ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 } as Record<string, number>)[e.key]
  if (to === undefined) return
  e.preventDefault()
  groupPick(g, all[(to + all.length) % all.length], true)
}

// ---------- switch ----------
export const switchHTML = (o: { id?: string; label: string; checked: boolean; disabled?: boolean }): string =>
  `<button type="button" class="k-sw"${o.id ? ` id="${esc(o.id)}"` : ''} role="switch" aria-checked="${o.checked}" aria-label="${esc(o.label)}"${o.disabled ? ' disabled' : ''}></button>`
export const switchOn = (el: HTMLElement): boolean => el.getAttribute('aria-checked') === 'true'

// ---------- tooltip with chord ----------
/** Attributes for an icon button: `<button ${tip('Settings', 'Ctrl ,')} aria-label="Settings">`. Replaces title=. */
export const tip = (text: string, chord?: string): string => `data-tip="${esc(text)}"${chord ? ` data-chord="${esc(chord)}"` : ''}`
let tipEl: HTMLElement | null = null
let tipT = 0
let tipFor: HTMLElement | null = null
function hideTip(): void {
  clearTimeout(tipT)
  tipEl?.remove()
  tipEl = null
  tipFor?.removeAttribute('aria-describedby')
  tipFor = null
}
function showTip(el: HTMLElement): void {
  hideTip()
  const t = document.createElement('div')
  t.className = 'k-tip'
  t.id = 'k-tip'
  t.setAttribute('role', 'tooltip')
  t.innerHTML = `<span>${esc(el.dataset.tip ?? '')}</span>${el.dataset.chord ? chordHTML(el.dataset.chord) : ''}`
  document.body.append(t)
  const r = el.getBoundingClientRect()
  const w = t.offsetWidth
  const below = r.bottom + 8 + t.offsetHeight < innerHeight
  const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8))
  t.style.left = `${left}px`
  t.style.setProperty('--ax', `${Math.round(r.left + r.width / 2 - left)}px`) // the arrow stays on the trigger when the box is clamped
  t.classList.toggle('up', !below)
  t.style.top = `${below ? r.bottom + 8 : r.top - t.offsetHeight - 8}px`
  el.setAttribute('aria-describedby', 'k-tip')
  tipEl = t
  tipFor = el
}

// ---------- toast ----------
export interface ToastOpts {
  /** bold lead, e.g. "Accepted C-7" */ lead?: string
  text?: string
  /** where it went, e.g. "in Tasks, Review" */ where?: string
  undo?: () => void
  /** the label of the undo button; default "Undo" */ undoText?: string
  ms?: number
  /** the clock stops while the pointer or focus is on the toast (true) and runs again after (false) */ hold?: (on: boolean) => void
}
let toastT = 0
let release: (() => void) | null = null // lets go of the hold of the toast on screen when another one replaces it
/** One toast at a time, announced politely. With undo it stays 7 s; hover or focus pauses the clock and the rest runs when they leave. */
export function showToast(o: ToastOpts): void {
  const host = document.getElementById('k-toasts') ?? mkToasts()
  release?.(); release = null
  host.querySelectorAll('.k-toast').forEach((t) => t.remove())
  clearTimeout(toastT)
  const t = document.createElement('div')
  t.className = 'k-toast'
  t.innerHTML = `<span>${o.lead ? `<b>${esc(o.lead)}</b>` : ''}${o.lead && o.text && !/^[\s,.;:]/.test(o.text) ? ' ' : ''}${o.text ? esc(o.text) : ''}${o.where ? ` <span class="where">${esc(o.where)}</span>` : ''}</span>${o.undo ? `<button type="button" class="k-btn sm ghost" data-undo>${esc(o.undoText ?? 'Undo')}</button>` : ''}`
  const gone = (): void => { clearTimeout(toastT); t.remove(); if (held > 0) { held = 0; release = null; o.hold?.(false) } }
  t.querySelector('[data-undo]')?.addEventListener('click', () => { gone(); o.undo!() })
  let left = o.ms ?? (o.undo ? 7000 : 4200)
  let since = 0
  let held = 0 // pointer and focus can both be on it
  const arm = (): void => { clearTimeout(toastT); since = Date.now(); toastT = window.setTimeout(gone, left) }
  const hold = (d: number): void => {
    held += d
    if (held === 1 && d > 0) { clearTimeout(toastT); left -= Date.now() - since; o.hold?.(true) }
    else if (held === 0) { arm(); o.hold?.(false) }
  }
  t.addEventListener('pointerenter', () => hold(1))
  t.addEventListener('pointerleave', () => hold(-1))
  t.addEventListener('focusin', () => hold(1))
  t.addEventListener('focusout', () => hold(-1))
  if (o.hold) release = () => { if (held > 0) { held = 0; o.hold!(false) } }
  host.append(t)
  arm()
}
function mkToasts(): HTMLElement {
  const h = document.createElement('div')
  h.id = 'k-toasts'
  h.className = 'k-toasts'
  h.setAttribute('role', 'status')
  h.setAttribute('aria-live', 'polite')
  document.body.append(h)
  return h
}

// ---------- dialog and drawer ----------
export interface OverlaySpec {
  title: string
  /** HTML string or a ready element */ body: string | HTMLElement
  footer?: string
  kind?: 'dialog' | 'drawer'
  width?: number
  /** CSS selector inside the box to focus first; default [data-first], then the first control */ initialFocus?: string
  onClose?: () => void
}
export interface Overlay { box: HTMLElement; body: HTMLElement; scrim: HTMLElement; close: () => void }
const stack: Overlay[] = []
let seq = 0

/** Esc closes and returns focus to what opened it; Tab stays inside; the app behind is inert. */
export function openOverlay(o: OverlaySpec): Overlay {
  const back = document.activeElement as HTMLElement | null
  const drawer = o.kind === 'drawer'
  const id = `k-ov-${++seq}`
  const scrim = document.createElement('div')
  scrim.className = `k-scrim${drawer ? ' drw' : ''}`
  scrim.innerHTML = `<div class="${drawer ? 'k-drw' : 'k-dlg'}" role="dialog" aria-modal="true" aria-labelledby="${id}" tabindex="-1"${o.width ? ` style="--w:${o.width}px"` : ''}>
    <div class="k-dh"><h2 id="${id}">${esc(o.title)}</h2><button type="button" class="k-x" data-kclose aria-label="Close">${icon('x', 16)}</button></div>
    <div class="k-db"></div>${o.footer ? `<div class="k-df">${o.footer}</div>` : ''}</div>`
  const box = scrim.firstElementChild as HTMLElement
  const body = box.querySelector<HTMLElement>('.k-db')!
  if (typeof o.body === 'string') body.innerHTML = o.body
  else body.append(o.body)
  const ov: Overlay = { box, body, scrim, close }
  function close(): void {
    const i = stack.indexOf(ov)
    if (i < 0) return
    stack.splice(i, 1)
    scrim.remove()
    if (!stack.length) document.getElementById('app')?.removeAttribute('inert')
    o.onClose?.()
    // nothing had focus when it opened: land on the current view's tab, not on the page body
    if (back?.isConnected && back !== document.body) back.focus()
    else document.querySelector<HTMLElement>('#app [role=tab][aria-selected=true]')?.focus()
  }
  scrim.addEventListener('mousedown', (e) => { if (e.target === scrim) close() })
  box.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-kclose]')) close() })
  stack.push(ov)
  document.getElementById('app')?.setAttribute('inert', '')
  document.body.append(scrim)
  ;(box.querySelector<HTMLElement>(o.initialFocus ?? '[data-first]') ?? tabbable(body)[0] ?? box).focus()
  return ov
}
function overlayKeys(e: KeyboardEvent): void {
  const top = stack[stack.length - 1]
  if (!top) return
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); top.close() }
  else trapTab(e, top.box)
}

// ---------- agent avatars ----------
export type Agent = 'brain' | 'builder' | 'reviewer' | 'scout'
export type AvState = 'idle' | 'starting' | 'working' | 'waiting' | 'done' | 'failed' | 'off'
export const AGENTS: Agent[] = ['brain', 'builder', 'reviewer', 'scout']

function face(a: Agent): string {
  const eyes = '<g class="eyes"><g class="eo"><circle class="ink" cx="17" cy="30" r="2.5"/><circle class="ink" cx="31" cy="30" r="2.5"/></g><g class="ec"><path class="ln" d="M14.5 30q2.5-3 5 0"/><path class="ln" d="M28.5 30q2.5-3 5 0"/></g></g>'
  const mouth = '<g class="mouth"><path class="ln m-smile" d="M19.5 37.5q4.5 4 9 0"/><path class="ln m-flat" d="M20 38.5h8"/><path class="ink m-grin" d="M18.5 36.5q5.5 7 11 0z"/><path class="ln m-worry" d="M19.5 41q4.5-4 9 0"/></g>'
  const brows = '<g class="brows"><path class="ln" d="M13.5 25.5l6-2.4"/><path class="ln" d="M34.5 25.5l-6-2.4"/></g>'
  const bub = '<g class="bub"><circle cx="42" cy="9" r="6.5" style="fill:var(--wait)"/><text x="42" y="12.6" text-anchor="middle" font-size="10" font-weight="800" style="fill:var(--on-accent)">!</text></g><path class="spk pp" d="M6 3l1.4 3.6L11 8 7.4 9.4 6 13 4.6 9.4 1 8l3.6-1.4Z"/><path class="swt" style="fill:var(--sky)" d="M41 14c2 3 3 4.5 3 6a3 3 0 0 1-6 0c0-1.5 1-3 3-6z"/>'
  const body = '<rect class="bd" x="6" y="10" width="36" height="36" rx="13"/><path class="sh" d="M6 38h36v-1a0 0 0 0 1 0 0v2a13 13 0 0 1-13 7H19A13 13 0 0 1 6 39Z" opacity=".5"/><rect class="ring" x="4.4" y="8.4" width="39.2" height="39.2" rx="14.6"/>'
  let pre = '', post = ''
  if (a === 'brain') { pre = '<path d="M24 10V4.5" stroke-width="2" stroke-linecap="round" style="stroke:var(--ag)"/><circle class="bulb" cx="24" cy="3.6" r="3"/>'; post = '<circle class="ppl" cx="17" cy="30" r="6"/><circle class="ppl" cx="31" cy="30" r="6"/><path class="ppl" d="M23 30h2"/>' }
  if (a === 'builder') post = '<path class="pp" d="M8 19Q8 4 24 4t16 15z"/><rect class="pp" x="5" y="17" width="38" height="4.5" rx="2.2"/><rect class="sh" x="21" y="4" width="6" height="13" opacity=".35"/>'
  if (a === 'reviewer') post = '<rect class="ppl" x="11" y="25.5" width="12" height="9" rx="2.5"/><rect class="ppl" x="25" y="25.5" width="12" height="9" rx="2.5"/><path class="ppl" d="M23 29h2"/><path d="M40.5 21 44 7" stroke-width="3.2" stroke-linecap="round" style="stroke:var(--hat)"/>'
  if (a === 'scout') { pre = '<ellipse class="ear" cx="14" cy="8" rx="4.2" ry="9.5" transform="rotate(-10 14 8)"/><ellipse class="earin" cx="14" cy="8.5" rx="2" ry="6.5" transform="rotate(-10 14 8)"/><ellipse class="ear" cx="34" cy="8" rx="4.2" ry="9.5" transform="rotate(10 34 8)"/><ellipse class="earin" cx="34" cy="8.5" rx="2" ry="6.5" transform="rotate(10 34 8)"/>'; post = '<circle class="ppl" cx="39" cy="43" r="4.2"/><path class="ppl" d="m42 46 3.2 3.2"/>' }
  return `<svg viewBox="0 0 48 52" aria-hidden="true">${pre}${body}${eyes}${brows}${mouth}${post}${bub}</svg>`
}
/**
 * One face per agent, expression per state. Ring, lamp, face, motion and a text label carry the state,
 * so colour is never alone. Pass `label: false` when a visible text next to it already says it.
 */
export function av(who: Agent | string, state: AvState = 'idle', size = 40, o: { label?: string | false } = {}): string {
  const agent: Agent = AGENTS.includes(who as Agent) ? who as Agent : 'scout' // a lens of a room has the face of the scout
  const lab = o.label === false ? ' aria-hidden="true"' : ` role="img" aria-label="${esc(o.label ?? `${who}, ${state}`)}"`
  return `<span class="ava" data-a="${esc(who)}" data-s="${state}"${size < 26 ? ' data-sm="1"' : ''} style="--sz:${size}px"${lab}>${face(agent)}</span>`
}
/** The desk lamp. Put it inside any element that carries data-a and data-s (an avatar tile, a desk). */
export const lamp = (size = 30): string => `<span class="lmp" style="--lz:${size}px" aria-hidden="true"><svg viewBox="0 0 40 52"><g class="cn"><path class="c1" d="M16 18 34 14 46 52H-30Z"/><path class="c2" d="M19 19 32 16 38 52H-6Z"/></g><ellipse class="lb" cx="14" cy="48.5" rx="11" ry="3"/><path class="la" d="M14 47V31L26 14"/><circle class="lj" cx="14" cy="31" r="2"/><g transform="rotate(-24 26 14)"><path class="lh" d="M14 17a12 10 0 0 1 24 0z"/></g><circle class="bl" cx="27" cy="18" r="3.2"/></svg></span>`

/** Motion budget: only the two largest animated faces under `root` move; the rest keep a static pose. */
export function capMotion(root: ParentNode = document): void {
  const all = [...root.querySelectorAll<HTMLElement>('.ava')]
  all.forEach((a) => a.removeAttribute('data-m'))
  all.filter((a) => ['working', 'starting', 'done', 'failed'].includes(a.dataset.s ?? ''))
    .map((a, i) => [a, parseInt(a.style.getPropertyValue('--sz')) || 0, i] as const)
    .sort((x, y) => y[1] - x[1] || x[2] - y[2])
    .slice(0, 2)
    .forEach((x) => x[0].setAttribute('data-m', '1'))
}

// ---------- wiring ----------
let installed = false
/** Call once at startup. Idempotent. Behaviour for select, groups, switches, tooltips, overlays and motion cap. */
export function installKit(): void {
  if (installed) return
  installed = true
  mkToasts()
  // the open select answers first, so Esc closes the list and not the dialog behind it
  document.addEventListener('keydown', (e) => { hideTip(); selKeys(e); if (e.defaultPrevented) return; overlayKeys(e); groupKeys(e) }, true)
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    const sel = t.closest<HTMLElement>('.k-sel')
    if (sel) { openSelect(sel); return }
    const opt = t.closest<HTMLElement>('.k-opt')
    if (opt && openSel?.pop.contains(opt)) { choose(openSel, Number(opt.dataset.i)); return }
    closeSelect()
    const sw = t.closest<HTMLElement>('.k-sw')
    if (sw && !(sw as HTMLButtonElement).disabled) { sw.setAttribute('aria-checked', String(!switchOn(sw))); sw.dispatchEvent(new Event('change', { bubbles: true })); return }
    const r = t.closest<HTMLElement>('[data-kgroup] [role=radio]')
    if (r && !(r as HTMLButtonElement).disabled) groupPick(r.closest<HTMLElement>('[data-kgroup]')!, r, false)
  })
  document.addEventListener('mousedown', (e) => { if (openSel?.pop.contains(e.target as Node)) e.preventDefault() }, true)
  document.addEventListener('pointerdown', hideTip, true)
  addEventListener('resize', () => { closeSelect(); hideTip() })
  addEventListener('scroll', (e) => { if (!openSel?.pop.contains(e.target as Node)) { closeSelect(); hideTip() } }, true)
  document.addEventListener('pointerover', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]')
    if (!el || el === tipFor) return
    clearTimeout(tipT)
    tipT = window.setTimeout(() => showTip(el), 450)
  })
  document.addEventListener('pointerout', (e) => { if ((e.target as HTMLElement).closest('[data-tip]')) hideTip() })
  document.addEventListener('focusin', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]')
    if (el && el.matches(':focus-visible')) showTip(el)
  })
  document.addEventListener('focusout', hideTip)
  let raf = 0
  new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => capMotion()) })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-s'] })
}
