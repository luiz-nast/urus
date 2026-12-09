// Small pieces every Sessions screen draws the same way: stage chip, check chip, step dots, needs row, money and age.
// All return HTML strings (the app renders with innerHTML); the classes live in sessions.css.
import { ageText, money } from '../../shared/format'
import type { Task } from '../../shared/board'
import type { CheckState, StepView, TaskCheck, TaskView, Verdict } from '../../shared/sessions'
import { STAGE_LABEL, type NeedItem, type NeedKind, type Stage } from '../../shared/tasks'
import { av, esc, kbdHTML, type Agent, type AvState } from '../kit'
import { sicon } from './icons'

export { esc, money, kbdHTML as kbd, sicon as ic }

// ---- time and money ----
export const mmss = (ms: number): string => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
/** "11 min", "3 h" */
export const age = (since: number, now = Date.now()): string => ageText(since, now)
/** "11 min ago", or "just now" */
export const ago = (since: number, now = Date.now()): string => { const a = age(since, now); return a === 'just now' ? a : `${a} ago` }
/** "waiting 11 min" */
export const waiting = (since: number, now = Date.now()): string => `waiting ${age(since, now)}`
export const clock = (at: number): string => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
/** a running time that tickTimers keeps fresh: <span data-since="1700000000000">2:14</span> */
export const timerHTML = (since: number, now = Date.now()): string => `<span class="sx-tm" data-since="${since}">${mmss(now - since)}</span>`
export function tickTimers(root: ParentNode, now = Date.now()): void {
  root.querySelectorAll<HTMLElement>('[data-since]').forEach((e) => { const t = mmss(now - Number(e.dataset.since)); if (e.textContent !== t) e.textContent = t })
}

// ---- stage ----
export const STAGE_ORDER: readonly Stage[] = ['running', 'review', 'ready', 'shaping', 'done', 'parked']
const STAGE_ICON: Record<Stage, string> = { shaping: 'pencil', ready: 'play', running: 'spark', needs: 'bell', review: 'eye', done: 'check', parked: 'pin' }
/** "Running, step 2 of 4" when a view is given */
export function stageChip(stage: Stage, o: { label?: string; icon?: boolean } = {}): string {
  return `<span class="sx-st" data-st="${stage}">${o.icon === false ? '' : sicon(STAGE_ICON[stage], 14)}${esc(o.label ?? STAGE_LABEL[stage])}</span>`
}
export const stageText = (v: TaskView): string => (v.stage === 'running' && v.progress.total ? `Running, step ${Math.min(v.progress.done + 1, v.progress.total)} of ${v.progress.total}` : STAGE_LABEL[v.stage])

// ---- checks ----
const CHECK_LABEL: Record<TaskCheck, string> = { none: 'No check yet', pending: 'Check not run yet', running: 'Check running', passed: 'Check passed', failed: 'Check failed', partial: 'Some steps have no check' }
const CHECK_ICON: Record<TaskCheck, string> = { none: 'warn', pending: 'clock', running: 'spark', passed: 'check', failed: 'xmark', partial: 'warn' }
/** One chip for a step (CheckState) or for a task (TaskCheck); a task with some steps proven reads "2 of 3 checks". */
export function checkChip(c: TaskCheck | CheckState, v?: Pick<TaskView['checks'], 'passed' | 'steps'>): string {
  const label = c === 'partial' && v ? `${v.passed} of ${v.steps} checks` : CHECK_LABEL[c]
  return `<span class="sx-ck" data-ck="${c}">${sicon(CHECK_ICON[c], 14)}${esc(label)}</span>`
}

// ---- steps ----
/** ●●○○ 2/4 ; `cur` marks the step that works */
export function stepDots(steps: Pick<StepView, 'status'>[], o: { text?: boolean } = {}): string {
  const done = steps.filter((s) => s.status === 'done').length
  const dots = steps.map((s) => `<i class="${s.status === 'done' ? 'd' : s.status === 'doing' || s.status === 'needs' ? 'c' : ''}"></i>`).join('')
  return `<span class="sx-dots" role="img" aria-label="${done} of ${steps.length} steps done">${dots}</span>${o.text === false ? '' : `<span class="sx-frac">${done}/${steps.length}</span>`}`
}

// ---- needs ----
export const NEED_LABEL: Record<NeedKind, string> = { conflict: 'Merge conflict', failure: 'Check failed', finding: 'Serious finding', timeout: 'Time limit', permission: 'Permission', chat: 'Question', review: 'Review', plan: 'Plan', question: 'Question', mold: 'New agent' }
const NEED_ICON: Record<NeedKind, string> = { conflict: 'merge', failure: 'xmark', finding: 'warn', timeout: 'xmark', permission: 'lock', chat: 'chat', review: 'eye', plan: 'note', question: 'chat', mold: 'spark' }
/** the verb on the button of a need, by kind */
export const NEED_VERB: Record<NeedKind, string> = { conflict: 'Open editor', failure: 'Open step', finding: 'Open step', timeout: 'Open step', permission: 'See command', chat: 'Answer', review: 'Review', plan: 'Open plan', question: 'Answer', mold: 'Open Studio' }
export const needKindIcon = (k: NeedKind, size = 16): string => sicon(NEED_ICON[k], size)
/** The key of a need for data-need, stable across redraws */
export const needId = (n: NeedItem): string => `${n.kind}:${n.taskId}:${n.cardId}:${n.askId}`
/** A one-line need: kind, task chip, text, age, one button. Click or Enter on the button opens it (data-open). Used by the wall drawer and lists. */
export function needLine(n: NeedItem, o: { title?: string; now?: number; verb?: string } = {}): string {
  return `<div class="sx-need" data-kind="${n.kind}" data-need="${esc(needId(n))}"><span class="k">${needKindIcon(n.kind)}${esc(NEED_LABEL[n.kind])}</span>${n.taskId ? `<span class="k-chip mono">${esc(n.taskId)}</span>` : ''}<span class="t">${esc(o.title ?? n.title)}</span><span class="a">${esc(age(n.at, o.now))}</span><button type="button" class="k-btn sm ow" data-open="${esc(n.taskId)}" data-step="${esc(n.cardId)}">${esc(o.verb ?? NEED_VERB[n.kind])}</button></div>`
}

// ---- the verdict of a review, one sentence everywhere ----
export const verdictText = (v: Verdict): string => (v.open || v.noCheck || v.failed ? `Your call: ${v.line.toLowerCase()}` : v.line)

// ---- faces ----
/** the kit face for a mold name: builder, reviewer, scout keep theirs, the brain is the brain, any other mold works like a builder */
export const agentOf = (name: string): Agent => (name === 'brain' || name === 'reviewer' || name === 'scout' ? name : 'builder')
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
export const taskTitle = (t: Task | undefined, id: string): string => t?.title ?? id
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
