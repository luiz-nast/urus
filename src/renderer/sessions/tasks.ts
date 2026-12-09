// The Tasks screen: headline, the Needs-you wall, the list by stage or the board, the filter, the composer bar, and the wall as a drawer.
// Everything is drawn from store.snap (views, needs); actions go through ctx.act. Stage is always the grouping; "needs you" is a flag on the row.
import type { Task, TaskMode } from '../../shared/board'
import { headline, type TaskView } from '../../shared/sessions'
import { STAGE_LABEL, type LoopNumbers, type NeedItem, type Stage } from '../../shared/tasks'
import { openOverlay, type AvState } from '../kit'
import { rowMatches } from '../../shared/taskparts'
import type { Ctx, ScreenHandle } from './ctx'
import {
  NEED_LABEL, NEED_VERB, STAGE_ORDER, age, agentOf, checkChip, esc, face, ic, kbd, money, needId, needKindIcon, needLine, plural, renderKeep, rove, stageChip,
  stepDots, tickTimers, timerHTML, verdictText, waiting,
} from './parts'
import { emptyFilter, skeleton } from './states'
import type { Chip, Selection, SessionsStore } from './store'

interface Row { t: Task; v: TaskView }
const BOARD_ORDER: readonly Stage[] = ['shaping', 'ready', 'running', 'review', 'done', 'parked']
const STAGE_SUB: Record<Stage, string> = { shaping: 'The brain is writing a plan', ready: 'Waiting for a free desk', running: 'Working', needs: '', review: 'Ready to look at', done: 'Merged into main', parked: 'Parked' }
const BOARD_HINT: Record<Stage, string> = { shaping: 'The brain writes the plan.', ready: 'Starts when a desk is free.', running: '', needs: '', review: 'You accept or send back.', done: 'Merged into main.', parked: 'Parked tasks wait here.' }
const MODES: { m: TaskMode; label: string; hint: string }[] = [
  { m: 'quick', label: 'Quick', hint: 'Quick: one step, no plan to approve. Good for a one-line fix.' },
  { m: 'plan', label: 'Plan', hint: 'Plan: the brain reads the code and shows a plan first.' },
  { m: 'interview', label: 'Interview', hint: 'Interview: the brain asks a few questions, then plans.' },
]
// plans the owner opened in this window: Approve on the wall stays off until then, so no plan is approved unread
const seenPlans = new Set<string>()
const WALL_NOTES = 3 // the wall shows this many notes with their buttons; the rest wait behind "more" (key w opens them all)

// ---- reading the board ----
const oneLine = (s: string, n = 140): string => { const l = s.split(/\r?\n/).map((x) => x.trim()).find(Boolean) ?? ''; return l.length > n ? l.slice(0, n - 1) + '…' : l }
const noCheckOf = (v: TaskView | undefined): number => v?.steps.filter((x) => x.check === 'none').length ?? 0

function rowsOf(s: SessionsStore): Row[] {
  const snap = s.snap
  if (!snap) return []
  const rank = new Map<string, number>()
  snap.needs.forEach((n, i) => { if (n.taskId && !rank.has(n.taskId)) rank.set(n.taskId, i) })
  const rows = snap.tasks.flatMap<Row>((t) => { const v = snap.views[t.id]; return v ? [{ t, v }] : [] })
  return rows.sort((a, b) => (rank.get(a.t.id) ?? 1e9) - (rank.get(b.t.id) ?? 1e9) || b.t.updated - a.t.updated)
}
const like = (r: Row) => ({ id: r.t.id, title: r.t.title, now: r.v.now, group: r.v.group, needs: r.v.needs.length })
const shown = (rows: Row[], sel: Selection): Row[] => rows.filter((r) => rowMatches(like(r), sel.chip, sel.filter))
const countOf = (rows: Row[], c: Chip): number => rows.filter((r) => rowMatches(like(r), c, '')).length

