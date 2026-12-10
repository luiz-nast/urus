import { randomUUID } from 'node:crypto'
import type { McpSdkServerConfigWithInstance, Options, PermissionMode, PermissionResult, SDKMessage, SDKSessionInfo, SDKUserMessage, SessionMessage } from '@anthropic-ai/claude-agent-sdk'
import { askDetail, emptyChat, reduce, stopOf, type ChatEvent, type ChatState } from '../../shared/chat'
import { askPt } from '../../shared/ptbr'
import { EFFORTS, MODELS, PERM_MODES, type AskDecision, type Badge, type Effort, type Model, type PermMode, type SessionRow, type SessionSnap } from '../../shared/claude'
import { AskRegistry } from './asks'
import { SessionMetaStore, type SessionMeta } from './meta'
import { settingSourcesFor } from './trust'

export interface QueryLike extends AsyncIterable<SDKMessage> {
  interrupt(): Promise<unknown>
  close(): void
  setPermissionMode(m: PermissionMode): Promise<unknown>
  setModel(m?: string): Promise<void>
  accountInfo?(): Promise<{ subscriptionType?: string }>
}
export type QueryFn = (p: { prompt: AsyncIterable<SDKUserMessage>; options: Options }) => QueryLike
export interface SdkFns {
  listSessions(o: { dir: string; includeWorktrees: boolean }): Promise<SDKSessionInfo[]>
  renameSession(id: string, title: string, o: { dir: string }): Promise<void>
  archiveSession(id: string, o: { dir: string }): Promise<void>
  getSessionMessages(id: string, o: { dir: string }): Promise<SessionMessage[]>
}
export interface ManagerDeps {
  ready?(): Promise<void> // loads the SDK before the first query
  query: QueryFn
  sdk: SdkFns
  dirOf(slug: string): string
  trusted(slug: string): boolean // false: only the user's own settings load, not the repo's .claude
  env(): NodeJS.ProcessEnv
  exe?: string // pathToClaudeCodeExecutable (the unpacked claude.exe when packaged)
  windowOpen(slug: string): boolean
  push(slug: string, channel: 'claude-update' | 'claude-sessions', payload: unknown): void
  budget(slug: string): number
  maxLive?: number
  // the kanban: the urus_board server is attached to the brain thread of a task only (server returns undefined for any other chat)
  onCost?: (slug: string) => void // a chat's cost grew (the project total changes)
  board?: { server(slug: string, sessionId: string): McpSdkServerConfigWithInstance | undefined; allowed: string[]; disallowed(slug: string): string[]; prompt: string }
  workers?(): number // live worker processes of the card runners; they count against the same cap
  idleMs?: number
  throttleMs?: number
}

// Streaming input: the chat keeps one process open and each message is pushed in.
export class InputQueue implements AsyncIterable<SDKUserMessage> {
  private q: SDKUserMessage[] = []
  private waiters: ((r: IteratorResult<SDKUserMessage>) => void)[] = []
  private done = false
  push(m: SDKUserMessage): void {
    const w = this.waiters.shift()
    if (w) w({ value: m, done: false }); else this.q.push(m)
  }
  close(): void { this.done = true; for (const w of this.waiters.splice(0)) w({ value: undefined, done: true }) }
  [Symbol.asyncIterator](): AsyncIterator<SDKUserMessage> {
    return { next: () => (this.q.length ? Promise.resolve({ value: this.q.shift()!, done: false }) : this.done ? Promise.resolve({ value: undefined, done: true }) : new Promise((r) => this.waiters.push(r))) }
  }
}

interface Live { key: string; slug: string; id: string; q: QueryLike; input: InputQueue; ac: AbortController; lastUsed: number; closing: boolean; cost: number; brain?: boolean; idle?: NodeJS.Timeout; stderr: string }
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

export class SessionManager {
  readonly asks = new AskRegistry()
  private states = new Map<string, ChatState>()
  private live = new Map<string, Live>()
  private metas = new Map<string, SessionMetaStore>()
  private timers = new Map<string, NodeJS.Timeout>()
  private maxLive: number

  constructor(private d: ManagerDeps) {
    this.maxLive = d.maxLive ?? 4
    this.asks.on('change', (slug: string) => this.pushList(slug))
  }

