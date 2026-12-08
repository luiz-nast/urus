// Studio: the cast on a big floor, then the house rules (autonomy, reviewer, parallel tasks), the work (run, spend),
// the loop in numbers and the checks Urus found. Every control is an act; there is no Save button.
import type { DetectedCheck } from '../../shared/checks'
import { RISKY_FILES, RISKY_LINES, type Autonomy, type ReviewPolicy } from '../../shared/review'
import type { MoldDto } from '../../shared/molds'
import type { LoopNumbers } from '../../shared/tasks'
import { groupHTML, groupValue } from '../kit'
import type { Ctx, ScreenHandle } from './ctx'
import { floorHTML } from './floor'
import { ago, age, agentOf, esc, face, ic, kbd, money, plural, renderKeep, rove, tickTimers } from './parts'

const AUTONOMY: { value: Autonomy; label: string; hint: string; say: string }[] = [
  { value: 'ask', label: 'Ask before changes', hint: 'Claude asks before it edits or runs anything.', say: 'Autonomy is now: ask before changes.' },
  { value: 'edits', label: "Edits allowed in the task's own copy", hint: "Edits go ahead inside the task's own copy. Anything else still asks.", say: "Autonomy is now: edits allowed in the task's own copy." },
]
const REVIEWER: { value: ReviewPolicy; label: string; say: string }[] = [
  { value: 'off', label: 'Off', say: 'Reviewer is now off for quick rooms; Features are always reviewed.' },
  { value: 'risky', label: 'Risky or large tasks', say: 'Reviewer now reads risky or large tasks.' },
  { value: 'always', label: 'Always', say: 'Reviewer now reads every task.' },
]
const PARALLEL = [1, 2, 3]
const FROM_NOW = ' Applies from the next step that starts.'

/** the three tiles of the loop, or the honest "not enough yet" */
export function loopHTML(l: LoopNumbers): string {
  if (l.accepted < 3) return `<p class="sx-sd-note">Not enough tasks yet. The numbers show up once 3 tasks are merged (${l.accepted} so far).</p>`
  const tile = (name: string, value: string, line: string): string => `<div class="sx-sd-tile"><span class="nm">${name}</span><b>${esc(value)}</b><span class="ln">${line}</span></div>`
  return `<div class="sx-sd-tiles">
    ${tile('Sent back', l.sendBackRate === null ? 'n/a' : `${Math.round(l.sendBackRate * 100)}%`, 'of reviewed steps went back at least once. Lower is better.')}
    ${tile('Time to accept', l.medianAcceptMs === null ? 'n/a' : age(0, l.medianAcceptMs), 'median, from the task to the merge. Shorter means clear briefs and small diffs.')}
    ${tile('Cost per task', l.costPerAccepted === null ? 'n/a' : money(l.costPerAccepted), 'on merged tasks. Lower is better.')}
  </div>
  <p class="sx-sd-note">Based on ${plural(l.accepted, 'merged task')}.${l.accepted < 10 ? ' Too few tasks to call this a trend.' : ''}</p>`
}

function moldHTML(m: MoldDto): string {
  return `<li class="sx-sd-mold" data-on="${m.on}"><span class="fc">${face(agentOf(m.name), 'idle', 36)}</span><div class="bd">
    <div class="sx-row wrap"><b>${esc(m.name)}</b><span class="k-chip mono">${esc(m.model)}</span><span class="k-chip">${m.scope === 'project' ? 'This project' : 'All projects'}</span></div>
    <p>${esc(m.description)}</p>
    <div class="sx-row wrap">${m.tools.map((t) => `<span class="k-chip mono">${esc(t)}</span>`).join('')}<span class="sx-sd-use">${m.on ? 'The brain may use it' : 'Switched off'}</span></div></div></li>`
}