/** One plain line about a need, the same everywhere (row, wall, drawer). */
function needText(s: SessionsStore, n: NeedItem): string {
  const t = n.taskId ? s.task(n.taskId) : undefined
  const v = n.taskId ? s.view(n.taskId) : undefined
  switch (n.kind) {
    case 'conflict': return t?.conflictFiles.length ? `Can not merge yet: ${plural(t.conflictFiles.length, 'file')} changed on ${t.base || 'main'}` : oneLine(n.detail || n.title)
    case 'review': {
      const line = v?.verdict ? verdictText(v.verdict) : oneLine(n.title)
      const i = n.cardId && v ? v.steps.findIndex((x) => x.id === n.cardId) : -1
      return v && v.steps.length > 1 && i >= 0 ? `Step ${i + 1} of ${v.steps.length}: ${line}` : line // two steps in Review must not read as one note twice
    }
    case 'plan': { const k = noCheckOf(v); return `${plural(v?.steps.length ?? 0, 'step')}${k ? `, ${k} without a check` : ''}${v?.estimate ? `, about ${money(v.estimate)}` : ''}` }
    case 'question': return oneLine(t?.ask?.text || n.detail || n.title)
    default: return oneLine(n.title)
  }
}
const needTitle = (s: SessionsStore, n: NeedItem): string => (n.kind === 'review' || n.kind === 'plan' ? needText(s, n) : s.task(n.taskId)?.title ?? oneLine(n.title))

// ---- opening and acting ----
function openTask(ctx: Ctx, id: string, step = ''): void { seenPlans.add(id); ctx.go({ task: id, step }) }
/** The main action of a need: where the owner goes to deal with it. */
function openNeed(ctx: Ctx, n: NeedItem): void {
  if (n.kind === 'mold') ctx.go({ tab: 'studio', task: null })
  else if (!n.taskId) ctx.go({ tab: 'ask', task: null })
  else if (n.kind === 'conflict' && ctx.store.task(n.taskId)?.conflictFiles[0]) ctx.openFile(ctx.store.task(n.taskId)!.conflictFiles[0])
  else openTask(ctx, n.taskId, n.cardId)
}
const primaryLabel = (ctx: Ctx, n: NeedItem): string => (n.kind === 'conflict' && ctx.store.task(n.taskId)?.conflictFiles.length ? 'Open in editor' : NEED_VERB[n.kind])
const needOf = (ctx: Ctx, el: HTMLElement): NeedItem | undefined => { const k = el.closest<HTMLElement>('[data-need]')?.dataset.need; return ctx.store.snap?.needs.find((n) => needId(n) === k) }

function runDo(ctx: Ctx, btn: HTMLElement, n: NeedItem): void {
  const task = n.taskId
  switch (btn.dataset.do) {
    case 'retry': void ctx.act({ a: 'retry', id: n.cardId }); break
    case 'park': void ctx.act({ a: 'park', task, on: true }, { undo: () => void ctx.act({ a: 'park', task, on: false }, { quiet: true }) }); break
    case 'approve': void ctx.act({ a: 'approvePlan', task, ids: ctx.store.proposed(task).map((c) => c.id) }); break
    case 'answer': void ctx.act({ a: 'answer', task, text: btn.dataset.text ?? '' }); break
    case 'ask': void ctx.store.answer(n.askId, btn.dataset.ans as 'allow' | 'deny'); break
    case 'accept': {
      // merging is the one step that can not be taken back: the first press arms it, the second merges. A step-level need only accepts the step.
      const merge = !n.cardId
      if (btn.dataset.armed !== '1') {
        const was = btn.textContent
        btn.dataset.armed = '1'; btn.textContent = merge ? 'Press again to merge' : 'Press again to accept'; ctx.say(`${merge ? `Press again to merge ${task}` : `Press again to accept this step of ${task}`}.`)
        window.setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = was } }, 5000)
      } else void ctx.act(n.cardId ? { a: 'accept', id: n.cardId } : { a: 'acceptTask', task })
      break
    }
  }
}