  private store(slug: string): SessionMetaStore { let s = this.metas.get(slug); if (!s) this.metas.set(slug, (s = new SessionMetaStore(this.d.dirOf(slug)))); return s }
  private meta(slug: string, id: string): SessionMeta { return this.store(slug).get(id) ?? { created: Date.now(), started: false, mode: 'plan', model: 'opus', effort: 'high' } }
  // the card runner asks too: an idle chat process gives its slot up, as it does for a new chat
  hasSlot(): boolean { if (this.liveCount() >= this.maxLive) this.evictIdle(); return this.liveCount() < this.maxLive }
  private evictIdle(): boolean {
    // the least recently used session that is neither replying nor waiting for an answer
    const idle = [...this.live.values()].filter((x) => !this.states.get(x.key)?.running && this.asks.count(x.slug, x.id) === 0).sort((a, b) => a.lastUsed - b.lastUsed)[0]
    if (idle) this.closeLive(idle)
    return !!idle
  }
  liveCount(): number { return this.live.size + (this.d.workers?.() ?? 0) }

  // ---- list, create, open ----
  async list(slug: string): Promise<SessionRow[]> {
    const dir = this.d.dirOf(slug)
    const metas = this.store(slug).all()
    let infos: SDKSessionInfo[] = []
    try { infos = await this.d.sdk.listSessions({ dir, includeWorktrees: false }) } catch { /* no transcripts yet */ }
    const rows = new Map<string, SessionRow>()
    for (const i of infos) {
      const m = metas[i.sessionId]
      rows.set(i.sessionId, { id: i.sessionId, title: m?.title ?? i.customTitle ?? i.summary, modified: Math.max(i.lastModified, m?.active ?? 0), badge: this.badge(slug, i.sessionId), archived: m?.archived ?? i.archived ?? false })
    }
    for (const [id, m] of Object.entries(metas)) if (!rows.has(id)) rows.set(id, { id, title: m.title ?? 'New chat', modified: Math.max(m.created, m.active ?? 0), badge: this.badge(slug, id), archived: m.archived ?? false })
    return [...rows.values()].sort((a, b) => b.modified - a.modified)
  }

  create(slug: string, pick: { mode?: PermMode; model?: Model; effort?: Effort } = {}): string {
    const id = randomUUID()
    this.store(slug).put(id, { created: Date.now(), started: false, mode: pick.mode ?? 'plan', model: pick.model ?? 'opus', effort: pick.effort ?? 'high' })
    this.states.set(`${slug}/${id}`, emptyChat())
    this.pushList(slug)
    return id
  }

  async snap(slug: string, id: string): Promise<SessionSnap> {
    await this.hydrate(slug, id)
    return this.build(slug, id)
  }

  private build(slug: string, id: string): SessionSnap {
    const m = this.meta(slug, id)
    return { id, title: m.title ?? 'New chat', badge: this.badge(slug, id), started: m.started, mode: m.mode, model: m.model, effort: m.effort, cap: this.d.budget(slug), state: this.states.get(`${slug}/${id}`) ?? emptyChat() }
  }

  /** the pt-BR line of a brain thread that stopped without a plan, null while it works or was never read */
  // the brain is mid-turn: a plan it is still writing must not be offered for approval yet
  replying(slug: string, id: string): boolean { return !!this.states.get(`${slug}/${id}`)?.running }

  stopText(slug: string, id: string): string | null {
    // shortcut: after a restart the thread is read from disk only when someone opens it, so a stopped room shows as working until then; upgrade by hydrating shaping brains at board load
    const s = this.states.get(`${slug}/${id}`)
    return (s && stopOf(s)?.text) || null
  }

  private badge(slug: string, id: string): Badge {
    if (this.asks.count(slug, id) > 0) return 'need'
    return this.states.get(`${slug}/${id}`)?.running ? 'work' : 'idle'
  }

  // An old session shows its history, rebuilt from the transcript through the same reducer.
  private async hydrate(slug: string, id: string): Promise<void> {
    const key = `${slug}/${id}`
    if (this.states.has(key)) return
    let st: ChatState = { ...emptyChat(), cwd: this.d.dirOf(slug) }
    if (this.meta(slug, id).started) {
      let msgs: SessionMessage[] = []
      try { msgs = await this.d.sdk.getSessionMessages(id, { dir: this.d.dirOf(slug) }) } catch { /* unreadable transcript: start empty */ }
      for (const m of msgs) {
        if (m.parent_tool_use_id) continue
        const body = m.message as { content?: unknown } | undefined
        if (m.type === 'assistant') st = reduce(st, { t: 'sdk', m: { type: 'assistant', message: m.message, parent_tool_use_id: null } as unknown as SDKMessage })
        else if (m.type === 'user') {
          const c = body?.content
          if (typeof c === 'string') { if (!c.startsWith('<')) st = reduce(st, { t: 'user', text: c }) }
          else if (Array.isArray(c) && c.some((b: { type?: string }) => b.type === 'tool_result')) st = reduce(st, { t: 'sdk', m: { type: 'user', message: m.message, parent_tool_use_id: null } as unknown as SDKMessage })
          else if (Array.isArray(c)) { const t = c.filter((b: { type?: string }) => b.type === 'text').map((b: { text?: string }) => b.text ?? '').join('\n'); if (t && !t.startsWith('<')) st = reduce(st, { t: 'user', text: t }) }
        }
      }
      st = { ...st, running: false }
    }
    if (!this.states.has(key)) { this.states.set(key, st); this.d.onCost?.(slug) }
  }

