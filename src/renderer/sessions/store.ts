// One place for everything the Sessions screens read: the board snapshot, the chat rows, the open threads, what is selected.
// One subscription to main per channel; screens subscribe here and redraw. Screens never call window.urus for the board themselves:
// they use store.act() so every answer is toasted and announced the same way.
import type { UrusApi } from '../../shared/api'
import type { BoardAct, BoardSnap, Card, Task } from '../../shared/board'
import type { AskDecision, ClaudeSettingsDto, SessionRow, SessionSnap } from '../../shared/claude'
import type { MoldDto } from '../../shared/molds'
import { emptyChat, stopOf } from '../../shared/chat'
import { chefDev } from '../../shared/ptbr'
import { buildDesks, type Desk, type TaskView } from '../../shared/sessions'
import { showToast } from '../kit'

const REPLAN = 'Tente de novo: leia o código e escreva o plano.'
export type Tab = 'tasks' | 'vitrine' | 'studio' | 'memory' | 'ask'
export const TABS: readonly Tab[] = ['tasks', 'vitrine', 'studio', 'memory', 'ask']
export const TAB_LABEL: Record<Tab, string> = { tasks: 'Escritório', vitrine: 'Vitrine', studio: 'Chef', memory: 'Memória', ask: 'Pergunte' }

export interface Selection {
  tab: Tab
  task: string | null // set: the Task view of that task is open (only with tab 'tasks')
  focus: string // task id of the row that had focus; the Tasks screen puts focus back there after Esc from a task
  step: string // card id the Task view should open on ('' = the current stage)
  agent: string | null // set with a task: the Mesa of that desk (brain, builder, reviewer) opens inside the Sala
  review: boolean // set with a task: the owner asked for the Review of a room that still has a problem ("Ver na Review")
}
// what changed: screens redraw only what they show
export type Why = 'board' | 'rows' | 'thread' | 'route' | 'molds' | 'settings'
export interface ActResult { ok: boolean; msg: string }
export interface SessionsHost { openFile(rel: string, line?: number): void }

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

export class SessionsStore {
  snap: BoardSnap | null = null
  rows: SessionRow[] = []
  molds: MoldDto[] = []
  settings: ClaudeSettingsDto | null = null
  threads = new Map<string, SessionSnap>() // the threads that were opened: brain threads of tasks and Ask chats
  sel: Selection = { tab: 'tasks', task: null, focus: '', step: '', agent: null, review: false }
  loaded = false // the first board answer is in
  failed: string | null = null // main could not give the board
  live: (msg: string) => void = () => {} // index.ts points this at the aria-live region
  private subs = new Set<(why: Why, id?: string) => void>()
  private started = false
  private opening = new Map<string, Promise<SessionSnap | null>>()
  private armed = new Set<string>() // stops of a limit that already have their retry timer

  constructor(readonly api: UrusApi, readonly slug: string, readonly host: SessionsHost) {}

  on(fn: (why: Why, id?: string) => void): () => void { this.subs.add(fn); return () => this.subs.delete(fn) }
  emit(why: Why, id?: string): void { for (const f of [...this.subs]) f(why, id); if (why === 'thread' || why === 'board') this.arm() }
  say(msg: string): void { this.live(msg) }

  // ---- loading ----
  // Subscribes once; calling it again only reloads (after Settings or when the tab is shown again).
  async start(): Promise<void> {
    if (!this.started) {
      this.started = true
      this.api.onBoardUpdate((s) => { this.snap = s; this.failed = null; this.loaded = true; this.emit('board') })
      this.api.onClaudeSessions((r) => { this.rows = r; this.emit('rows') })
      this.api.onClaudeUpdate((s) => {
        if (!this.threads.has(s.id)) return // only threads somebody opened are kept
        this.threads.set(s.id, s)
        this.emit('thread', s.id)
      })
    }
    await this.refresh()
  }