// ---- the wall ----
function filesText(files: string[]): string {
  const m = files.slice(0, 2).map((f) => `<span class="mono">${esc(f)}</span>`)
  return m.join(' and ') + (files.length > 2 ? ` and ${files.length - 2} more` : '')
}
function noteBody(ctx: Ctx, n: NeedItem): string {
  const s = ctx.store
  const t = n.taskId ? s.task(n.taskId) : undefined
  const v = n.taskId ? s.view(n.taskId) : undefined
  switch (n.kind) {
    case 'conflict': return t?.conflictFiles.length ? `Can not merge into ${esc(t.base || 'main')}: ${filesText(t.conflictFiles)} changed on both sides. <b>Nothing was lost.</b>` : `${esc(oneLine(n.detail))} <b>Nothing was lost.</b>`
    case 'plan': { const k = noCheckOf(v); return `${t?.summary ? `${esc(oneLine(t.summary, 160))} ` : ''}<b>${plural(v?.steps.length ?? 0, 'step')}</b>${v?.estimate ? `, about <b>${esc(money(v.estimate))}</b>` : ''}.${k ? ` <b>${plural(k, 'step')} without a check.</b>` : ''}` }
    case 'question': return `<b>${esc(oneLine(t?.ask?.text || n.title))}</b>`
    case 'permission': return esc(oneLine(n.title))
    default: return esc(needText(s, n))
  }
}
function noteHTML(ctx: Ctx, n: NeedItem, top: boolean, now: number): string {
  const s = ctx.store
  const t = n.taskId ? s.task(n.taskId) : undefined
  const v = n.taskId ? s.view(n.taskId) : undefined
  const k = n.kind
  const fk = (x: string): string => `data-fk="w-${esc(needId(n))}-${x}"`
  const main = `<button type="button" class="k-btn sm ${top ? 'pri' : 'ow'}" data-open ${fk('open')}>${esc(primaryLabel(ctx, n))}${top ? kbd('a') : ''}</button>`
  const acts: string[] = [main]
  const ask = k === 'permission' ? s.snap?.asks.find((a) => a.id === n.askId) : undefined
  if (ask) acts.push(`<button type="button" class="k-btn sm" data-do="ask" data-ans="allow" ${fk('allow')}>Allow once</button>`, `<button type="button" class="k-btn sm ghost" data-do="ask" data-ans="deny" ${fk('deny')}>Deny</button>`)
  if (k === 'conflict' && t?.conflictFiles.length) acts.push(`<button type="button" class="k-btn sm" data-open-task ${fk('task')}>Open task</button>`)
  if ((k === 'failure' || k === 'timeout') && n.cardId) acts.push(`<button type="button" class="k-btn sm" data-do="retry" ${fk('retry')}>Try again</button>`, `<button type="button" class="k-btn sm ghost" data-do="park" ${fk('park')}>Park</button>`)
  if (k === 'review' && v?.verdict && !v.verdict.open && !v.verdict.noCheck && !v.verdict.failed) acts.push(`<button type="button" class="k-btn sm" data-do="accept" ${fk('accept')}>${n.cardId ? 'Accept step' : 'Accept and merge'}</button>`)
  if (k === 'plan') {
    const steps = s.proposed(n.taskId)
    const ok = seenPlans.has(n.taskId)
    acts.push(`<button type="button" class="k-btn sm" data-do="approve" ${fk('approve')}${ok && steps.length ? '' : ' disabled'}${ok ? '' : ` aria-describedby="sx-apw-${esc(n.taskId)}"`}>Approve ${esc(plural(steps.length, 'step'))}</button>`)
    if (!ok) acts.push(`<span class="sx-tiny" id="sx-apw-${esc(n.taskId)}">Open the plan first</span>`)
  }
  if (k === 'question' && t?.ask?.options.length) acts.push(...t.ask.options.slice(0, 4).map((o, i) => `<button type="button" class="k-btn sm${i === t.ask!.pick ? ' pri' : ''}" data-do="answer" data-text="${esc(o)}" ${fk('a-' + esc(o).slice(0, 20))}>${esc(o)}</button>`))
  return `<article class="sx-note" data-kind="${k}" data-need="${esc(needId(n))}" aria-label="${esc(NEED_LABEL[k])}${n.taskId ? `, ${esc(n.taskId)}` : ''}">
    <div class="nh"><span class="ty">${needKindIcon(k, 14)}${esc(NEED_LABEL[k])}</span>${n.taskId ? `<span class="k-chip mono">${esc(n.taskId)}</span>` : ''}<span class="age">${esc(waiting(n.at, now))}</span></div>
    <h3>${esc(t?.title ?? oneLine(n.title))}</h3><p>${noteBody(ctx, n)}</p><div class="nact">${acts.join('')}</div></article>`
}
function wallHTML(ctx: Ctx, now: number): string {
  const snap = ctx.store.snap
  if (!snap) return skeleton('wall')
  const needs = snap.needs
  const oldest = needs.length ? Math.min(...needs.map((n) => n.at)) : 0
  const more = needs.length - WALL_NOTES
  const head = `<div class="wh"><h2>Needs you</h2><span class="k-chip need" aria-label="${needs.length} waiting">${needs.length}</span>${oldest ? `<span class="age">oldest ${esc(age(oldest, now))}</span>` : ''}${more > 0 ? `<button type="button" class="k-btn sm" data-wall data-fk="wall-more">+${more} more${kbd('w')}</button>` : ''}</div>`
  if (!needs.length) return `${head}<div class="sx-calm"><p><b>Nothing needs you.</b></p><p class="dim">When an agent needs a plan approved, a review or an answer, it lands here.</p></div>`
  return `${head}<div class="wl">${needs.slice(0, WALL_NOTES).map((n, i) => noteHTML(ctx, n, i === 0, now)).join('')}</div>`
}