  // ---- sending ----
  // interrupt: the answer to a task question may come while the brain finishes its turn; stop that turn first, it was told to wait anyway
  async send(slug: string, id: string, text: string, o: { interrupt?: boolean } = {}): Promise<void> {
    const t = text.trim()
    if (!t || t.length > 200_000) throw new Error('Write a message first')
    await this.d.ready?.()
    await this.hydrate(slug, id)
    const key = `${slug}/${id}`
    if (o.interrupt && this.states.get(key)?.running) {
      await this.stop(slug, id)
      for (let i = 0; i < 100 && this.states.get(key)?.running; i++) await new Promise((r) => setTimeout(r, 50))
    }
    if (this.states.get(key)?.running) throw new Error('Claude is still replying. Wait, or press Stop.')
    const l = this.ensureLive(slug, id)
    const m = this.meta(slug, id)
    this.store(slug).put(id, { archived: false, active: Date.now(), ...(m.title ? {} : { title: t.replace(/\s+/g, ' ').slice(0, 60) }) })
    this.apply(key, { t: 'user', text: t })
    clearTimeout(l.idle)
    l.input.push({ type: 'user', message: { role: 'user', content: t }, parent_tool_use_id: null })
    this.pushList(slug)
  }

  private ensureLive(slug: string, id: string): Live {
    const key = `${slug}/${id}`
    const have = this.live.get(key)
    if (have) { have.lastUsed = Date.now(); return have }
    if (this.liveCount() >= this.maxLive) {
      if (!this.evictIdle() || this.liveCount() >= this.maxLive) throw new Error(`${this.maxLive} sessions are already working. Wait for one to finish, or stop it.`)
    }
    const m = this.meta(slug, id)
    const input = new InputQueue()
    const ac = new AbortController()
    const l: Live = { key, slug, id, q: undefined as unknown as QueryLike, input, ac, lastUsed: Date.now(), closing: false, cost: 0, stderr: '' }
    const board = this.d.board
    const server = board?.server(slug, id)
    l.brain = !!server
    const options: Options = {
      cwd: this.d.dirOf(slug),
      model: m.model,
      effort: m.effort,
      permissionMode: m.mode,
      settingSources: settingSourcesFor(this.d.trusted(slug)),
      maxBudgetUsd: this.d.budget(slug),
      includePartialMessages: true,
      env: this.d.env(),
      abortController: ac,
      stderr: (s) => { l.stderr = (l.stderr + s).slice(-1500) },
      canUseTool: (tool, inp, o) => this.canUse(slug, id, tool, inp, o),
      ...(server && board ? {
        mcpServers: { urus_board: server },
        allowedTools: board.allowed,
        disallowedTools: board.disallowed(slug),
        systemPrompt: { type: 'preset' as const, preset: 'claude_code' as const, append: board.prompt },
      } : {}),
      ...(m.started ? { resume: id } : { sessionId: id }),
      ...(this.d.exe ? { pathToClaudeCodeExecutable: this.d.exe } : {}),
    }
    l.q = this.d.query({ prompt: input, options })
    this.live.set(key, l)
    void this.pump(l)
    return l
  }