  async refresh(): Promise<void> {
    const [b, l, m, st] = await Promise.all([this.api.boardGet(this.slug), this.api.claudeList(this.slug), this.api.moldsList(this.slug), this.api.claudeSettingsGet().catch(() => null)])
    if (b.kind === 'ok') { this.snap = b.value; this.failed = null } else this.failed = b.message
    if (l.kind === 'ok') this.rows = l.value
    if (m.kind === 'ok') this.molds = m.value
    this.settings = st
    this.loaded = true
    for (const id of this.threads.keys()) void this.openThread(id, true)
    this.emit('board'); this.emit('rows'); this.emit('molds'); this.emit('settings')
  }

  // ---- selection ----
  select(patch: Partial<Selection>): void {
    const was = this.sel
    this.sel = { ...was, ...patch }
    if (patch.tab && patch.tab !== 'tasks') this.sel.task = null // only Tasks has a Task view
    if (patch.agent === undefined && (patch.task !== undefined || patch.tab)) this.sel.agent = null // a Mesa lives inside one Sala: leaving or changing it closes the desk
    if (patch.review === undefined && (patch.task !== undefined || patch.tab)) this.sel.review = false
    if (patch.step === undefined && (patch.task !== undefined || patch.tab)) this.sel.step = '' // the slice picked in one room is not the pick of the next
    if (patch.task !== undefined && patch.task !== null) { this.sel.tab = 'tasks'; this.sel.focus = patch.task }
    this.emit('route')
  }

  // ---- reading the snapshot ----
  task(id: string): Task | undefined { return this.snap?.tasks.find((t) => t.id === id) }
  view(id: string): TaskView | undefined { return this.snap?.views[id] }
  steps(taskId: string): Card[] { return this.snap?.cards.filter((c) => c.taskId === taskId && c.status !== 'inbox') ?? [] }
  proposed(taskId: string): Card[] { return this.snap?.cards.filter((c) => c.taskId === taskId && c.proposed && c.status === 'inbox') ?? [] }
  card(id: string): Card | undefined { return this.snap?.cards.find((c) => c.id === id) }
  /** rows of the Ask chats: not archived and not the brain thread of a task */
  askRows(): SessionRow[] {
    const own = new Set(this.snap?.tasks.map((t) => t.sessionId).filter(Boolean))
    return this.rows.filter((r) => !r.archived && !own.has(r.id))
  }
  /** the number on the Tasks tab and in the title: everything that waits for the owner */
  need(): number { return this.snap?.needs.length ?? 0 }
  /** one desk per agent for the floor, derived from the board and the chat rows */
  desks(): Desk[] {
    const s = this.snap
    if (!s) return []
    const byId = new Map(this.rows.map((r) => [r.id, r]))
    const brain = s.tasks.find((t) => t.state === 'shaping' && t.sessionId && byId.get(t.sessionId)?.badge === 'work')
    const own = new Set(s.tasks.map((t) => t.sessionId).filter(Boolean))
    const askWorking = this.rows.some((r) => !own.has(r.id) && r.badge === 'work')
    return buildDesks(s, s.needs, { parallel: s.parallel, brainWorking: brain?.id ?? '', reviewing: s.reviewing, askWorking })
  }

  // ---- doing things ----
  /** Run a board act. Always toasts the answer (errors too) and announces it; the result says whether it worked. */
  async act(a: BoardAct, o: { quiet?: boolean; undo?: () => void } = {}): Promise<ActResult> {
    let r: ActResult
    try {
      const x = await this.api.boardAct(this.slug, a)
      r = x.kind === 'ok' ? { ok: true, msg: x.value } : { ok: false, msg: chefDev(x.message) }
    } catch (e) { r = { ok: false, msg: chefDev(errText(e)) } }
    if (!o.quiet || !r.ok) showToast({ text: r.msg, undo: o.undo, undoText: 'Desfazer', ms: r.ok ? undefined : 7000 })
    this.say(r.msg)
    return r
  }