/** Needs-you wall as a drawer (key w, the floor's wall button). Esc closes it and returns focus. One line per need; the button goes there. */
export function openWallDrawer(ctx: Ctx): void {
  const s = ctx.store
  const html = (): string => {
    const needs = s.snap?.needs ?? []
    if (!s.snap) return skeleton('wall')
    if (!needs.length) return '<div class="sx-calm"><p><b>Nothing needs you.</b></p></div>'
    return `<p class="sx-tiny dim sx-dsub">${plural(needs.length, 'thing')} waiting. Most blocking first, then oldest. You stay where you were.</p><div class="sx-dlist">${needs.map((n) => needLine(n, { title: needTitle(s, n) })).join('')}</div>`
  }
  let off = (): void => {}
  const ov = openOverlay({ title: 'Needs you', kind: 'drawer', width: 520, body: html(), onClose: () => off() })
  off = s.on((why) => { if (why === 'board') ov.body.innerHTML = html() })
  ov.body.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-open]')
    const n = b && needOf(ctx, b)
    if (n) { ov.close(); openNeed(ctx, n) }
  })
}

// ---- header, bar, list, board, composer ----
const headHTML = (ctx: Ctx): string => {
  const snap = ctx.store.snap!
  const running = Object.values(snap.views).filter((v) => v.group === 'running').length
  const l: LoopNumbers = snap.loop
  const loop = l.accepted >= 3 ? [l.sendBackRate !== null && `Send back rate ${Math.round(l.sendBackRate * 100)}%`, l.medianAcceptMs !== null && `Time to accept ${age(0, l.medianAcceptMs)}`, l.costPerAccepted !== null && `Cost per task ${money(l.costPerAccepted)}`].filter(Boolean) as string[] : []
  return `<h2 class="sx-hl">${esc(headline({ need: ctx.store.need(), running, spent: snap.spent }, money)).replace(/^(\d+)/, '<span class="n">$1</span>')}</h2>${loop.length ? `<p class="sx-loop dim" aria-label="How the loop is going">${loop.map(esc).join('<span class="sp"></span>')}</p>` : ''}`
}

