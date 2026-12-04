import type { UrusApi } from '../shared/api'
import { evidenceBadge, needsCount, STATUS_LABEL, type AskDto, type BoardSnap, type Card, type Status } from '../shared/board'
import type { AskDecision } from '../shared/claude'
import { esc } from '../shared/markdown'
import { MOLD_MODELS, MOLD_TOOLS, validMoldName, writeMold, type MoldDto } from '../shared/molds'
import { icon } from './icons'
import { spineColor } from './projects'

// Presence strip, Agents (studio floor + molds), Kanban wall, card drawer and the live objects in the chat.
// Layout and markup are copied from docs/design/projects/team-c, with the grafts of team-a and team-b listed in the plan.
export type Sub = 'chat' | 'agents' | 'kanban'
export interface BoardHost {
  say(msg: string): void
  goto(sub: Sub): void
  answer(askId: string, d: AskDecision, note?: string): Promise<boolean>
  brain(): { state: 'working' | 'need' | 'idle'; now: string }
  changed(): void // the snapshot changed: the header and the chat tail redraw
  focusChat(): void
}

export const usd = (n: number) => '$' + (n < 1 ? n.toFixed(4) : n.toFixed(2))
const mmss = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }
const hhmm = (at: number) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const nameOf = (c: Card) => c.agent || 'worker'
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const av = (name: string, size: 'sm' | '' | 'lg' | 'xl', st: 'live' | 'wait' | '' = '') => `<span class="av w ${size} ${st}" style="--c:${spineColor(name)}" aria-hidden="true">${esc((name[0] ?? '?').toUpperCase())}</span>`
const ST_ICON: Record<Status, string> = { inbox: 'plus', ready: 'play', doing: 'spark', needs: 'bell', review: 'check', done: 'check', blocked: 'alert', failed: 'alert' }
const bdg = (s: Status, label?: string) => `<span class="bd st-${s}">${icon(ST_ICON[s], 14)}${esc(label ?? STATUS_LABEL[s])}</span>`
const KEYK = '<kbd style="color:inherit;background:transparent;border-color:currentColor">'

function evBadge(c: Card): string {
  const e = evidenceBadge(c)
  return e === 'tests' ? `<span class="bd st-done">${icon('check', 14)}Tests passed</span>`
    : e === 'fail' ? `<span class="bd st-failed">${icon('x', 14)}Tests failed</span>`
    : e === 'proof' ? `<span class="bd st-done">${icon('check', 14)}Proof attached</span>`
    : `<span class="bd st-idle">${icon('x', 14)}No proof yet</span>`
}

export class BoardUI {
  snap: BoardSnap | null = null
  molds: MoldDto[] = []
  private drawer: string | null = null
  private sendBackFor: string | null = null
  private sbText = ''
  private planEdit = false
  private planOff = new Set<string>()
  private parkedOpen = false
  private toastTimer: ReturnType<typeof setTimeout> | undefined
  private ticker: ReturnType<typeof setInterval> | undefined
  private back: HTMLElement | null = null

  constructor(private root: HTMLElement, private api: UrusApi, private slug: string, private h: BoardHost) {
    root.addEventListener('click', (e) => this.onClick(e))
    root.addEventListener('change', (e) => {
      const t = e.target as HTMLInputElement
      if (t.dataset.b === 'plantoggle') { if (t.checked) this.planOff.delete(t.dataset.id!); else this.planOff.add(t.dataset.id!); this.renderAll() }
    })
    root.addEventListener('input', (e) => { const t = e.target as HTMLElement; if (t.id === 'sbtext') this.sbText = (t as HTMLTextAreaElement).value })
    this.ticker = setInterval(() => this.tick(), 1000)
    api.onBoardUpdate((s) => this.update(s))
  }

  async load(): Promise<void> {
    const [b, m] = await Promise.all([this.api.boardGet(this.slug), this.api.moldsList(this.slug)])
    if (b.kind === 'ok') this.snap = b.value
    if (m.kind === 'ok') this.molds = m.value
    this.renderAll()
    this.h.changed()
  }

  update(s: BoardSnap): void {
    const was = this.snap
    this.snap = s
    if (was) {
      for (const c of s.cards) {
        const o = was.cards.find((x) => x.id === c.id)
        if (o && o.status !== c.status && c.status === 'review') this.h.say(`${c.title} is ready for your review.`)
        if (o && o.status !== c.status && c.status === 'failed') this.h.say(`${c.title} failed: ${c.reason}`)
      }
      for (const a of s.asks) if (!was.asks.some((x) => x.id === a.id)) this.h.say(`${a.cardId ? 'Card ' + a.cardId + ' needs' : 'Claude asks'} permission: ${a.title}.`)
      if (s.molds.length > was.molds.length) { this.h.say('The brain proposes a new agent. See Agents.'); void this.loadMolds() }
    }
    this.renderAll()
    this.h.changed()
  }

