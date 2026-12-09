// Small pieces every Sessions screen draws the same way: needs row, money and age.
// All return HTML strings (the app renders with innerHTML); the classes live in sessions.css.
import { ageText, money } from '../../shared/format'
import { needVerb } from '../../shared/sessions'
import type { NeedItem, NeedKind } from '../../shared/tasks'
import { av, esc, kbdHTML, type Agent, type AvState } from '../kit'
import { sicon } from './icons'

export { esc, money, kbdHTML as kbd, sicon as ic }

// ---- time and money ----
export const mmss = (ms: number): string => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
/** "11 min", "3 h" */
export const age = (since: number, now = Date.now()): string => { const a = ageText(since, now); return a === 'just now' ? 'agora' : a }
/** "há 11 min", or "agora" */
export const ago = (since: number, now = Date.now()): string => { const a = age(since, now); return a === 'agora' ? a : `há ${a}` }
/** "esperando há 11 min" */
export const waiting = (since: number, now = Date.now()): string => `esperando ${ago(since, now)}`
export const clock = (at: number): string => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
export function tickTimers(root: ParentNode, now = Date.now()): void {
  root.querySelectorAll<HTMLElement>('[data-since]').forEach((e) => { const t = mmss(now - Number(e.dataset.since)); if (e.textContent !== t) e.textContent = t })
}

// ---- needs ----
export const NEED_LABEL: Record<NeedKind, string> = { conflict: 'Conflito', failure: 'Check falhou', finding: 'Achado grave', timeout: 'Tempo limite', stopped: 'Parou', permission: 'Permissão', chat: 'Pergunta', review: 'Revisão', plan: 'Plano', question: 'Pergunta', mold: 'Novo agente' }
const NEED_ICON: Record<NeedKind, string> = { conflict: 'merge', failure: 'xmark', finding: 'warn', timeout: 'xmark', stopped: 'warn', permission: 'lock', chat: 'chat', review: 'eye', plan: 'note', question: 'chat', mold: 'spark' }
export const needKindIcon = (k: NeedKind, size = 16): string => sicon(NEED_ICON[k], size)
/** The key of a need for data-need, stable across redraws */
export const needId = (n: NeedItem): string => `${n.kind}:${n.taskId}:${n.cardId}:${n.askId}`
/** A one-line need: kind, task chip, text, age, one button. Click or Enter on the button opens it (data-open). Used by the wall drawer and lists. */
export function needLine(n: NeedItem, o: { title?: string; now?: number; verb?: string } = {}): string {
  return `<div class="sx-need" data-kind="${n.kind}" data-need="${esc(needId(n))}"><span class="k">${needKindIcon(n.kind)}${esc(NEED_LABEL[n.kind])}</span>${n.taskId ? `<span class="k-chip mono">${esc(n.taskId)}</span>` : ''}<span class="t">${esc(o.title ?? n.title)}</span><span class="a">${esc(age(n.at, o.now))}</span><button type="button" class="k-btn sm ow" data-open="${esc(n.taskId)}" data-step="${esc(n.cardId)}">${esc(o.verb ?? needVerb(n.kind))}</button></div>`
}

// ---- faces ----
/** the kit face for a mold name: builder, reviewer, scout keep theirs (and the pt-BR names leitura and plantao), the brain is the brain, any other mold works like a builder */
export const agentOf = (name: string): Agent => (name === 'brain' || name === 'reviewer' || name === 'scout' ? name : name === 'leitura' ? 'reviewer' : name === 'plantao' ? 'scout' : 'builder')
export const face = (name: string, state: AvState = 'idle', size = 28, label: string | false = false): string => av(agentOf(name), state, size, { label })

// ---- redrawing without losing the place ----
/**
 * Replace the HTML of `el` and keep focus. Mark a control with data-fk="a-stable-key" and the same key gets focus
 * (and caret) back after the redraw. A textarea or input marked data-keep keeps its live value, so a draft survives.
 * Does nothing when the HTML did not change.
 */
export function renderKeep(el: HTMLElement, html: string): boolean {
  if (el.dataset.sig === html) return false
  const a = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null
  const inside = a && el.contains(a) ? a : null
  const fk = inside?.dataset?.fk
  const grp = inside?.closest<HTMLElement>('[data-kgroup]') // a house radio has no data-fk: find it again by its group and value
  const sel = fk ? `[data-fk="${CSS.escape(fk)}"]` : grp?.id && inside?.dataset.v !== undefined ? `#${CSS.escape(grp.id)} [data-v="${CSS.escape(inside.dataset.v)}"]` : inside?.id ? `#${CSS.escape(inside.id)}` : ''
  const caret = fk && 'selectionStart' in a! ? [a!.selectionStart, a!.selectionEnd] as const : null
  const keep = new Map<string, string>()
  el.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-keep][data-fk]').forEach((x) => keep.set(x.dataset.fk!, x.value))
  const top = el.scrollTop
  el.innerHTML = html
  el.dataset.sig = html
  el.scrollTop = top
  el.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-keep][data-fk]').forEach((x) => { const v = keep.get(x.dataset.fk!); if (v !== undefined) x.value = v })
  if (sel) {
    const n = el.querySelector<HTMLInputElement>(sel)
    if (n) { n.focus({ preventScroll: true }); if (caret && 'setSelectionRange' in n && caret[0] !== null) { try { n.setSelectionRange(caret[0], caret[1]) } catch { /* not a text field */ } } }
  }
  return true
}

// ---- a few helpers the screens share ----
export const plural = (n: number, one: string, many = one + 's'): string => `${n} ${n === 1 ? one : many}`
/** Is the event aimed at a text field? Single-letter keys must not fire there. */
export const typing = (t: EventTarget | null): boolean => !!(t as HTMLElement | null)?.closest?.('input,textarea,select,[contenteditable=true],.cm-editor,.xterm')
/** Roving focus: arrows or h j k l and Home End move between the siblings that match `sel` inside `region`. Returns true when it moved. */
export function rove(e: KeyboardEvent, region: HTMLElement, sel: string, o: { horizontal?: boolean } = {}): boolean {
  const items = [...region.querySelectorAll<HTMLElement>(sel)].filter((x) => x.offsetParent !== null)
  const i = items.indexOf(document.activeElement as HTMLElement)
  if (i < 0) return false
  const k = e.key
  const next = k === 'ArrowDown' || k === 'j' || (o.horizontal && (k === 'ArrowRight' || k === 'l')) ? i + 1 : k === 'ArrowUp' || k === 'k' || (o.horizontal && (k === 'ArrowLeft' || k === 'h')) ? i - 1 : k === 'Home' ? 0 : k === 'End' ? items.length - 1 : -2
  if (next === -2) return false
  e.preventDefault()
  items[Math.max(0, Math.min(items.length - 1, next))].focus()
  return true
}