function barHTML(ctx: Ctx, rows: Row[]): string {
  const sel = ctx.store.sel
  const chips: Chip[] = ['all', 'needs', ...STAGE_ORDER]
  const lbl = (c: Chip): string => (c === 'all' ? 'All' : c === 'needs' ? 'Needs you' : STAGE_LABEL[c])
  const on = sel.chip
  const rv = chips.map((c) => `<button type="button" role="radio" class="sx-fch${c === 'needs' ? ' w' : ''}" data-chip="${c}" data-fk="chip-${c}" aria-checked="${c === on}" tabindex="${c === on ? 0 : -1}">${c === 'needs' ? '<i class="sx-fl"></i>' : ''}${lbl(c)}<span class="n">${countOf(rows, c)}</span></button>`).join('')
  const board = sel.list === 'board'
  return `<div class="sx-chips" role="radiogroup" aria-label="Show tasks by stage">${rv}</div>
    <div class="sx-find"><input class="sx-field" type="text" data-keep data-fk="filter" value="${esc(sel.filter)}" placeholder="Filter" aria-label="Filter tasks" autocomplete="off" spellcheck="false">${sel.filter ? `<button type="button" class="k-btn sm ghost" data-clear aria-label="Clear the filter">${ic('x', 14)}</button>` : kbd('/')}</div>
    <div class="k-seg" role="radiogroup" aria-label="View"><button type="button" role="radio" data-view="list" data-fk="v-list" aria-checked="${!board}">${ic('rows', 14)}List${board ? kbd('b') : ''}</button><button type="button" role="radio" data-view="board" data-fk="v-board" aria-checked="${board}">${ic('board', 14)}Board${board ? '' : kbd('b')}</button></div>`
}

function rowHTML(ctx: Ctx, r: Row, tab: boolean, now: number): string {
  const { t, v } = r
  const snap = ctx.store.snap!
  const need = v.needs[0]
  const agent = v.group === 'shaping' ? 'brain' : v.group === 'review' && snap.reviewing.includes(t.id) ? 'reviewer' : agentOf(v.agent || 'builder')
  const st: AvState = need ? 'waiting' : v.running ? 'working' : 'idle'
  const doing = v.steps.find((x) => x.status === 'doing')
  const line = need ? `<span class="w"><i class="sx-fl"></i><em>${esc(NEED_LABEL[need.kind])}.</em> ${esc(needText(ctx.store, need))}</span>` : `<span>${esc(v.now || STAGE_SUB[v.group])}</span>`
  const time = need ? `<span class="w">${esc(waiting(v.since, now))}</span>` : doing ? timerHTML(doing.started, now) : esc(age(t.updated, now))
  const cost = v.cost > 0 || !v.estimate ? money(v.cost) : `~${money(v.estimate)}`
  const label = `${t.id} ${t.title}, ${STAGE_LABEL[v.stage]}${need ? `, needs you: ${NEED_LABEL[need.kind]}` : ''}`
  return `<div class="sx-tr${need ? ' need' : ''}" data-row="${esc(t.id)}" data-fk="row-${esc(t.id)}" role="button" tabindex="${tab ? 0 : -1}" aria-label="${esc(label)}">${face(agent, st, 24, false)}<span class="tt"><span class="t1"><span class="id mono">${esc(t.id)}</span><b>${esc(t.title)}</b></span>${line}</span><span class="c-st">${stageChip(v.stage)}</span><span class="c-dots">${v.steps.length ? stepDots(v.steps) : '<span class="dim">No steps yet</span>'}</span><span class="c-ck">${v.steps.length ? checkChip(v.check, v.checks) : ''}</span><span class="num">${esc(cost)}</span><span class="num tm">${time}</span></div>`
}
const dot = (g: Stage): string => `<span class="sx-gd" data-st="${g}" aria-hidden="true"></span>`

