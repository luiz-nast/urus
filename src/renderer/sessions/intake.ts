// The intake sheet: Quick, Plan or Interview, and "Make this a task" from Ask. The shell mounts it once in `el` (the .sx-sheet layer);
// it is hidden until open(). A dialog with its own focus trap. Esc and Ctrl Enter are handled here; the scrim click is the shell's.
// Interview questions are answered in the Brief of the task (the brain asks them with task_ask), not in this sheet.
import type { TaskMode } from '../../shared/board'
import { defaultCheck } from '../../shared/checks'
import { av, esc, trapTab } from '../kit'
import type { Ctx, IntakeHandle, IntakeOpts } from './ctx'
import { ic } from './parts'
import { SessionsStore } from './store'

const MODES: { m: TaskMode; name: string; line: string; go: string }[] = [
  { m: 'quick', name: 'Quick', line: 'One step, no plan to approve. Good for a one-line fix.', go: 'Start now' },
  { m: 'plan', name: 'Plan', line: 'The brain reads the code, then shows a plan to approve.', go: 'Make a plan' },
  { m: 'interview', name: 'Interview', line: 'The brain asks a few questions, one at a time, then plans.', go: 'Start interview' },
]
const LIVE: Record<TaskMode, string> = {
  quick: 'The step starts at once, in its own copy of the project.',
  plan: 'Nothing changes until you approve the plan.',
  interview: 'The brain asks up to three questions, each with an answer already picked. Start now skips the rest. Nothing changes until you approve the plan.',
}

/** The task title from what was typed: the first line, one space between words, at most 80 characters. */
const titleOf = (text: string): string => {
  const line = (text.split('\n').find((l) => l.trim()) ?? '').replace(/\s+/g, ' ').trim()
  return line.length > 80 ? line.slice(0, 79).replace(/\s+\S*$/, '') + '…' : line
}

const SMALL = /\b(typos?|rename|spelling|wording|copy|labels?|comments?|colou?rs?|padding|margin|message)\b/i
/** A hint, never a switch: a short ask about wording or looks suggests Quick, a long brief looks like Plan. Length alone never nudges past the plan. */
export function suggest(text: string, mode: TaskMode): TaskMode | null {
  const t = text.trim()
  if (!t) return null
  if (mode !== 'quick' && t.length <= 80 && !t.includes('\n') && SMALL.test(t)) return 'quick'
  if (mode === 'quick' && (t.length > 220 || t.split('\n').length > 2)) return 'plan'
  return null
}

let draft = { text: '', mode: 'plan' as TaskMode } // what was typed when the sheet closed without starting: Esc never loses it