  private async pump(l: Live): Promise<void> {
    try {
      for await (const m of l.q) {
        this.apply(l.key, { t: 'sdk', m })
        if (m.type === 'system' && m.subtype === 'init') {
          if (!this.meta(l.slug, l.id).started) this.store(l.slug).put(l.id, { started: true }) // only now does a transcript exist to resume
          void l.q.accountInfo?.().then((a) => { if (a.subscriptionType) this.apply(l.key, { t: 'account', account: a.subscriptionType }) }, () => {})
        }
        if (m.type === 'result') { l.lastUsed = Date.now(); this.armIdle(l); this.addCost(l, Number(m.total_cost_usd) || 0) }
      }
    } catch (e) {
      if (!l.closing) this.apply(l.key, { t: 'notice', level: 'error', text: `O Claude parou: ${errText(e)}${l.stderr.trim() ? '\n' + l.stderr.trim().split('\n').slice(-3).join('\n') : ''}` })
    } finally {
      if (this.live.get(l.key) === l) this.live.delete(l.key)
      clearTimeout(l.idle)
      this.asks.denyWhere((a) => a.slug === l.slug && a.sessionId === l.id, 'The session ended.')
      const st = this.states.get(l.key)
      if (st?.running) this.apply(l.key, { t: 'running', on: false })
      this.pushList(l.slug)
    }
  }

  // total_cost_usd is cumulative inside one process, so only the part above what this process already reported is new
  // shortcut: a resumed process that restarts its total at 0 is counted right; one that carries the old total over would count it twice, check when the SDK says
  private addCost(l: Live, total: number): void {
    const d = total - l.cost
    if (d <= 0) return
    l.cost = total
    try { this.store(l.slug).put(l.id, { cost: (this.meta(l.slug, l.id).cost ?? 0) + d, active: Date.now() }) } catch { /* the meta file is damaged: the chat goes on, only its cost is not kept */ }
    this.d.onCost?.(l.slug)
  }

  // dollars the chats of a project used since `from` (ms), Ask and the brain threads of tasks alike
  spentSince(slug: string, from: number): number {
    return Object.values(this.store(slug).all()).filter((m) => (m.active ?? m.created) >= from).reduce((s, m) => s + (m.cost ?? 0), 0)
  }

  private armIdle(l: Live): void {
    clearTimeout(l.idle)
    l.idle = setTimeout(() => { if (this.asks.count(l.slug, l.id) === 0 && !this.states.get(l.key)?.running) this.closeLive(l) }, this.d.idleMs ?? 15 * 60_000)
    l.idle.unref?.()
  }

  private closeLive(l: Live): void {
    l.closing = true
    l.input.close()
    try { l.q.close() } catch { /* already gone */ }
    if (this.live.get(l.key) === l) this.live.delete(l.key)
  }

  // ---- controls ----
  async stop(slug: string, id: string): Promise<void> {
    const l = this.live.get(`${slug}/${id}`)
    if (!l) return
    this.apply(l.key, { t: 'stopping' })
    await l.q.interrupt()
  }

  async setMode(slug: string, id: string, mode: unknown): Promise<void> {
    if (!PERM_MODES.includes(mode as PermMode)) throw new Error('That permission mode is not available')
    this.store(slug).put(id, { mode: mode as PermMode })
    const l = this.live.get(`${slug}/${id}`)
    if (l) await l.q.setPermissionMode(mode as PermissionMode)
    this.apply(`${slug}/${id}`, { t: 'mode', mode: mode as string })
  }

  // The model can change at any time; effort is fixed once the session has started.
  async setModel(slug: string, id: string, model: unknown, effort: unknown): Promise<void> {
    const m = this.meta(slug, id)
    if (MODELS.includes(model as Model)) {
      this.store(slug).put(id, { model: model as Model })
      await this.live.get(`${slug}/${id}`)?.q.setModel(model as string)
    }
    if (EFFORTS.includes(effort as Effort) && !m.started) this.store(slug).put(id, { effort: effort as Effort })
    this.push(slug, id)
  }

  async rename(slug: string, id: string, title: unknown): Promise<void> {
    const t = typeof title === 'string' ? title.trim().slice(0, 80) : ''
    if (!t) throw new Error('A title cannot be empty')
    this.store(slug).put(id, { title: t })
    if (this.meta(slug, id).started) { try { await this.d.sdk.renameSession(id, t, { dir: this.d.dirOf(slug) }) } catch { /* the title is kept by Urus anyway */ } }
    this.pushList(slug)
  }

  async archive(slug: string, id: string, on: boolean): Promise<void> {
    this.store(slug).put(id, { archived: on })
    if (on && this.meta(slug, id).started) { try { await this.d.sdk.archiveSession(id, { dir: this.d.dirOf(slug) }) } catch { /* the mark is kept by Urus anyway */ } }
    this.pushList(slug)
  }

  answer(slug: string, askId: string, decision: AskDecision, message?: string): boolean {
    return this.asks.answer(slug, askId, decision, message)
  }