  /** Load a thread (brain thread of a task, an Ask chat) and keep it fresh through onClaudeUpdate. */
  openThread(id: string, force = false): Promise<SessionSnap | null> {
    const have = this.threads.get(id)
    if (have && !force) return Promise.resolve(have)
    let p = this.opening.get(id)
    if (!p) {
      p = this.api.claudeOpen(this.slug, id).then((r) => {
        if (r.kind !== 'ok') { this.say(r.message); return null }
        this.threads.set(id, r.value)
        this.emit('thread', id)
        return r.value
      }, () => null).finally(() => this.opening.delete(id))
      this.opening.set(id, p)
    }
    return p
  }
  async send(id: string, text: string): Promise<ActResult> {
    const r = await this.api.claudeSend(this.slug, id, text)
    if (r.kind !== 'ok') this.say(r.message)
    return r.kind === 'ok' ? { ok: true, msg: '' } : { ok: false, msg: chefDev(r.message) }
  }
  /** The brain of a room that stopped without a plan tries again. */
  retryPlan(taskId: string): Promise<ActResult> {
    const sid = this.task(taskId)?.sessionId
    if (sid && this.threads.get(sid)?.state.running) return Promise.resolve({ ok: true, msg: "" }) // already planning: a second press must not queue a second REPLAN
    return sid ? this.send(sid, REPLAN) : Promise.resolve({ ok: false, msg: 'Essa sala não tem chef.' })
  }
  private limited(): { name: string; until: number } | null {
    for (const s of this.threads.values()) { const x = stopOf(s.state); if (x?.why === 'limit' && x.resetsAt > Date.now()) return { name: s.state.limit, until: x.resetsAt } }
    return null
  }
  /** when a limit that stopped a brain lifts (ms), 0 when none is in force */
  limitUntil(): number { return this.limited()?.until ?? 0 }
  limitName(): string { return this.limited()?.name || 'do plano' }
  // A room whose brain hit a limit with a known return time tries again once, a minute after it.
  // shortcut: only while this window is open and the thread is loaded; otherwise the owner has "Tentar de novo".
  // Every open window of the project arms its own timer, so two windows send REPLAN twice; the second lands while the first runs. Dedupe in main if it bites.
  private arm(): void {
    for (const t of this.snap?.tasks ?? []) {
      const th = t.sessionId ? this.threads.get(t.sessionId) : undefined
      const x = th && t.state === 'shaping' && !t.ask ? stopOf(th.state) : null
      if (x?.why !== 'limit' || !x.resetsAt) continue
      const key = `${t.sessionId}@${x.resetsAt}`
      const wait = Math.max(0, x.resetsAt + 60_000 - Date.now())
      if (this.armed.has(key) || wait > 7 * 86_400_000) continue
      this.armed.add(key)
      setTimeout(() => {
        const still = this.task(t.id)?.state === 'shaping' && stopOf(this.threads.get(t.sessionId)?.state ?? emptyChat())?.resetsAt === x.resetsAt
        if (still) void this.retryPlan(t.id)
      }, wait)
    }
  }
  async stopThread(id: string): Promise<void> { await this.api.claudeStop(this.slug, id) }
  /** a permission ask of a thread or a card's worker */
  async answer(askId: string, d: AskDecision, note?: string): Promise<boolean> {
    const r = await this.api.claudeAnswer(this.slug, askId, d, note)
    if (r.kind !== 'ok' || !r.value) { this.say('Esse pedido não está mais esperando.'); return false }
    return true
  }
  async newAskChat(): Promise<string | null> {
    const r = await this.api.claudeNew(this.slug)
    if (r.kind !== 'ok') { this.say(r.message); return null }
    const l = await this.api.claudeList(this.slug)
    if (l.kind === 'ok') { this.rows = l.value; this.emit('rows') }
    await this.openThread(r.value)
    return r.value
  }
  /** The new task id from the text a 'task' act answers with ("T-5 created."), or null. */
  static taskIdOf(msg: string): string | null { return /^(T-\d+)\b/.exec(msg)?.[1] ?? null }
}