export function mountIntake(el: HTMLElement, ctx: Ctx): IntakeHandle {
  let on = false
  let mode: TaskMode = 'plan'
  let from: IntakeOpts['from']
  let seedTitle = ''
  let busy = false
  let back: HTMLElement | null = null
  let sugTimer = 0
  let box!: HTMLElement
  const q = <T extends HTMLElement>(s: string): T => el.querySelector<T>(s)!

  function proofDefault(): string {
    const snap = ctx.store.snap
    return snap?.trusted === false ? '' : defaultCheck(snap?.checks ?? [])
  }

  function fromBlock(): string {
    if (!from) return ''
    return `<div class="in-from">${av('scout', 'done', 28, { label: false })}<div class="in-fc"><b>Brought over from Ask</b><span>${esc(from.summary)} Edit it freely. Plan is picked, so you approve before anything changes.</span>${from.files.length ? `<span class="in-files" role="list" aria-label="Files Scout looked at">${from.files.map((f) => `<span class="k-chip mono" role="listitem">${ic('file', 12)}${esc(/^([A-Za-z]:[\\/]|\/)/.test(f) ? f.split(/[\\/]/).pop()! : f)}</span>`).join('')}</span>` : ''}</div></div>`
  }

  function render(o: IntakeOpts): void {
    el.innerHTML = `<div class="sx-intake" role="dialog" aria-modal="true" aria-labelledby="in-h" tabindex="-1">
      <div class="in-h"><h2 id="in-h">${from ? 'Make this a task' : 'What do you want done?'}</h2><span class="dim">${from ? 'From your Ask chat' : 'Describe it the way you would tell a teammate'}</span></div>
      <div class="in-b">${fromBlock()}
        <textarea class="sx-field in-tx" rows="${from ? 5 : 3}" aria-label="Describe the task" placeholder="Describe it the way you would tell a teammate" spellcheck="false" data-first></textarea>
        <div class="in-sug" aria-live="polite"></div>
        <div class="in-modes" role="radiogroup" aria-label="How careful should Urus be">${MODES.map((x, i) => `<button type="button" class="in-mode" role="radio" data-mode="${x.m}" aria-checked="false" tabindex="-1"><b><i class="rd" aria-hidden="true"></i>${x.name}<kbd>${i + 1}</kbd></b><span>${x.line}</span></button>`).join('')}</div>
        <p class="in-line" id="in-live"></p>
        <p class="in-err" role="alert" hidden></p>
      </div>
      <div class="in-f">
        <button type="button" class="k-btn ghost" data-in="cancel">Cancel<kbd>Esc</kbd></button>
        <span class="in-proof"><label for="in-proof">Proof command</label><input id="in-proof" class="sx-field mono" value="${esc(proofDefault())}" placeholder="npm test" spellcheck="false" autocomplete="off"></span>
        <span class="in-r"><span class="in-why dim" id="in-why">Describe what you want first.</span><button type="button" class="k-btn pri" data-in="go" aria-describedby="in-why"></button></span>
      </div>
    </div>`
    box = q('.sx-intake')
    const tx = q<HTMLTextAreaElement>('.in-tx')
    tx.value = o.brief ?? o.title ?? (from ? '' : draft.text)
    paint()
    grow()
  }

  function paint(): void {
    const tx = q<HTMLTextAreaElement>('.in-tx')
    const proof = q<HTMLInputElement>('#in-proof')
    for (const b of el.querySelectorAll<HTMLElement>('.in-mode')) { const s = b.dataset.mode === mode; b.setAttribute('aria-checked', String(s)); b.tabIndex = s ? 0 : -1 }
    const m = MODES.find((x) => x.m === mode)!
    const empty = !tx.value.trim()
    const go = q<HTMLButtonElement>('[data-in=go]')
    go.className = `k-btn pri${busy ? ' load' : ''}`
    go.innerHTML = `${busy ? (mode === 'quick' ? 'Starting' : 'Starting the brain') : m.go}<kbd>Ctrl Enter</kbd>`
    go.setAttribute('aria-disabled', String(empty || busy))
    q('.in-why').hidden = !empty
    q('.in-proof').hidden = mode !== 'quick'
    const snap = ctx.store.snap
    const p = proof.value.trim()
    q('#in-live').innerHTML = mode === 'quick'
      ? p ? `${ic('check', 14)}${p === proofDefault() ? 'This step is checked with the command found in this project.' : 'This step is checked with your command.'}` : snap?.trusted === false ? `${ic('warn', 14)}Checks stay off until you trust this project, so this step will have no check.` : `${ic('warn', 14)}No proof command yet, so this step will have no check. Add one below.`
      : `${ic('clock', 14)}${LIVE[mode]}`
    q('#in-live').classList.toggle('warn', mode === 'quick' && !p)
  }

  function grow(): void {
    const tx = q<HTMLTextAreaElement>('.in-tx')
    tx.style.height = 'auto'
    tx.style.height = Math.min(200, Math.max(tx.scrollHeight, from ? 120 : 80)) + 'px'
  }

  function pick(m: TaskMode, focus = false): void {
    mode = m
    paint()
    showSuggest()
    if (focus) q(`[data-mode=${m}]`).focus()
  }

  function showSuggest(): void {
    const s = suggest(q<HTMLTextAreaElement>('.in-tx').value, mode)
    const w = q('.in-sug')
    if (!s || from) { w.replaceChildren(); return }
    const name = MODES.find((x) => x.m === s)!.name
    w.innerHTML = `${av('brain', 'idle', 22, { label: false })}<span>${s === 'quick' ? 'Small ask? Quick skips the plan.' : 'That is a big ask. Use Plan so you approve first?'}</span><button type="button" class="k-btn sm" data-use="${s}">Use ${name}</button>`
  }

  function fail(msg: string): void {
    const e = q('.in-err')
    e.hidden = !msg
    e.textContent = msg
  }

  async function submit(): Promise<void> {
    if (busy) return
    const tx = q<HTMLTextAreaElement>('.in-tx')
    const text = tx.value.trim()
    if (!text) { ctx.say('Describe what you want first.'); tx.focus(); return }
    busy = true; fail(''); paint()
    const check = mode === 'quick' ? q<HTMLInputElement>('#in-proof').value.trim() : undefined
    const r = await ctx.act({ a: 'task', mode, title: from && seedTitle ? seedTitle : titleOf(text), brief: text, check }, { quiet: true })
    busy = false
    if (!r.ok) { if (on) { fail(`${r.msg} Your text is kept.`); paint() } return }
    const id = SessionsStore.taskIdOf(r.msg)
    const notStarted = id ? r.msg !== `${id} created.` : true // "T-5 created, but the brain did not start: ..."
    ctx.toast({ text: notStarted ? r.msg : mode === 'quick' ? `${id} started. The builder works in its own copy.` : mode === 'plan' ? `${id} created. The brain is reading the code, then a plan lands on your wall.` : `${id} created. The brain will ask you a few questions.` })
    close(false)
    draft = { text: '', mode } // after close(), which keeps what was typed
    if (id) ctx.go({ task: id })
  }

  function close(restore = true): void {
    if (!on) return
    window.clearTimeout(sugTimer)
    if (!from) draft = { text: q<HTMLTextAreaElement>('.in-tx').value, mode }
    on = false
    el.hidden = true
    el.replaceChildren()
    for (const s of el.parentElement?.children ?? []) s.removeAttribute('inert')
    const to = back?.isConnected ? back : el.parentElement?.querySelector<HTMLElement>('#sx-new')
    back = null
    if (restore) to?.focus()
  }

  el.addEventListener('input', (e) => {
    const t = e.target as HTMLElement
    if (t.classList.contains('in-tx')) {
      fail(''); paint(); grow()
      window.clearTimeout(sugTimer)
      sugTimer = window.setTimeout(() => { if (on) showSuggest() }, 600)
    } else if (t.id === 'in-proof') paint()
  })
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    const m = t.closest<HTMLElement>('.in-mode')
    if (m) { pick(m.dataset.mode as TaskMode); if ((e as MouseEvent).detail > 0) q('.in-tx').focus(); return } // a mouse pick goes on to the text; a key pick stays on the card
    const u = t.closest<HTMLElement>('[data-use]')
    if (u) { pick(u.dataset.use as TaskMode); q('.in-tx').focus(); return }
    const b = t.closest<HTMLElement>('[data-in]')?.dataset.in
    if (b === 'cancel') close()
    else if (b === 'go') void submit()
  })
  el.addEventListener('keydown', (e) => {
    if (!on || e.isComposing) return
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void submit(); return }
    if (e.key === 'Tab') { trapTab(e, box); return }
    const n = Number(e.key)
    const radio = (e.target as HTMLElement).closest<HTMLElement>('[role=radio]')
    if ((radio || e.altKey) && !e.ctrlKey && !e.metaKey && n >= 1 && n <= 3) { e.preventDefault(); pick(MODES[n - 1].m, !!radio); return }
    const to = radio ? ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key] : undefined
    if (to) { e.preventDefault(); pick(MODES[(MODES.findIndex((x) => x.m === mode) + to + MODES.length) % MODES.length].m, true) }
  })

  return {
    open(o = {}) {
      if (!on) back = document.activeElement as HTMLElement | null
      on = true
      from = o.from
      seedTitle = o.title ?? ''
      mode = o.mode ?? (from ? 'plan' : draft.mode)
      busy = false
      render(o)
      for (const s of el.parentElement?.children ?? []) if (s !== el && s.id !== 'sx-live') s.setAttribute('inert', '') // the live region keeps announcing
      el.hidden = false
      const tx = q<HTMLTextAreaElement>('.in-tx')
      tx.focus()
      tx.setSelectionRange(tx.value.length, tx.value.length)
      showSuggest()
    },
    close() { close() },
    get isOpen() { return on },
  }
}