  // The project window closed: nobody can answer, so every open ask is denied with a reason.
  windowClosed(slug: string): void {
    this.asks.denyWhere((a) => a.slug === slug, 'The project window was closed. Ask again from an open window.')
  }

  // The project is going away: its Claude processes must end, they keep its folder open.
  closeProject(slug: string): void { for (const l of [...this.live.values()]) if (l.slug === slug) this.closeLive(l) }

  closeAll(): void { for (const l of [...this.live.values()]) this.closeLive(l) }

  // ---- permission asks ----
  private async canUse(slug: string, id: string, tool: string, input: Record<string, unknown>, o: { signal: AbortSignal; suggestions?: import('@anthropic-ai/claude-agent-sdk').PermissionUpdate[]; title?: string }) {
    if (tool === 'AskUserQuestion') return { behavior: 'deny' as const, message: 'Urus cannot show multiple-choice questions yet. Ask the question in plain text instead.' }
    // the brain's plan is its card_create calls; a plan-mode exit would only wait on the owner forever
    if (tool === 'ExitPlanMode' && this.live.get(`${slug}/${id}`)?.brain) return { behavior: 'deny' as const, message: 'Your plan is the cards you created. Do not call ExitPlanMode. Stop and wait.' }
    // allowedTools is not applied in plan mode, so the board tools are answered here
    if (this.d.board?.allowed.includes(tool)) return { behavior: 'allow' as const, updatedInput: input }
    if (!this.d.windowOpen(slug)) return { behavior: 'deny' as const, message: 'The project window is closed, so nobody can approve this. Ask again when it is open.' }
    const title = askPt(o.title ?? '', tool) // the SDK writes it in English; the owner reads it translated once, here
    const { id: askId, result } = this.asks.add({ slug, sessionId: id, tool, title, detail: askDetail(tool, input), suggestions: o.suggestions, input })
    const key = `${slug}/${id}`
    this.apply(key, { t: 'ask', id: askId, tool, title, detail: askDetail(tool, input) })
    o.signal.addEventListener('abort', () => this.asks.denyWhere((a) => a.id === askId, 'Cancelled.'), { once: true })
    const r = await result
    this.apply(key, { t: 'askDone', id: askId, status: r.behavior === 'deny' ? 'denied' : r.updatedPermissions ? 'always' : 'allowed' })
    return r
  }

  // A permission ask of a card's worker: it waits in the same registry (home strip, Kanban queue) but belongs to the card, not to a chat.
  workerAsk(slug: string, cardId: string, tool: string, input: Record<string, unknown>, o: { signal: AbortSignal; suggestions?: import('@anthropic-ai/claude-agent-sdk').PermissionUpdate[]; title?: string }): Promise<PermissionResult> {
    if (!this.d.windowOpen(slug)) return Promise.resolve({ behavior: 'deny', message: 'The project window is closed, so nobody can approve this. Ask again when it is open.' })
    const { id: askId, result } = this.asks.add({ slug, sessionId: `card:${cardId}`, cardId, tool, title: askPt(o.title ?? '', tool), detail: askDetail(tool, input), suggestions: o.suggestions, input })
    o.signal.addEventListener('abort', () => this.asks.denyWhere((a) => a.id === askId, 'Cancelled.'), { once: true })
    return result
  }

  // ---- state and pushes ----
  private apply(key: string, e: ChatEvent): void {
    const [slug, id] = [key.slice(0, key.indexOf('/')), key.slice(key.indexOf('/') + 1)]
    const was = this.badge(slug, id)
    this.states.set(key, reduce(this.states.get(key) ?? emptyChat(), e))
    this.push(slug, id)
    if (was !== this.badge(slug, id)) { this.pushList(slug); if (was === 'work' || this.badge(slug, id) === 'work') this.d.onCost?.(slug) } // a thread that stopped can be a room that needs the owner
  }

  private push(slug: string, id: string): void {
    const ms = this.d.throttleMs ?? 50
    const key = `${slug}/${id}`
    if (ms === 0) { this.d.push(slug, 'claude-update', this.build(slug, id)); return }
    if (this.timers.has(key)) return
    const t = setTimeout(() => { this.timers.delete(key); this.d.push(slug, 'claude-update', this.build(slug, id)) }, ms)
    t.unref?.()
    this.timers.set(key, t)
  }

  private pushList(slug: string): void {
    void this.list(slug).then((rows) => this.d.push(slug, 'claude-sessions', rows), () => {})
  }
}