function listHTML(ctx: Ctx, rows: Row[], focus: string, now: number): string {
  const sel = ctx.store.sel
  if (!rows.length) return emptyFilter({ query: sel.filter, chip: sel.chip === 'all' ? '' : sel.chip === 'needs' ? 'Needs you' : STAGE_LABEL[sel.chip] })
  return STAGE_ORDER.map((g) => {
    const it = rows.filter((r) => r.v.group === g)
    if (!it.length) return ''
    const n = it.filter((r) => r.v.needs.length).length
    return `<section class="sx-grp" aria-label="${STAGE_LABEL[g]}, ${plural(it.length, 'task')}"><h3 class="sx-gh">${dot(g)}${STAGE_LABEL[g]}<span class="n">${it.length}</span>${n ? `<span class="gn">${n} need you</span>` : ''}</h3>${it.map((r) => rowHTML(ctx, r, r.t.id === focus, now)).join('')}</section>`
  }).join('')
}

function cardHTML(ctx: Ctx, r: Row, tab: boolean): string {
  const { t, v } = r
  const need = v.needs[0]
  const agent = v.group === 'shaping' ? 'brain' : v.group === 'review' && ctx.store.snap!.reviewing.includes(t.id) ? 'reviewer' : agentOf(v.agent || 'builder')
  const cost = v.cost > 0 || !v.estimate ? money(v.cost) : `~${money(v.estimate)}`
  return `<div class="sx-bc${need ? ' need' : ''}" data-row="${esc(t.id)}" data-fk="row-${esc(t.id)}" role="button" tabindex="${tab ? 0 : -1}" aria-label="${esc(`${t.id} ${t.title}${need ? `, needs you: ${NEED_LABEL[need.kind]}` : ''}`)}"><span class="t1"><span class="mono">${esc(t.id)}</span>${face(agent, need ? 'waiting' : v.running ? 'working' : 'idle', 20, false)}<span class="cost">${esc(cost)}</span></span><b>${esc(t.title)}</b><span class="t3">${v.steps.length ? stepDots(v.steps) + checkChip(v.check, v.checks) : '<span class="dim">No steps yet</span>'}</span>${need ? `<span class="t4"><i class="sx-fl"></i>${esc(NEED_LABEL[need.kind])}</span>` : ''}</div>`
}
function boardHTML(ctx: Ctx, rows: Row[], focus: string): string {
  const snap = ctx.store.snap!
  return `<div class="sx-board" role="group" aria-label="Board">${BOARD_ORDER.map((g) => {
    const it = rows.filter((r) => r.v.group === g)
    const n = it.filter((r) => r.v.needs.length).length
    const hint = g === 'running' ? `Up to ${snap.parallel} at a time.` : BOARD_HINT[g]
    return `<section class="sx-bcol" data-col="${g}" aria-label="${STAGE_LABEL[g]}, ${plural(it.length, 'task')}"><div class="bh">${dot(g)}<h3>${STAGE_LABEL[g]}</h3><span class="n">${it.length}</span>${n ? `<span class="gn">${n} need you</span>` : ''}</div>${hint ? `<span class="bhint">${esc(hint)}</span>` : ''}<div class="bcards">${it.map((r) => cardHTML(ctx, r, r.t.id === focus)).join('') || '<div class="empty">Nothing here</div>'}</div></section>`
  }).join('')}</div>`
}

function compHTML(mode: TaskMode): string {
  const cur = MODES.find((x) => x.m === mode)!
  return `<div class="sx-comp" role="group" aria-label="New task"><button type="button" class="sx-prompt" data-new>${ic('plus', 20)}<span class="ph2"><span class="ph">What do you want done?</span><span class="hint">${esc(cur.hint)}</span></span></button>
    <div class="k-seg" role="radiogroup" aria-label="How careful">${MODES.map((x) => `<button type="button" role="radio" data-mode="${x.m}" aria-checked="${x.m === mode}">${x.label}</button>`).join('')}</div>${kbd('n')}</div>`
}

