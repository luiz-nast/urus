// The sequential runner: one worker query() per Ready card, one runner per project. Urus owns the card transitions.
import { randomUUID } from 'node:crypto'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import type { HookCallback, Options, PermissionResult, PermissionUpdate, SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { applyEvent, BoardError, messageEvents, moveCard, newTrack, nextCard, resultEvents, type BoardEvent, type Card } from '../../shared/board'
import { MODELS } from '../../shared/claude'
import { InputQueue, type QueryFn, type QueryLike } from '../claude/manager'
import type { BoardService } from './service'

export interface RunnerDeps {
  slug: string
  dir: string
  svc: BoardService
  query: QueryFn
  base(): Partial<Options> // env, exe, settingSources...
  ask(cardId: string, tool: string, input: Record<string, unknown>, o: { signal: AbortSignal; suggestions?: PermissionUpdate[]; title?: string }): Promise<PermissionResult>
  budget(): number
  moldNames(): string[]
  diffStat(files: string[]): Promise<string>
  session: { get(cardId: string): string | undefined; set(cardId: string, id: string): void }
  canStart(): boolean // the app-wide cap of live Claude processes
  onWorkers?(n: number): void
  retryMs?: number
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

export class ProjectRunner {
  private looping = false
  private run: { id: string; q: QueryLike | null; ac: AbortController; stopped: boolean } | null = null
  private wake: (() => void) | null = null
  private halted = false

  constructor(private d: RunnerDeps) {}

  get busy(): boolean { return this.looping }
  get running(): string | null { return this.run?.id ?? null }
  get queued(): number { return this.d.svc.board.cards.filter((c) => c.status === 'ready' || (c.status === 'doing' && c.sendBack)).length }

  // approve, retry, send back and "Run" all end up here; a runner that is already looping picks the new card up itself
  kick(): void {
    this.halted = false
    this.wake?.()
    if (this.looping) return
    this.looping = true
    void this.loop().catch(() => {}).finally(() => { this.looping = false })
  }

  // Stop one card (the worker is interrupted; the card fails with "Stopped by you")
  async stop(id: string): Promise<boolean> {
    const r = this.run
    if (!r || r.id !== id) return false
    r.stopped = true
    try { await r.q?.interrupt() } catch { /* already finishing */ }
    setTimeout(() => { if (this.run === r) r.ac.abort() }, 5000).unref?.()
    return true
  }

  // the project window closed: nobody can answer permission asks, so the running card stops and nothing new starts
  halt(): void {
    this.halted = true
    this.wake?.()
    const r = this.run
    if (r) { r.stopped = true; void r.q?.interrupt().catch(() => {}); setTimeout(() => r.ac.abort(), 3000).unref?.() }
  }

  private pick(): Card | undefined {
    return nextCard(this.d.svc.board.cards)
  }

  private async loop(): Promise<void> {
    while (!this.halted) {
      const card = this.pick()
      if (!card) return
      if (!this.d.canStart()) {
        this.d.svc.event(card.id, { t: 'now', text: 'Waiting for a free slot' })
        await new Promise<void>((r) => { const t = setTimeout(r, this.d.retryMs ?? 2000); t.unref?.(); this.wake = () => { clearTimeout(t); r() } })
        this.wake = null
        continue
      }
      await this.runCard(card)
    }
  }

  private ev(id: string, e: BoardEvent): void {
    try { this.d.svc.event(id, e) } catch (err) {
      if (err instanceof BoardError) return
      // a disk error (EPERM/EBUSY on rename): retry once, then keep the change in memory so the card still leaves Doing
      try { this.d.svc.event(id, e) } catch (err2) {
        if (err2 instanceof BoardError) return
        try { this.d.svc.mutate((b) => { applyEvent(b, id, e) }, { persist: false }) } catch { /* board unusable: nothing more to do */ }
      }
    }
  }

  private async runCard(card: Card): Promise<void> {
    const id = card.id
    const resuming = card.status === 'doing' && !!card.sendBack
    const resumeId = resuming ? this.d.session.get(id) : undefined
    const note = card.sendBack
    const names = this.d.moldNames()
    if (card.agent && !names.includes(card.agent)) {
      // fail before any process starts
      if (card.status === 'ready') this.d.svc.mutate((b) => { moveCard(b, id, 'doing', 'Worker started') })
      this.ev(id, { t: 'fail', reason: `The agent "${card.agent}" does not exist. Create it on the Agents tab, or retry after choosing another.` })
      return
    }
    const cap = this.d.budget()
    const base = card.costUsd // a resumed worker starts a new process, so its cost adds to what the card already spent
    const left = cap - base // the cap is per card, not per run
    if (left <= 0) {
      if (card.status === 'ready') this.d.svc.mutate((b) => { moveCard(b, id, 'doing', 'Worker started') })
      this.ev(id, { t: 'fail', reason: `The budget for this card ($${cap}) is used up.` })
      return
    }
    this.ev(id, { t: 'start' })
    const ac = new AbortController()
    const run = { id, q: null as QueryLike | null, ac, stopped: false }
    this.run = run
    this.d.onWorkers?.(1)
    const track = newTrack()
    const sessionId = resumeId ?? randomUUID()
    let stderr = ''
    const cwd = this.d.dir
    let pending = 0 // asks of this card waiting at the same time: it leaves Needs you only when the last is answered
    const hook: HookCallback = async (input) => {
      const i = input as { tool_input?: { file_path?: unknown; notebook_path?: unknown } }
      const p = i.tool_input?.file_path ?? i.tool_input?.notebook_path
      if (typeof p === 'string') {
        const rel = relative(resolve(cwd), resolve(cwd, p))
        if (rel && !rel.startsWith('..') && !isAbsolute(rel)) this.ev(id, { t: 'file', path: rel.split(sep).join('/') })
      }
      return {}
    }
    const model = MODELS.find((m) => m === card.model)
    const options: Options = {
      ...this.d.base(),
      cwd,
      permissionMode: 'default',
      maxBudgetUsd: left,
      agentProgressSummaries: true,
      abortController: ac,
      stderr: (s) => { stderr = (stderr + s).slice(-1500) },
      hooks: { PostToolUse: [{ matcher: 'Edit|Write|MultiEdit|NotebookEdit', hooks: [hook] }] },
      canUseTool: async (tool, input, o) => {
        if (tool === 'AskUserQuestion') return { behavior: 'deny', message: 'This worker cannot ask questions. Make the best choice and say what you assumed in your final message.' }
        if (READ_ONLY.has(tool) && insideProject(cwd, input)) return { behavior: 'allow', updatedInput: input }
        pending++
        this.ev(id, { t: 'ask', title: o.title ?? `Wants to use ${tool}` })
        const r = await this.d.ask(id, tool, input, { signal: o.signal, title: o.title, suggestions: o.suggestions })
        pending--
        this.ev(id, { t: 'answered', ok: r.behavior === 'allow', left: pending })
        return r
      },
      ...(card.agent ? { agent: card.agent } : {}),
      ...(model ? { model } : {}),
      ...(resumeId ? { resume: resumeId } : { sessionId }),
    }
    const input = new InputQueue()
    input.push({ type: 'user', message: { role: 'user', content: resuming ? sendBackPrompt(note) : cardPrompt(card) }, parent_tool_use_id: null })
    input.close()
    let finished = false
    try {
      if (!resumeId) this.d.session.set(id, sessionId) // inside the try: a write error must not leak the slot
      run.q = this.d.query({ prompt: input, options })
      for await (const m of run.q as AsyncIterable<SDKMessage>) {
        for (const e of messageEvents(m, track, cwd)) this.ev(id, e)
        const t = (m as { type?: string }).type
        if (t === 'result') {
          finished = true
          // the diff first, so the card shows it the moment it reaches Review
          await this.diff(id)
          for (const e of resultEvents(m, track, { stopped: run.stopped, cap })) this.ev(id, e.t === 'cost' ? { t: 'cost', usd: base + e.usd } : e)
        }
      }
      if (!finished) this.ev(id, { t: 'fail', reason: run.stopped ? 'Stopped by you.' : `The worker ended without a result.${stderr.trim() ? ' ' + stderr.trim().split('\n').slice(-2).join(' ') : ''}` })
    } catch (e) {
      if (!finished) this.ev(id, { t: 'fail', reason: run.stopped ? 'Stopped by you.' : `The worker stopped: ${errText(e)}${stderr.trim() ? ' ' + stderr.trim().split('\n').slice(-2).join(' ') : ''}` })
    } finally {
      try { run.q?.close() } catch { /* gone */ }
      this.run = null
      this.d.onWorkers?.(-1)
    }
  }

  private async diff(id: string): Promise<void> {
    const files = this.d.svc.board.cards.find((c) => c.id === id)?.files ?? []
    if (!files.length) return
    try { const text = await this.d.diffStat(files); if (text) this.ev(id, { t: 'diff', text }) } catch { /* git is optional */ }
  }
}

// read-only tools never ask, as long as they stay inside the project folder
const READ_ONLY = new Set(['Read', 'Glob', 'Grep'])
export function insideProject(cwd: string, input: Record<string, unknown>): boolean {
  return ['file_path', 'path'].every((k) => {
    const p = input[k]
    if (p === undefined) return true
    if (typeof p !== 'string') return false
    const rel = relative(resolve(cwd), resolve(cwd, p))
    return !rel.startsWith('..') && !isAbsolute(rel)
  })
}

export function cardPrompt(c: Card): string {
  const acc = c.acceptance.length ? `\n\nDone when:\n${c.acceptance.map((a) => `- ${a}`).join('\n')}` : ''
  return `You are working on card ${c.id}: ${c.title}\n\nGoal: ${c.goal}${acc}\n\nWork only on this card, inside this project folder. When you finish, run the checks that prove it (tests, build or the command that shows it works) and end with a short summary of what you did and what the checks showed.`
}

export const sendBackPrompt = (note: string): string => `The owner reviewed your work and sent the card back with this note:\n\n${note}\n\nMake the change, run the checks again, and end with a short summary.`