  async loadMolds(): Promise<void> {
    const m = await this.api.moldsList(this.slug)
    if (m.kind === 'ok') { this.molds = m.value; this.renderAll() }
  }

  dispose(): void { clearInterval(this.ticker) }

  // ---- numbers the header and the window use ----
  get cards(): Card[] { return this.snap?.cards ?? [] }
  get working(): number { return this.cards.filter((c) => c.status === 'doing').length }
  get review(): number { return this.cards.filter((c) => c.status === 'review').length }
  get needs(): number { return this.snap ? needsCount({ cards: this.snap.cards, molds: this.snap.molds }, this.snap.asks) : 0 }
  get pendingAsk(): AskDto | undefined { return this.snap?.asks.find((a) => a.cardId) }
  private get plan(): Card[] { return this.cards.filter((c) => c.proposed && c.status === 'inbox') }

  renderAll(): void {
    this.renderStudio()
    this.renderAgents()
    this.renderKanban()
    this.renderDrawer()
  }

  private tick(): void {
    const now = Date.now()
    this.root.querySelectorAll<HTMLElement>('[data-since]').forEach((el) => { el.textContent = mmss(now - Number(el.dataset.since)) })
  }

  private toast(msg: string): void {
    this.h.say(msg)
    const host = this.root.querySelector<HTMLElement>('#ss-toast')!
    host.textContent = msg
    host.hidden = false
    clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => { host.hidden = true }, 5000)
  }

  // ---- presence: "At their desks" on every sub-tab ----
  renderStudio(): void {
    const el = this.root.querySelector<HTMLElement>('#ss-studio')!
    const brain = this.h.brain()
    const lamps: string[] = []
    const lamp = (name: string, role: string, now: string, st: 'live' | 'wait' | '') =>
      `<button class="lamp ${st === 'wait' ? 'wait' : ''}" type="button" data-b="goto" data-sub="agents" title="${esc(name)}, ${esc(role)}">${av(name, '', st)}<span class="tx"><span class="nm">${esc(name)}</span><span class="ac ell">${esc(now)}</span></span></button>`
    if (brain.state !== 'idle') lamps.push(lamp('brain', 'orchestrator', brain.state === 'need' ? 'Waiting for you' : brain.now || 'Working', brain.state === 'need' ? 'wait' : 'live'))
    for (const c of this.cards.filter((x) => x.status === 'doing' || x.status === 'needs')) lamps.push(lamp(nameOf(c), c.id, c.status === 'needs' ? 'Waiting for you' : c.now || 'Working', c.status === 'needs' ? 'wait' : 'live'))
    const n = this.needs
    el.innerHTML = `<span class="dim" style="font-size:var(--t-sm);font-weight:600;padding-right:4px">At their desks</span>${lamps.join('') || '<span class="mut3" style="font-size:var(--t-sm)">Nobody is working. Ask the brain for a plan in the chat.</span>'}<span class="grow"></span>${n ? `<button class="btn sm pri" type="button" data-b="gonext">${icon('bell', 14)}${n} need${n === 1 ? 's' : ''} you ${KEYK}N</kbd></button>` : ''}`
  }

  // ---- chat: the plan, live agents and worker asks as objects in the conversation ----
  chatTail(): { id: string; html: string }[] {
    const out: { id: string; html: string }[] = []
    if (!this.snap) return out
    if (this.plan.length) out.push({ id: 'b-plan', html: `<div class="obj-wrap">${this.planHTML()}</div>` })
    for (const c of this.cards.filter((x) => x.status === 'doing' || x.status === 'needs')) {
      out.push({ id: `b-agent-${c.id}`, html: `<div class="obj live" role="group" aria-label="${esc(nameOf(c))} is working on ${esc(c.title)}"><div class="oh">${av(nameOf(c), 'sm', c.status === 'needs' ? 'wait' : 'live')}<span class="ot">${esc(nameOf(c))}</span><span class="mut3">on ${c.id}: ${esc(cut(c.title, 50))}</span><span class="grow"></span>${c.started ? `<span class="mono mut" data-since="${c.started}">${mmss(Date.now() - c.started)}</span>` : ''}<span class="mono mut">${usd(c.costUsd)}</span></div><div class="ob mut">${esc(c.status === 'needs' ? 'Waiting for you' : c.now || 'Working')}</div><div class="oa"><button class="btn sm" type="button" data-b="card" data-id="${c.id}">Peek</button><button class="btn sm ghost danger" type="button" data-b="stop" data-id="${c.id}">Stop</button></div></div>` })
    }
    for (const a of this.snap.asks.filter((x) => x.cardId)) out.push({ id: `b-ask-${a.id}`, html: this.askHTML(a, true) })
    return out
  }

  private askHTML(a: AskDto, inline: boolean): string {
    const card = a.cardId ? this.cards.find((c) => c.id === a.cardId) : undefined
    const who = card ? `${esc(nameOf(card))} on ${card.id}` : 'Claude'
    const detail = a.detail ? `<code class="scmd">${esc(cut(a.detail, 600))}</code>` : ''
    return `<div class="obj need${inline ? '' : ' q'}" role="group" aria-label="Permission request from ${who}"><div class="oh">${icon('alert', 18)}${card ? av(nameOf(card), 'sm', 'wait') : ''}<span class="ot">${who} wants to use ${esc(a.tool)}</span></div><div class="ob mut">${esc(a.title)}</div>${detail}<div class="oa"><button class="btn sm pri" type="button" data-b="ans" data-ask="${esc(a.id)}" data-d="allow">Allow once${inline ? '<kbd>y</kbd>' : ''}</button><button class="btn sm" type="button" data-b="ans" data-ask="${esc(a.id)}" data-d="always">Always for this project${inline ? '<kbd>a</kbd>' : ''}</button><button class="btn sm ghost danger" type="button" data-b="ans" data-ask="${esc(a.id)}" data-d="deny">Deny${inline ? '<kbd>n</kbd>' : ''}</button></div></div>`
  }

  private planHTML(): string {
    const items = this.plan
    const on = items.filter((c) => !this.planOff.has(c.id))
    const cap = this.snap?.cardCap ?? 2
    return `<div class="ask" role="group" aria-label="Plan to approve"><h3>${icon('spark', 18)}Plan: ${items.length} card${items.length === 1 ? '' : 's'}. At most ${usd(cap * on.length)} (budget ${usd(cap)} per card)</h3>
      <ol>${items.map((c, i) => `<li>${this.planEdit ? `<input type="checkbox" data-b="plantoggle" data-id="${c.id}" ${this.planOff.has(c.id) ? '' : 'checked'} aria-label="Keep ${esc(c.title)}">` : `<span class="n">${i + 1}</span>`}<span style="flex:1;${this.planOff.has(c.id) ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(c.title)}</span><span class="hint">${esc(c.agent || 'worker')}</span></li>`).join('')}</ol>
      <div class="row"><button class="btn pri" type="button" data-b="approve" ${on.length ? '' : 'disabled'}>${icon('check', 14)}Approve ${on.length} card${on.length === 1 ? '' : 's'} ${KEYK}p</kbd></button><button class="btn" type="button" data-b="planedit">${icon('pencil', 14)}${this.planEdit ? 'Done editing' : 'Edit'}</button><button class="btn ghost" type="button" data-b="discard">Discard plan</button><span class="hint">Nothing is written until you approve.</span></div></div>`
  }

  // ---- Agents: the studio floor, proposals, roles ----
  private renderAgents(): void {
    const el = this.root.querySelector<HTMLElement>('#ss-agents')!
    if (el.hidden && el.dataset.drawn === '1') return // painted when the tab opens
    const brain = this.h.brain()
    const desks: string[] = []
    const desk = (name: string, role: string, st: 'working' | 'needs' | 'idle', now: string, meta: string) =>
      `<article class="desk ${st === 'working' ? 'working' : ''} ${st === 'needs' ? 'needs' : ''}" style="--c:${spineColor(name)}"><div class="top">${av(name, 'lg', st === 'working' ? 'live' : st === 'needs' ? 'wait' : '')}<div style="min-width:0"><div class="nm">${esc(name)}</div><div class="hint">${role}</div></div><span class="grow"></span>${bdg(st === 'needs' ? 'needs' : st === 'working' ? 'doing' : 'inbox', st === 'needs' ? 'Needs you' : st === 'working' ? 'Working' : 'Idle')}</div><div class="act">${esc(now)}</div><div class="meta">${meta}</div></article>`
    if (brain.state !== 'idle') desks.push(desk('brain', 'orchestrator <span class="model opus">Opus</span>', brain.state === 'need' ? 'needs' : 'working', brain.state === 'need' ? 'Waiting for you' : brain.now || 'Working', '<span class="hint">No card. Plans and answers.</span>'))
    for (const c of this.cards.filter((x) => x.status === 'doing' || x.status === 'needs')) {
      const m = (c.model || this.molds.find((x) => x.name === c.agent)?.model || 'inherit')
      desks.push(desk(nameOf(c), `worker${c.agent ? '' : ' (no mold)'} <span class="model ${esc(m)}">${esc(m)}</span>`, c.status === 'needs' ? 'needs' : 'working', c.status === 'needs' ? c.now : c.now || 'Working',
        `<button class="btn sm" type="button" data-b="card" data-id="${c.id}">${c.id}</button>${c.started ? `<span class="mut">${icon('chev', 14)} <span class="mono" data-since="${c.started}">${mmss(Date.now() - c.started)}</span></span>` : ''}<span class="mono">${usd(c.costUsd)}</span>`))
    }
    desks.push(`<article class="desk free"><div class="top"><span class="av" style="--c:var(--text-3);opacity:.5;width:44px;height:44px" aria-hidden="true">+</span><div><div class="nm">Room for more</div><div class="hint">v1 runs one writer per card. Parallel writers come with worktrees.</div></div></div></article>`)
    const working = this.working + (brain.state === 'working' ? 1 : 0)
    const props = (this.snap?.molds ?? []).map((m) => `<div class="mold prop"><span class="av w" style="--c:var(--rose)" aria-hidden="true">${icon('spark', 16)}</span><div style="min-width:0"><div class="ah"><span class="nm">${esc(m.name)}</span><span class="bd st-needs">${icon('bell', 14)}The brain proposes a new agent</span><span class="mdl">${esc(m.model)}</span></div><div class="mut" style="font-size:var(--t-sm)">${esc(m.description)}</div><div class="tl">${m.tools.map((t) => `<span>${esc(t)}</span>`).join('')}</div></div><div style="display:flex;gap:8px"><button class="btn pri sm" type="button" data-b="propok" data-name="${esc(m.name)}">Approve</button><button class="btn sm danger" type="button" data-b="propno" data-name="${esc(m.name)}">Reject</button></div></div>`).join('')
    el.innerHTML = `<section><div class="ah"><h2>The studio floor</h2><span class="hint">${working} working now.</span></div><div class="desks" style="margin-top:12px">${desks.join('')}</div></section>
      ${props ? `<section><div class="molds">${props}</div></section>` : ''}
      <section><div class="ah"><h2>Agents you can pull</h2><span class="hint">Templates saved as files in <code>.claude/agents</code>. The brain may use the ones that are switched on.</span><span class="grow"></span><button class="btn sm" type="button" data-b="newmold">${icon('plus', 14)}New agent</button></div>
        <div class="molds" style="margin-top:10px">${this.molds.map((m, i) => `<div class="mold"><span class="av w sm" style="--c:${spineColor(m.name)}" aria-hidden="true">${esc(m.name[0].toUpperCase())}</span><div style="min-width:0"><div class="nm">${esc(m.name)} ${m.scope === 'user' ? '<span class="hint">from your account</span>' : ''}</div><div class="mut ell" style="font-size:var(--t-sm)" title="${esc(m.description)}">${esc(m.description)}</div></div><span class="model ${esc(m.model)}">${esc(m.model)}</span><div class="tl">${(m.tools.length ? m.tools : ['all tools']).map((t) => `<span>${esc(t)}</span>`).join('')}</div><label style="display:flex;gap:8px;align-items:center;font-size:var(--t-sm);color:var(--text-2)" title="When off, the brain will not pull this agent by itself"><button class="tsw" type="button" role="switch" aria-checked="${m.on}" data-b="moldon" data-i="${i}" aria-label="Brain may use ${esc(m.name)}"></button>Brain may use</label><button class="ib" type="button" data-b="moldedit" data-i="${i}" aria-label="${m.scope === 'user' ? 'Copy ' + esc(m.name) + ' into this project and edit' : 'Edit ' + esc(m.name)}" title="${m.scope === 'user' ? 'Copy into this project and edit' : 'Edit'}">${icon('pencil', 16)}</button></div>`).join('') || `<div class="calm-row">No agents yet. Create one, or ask the brain to propose one in the chat.</div>`}</div></section>`
    el.dataset.drawn = '1'
  }

  // ---- Kanban: Needs-you queue, the wall, parked ----
  private colHTML(k: Status, label: string, tip: string, extra = ''): string {
    const cs = this.cards.filter((c) => c.status === k && !(k === 'inbox' && c.proposed))
    const empty = k === 'needs' ? 'Nothing waits for you.' : k === 'inbox' ? 'Ideas land here.' : k === 'done' ? 'Accepted work lands here.' : 'Empty'
    return `<section class="col ${k === 'needs' ? 'need' : ''}" aria-label="${label}"><div class="ch" title="${esc(tip)}">${icon(ST_ICON[k], 14)}<h3>${label}</h3><span class="c">${cs.length}</span>${extra}</div><div class="cl">${cs.map((c) => this.kc(c)).join('') || `<div class="em">${empty}</div>`}</div></section>`
  }

  private kc(c: Card): string {
    const worker = c.status === 'doing' || c.status === 'needs' || c.status === 'review'
    return `<button class="kc ${c.status === 'needs' ? 'need' : ''}" type="button" data-b="card" data-id="${c.id}" aria-label="${c.id} ${esc(c.title)}, ${STATUS_LABEL[c.status]}"><span class="kt"><span class="mono">${c.id}</span><span>${c.createdBy === 'orchestrator' ? 'from the brain' : 'by you'}</span></span><span class="kn">${esc(c.title)}</span>
      ${c.status === 'needs' ? `<span class="ask1">${icon('bell', 14)}${esc(cut(c.now, 80))}</span>` : ''}
      ${worker ? `<span class="kw">${av(nameOf(c), 'sm', c.status === 'doing' ? 'live' : c.status === 'needs' ? 'wait' : '')}<span><b style="color:var(--text)">${esc(nameOf(c))}</b><br>${esc(c.status === 'review' ? 'Finished, proof attached' : cut(c.now || 'Working', 90))}</span></span>` : ''}
      ${c.status === 'inbox' || c.status === 'ready' ? `<span class="hint">${c.agent ? 'Agent: ' + esc(c.agent) : 'Any worker'}${c.now && c.status === 'ready' ? ' · ' + esc(c.now) : ''}</span>` : ''}
      ${c.status === 'failed' || c.status === 'blocked' ? `<span class="hint">${esc(cut(c.reason, 110))}</span>` : ''}
      <span class="kf">${c.status === 'review' || c.status === 'done' || c.status === 'failed' ? evBadge(c) : ''}${c.costUsd > 0 ? `<span class="mono" style="margin-left:auto">${usd(c.costUsd)}</span>` : ''}</span></button>`
  }

  private queueHTML(): string {
    const s = this.snap!
    const parts: string[] = []
    if (s.corrupt) parts.push(`<div class="ask" role="alert"><h3>${icon('alert', 18)}The board file is damaged</h3><p class="mut" style="font-size:var(--t-sm)">${esc(s.corrupt)}. Urus will not write over it. Fix or move <code>.urus/board.json</code>, then reopen this window.</p></div>`)
    if (this.plan.length) parts.push(this.planHTML())
    for (const a of s.asks) parts.push(this.askHTML(a, false))
    for (const c of this.cards.filter((x) => x.status === 'needs' && !s.asks.some((a) => a.cardId === x.id))) parts.push(`<div class="ask"><h3>${icon('bell', 18)}${esc(c.title)}</h3><p class="mut">${esc(c.now)}</p><div class="row"><button class="btn sm" type="button" data-b="card" data-id="${c.id}">Open ${c.id}</button></div></div>`)
    if (s.molds.length) parts.push(`<div class="ask"><h3>${icon('spark', 18)}${s.molds.length} proposed agent${s.molds.length === 1 ? '' : 's'}</h3><div class="row"><button class="btn sm" type="button" data-b="goto" data-sub="agents">Review on Agents</button></div></div>`)
    const n = this.needs
    return parts.length
      ? `<section class="queue" aria-label="Needs you"><h3 class="qh">${icon('bell', 16)}Needs you <span class="bd st-needs">${n}</span></h3><div class="qgrid">${parts.join('')}</div></section>`
      : `<section class="queue calm-q" aria-label="Needs you"><span class="mut3">${icon('check', 14)} Nothing waits for you.</span></section>`
  }

  private renderKanban(): void {
    const el = this.root.querySelector<HTMLElement>('#ss-kanban')!
    if (!this.snap || (el.hidden && el.dataset.drawn === '1')) return
    const s = this.snap
    const ready = this.cards.filter((c) => c.status === 'ready').length
    const run = ready && !s.running ? `<button class="btn sm" type="button" data-b="run" title="Run the Ready cards, one at a time">${icon('play', 14)}Run</button>` : ''
    const parked = this.cards.filter((c) => c.status === 'blocked' || c.status === 'failed')
    const had = el.querySelector('details.parked') as HTMLDetailsElement | null
    if (had) this.parkedOpen = had.open
    const focus = document.activeElement
    const scrolls = [...el.querySelectorAll<HTMLElement>('.cl')].map((c) => c.scrollTop)
    el.innerHTML = `${this.queueHTML()}<div class="board">${this.colHTML('inbox', 'Inbox', 'Ideas that are not planned yet')}${this.colHTML('ready', 'Ready', 'Approved, waiting for a worker', run)}${this.colHTML('doing', 'Doing', 'A worker is on it')}${this.colHTML('needs', 'Needs you', 'A permission or a question waits for you')}${this.colHTML('review', 'Review', 'Finished, with proof. Accept it or send it back.')}${this.colHTML('done', 'Done', 'Accepted by you')}</div>
      <details class="parked" ${this.parkedOpen ? 'open' : ''}><summary><b>Parked</b>${parked.length ? `<span class="bd st-failed">${parked.length}</span>` : '<span class="bd st-done">All clear</span>'}<span class="hint">Blocked or failed cards, with the reason</span></summary><div class="pk">${parked.map((c) => `<div style="width:280px">${this.kc(c)}</div>`).join('') || '<span class="hint">Nothing is blocked or failed.</span>'}</div></details>`
    el.querySelectorAll<HTMLElement>('.cl').forEach((c, i) => { c.scrollTop = scrolls[i] ?? 0 })
    if (focus instanceof HTMLElement && focus.dataset.b === 'card' && focus.dataset.id) el.querySelector<HTMLElement>(`[data-b=card][data-id="${focus.dataset.id}"]`)?.focus()
    el.dataset.drawn = '1'
  }

  // ---- the card drawer ----
  openCard(id: string | null): void {
    this.drawer = id
    this.sendBackFor = null
    this.sbText = ''
    if (id) this.back = document.activeElement as HTMLElement
    this.root.querySelector('#ss-drawer')!.innerHTML = '' // a fresh card starts at the top
    this.renderDrawer()
    if (id) this.root.querySelector<HTMLElement>('.cdr .db')?.focus()
    else if (this.back?.isConnected) this.back.focus()
  }

  private renderDrawer(): void {
    const host = this.root.querySelector<HTMLElement>('#ss-drawer')!
    const c = this.drawer ? this.cards.find((x) => x.id === this.drawer) : undefined
    if (!c) { host.innerHTML = ''; if (this.drawer) this.drawer = null; return }
    const ta = host.querySelector<HTMLTextAreaElement>('#sbtext')
    const had = ta && document.activeElement === ta
    const ae = document.activeElement as HTMLElement | null
    const fb = !had && ae && host.contains(ae) ? { b: ae.dataset.b, id: ae.dataset.id, db: ae.classList.contains('db') } : null
    const top = host.querySelector<HTMLElement>('.db')?.scrollTop ?? 0
    const ask = this.snap?.asks.find((a) => a.cardId === c.id)
    const sb = this.sendBackFor === c.id
    const acc = c.acceptance.length ? c.acceptance : ['The goal above is met']
    const files = c.diff ? `<div class="dsec"><h3>Change in short</h3><pre class="diff">${c.diff.split('\n').map((l) => `<div class="${/\+/.test(l) && /\|/.test(l) ? 'p' : ''}">${esc(l)}</div>`).join('')}</pre></div>` : ''
    host.innerHTML = `<div class="cdr" role="dialog" aria-label="Card ${c.id}"><div class="dh"><div class="ah"><span class="mono mut3">${c.id}</span>${bdg(c.status)}${c.status === 'review' || c.status === 'done' ? evBadge(c) : ''}<span class="grow"></span><button class="ib" type="button" data-b="dclose" aria-label="Close card">${icon('x', 16)}</button></div><h2 style="font-size:var(--t-xl)">${esc(c.title)}</h2><div class="ah">${av(nameOf(c), 'sm')}<span>${esc(nameOf(c))}${c.model ? ` <span class="model ${esc(c.model)}">${esc(c.model)}</span>` : ''}</span><span class="grow"></span><span class="mono mut">${usd(c.costUsd)}</span></div></div>
      <div class="db" tabindex="0">
        ${ask ? this.askHTML(ask, false) : ''}
        ${c.status === 'failed' || c.status === 'blocked' ? `<div class="note"><b>${c.status === 'failed' ? 'It stopped' : 'It is blocked'}</b><span>${esc(c.reason)}</span></div>` : ''}
        <div class="dsec"><h3>Goal</h3><p>${esc(c.goal)}</p></div>
        <div class="dsec"><h3>Done when</h3><ul class="acc">${acc.map((t) => `<li><span class="bx"></span><span>${esc(t)}</span></li>`).join('')}</ul></div>
        ${c.summary ? `<div class="dsec"><h3>What the agent says</h3><p style="white-space:pre-wrap">${esc(c.summary)}</p></div>` : ''}
        ${c.evidence.length ? `<div class="dsec"><h3>Evidence</h3><div class="ev">${c.evidence.map((e) => `<div class="evi ${e.ok ? '' : 'bad'}"><code>${esc(e.command)}</code><pre>${esc(e.output || '(no output)')}</pre></div>`).join('')}</div></div>` : ''}
        ${c.notes.length ? `<div class="dsec"><h3>Notes</h3>${c.notes.map((n) => `<div class="note"><span>${esc(n)}</span></div>`).join('')}</div>` : ''}
        ${c.files.length ? `<div class="dsec"><h3>Files touched</h3><ul class="files">${c.files.map((f) => `<li><span style="flex:1">${esc(f)}</span></li>`).join('')}</ul></div>` : ''}
        ${files}
        <div class="dsec"><h3>What happened</h3><ul class="tlist">${c.history.map((t) => `<li><span class="t">${hhmm(t.at)}</span><span><b>${esc(STATUS_LABEL[t.status])}</b> ${esc(t.note)}</span></li>`).join('')}</ul></div>
        ${sb ? `<div class="dsec"><label class="f">What should change?<textarea class="in" id="sbtext" placeholder="Tell the agent in plain words"></textarea></label></div>` : ''}</div>
      <div class="df">${c.status === 'review' ? (sb ? `<button class="btn pri" type="button" data-b="sbok" data-id="${c.id}">Send back</button><button class="btn" type="button" data-b="sbno">Cancel</button>` : `<button class="btn pri" type="button" data-b="accept" data-id="${c.id}">${icon('check', 14)}Accept</button><button class="btn" type="button" data-b="sendback" data-id="${c.id}">Send back</button>`)
        : c.status === 'failed' || c.status === 'blocked' ? `<button class="btn pri" type="button" data-b="retry" data-id="${c.id}">Retry</button>`
        : c.status === 'doing' || c.status === 'needs' ? `<button class="btn danger" type="button" data-b="stop" data-id="${c.id}">${icon('stop', 14)}Stop</button>`
        : c.status === 'inbox' ? '<span class="hint">Approve the plan in the chat to make this Ready.</span>' : '<span class="hint">Press Esc to close</span>'}<span class="grow"></span><span class="hint">Budget ${usd(this.snap?.cardCap ?? 2)} per run</span></div></div>`
    const nt = host.querySelector<HTMLTextAreaElement>('#sbtext')
    if (nt) { nt.value = this.sbText; if (had || this.sbJustOpened) { nt.focus(); nt.setSelectionRange(nt.value.length, nt.value.length) } }
    this.sbJustOpened = false
    // same card redrawn: keep the scroll position and the focused control
    if (top) host.querySelector<HTMLElement>('.db')!.scrollTop = top
    if (fb) (fb.db ? host.querySelector<HTMLElement>('.db') : [...host.querySelectorAll<HTMLElement>('[data-b]')].find((x) => x.dataset.b === fb.b && x.dataset.id === fb.id))?.focus()
  }
  private sbJustOpened = false

  // ---- keys the sessions view hands over ----
  closeDrawer(): boolean { if (!this.drawer) return false; this.openCard(null); return true }

  gonext(): void {
    const a = this.snap?.asks[0]
    const c = this.cards.find((x) => x.status === 'needs')
    if (this.plan.length || a || c || this.snap?.molds.length) {
      this.h.goto('kanban')
      this.root.querySelector<HTMLElement>('#ss-kanban .queue button:not([disabled])')?.focus()
    } else this.toast('Nothing needs you right now.')
  }
  approvePlan(): boolean { if (!this.plan.length) return false; void this.act({ a: 'approve', ids: this.plan.filter((c) => !this.planOff.has(c.id)).map((c) => c.id) }); return true }

  private async act(a: Parameters<UrusApi['boardAct']>[1]): Promise<boolean> {
    const r = await this.api.boardAct(this.slug, a)
    if (r.kind === 'ok') {
      this.toast(r.value)
      if (a.a === 'approve') { this.planEdit = false; this.planOff.clear() }
      return true
    }
    this.toast(r.message)
    return false
  }

  private onClick(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-b]')
    if (!el || el instanceof HTMLInputElement) return
    const id = el.dataset.id ?? ''
    switch (el.dataset.b) {
      case 'goto': this.h.goto(el.dataset.sub as Sub); break
      case 'gonext': this.gonext(); break
      case 'card': this.openCard(id); break
      case 'dclose': this.openCard(null); break
      case 'approve': this.approvePlan(); break
      case 'planedit': this.planEdit = !this.planEdit; this.renderAll(); break
      case 'discard': void this.act({ a: 'discard' }); break
      case 'ans': void this.h.answer(el.dataset.ask!, el.dataset.d as AskDecision).then((ok) => { if (ok) this.toast(el.dataset.d === 'deny' ? 'Denied. The agent looks for another way.' : 'Allowed. The agent is back to work.') }); break
      case 'accept': void this.act({ a: 'accept', id }).then((ok) => { if (ok) this.openCard(null) }); break
      case 'sendback': this.sendBackFor = id; this.sbJustOpened = true; this.renderDrawer(); break
      case 'sbno': this.sendBackFor = null; this.renderDrawer(); break
      case 'sbok': { const note = this.sbText.trim(); if (!note) { this.toast('Tell the agent what to change first.'); break } void this.act({ a: 'sendback', id, note }).then((ok) => { if (ok) { this.sbText = ''; this.sendBackFor = null; this.openCard(null) } }); break }
      case 'retry': void this.act({ a: 'retry', id }); break
      case 'stop': void this.act({ a: 'stop', id }); break
      case 'run': void this.act({ a: 'run' }); break
      case 'moldon': { const m = this.molds[Number(el.dataset.i)]; if (m) void this.api.moldToggle(this.slug, m.name, !m.on).then((r) => { if (r.kind === 'ok') { m.on = !m.on; this.renderAgents(); this.toast(`The brain ${m.on ? 'may' : 'may not'} use ${m.name}.`) } else this.toast(r.message) }); break }
      case 'newmold': this.moldForm(null); break
      case 'moldedit': { const m = this.molds[Number(el.dataset.i)]; if (m) this.moldForm(m); break }
      case 'propok': case 'propno': void this.api.moldProposal(this.slug, el.dataset.name!, el.dataset.b === 'propok' ? 'approve' : 'reject').then((r) => { this.toast(r.kind === 'ok' ? r.value : r.message); void this.loadMolds() }); break
    }
  }

  // ---- the agent form, with a live preview of the file ----
  private moldForm(m: MoldDto | null): void {
    const from = document.activeElement as HTMLElement | null
    const copy = m?.scope === 'user'
    const t = m ?? { name: '', description: '', model: 'sonnet', tools: ['Read', 'Grep', 'Glob'], prompt: 'Work only on the card you were given.\nAsk before anything risky.', extra: [] as string[] }
    const scrim = document.createElement('div')
    scrim.className = 'hm-scrim'
    scrim.innerHTML = `<form class="hm-modal wide" role="dialog" aria-modal="true" aria-label="${m ? (copy ? 'Copy agent into this project' : 'Edit agent') : 'New agent'}">
      <h2>${m ? (copy ? 'Copy into this project' : 'Edit agent') : 'New agent'}</h2>
      <div class="mf"><div style="display:flex;flex-direction:column;gap:12px">
        <label class="hm-f">Name<input class="pin" name="name" value="${esc(t.name)}" placeholder="ux-reviewer" autocomplete="off" spellcheck="false" ${m && !copy ? 'readonly' : ''}></label>
        <label class="hm-f">When should the brain use it?<input class="pin" name="description" value="${esc(t.description)}" placeholder="Checks the screen for confusing wording" maxlength="300"></label>
        <fieldset class="mf-set"><legend class="hm-f">Model</legend><div class="mf-chips">${MOLD_MODELS.map((x) => `<label class="mf-chip"><input type="radio" name="model" value="${x}" ${t.model === x ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></fieldset>
        <fieldset class="mf-set"><legend class="hm-f">Tools it may use</legend><div class="mf-chips">${MOLD_TOOLS.map((x) => `<label class="mf-chip"><input type="checkbox" name="tool" value="${x}" ${t.tools.includes(x) ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div><span class="hint2">An agent with only read tools cannot change your files, even by accident.</span></fieldset>
        <label class="hm-f">Instructions<textarea class="pin" name="prompt" rows="5" style="font-family:var(--font-mono);font-size:var(--t-sm)">${esc(t.prompt)}</textarea></label></div>
        <div class="hm-f">Saved as <code id="mf-path"></code><pre class="md" id="mf-prev"></pre></div></div>
      <p class="hm-err" role="alert"></p>
      <div class="hm-acts"><span class="pgrow"></span><button class="pbtn" type="button" data-close>Cancel</button><button class="pbtn pri" type="submit">${icon('check', 16)}${m && !copy ? 'Save agent' : 'Create agent'}</button></div></form>`
    const form = scrim.querySelector('form')!
    const read = () => {
      const f = new FormData(form)
      return { name: String(f.get('name') ?? '').trim(), description: String(f.get('description') ?? '').trim(), model: String(f.get('model') ?? 'sonnet'), tools: f.getAll('tool').map(String), prompt: String(f.get('prompt') ?? '') }
    }
    const preview = () => {
      const v = read()
      scrim.querySelector('#mf-path')!.textContent = `.claude/agents/${validMoldName(v.name) ? v.name : 'name'}.md`
      scrim.querySelector('#mf-prev')!.textContent = writeMold({ ...v, name: v.name || 'name', description: v.description || 'When the brain should use this agent', extra: [] })
    }
    const close = () => { scrim.remove(); document.removeEventListener('keydown', keys, true); if (from?.isConnected) from.focus() }
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return }
      if (e.key !== 'Tab') return
      const f = [...scrim.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]):not([readonly]),textarea')]
      if (!f.length) return
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
    }
    document.addEventListener('keydown', keys, true)
    scrim.addEventListener('mousedown', (e) => { if (e.target === scrim) close() })
    scrim.querySelector('[data-close]')!.addEventListener('click', close)
    form.addEventListener('input', preview)
    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      const r = await this.api.moldSave(this.slug, read(), !m || copy)
      if (r.kind === 'error') { scrim.querySelector('.hm-err')!.textContent = r.message; return }
      close()
      this.toast(`${r.value} is saved in .claude/agents.`)
      void this.loadMolds()
    })
    document.body.append(scrim)
    preview()
    scrim.querySelector<HTMLElement>(m && !copy ? 'input[name=description]' : 'input[name=name]')?.focus()
  }
}