// ---- the screen ----
export function mountTasks(ctx: Ctx): ScreenHandle {
  const s = ctx.store
  let mode: TaskMode = 'plan'
  let beat = 0
  ctx.el.innerHTML = `<div class="sx-tasks" data-mode="list">
    <div class="sx-th" data-r="head"></div>
    <div class="sx-cols">
      <section class="sx-wall" data-r="wall" aria-label="The wall, what needs you"></section>
      <section class="sx-lst" aria-label="All tasks"><div class="sx-lh" data-r="bar"></div><div class="sx-lbody" data-r="body"></div></section>
    </div>
    <p class="sx-hip" data-r="hip"></p>
    <div data-r="comp"></div></div>`
  const root = ctx.el.firstElementChild as HTMLElement
  const r = (k: string): HTMLElement => root.querySelector<HTMLElement>(`[data-r=${k}]`)!
  const [head, wall, bar, body, hip, comp] = ['head', 'wall', 'bar', 'body', 'hip', 'comp'].map(r)

  const paint = (): void => {
    const snap = s.snap
    if (!snap) { renderKeep(body, skeleton('rows')); return }
    const now = Date.now()
    const all = rowsOf(s)
    const rows = shown(all, s.sel)
    const board = s.sel.list === 'board'
    // the row that holds the tab stop: the one that had focus, else the first one on screen
    const order = board ? BOARD_ORDER.flatMap((g) => rows.filter((x) => x.v.group === g)) : STAGE_ORDER.flatMap((g) => rows.filter((x) => x.v.group === g))
    const focus = order.some((x) => x.t.id === s.sel.focus) ? s.sel.focus : order[0]?.t.id ?? ''
    root.dataset.mode = s.sel.list
    wall.hidden = board
    renderKeep(head, headHTML(ctx))
    if (!board) renderKeep(wall, wallHTML(ctx, now))
    renderKeep(bar, barHTML(ctx, all))
    renderKeep(body, board ? (rows.length ? boardHTML(ctx, rows, focus) : emptyFilter({ query: s.sel.filter, chip: s.sel.chip === 'all' ? '' : s.sel.chip === 'needs' ? 'Needs you' : STAGE_LABEL[s.sel.chip] })) : listHTML(ctx, rows, focus, now))
    const waits = Object.values(snap.views).filter((v) => v.group === 'review').length
    renderKeep(hip, waits >= 2 ? `${ic('warn', 14)}${waits} tasks wait for review. Finish those before starting more.` : '')
    hip.hidden = waits < 2
    renderKeep(comp, compHTML(mode))
  }

  const rowEls = (): HTMLElement[] => [...body.querySelectorAll<HTMLElement>('[data-row]')]
  const focusRow = (id?: string): boolean => {
    const els = rowEls()
    const el = els.find((x) => x.dataset.row === id) ?? els.find((x) => x.tabIndex === 0) ?? els[0]
    if (!el) return false
    el.focus()
    return true
  }
  // the board moves by column: j k inside one, h l to the same height in the next
  const moveBoard = (e: KeyboardEvent): boolean => {
    const cur = document.activeElement as HTMLElement | null
    const col = cur?.closest<HTMLElement>('.sx-bcol')
    if (!cur?.dataset.row || !col) return false
    const cols = [...body.querySelectorAll<HTMLElement>('.sx-bcol')].map((c) => [...c.querySelectorAll<HTMLElement>('[data-row]')])
    const ci = cols.findIndex((c) => c.includes(cur))
    const ri = cols[ci].indexOf(cur)
    const k = e.key
    let to: HTMLElement | undefined
    if (k === 'j' || k === 'ArrowDown') to = cols[ci][Math.min(cols[ci].length - 1, ri + 1)]
    else if (k === 'k' || k === 'ArrowUp') to = cols[ci][Math.max(0, ri - 1)]
    else if (k === 'Home') to = cols[ci][0]
    else if (k === 'End') to = cols[ci][cols[ci].length - 1]
    else if (k === 'l' || k === 'ArrowRight' || k === 'h' || k === 'ArrowLeft') {
      const step = k === 'l' || k === 'ArrowRight' ? 1 : -1
      for (let i = ci + step; i >= 0 && i < cols.length; i += step) if (cols[i].length) { to = cols[i][Math.min(ri, cols[i].length - 1)]; break }
    } else return false
    to?.focus()
    return true
  }

  // ---- events ----
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    const btn = t.closest<HTMLElement>('button')
    if (btn?.dataset.chip) { ctx.go({ chip: btn.dataset.chip as Chip }); return }
    if (btn?.dataset.view) { ctx.go({ list: btn.dataset.view as 'list' | 'board' }); return }
    if (btn?.dataset.mode) { mode = btn.dataset.mode as TaskMode; renderKeep(comp, compHTML(mode)); ctx.intake.open({ mode }); return }
    if (btn?.hasAttribute('data-wall')) { openWallDrawer(ctx); return }
    if (btn?.hasAttribute('data-clear')) { ctx.go({ filter: '' }); root.querySelector<HTMLInputElement>('[data-fk=filter]')?.focus(); return }
    if (btn?.hasAttribute('data-new') || t.closest('[data-new]')) { ctx.intake.open({ mode }); return }
    if (btn?.dataset.do || btn?.hasAttribute('data-open') || btn?.hasAttribute('data-open-task')) {
      const n = needOf(ctx, btn)
      if (!n) return
      if (btn.dataset.do) runDo(ctx, btn, n)
      else if (btn.hasAttribute('data-open-task')) openTask(ctx, n.taskId, n.cardId)
      else openNeed(ctx, n)
      return
    }
    const row = t.closest<HTMLElement>('[data-row]')
    if (row) openTask(ctx, row.dataset.row!)
  })
  root.addEventListener('input', (e) => { const i = e.target as HTMLInputElement; if (i.dataset.fk === 'filter') ctx.go({ filter: i.value }) })
  root.addEventListener('focusin', (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-row]')
    if (!row) return
    s.sel.focus = row.dataset.row! // no redraw: only the tab stop moves
    rowEls().forEach((x) => { x.tabIndex = x === row ? 0 : -1 })
  })
  root.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement
    if (t.dataset.fk === 'filter') {
      if (e.key === 'Enter' || e.key === 'ArrowDown') { if (focusRow()) e.preventDefault() }
      return
    }
    // one tab stop per chip group and per view toggle; arrows move and select
    const grp = t.closest<HTMLElement>('.sx-chips,.k-seg[aria-label=View]')
    if (grp && rove(e, grp, '[role=radio]', { horizontal: true })) { (document.activeElement as HTMLElement).click(); return }
    if ((e.key === 'Enter' || e.key === ' ') && t.dataset.row) { e.preventDefault(); openTask(ctx, t.dataset.row) }
  })

  paint()
  return {
    update(why) { if (why === 'board' || why === 'route') paint() },
    keys(e) {
      if (e.ctrlKey || e.altKey || e.metaKey) return false
      const k = e.key
      if (k === '/') { const i = root.querySelector<HTMLInputElement>('[data-fk=filter]'); i?.focus(); i?.select(); return true }
      if (k === 'b') { ctx.go({ list: s.sel.list === 'board' ? 'list' : 'board' }); return true }
      if (k === 'n') { ctx.intake.open({ mode }); return true }
      if (k === 'w') { openWallDrawer(ctx); return true }
      if (k === 'a') {
        const n = s.snap?.needs[0]
        if (n) openNeed(ctx, n)
        else ctx.say('Nothing needs you.')
        return true
      }
      if (['j', 'k', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'h', 'l', 'ArrowLeft', 'ArrowRight'].includes(k)) {
        const active = document.activeElement as HTMLElement | null
        if (!active?.dataset.row) { if (!root.contains(active) || active === root || active === document.body) return focusRow(s.sel.focus); return false }
        return s.sel.list === 'board' ? moveBoard(e) : rove(e, body, '[data-row]')
      }
      return false
    },
    focus() { if (!focusRow(s.sel.focus)) root.querySelector<HTMLElement>('[data-chip][tabindex="0"]')?.focus() },
    tick() { tickTimers(root); if (++beat % 30 === 0) paint() }, // the ages in words change once a minute
    destroy() { ctx.el.replaceChildren() },
  }
}