export function mountStudio(ctx: Ctx): ScreenHandle {
  const { store, el } = ctx
  el.innerHTML = `<div class="sx-sd">
    <div class="sx-sd-floor" id="sx-sd-floor"></div>
    <div class="sx-sd-cols">
      <div class="sx-sd-col" id="sx-sd-rules"></div>
      <div class="sx-sd-col" id="sx-sd-work"></div>
    </div>
  </div>`
  const q = (id: string): HTMLElement => el.querySelector<HTMLElement>(`#${id}`)!
  const floor = q('sx-sd-floor'), rules = q('sx-sd-rules'), work = q('sx-sd-work')

  /** renderKeep, plus focus back on a desk or a radio (renderKeep only knows data-fk) */
  function paint(box: HTMLElement, html: string): void {
    const a = document.activeElement as HTMLElement | null
    const inside = a && box.contains(a) ? a : null
    const radio = inside?.closest<HTMLElement>('[role=radio]')
    const desk = inside?.closest<HTMLElement>('[data-desk]')
    const sel = radio ? `#${radio.closest('[data-kgroup]')?.id} [data-v="${CSS.escape(radio.dataset.v ?? '')}"]` : desk ? `[data-desk="${CSS.escape(desk.dataset.desk ?? '')}"]` : ''
    if (!renderKeep(box, html)) return
    if (sel) box.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true })
  }

  const stops = (): HTMLElement[] => [...floor.querySelectorAll<HTMLElement>('[data-desk]')]
  function setStop(on: HTMLElement | undefined): void { stops().forEach((x) => { x.tabIndex = x === on ? 0 : -1 }) }

  function paintFloor(): void {
    const last = store.askRows()[0]
    // now: 0 keeps the markup the same from one second to the next (the clocks are set by tickTimers), so a redraw only happens on a real change
    paint(floor, floorHTML(store.desks(), 'band', { last: last ? `Last chat ${ago(last.modified)}` : '', now: 0 }))
    const keep = stops().find((x) => x === document.activeElement)
    setStop(keep ?? stops()[0])
    tickTimers(floor)
  }

  function paintRules(): void {
    const s = store.snap
    if (!s) return
    const aut = groupHTML({ id: 'sx-sd-aut', label: 'Autonomy', kind: 'chips', value: s.autonomy, items: AUTONOMY.map((a) => ({ value: a.value, label: a.label, hint: a.hint, disabled: !s.trusted && a.value === 'edits' })) })
    const rev = groupHTML({ id: 'sx-sd-rev', label: 'Reviewer', value: s.reviewer, items: REVIEWER.map((r) => ({ value: r.value, label: r.label })) })
    const par = groupHTML({ id: 'sx-sd-par', label: 'Parallel tasks', value: String(s.parallel), items: PARALLEL.map((n) => ({ value: String(n), label: String(n) })) })
    paint(rules, `<section class="sx-card sx-sd-rule" aria-labelledby="sx-sd-h-aut">
        <h2 id="sx-sd-h-aut">${ic('lock', 16)}Autonomy</h2>
        ${aut}
        ${s.trusted ? '' : '<p class="sx-sd-note">Edits stay off until you trust this project. Use the notice at the top.</p>'}
        <p class="sx-sd-lock">${ic('lock', 14)}<span><b>Always on, whatever you pick.</b> Pushing to a remote and deleting outside the task's own copy are blocked. Your own folder is never touched while a task runs.</span></p>
      </section>
      <section class="sx-card sx-sd-rule" aria-labelledby="sx-sd-h-rev">
        <h2 id="sx-sd-h-rev">${ic('eye', 16)}Reviewer</h2>
        ${rev}
        <p class="sx-sd-note">A fresh reviewer reads the plan and the diff, read-only, and skips style. Risky or large means more than ${RISKY_FILES} files or ${RISKY_LINES} changed lines.</p>
      </section>
      <section class="sx-card sx-sd-rule" aria-labelledby="sx-sd-h-par">
        <h2 id="sx-sd-h-par">${ic('loop', 16)}Parallel tasks</h2>
        ${par}
        <p class="sx-sd-note">How many tasks can run at once, each in its own copy.${s.parallel === 3 ? ' More tasks at once means more to review. Keep it at 1 or 2 if you review slowly.' : ''}</p>
      </section>
      <p class="sx-sd-note">Changes apply at once. There is no Save button.</p>`)
  }

  // the one filled primary, chosen by data: run what is ready, else the things that wait for you, else a new task
  function primary(): string {
    const s = store.snap!
    if (s.queued > 0 && !s.running) return `<button type="button" class="k-btn pri" data-fk="run" data-run>${ic('play', 14)}Run ${plural(s.queued, 'ready step')}</button>`
    if (s.needs.length) return `<button type="button" class="k-btn pri" data-fk="needs" data-tasks>${ic('bell', 14)}${s.needs.length === 1 ? '1 thing needs' : `${s.needs.length} things need`} you</button>`
    return `<button type="button" class="k-btn pri" data-fk="new" data-new>${ic('plus', 14)}New task${kbd('n')}</button>`
  }
  const openSteps = () => store.snap?.cards.filter((c) => !c.check && c.status !== 'done') ?? []

  function checksHTML(cs: DetectedCheck[], trusted: boolean): string {
    if (!trusted) return `<p class="sx-sd-note">Checks stay off until you trust this project. Use the notice at the top.</p>`
    if (!cs.length) return `<p class="sx-sd-note">No checks found. Tasks without a check make you the test suite. A step can still get one by hand in its plan.</p>`
    const n = openSteps().length
    return `<ul class="sx-sd-checks" aria-label="Detected checks">${cs.map((c, i) => `<li><span class="nm">${esc(c.kind)}</span><code>${esc(c.command)}</code><span class="from">${esc(c.from)}</span>${n ? `<button type="button" class="k-btn sm" data-fk="use${i}" data-use="${esc(c.command)}">Use on ${plural(n, 'step')}</button>` : '<span class="from">No step needs one</span>'}</li>`).join('')}</ul>
      <p class="sx-sd-note">Urus read these from the project files. "Use" gives the command to every open step that has no check.</p>`
  }

  function paintWork(): void {
    const s = store.snap
    if (!s) return
    const running = s.running ? store.card(s.running) : undefined
    const state = running ? `Running now: ${esc(running.title)}.` : s.queued ? `${plural(s.queued, 'step')} ready to run.` : 'Nothing is ready to run.'
    paint(work, `<section class="sx-card sx-sd-run" aria-labelledby="sx-sd-h-run">
        <h2 id="sx-sd-h-run">${ic('spark', 16)}Work</h2>
        <p class="sx-sd-big">You spent ${esc(money(s.spent))} today.</p>
        <p class="sx-sd-note">${state}${s.commits ? '' : ' The project has no commit yet: Urus asks for one when a task starts.'}</p>
        <div class="sx-row wrap">${primary()}</div>
      </section>
      <section class="sx-card" aria-labelledby="sx-sd-h-chk">
        <h2 id="sx-sd-h-chk">${ic('check', 16)}Detected checks</h2>
        ${checksHTML(s.checks, s.trusted)}
      </section>
      <section class="sx-card" aria-labelledby="sx-sd-h-m">
        <h2 id="sx-sd-h-m">${ic('spark', 16)}Agents</h2>
        ${store.molds.length ? `<ul class="sx-sd-molds">${store.molds.map(moldHTML).join('')}</ul>` : '<p class="sx-sd-note">No agents found in .claude/agents.</p>'}
        <p class="sx-sd-note">Read only here. They are plain files in .claude/agents.</p>
      </section>`)
  }

  function paintAll(): void {
    paintFloor(); paintRules(); paintWork()
  }

  // ---- settings ----
  async function change(patch: { autonomy?: Autonomy; reviewer?: ReviewPolicy; parallel?: number }, say: string, undo: typeof patch): Promise<void> {
    const r = await ctx.act({ a: 'settings', ...patch }, { quiet: true })
    if (!r.ok) { delete rules.dataset.sig; paintRules(); return } // the control shows what the board still says
    ctx.say(say)
    ctx.toast({ text: say, undo: () => { void ctx.act({ a: 'settings', ...undo }, { quiet: true }) } })
  }
  rules.addEventListener('change', (e) => {
    const g = e.target as HTMLElement
    const s = store.snap
    if (!s || !g.matches('[data-kgroup]')) return
    const v = groupValue(g)
    if (g.id === 'sx-sd-aut') { const a = AUTONOMY.find((x) => x.value === v); if (a) void change({ autonomy: a.value }, a.say + FROM_NOW, { autonomy: s.autonomy }) }
    else if (g.id === 'sx-sd-rev') { const r = REVIEWER.find((x) => x.value === v); if (r) void change({ reviewer: r.value }, `${r.say} Applies to tasks from now on.`, { reviewer: s.reviewer }) }
    else if (g.id === 'sx-sd-par') void change({ parallel: Number(v) }, `Up to ${plural(Number(v), 'task')} at once.${FROM_NOW}`, { parallel: s.parallel })
  })

  // ---- the work and the checks ----
  work.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement
    if (t.closest('[data-run]')) void ctx.act({ a: 'run' })
    else if (t.closest('[data-tasks]')) ctx.go({ tab: 'tasks', task: null })
    else if (t.closest('[data-new]')) ctx.intake.open()
    else {
      const b = t.closest<HTMLElement>('[data-use]')
      if (!b) return
      const command = b.dataset.use ?? ''
      const ids = openSteps().map((c) => c.id)
      let done = 0
      for (const id of ids) if ((await ctx.act({ a: 'setcheck', id, command }, { quiet: true })).ok) done++
      if (!done) return
      const say = `${command} is now the check of ${plural(done, 'step')}.`
      ctx.say(say)
      ctx.toast({ text: say, undo: () => { for (const id of ids) void ctx.act({ a: 'setcheck', id, command: '' }, { quiet: true }) } })
    }
  })

  // ---- the floor: one tab stop, h l and arrows move, Enter opens ----
  function open(d: HTMLElement | null): void {
    if (!d) return
    if (d.dataset.task) ctx.go({ task: d.dataset.task })
    else if (d.dataset.a === 'scout') ctx.go({ tab: 'ask' })
    else ctx.say(`${d.getAttribute('aria-label') ?? 'This desk'}. Nothing to open yet.`)
  }
  floor.addEventListener('click', (e) => open((e.target as HTMLElement).closest<HTMLElement>('[data-desk]')))
  floor.addEventListener('keydown', (e) => {
    const d = (e.target as HTMLElement).closest<HTMLElement>('[data-desk]')
    if (d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(d) }
  })
  floor.addEventListener('focusin', (e) => setStop((e.target as HTMLElement).closest<HTMLElement>('[data-desk]') ?? undefined))

  paintAll()
  return {
    update: paintAll,
    keys(e) {
      const a = document.activeElement as HTMLElement | null
      if (!a || !el.contains(a) || e.ctrlKey || e.altKey || e.metaKey) return false
      if (floor.contains(a)) return rove(e, floor, '[data-desk]', { horizontal: true })
      const g = a.closest<HTMLElement>('[data-kgroup]')
      if (g && /^[1-9]$/.test(e.key)) { const r = g.querySelectorAll<HTMLElement>('[role=radio]:not([disabled])')[Number(e.key) - 1]; if (r) { r.click(); r.focus(); return true } }
      return false
    },
    focus() { (stops().find((x) => x.tabIndex === 0) ?? stops()[0])?.focus() },
    tick() { tickTimers(floor) },
    destroy() { el.replaceChildren() },
  }
}
