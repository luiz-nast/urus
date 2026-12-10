// The runner: one worker query() per Ready card, one runner per project. Steps of a task run one after another in the task's worktree;
// up to `parallel` tasks run at once. Urus runs each step's check after the worker stops. Urus owns the card transitions.
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import type { HookCallback, Options, PermissionResult, PermissionUpdate, SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { applyEvent, BoardError, cheapCard, messageEvents, moveCard, newTrack, nextCard, resultEvents, type BoardEvent, type Card, type Evidence, type Task } from '../../shared/board'
import { EXPLAIN_ASK, type Autonomy } from '../../shared/review'
import { setWorktree, TIMEOUT } from '../../shared/tasks'
import { taskBranch } from '../../shared/worktree'
import { MODELS } from '../../shared/claude'
import { isQuota } from '../../shared/chat'
import { askPt } from '../../shared/ptbr'
import { InputQueue, type QueryFn, type QueryLike } from '../claude/manager'
import { judgeCount, type CheckRun } from './checkrun'
import { hardDeny, isOwnCheck, ownerSkillRead, plainEdit, readOnlyShell } from './guard'
import type { RepoGit } from './git'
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
  // Without git the workers run in `dir` itself; without runCheck no check runs. Both are wired in main.
  git?: Pick<RepoGit, 'hasCommits' | 'ensureCommit' | 'branch' | 'worktreePath' | 'addWorktree' | 'diffStat' | 'linked' | 'commit'>
  runCheck?(command: string, cwd: string, o: { signal: AbortSignal }): Promise<CheckRun>
  parallel?(): number // tasks that may run at once, 1 to 3
  autonomy?(): Autonomy // ask (default): every change asks. edits: file edits need no question. Hard denies hold in both.
  review?(cardId: string): Promise<unknown> // the optional reviewer, started once a step reaches Review; it never blocks the runner
  shots?(cardId: string): Promise<unknown> // the photo of a green step that touches a screen; it never blocks the runner
  settled?(cardId: string): void // a step ended without its photo and lenses (it failed, or its check stayed red): Lapidar looks again
  retryMs?: number
  now?(): number // the clock of the 20 minute limit (tests fake it)
  limitMs?: number
}

// a failed check starts a new worker process twice at most, then the step goes to Review marked "Check failed"
export const MAX_FIX_ROUNDS = 2
// The plantão ladder: a cheap card starts on Haiku, climbs to Sonnet after 2 failed checks (1 in a Faço já room) or at once on a quota error. '' keeps the card's own model (or its mold's).
export const LADDER_FAILS = 2
export const QUICK_FAILS = 1 // a Faço já room is watched live: a second Haiku is minutes of visible failure to save cents
export function ladder(c: Pick<Card, 'cheap' | 'model'>, t: Pick<Task, 'mode'> | undefined, fails: number, quota: boolean): string {
  if (!cheapCard(c, t)) return c.model
  return quota || fails >= (t?.mode === 'quick' ? QUICK_FAILS : LADDER_FAILS) ? 'sonnet' : 'haiku'
}
// a slice with no green check for this long stops and goes to Needs you (Resolver)
export const LIMIT_MS = 20 * 60_000
export const NO_COMMIT = 'Esta pasta está dentro de outro repositório. Abra a pasta do repositório (ou crie um aqui por fora) e tente de novo.'
const tail = (s: string, n: number) => (s.length > n ? '…' + s.slice(-(n - 1)) : s)

interface Run { id: string; taskId: string; q: QueryLike | null; ac: AbortController; stopped: boolean; timedOut: boolean; waiting: number; waitedMs: number; waitSince: number }

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e))

export class ProjectRunner {
  private looping = false
  private runs = new Map<string, Run>()
  private wake: (() => void) | null = null
  private halted = false
  private again = false

  constructor(private d: RunnerDeps) {}

  get busy(): boolean { return this.looping }
  get running(): string | null { return this.runs.keys().next().value ?? null }
  isRunning(id: string): boolean { return this.runs.has(id) }
  get queued(): number { return this.d.svc.board.cards.filter((c) => c.status === 'ready' || (c.status === 'doing' && c.sendBack)).length }

  // approve, retry, send back and "Run" all end up here; a runner that is already looping picks the new card up itself
  kick(): void {
    this.halted = false
    this.wake?.()
    if (this.looping) { this.again = true; return } // the loop may be past its last look at the queue (it is waiting for halted workers)
    this.looping = true
    void this.loop().catch(() => {}).finally(() => { this.looping = false; const again = this.again; this.again = false; if (again && !this.halted) this.kick() })
  }

  // Stop one card (the worker is interrupted; the card fails with "Stopped by you")
  async stop(id: string): Promise<boolean> {
    const r = this.runs.get(id)
    if (!r) return false
    r.stopped = true
    if (!r.q) r.ac.abort() // between workers: it is the check that runs
    try { await r.q?.interrupt() } catch { /* already finishing */ }
    setTimeout(() => { if (this.runs.get(id) === r) r.ac.abort() }, 5000).unref?.()
    return true
  }

  // the project window closed: nobody can answer permission asks, so the running cards stop and nothing new starts
  halt(): void {
    this.halted = true
    this.wake?.()
    for (const r of this.runs.values()) { r.stopped = true; void r.q?.interrupt().catch(() => {}); setTimeout(() => r.ac.abort(), 3000).unref?.() }
  }

  // A task never runs two steps at once (they share one worktree); a parked task or one in a merge conflict does not start.
  // quickOnly: the place past the cap is only for a Faço já room
  private pick(quickOnly = false): Card | undefined {
    const b = this.d.svc.board
    const skip = new Set([...this.runs.values()].map((r) => r.taskId))
    for (const t of b.tasks) if (t.state === 'parked' || t.conflict || (quickOnly && t.mode !== 'quick')) skip.add(t.id)
    return nextCard(b.cards, skip)
  }

  private async loop(): Promise<void> {
    const live = new Set<Promise<void>>()
    while (!this.halted) {
      let blocked = false
      const cap = Math.max(1, this.d.parallel?.() ?? 1)
      while (live.size < cap + 1) { // the one place past the cap is only for a Faço já room
        const card = this.pick(live.size >= cap)
        if (!card) break
        if (!this.d.canStart()) { this.ev(card.id, { t: 'now', text: 'Esperando uma vaga livre' }); blocked = true; break }
        // runCard marks the card Doing before its first await, so the next pick cannot return it again
        const p: Promise<void> = this.runCard(card).catch(() => {}).finally(() => { live.delete(p) })
        live.add(p)
      }
      if (live.size >= cap && !blocked) this.queueNote() // a Faço já room that waits says so; "Esperando uma vaga livre" already speaks when blocked
      if (!live.size && !blocked) return
      await new Promise<void>((r) => {
        const t = blocked ? setTimeout(r, this.d.retryMs ?? 2000) : undefined
        t?.unref?.()
        this.wake = () => { clearTimeout(t); r() }
        for (const p of live) void p.then(r)
      })
      this.wake = null
    }
    await Promise.allSettled(live)
  }

  private queueNote(): void {
    const room = this.task([...this.runs.values()][0]?.taskId ?? '')?.title
    const text = `Na fila: começa quando ${room || 'uma sala'} terminar.`
    for (const c of this.d.svc.board.cards) if (c.status === 'ready' && c.now !== text && this.task(c.taskId)?.mode === 'quick') this.ev(c.id, { t: 'now', text })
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

  // What a slice in a new process knows besides its own card: the plan of the room and where the last finished slice stopped
  private handover(card: Card): Handover {
    const prev = this.d.svc.board.cards.filter((c) => c.taskId === card.taskId && c.id !== card.id && (c.status === 'done' || c.status === 'review') && c.summary).sort((a, b) => b.updated - a.updated)[0]
    return { plan: this.task(card.taskId)?.summary ?? '', prev: prev ? { title: prev.title, text: prev.changed || prev.summary } : null }
  }
  private card(id: string): Card | undefined { return this.d.svc.board.cards.find((c) => c.id === id) }
  private task(id: string): Task | undefined { return this.d.svc.board.tasks.find((t) => t.id === id) }

  // the folder the worker runs in: the task's worktree, made on the first step
  // the counter prepares it while the triage runs, so the card must join that work, not start a second one
  private preparing = new Map<string, Promise<string>>()
  private firstCommit = new Map<string, string>() // the recado of a first commit made before any card existed; shortcut: a discarded room leaves its entry until restart, one short string, upgrade if rooms get many
  private async workdir(card: Card): Promise<string> {
    const path = await this.worktree(card.taskId, card.id)
    const say = this.firstCommit.get(card.taskId)
    if (say) { this.firstCommit.delete(card.taskId); this.ev(card.id, { t: 'say', from: 'urus', to: 'you', text: say }) }
    return path
  }
  worktree(taskId: string, cardId = ''): Promise<string> {
    let p = this.preparing.get(taskId)
    if (!p) { p = this.prepare(taskId, cardId).finally(() => this.preparing.delete(taskId)); this.preparing.set(taskId, p) }
    return p
  }
  private async prepare(taskId: string, cardId: string): Promise<string> {
    const git = this.d.git
    const t = this.task(taskId)
    if (!git || !t) return this.d.dir
    if (t.worktree && existsSync(git.worktreePath(t.id))) return git.worktreePath(t.id)
    if (cardId) this.ev(cardId, { t: 'now', text: 'Preparando a pasta de trabalho' })
    if (!(await git.hasCommits())) {
      const r = await git.ensureCommit()
      if (r.nested) throw new BoardError(NO_COMMIT)
      if (r.made) {
        const text = `Fiz o primeiro commit do projeto (${r.files} ${r.files === 1 ? 'arquivo' : 'arquivos'}${r.left.length ? `; deixei ${r.left.slice(0, 6).join(', ')}${r.left.length > 6 ? '…' : ''} de fora` : ''}) pra sala ter a própria cópia.`
        if (cardId) this.ev(cardId, { t: 'say', from: 'urus', to: 'you', text }); else this.firstCommit.set(taskId, text)
      }
    }
    const base = t.base || (await git.branch())
    if (!base) throw new BoardError('O projeto não está numa branch. Mude para uma (git switch <branch>) e tente de novo.')
    const path = git.worktreePath(t.id)
    const branch = t.branch || taskBranch(t.id)
    await git.addWorktree(path, branch, !!t.branch)
    this.d.svc.mutate((b) => { setWorktree(b, t.id, { branch, worktree: path, base }) })
    return path
  }

  private async runCard(card: Card): Promise<void> {
    const id = card.id
    const resuming = card.status === 'doing' && !!card.sendBack
    const fresh = resuming && card.sendBacks.length === 2 // the second Send back starts over with a new worker
    const resumeId = resuming && !fresh ? this.d.session.get(id) : undefined
    const names = this.d.moldNames()
    if (card.agent && !names.includes(card.agent)) {
      // fail before any process starts
      if (card.status === 'ready') this.d.svc.mutate((b) => { moveCard(b, id, 'doing', 'Dev começou') })
      this.ev(id, { t: 'fail', reason: `O agente "${card.agent}" não existe. Crie na aba Time ou escolha outro e tente de novo.` })
      void Promise.resolve(this.d.settled?.(id)).catch(() => {})
      return
    }
    const cap = this.d.budget()
    if (cap - card.costUsd <= 0) {
      if (card.status === 'ready') this.d.svc.mutate((b) => { moveCard(b, id, 'doing', 'Dev começou') })
      this.ev(id, { t: 'fail', reason: `O orçamento desta fatia ($${cap}) acabou.` })
      void Promise.resolve(this.d.settled?.(id)).catch(() => {})
      return
    }
    if (!resuming) this.ev(id, { t: 'say', from: 'brain', to: 'builder', text: sayText(card, this.d.svc.board.cards.filter((c) => c.taskId === card.taskId).indexOf(card) + 1) }) // before 'start', so the mural reads it first
    this.ev(id, { t: 'start' })
    const run: Run = { id, taskId: card.taskId, q: null, ac: new AbortController(), stopped: false, timedOut: false, waiting: 0, waitedMs: 0, waitSince: 0 }
    this.runs.set(id, run)
    this.d.onWorkers?.(1)
    try {
      const cwd = await this.workdir(card)
      const t = this.task(card.taskId)
      const prompt = fresh ? freshPrompt(t, card) : resuming ? sendBackPrompt(card.sendBack) : cardPrompt(card, this.handover(card))
      // a retry starts a new process: a resumed send-back must carry the card too, not only the owner's note
      const retryBase = resuming && !fresh ? `${cardPrompt(card, this.handover(card))}

${prompt}` : prompt
      await this.rounds(id, run, { cwd, prompt, retryBase, resumeId, cap })
    } catch (e) {
      this.ev(id, { t: 'fail', reason: run.stopped ? 'Parado por você.' : errText(e) })
    } finally {
      this.runs.delete(id)
      this.d.onWorkers?.(-1)
      if (this.card(id)?.status === 'failed') void Promise.resolve(this.d.settled?.(id)).catch(() => {})
    }
  }

  // The worker, then Urus runs the check; a failing check starts a new worker process (new session, card prompt + handover + error), up to MAX_FIX_ROUNDS times.
  private async rounds(id: string, run: Run, o: { cwd: string; prompt: string; retryBase: string; resumeId?: string; cap: number }): Promise<void> {
    let sessionId = o.resumeId ?? randomUUID()
    let prompt = o.prompt
    let resume = o.resumeId
    const proof: Evidence[] = []
    const now = this.d.now ?? Date.now
    const limit = this.d.limitMs ?? LIMIT_MS
    const began = now()
    let fails = 0 // failed checks; a quota error climbs the ladder at once
    let quota = false
    let climbed = this.card(id)?.history.some((e) => (e.from === 'scout' || e.from === 'builder') && /sobe para o Sonnet/.test(e.note)) ?? false // a card that already climbed and came back starts on Sonnet
    let timer: ReturnType<typeof setTimeout> | undefined
    const left = () => limit + run.waitedMs - (now() - began) // time spent waiting for the owner does not count
    const arm = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (run.waiting > 0 || left() > 0) return arm() // an ask is open (or its wait just extended the limit): look again
        run.timedOut = true
        void run.q?.interrupt().catch(() => {})
        setTimeout(() => { if (this.runs.get(id) === run) run.ac.abort() }, 5000).unref?.() // interrupt may not end a stuck query
      }, run.waiting > 0 ? 1000 : Math.max(0, left()))
      timer.unref?.()
    }
    try {
    for (let round = 0; ; round++) {
      if (run.stopped) return this.ev(id, { t: 'fail', reason: 'Parado por você.' })
      const spent = this.card(id)?.costUsd ?? 0 // a resumed worker starts a new process, so its cost adds to what the card already spent
      if (round > 0 && o.cap - spent <= 0) return this.ev(id, { t: 'fail', reason: `O orçamento desta fatia ($${o.cap}) acabou.` })
      arm()
      const c0 = this.card(id)!
      const model = ladder(c0, this.task(c0.taskId), fails, quota || climbed)
      const quick = this.task(c0.taskId)?.mode === 'quick' // no plantão by day: a quick room says dev
      const pl = quick ? 'Dev' : 'Plantão'
      if (model === 'sonnet' && !climbed && cheapCard(c0, this.task(c0.taskId))) { climbed = true; this.ev(id, { t: 'say', from: quick ? 'builder' : 'scout', to: 'all', text: `${pl}: sobe para o Sonnet` }) } // the Mesa reads the model from the history
      if (round === 0 && !quota && model === 'haiku' && cheapCard(c0, this.task(c0.taskId))) this.ev(id, { t: 'now', text: 'começa no Haiku' })
      const verdict = await this.worker(id, run, { cwd: o.cwd, prompt, resume, sessionId, cap: o.cap, base: spent, model })
      clearTimeout(timer)
      if (run.timedOut) return this.ev(id, { t: 'fail', reason: TIMEOUT })
      const bad = verdict.find((e) => e.t === 'fail')
      const review = verdict.find((e) => e.t === 'review')
      if (bad && bad.t === 'fail' && !quota && model === 'haiku' && cheapCard(c0, this.task(c0.taskId)) && !run.stopped && isQuota(bad.reason)) {
        // the cheap model hit a limit: the next rung takes the same card in a new process
        if (o.cap - (this.card(id)?.costUsd ?? 0) <= 0) return this.ev(id, { t: 'fail', reason: `O orçamento desta fatia ($${o.cap}) acabou.` }) // round-- skips the guard above
        quota = true; climbed = true; round--; if (round < 0 || resume) prompt = o.retryBase; resume = undefined; sessionId = randomUUID()
        this.ev(id, { t: 'now', text: 'limite no Haiku, sobe para o Sonnet' })
        continue
      }
      if (bad || !review || review.t !== 'review') return this.ev(id, bad ?? { t: 'fail', reason: 'O dev terminou sem resultado.' })
      const check = this.card(id)?.check
      let failed: CheckRun | null = null
      if (check && this.d.runCheck) {
        this.ev(id, { t: 'now', text: `Rodando o check: ${check.command}` })
        const raw = await this.d.runCheck(check.command, o.cwd, { signal: run.ac.signal })
        if (run.stopped) return this.ev(id, { t: 'fail', reason: 'Parado por você.' })
        const t = this.task(this.card(id)?.taskId ?? '')
        const base = t && Object.hasOwn(t.tests, check.command) ? t.tests[check.command] : 0 // the base belongs to the command: each step may have its own narrow check
        const { run: r, count } = judgeCount(raw, base)
        if (t && count !== null && count > base) this.d.svc.mutate((b) => { const x = b.tasks.find((y) => y.id === t.id); if (x) x.tests[check.command] = count })
        this.ev(id, { t: 'check', ok: r.ok, output: tail(r.output, 800) })
        proof.push({ command: check.command, output: tail(r.output, 800), ok: r.ok, at: Date.now() })
        if (!r.ok) failed = r
      }
      if (failed) fails++
      if (failed && left() <= 0) { await this.diff(id, o.cwd); return this.ev(id, { t: 'fail', reason: TIMEOUT }) } // past the limit a red check is a request to resolve, not a Review
      if (failed && round < MAX_FIX_ROUNDS && left() > 0) {
        // a new process that knows only this run's own prompt (card, owner's note, reasons) and the error summary, not the old conversation
        prompt = `${o.retryBase.split(EXPLAIN_ASK).join('').trimEnd()}

An earlier attempt is already in this folder.
${checkFailPrompt(check!.command, failed.output)}`
        resume = undefined
        sessionId = randomUUID()
        continue
      }
      await this.diff(id, o.cwd)
      // a passed slice is committed now, under its own name: the next slice works in the same folder, and at Accept one commit would swallow them all (live run)
      const wt = this.task(this.card(id)?.taskId ?? '')
      if (!failed && this.d.git && wt?.worktree && o.cwd === this.d.git.worktreePath(wt.id)) await this.d.git.commit(o.cwd, `${id}: ${this.card(id)?.title ?? ''}`).catch(() => false)
      this.ev(id, { t: 'review', evidence: [...review.evidence.slice(-2), ...proof], summary: review.summary })
      if (this.card(id)?.status === 'review') void Promise.resolve(this.d.review?.(id)).catch(() => {})
      if (failed) void Promise.resolve(this.d.settled?.(id)).catch(() => {})
      // no check at all also photographs (failed stays null): the card is in review and the photo is only evidence
      if (!failed && this.card(id)?.status === 'review') void Promise.resolve(this.d.shots?.(id)).catch(() => {})
      return
    }
    } finally { clearTimeout(timer) }
  }

  // One worker process. Returns what the run ended in (a review or a fail event); the cost is recorded here.
  private async worker(id: string, run: Run, o: { cwd: string; prompt: string; resume?: string; sessionId: string; cap: number; base: number; model: string }): Promise<BoardEvent[]> {
    const card = this.card(id)!
    const track = newTrack()
    const { cwd } = o
    let stderr = ''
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
    const model = MODELS.find((m) => m === o.model)
    const options: Options = {
      ...this.d.base(),
      cwd,
      permissionMode: 'default', // never the SDK's acceptEdits: it also waves through mkdir, touch and mv
      maxBudgetUsd: o.cap - o.base, // the cap is per card, not per run
      agentProgressSummaries: true,
      abortController: run.ac,
      stderr: (s) => { stderr = (stderr + s).slice(-1500) },
      hooks: {
        PostToolUse: [{ matcher: 'Edit|Write|MultiEdit|NotebookEdit', hooks: [hook] }],
        // a settings rule that allows a tool never skips the hard denies
        PreToolUse: [{ hooks: [async (input) => {
          const i = input as { tool_name?: string; tool_input?: Record<string, unknown> }
          const why = hardDeny(String(i.tool_name), i.tool_input ?? {}, cwd, this.d.git?.linked())
          return why ? { hookSpecificOutput: { hookEventName: 'PreToolUse' as const, permissionDecision: 'deny' as const, permissionDecisionReason: why } } : {}
        }] }],
      },
      canUseTool: async (tool, input, ctx) => {
        if (tool === 'AskUserQuestion') return { behavior: 'deny', message: 'This worker cannot ask questions. Make the best choice and say what you assumed in your final message.' }
        const refused = hardDeny(tool, input, cwd, this.d.git?.linked())
        if (refused) return { behavior: 'deny', message: refused }
        if (READ_ONLY.has(tool) && insideProject(cwd, input)) return { behavior: 'allow', updatedInput: input }
        if (ownerSkillRead(tool, input)) return { behavior: 'allow', updatedInput: input } // the owner's own skills: text to load, never asks
        if (EDITS.has(tool) && this.d.autonomy?.() === 'edits' && this.d.git && !sameDir(cwd, this.d.dir) && plainEdit(cwd, input)) return { behavior: 'allow', updatedInput: input } // only in the room copy (cwd is the owner's own folder without git or without a worktree), and never settings the CLI loads
        if ((tool === 'Bash' || tool === 'PowerShell') && typeof input.command === 'string' && readOnlyShell(input.command, cwd, tool)) return { behavior: 'allow', updatedInput: input } // ls, cat, git status: reading never waits for the owner
        const live = this.card(id)?.check?.command
        if ((tool === 'Bash' || tool === 'PowerShell') && typeof input.command === 'string' && live && isOwnCheck(input.command, live, cwd, tool)) return { behavior: 'allow', updatedInput: input } // the slice's own check: Urus runs it after the dev anyway
        pending++
        if (run.waiting++ === 0) run.waitSince = (this.d.now ?? Date.now)() // overlapping asks count once
        this.ev(id, { t: 'ask', title: askPt(ctx.title ?? '', tool) })
        const r = await this.d.ask(id, tool, input, { signal: ctx.signal, title: ctx.title, suggestions: ctx.suggestions })
        pending--
        if (--run.waiting === 0) run.waitedMs += (this.d.now ?? Date.now)() - run.waitSince
        this.ev(id, { t: 'answered', ok: r.behavior === 'allow', left: pending })
        return r
      },
      ...(card.agent ? { agent: card.agent } : {}),
      ...(model ? { model } : {}),
      ...(o.resume ? { resume: o.resume } : { sessionId: o.sessionId }),
    }
    const input = new InputQueue()
    input.push({ type: 'user', message: { role: 'user', content: o.prompt }, parent_tool_use_id: null })
    input.close()
    const why = (s: string) => `${s}${stderr.trim() ? ' ' + stderr.trim().split('\n').slice(-2).join(' ') : ''}`
    let verdict: BoardEvent[] | null = null
    try {
      if (!o.resume) this.d.session.set(id, o.sessionId) // inside the try: a write error must not leak the slot
      run.q = this.d.query({ prompt: input, options })
      for await (const m of run.q as AsyncIterable<SDKMessage>) {
        for (const e of messageEvents(m, track, cwd)) this.ev(id, e)
        if ((m as { type?: string }).type === 'result') {
          verdict = []
          for (const e of resultEvents(m, track, { stopped: run.stopped, cap: o.cap })) {
            if (e.t === 'cost') this.ev(id, { t: 'cost', usd: o.base + e.usd }); else verdict.push(e)
          }
        }
      }
      return verdict ?? [{ t: 'fail', reason: run.stopped ? 'Parado por você.' : why('O dev terminou sem resultado.') }]
    } catch (e) {
      return verdict ?? [{ t: 'fail', reason: run.stopped ? 'Parado por você.' : why(`O dev parou: ${errText(e)}`) }]
    } finally {
      try { run.q?.close() } catch { /* gone */ }
      run.q = null
    }
  }

  private async diff(id: string, cwd: string): Promise<void> {
    const card = this.card(id)
    const base = this.task(card?.taskId ?? '')?.base
    try {
      if (this.d.git && base && cwd !== this.d.dir) { const text = await this.d.git.diffStat(cwd, base); if (text) this.ev(id, { t: 'diff', text }); return }
      const files = card?.files ?? []
      if (!files.length) return
      const text = await this.d.diffStat(files)
      if (text) this.ev(id, { t: 'diff', text })
    } catch { /* git is optional */ }
  }
}

// read-only tools never ask, as long as they stay inside the project folder
const READ_ONLY = new Set(['Read', 'Glob', 'Grep'])
const sameDir = (a: string, b: string): boolean => (process.platform === 'win32' ? resolve(a).toLowerCase() === resolve(b).toLowerCase() : resolve(a) === resolve(b))
const EDITS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
export function insideProject(cwd: string, input: Record<string, unknown>): boolean {
  const home = (v: unknown) => typeof v === 'string' && (v !== v.trim() || /^~([\\/]|$)/.test(v)) // ~ is the home folder for the tools, not a folder here; the CLI trims first, so edge whitespace asks too
  const escapes = (v: unknown) => home(v) || typeof v === 'string' && (isAbsolute(v) || /(^|[\\/])\.\.([\\/]|$)/.test(v)) // Glob pattern, Grep glob
  if (escapes(input.pattern) || escapes(input.glob)) return false
  return ['file_path', 'path'].every((k) => {
    const p = input[k]
    if (p === undefined) return true
    if (typeof p !== 'string') return false
    if (home(p)) return false
    const rel = relative(resolve(cwd), resolve(cwd, p))
    return !rel.startsWith('..') && !isAbsolute(rel)
  })
}

export function sayText(c: Pick<Card, 'title' | 'goal'>, n: number): string {
  const one = (s: string) => s.replace(/\s+/g, ' ').trim().replace(/\.$/, '')
  const t = one(c.title), g = one(c.goal)
  return `Fatia ${n}: ${t}.${g && g !== t ? ` ${g}` : ''}`.slice(0, 280)
}
export interface Handover { plan: string; prev: { title: string; text: string } | null }
export function cardPrompt(c: Card, h?: Handover): string {
  const ctx = `${h?.plan ? `The plan of the room:\n${tail(h.plan, 1500)}\n\n` : ''}${h?.prev ? `The slice before this one ("${h.prev.title}") ended with:\n${tail(h.prev.text, 1000)}\n\n` : ''}`
  const acc = c.acceptance.length ? `\n\nDone when:\n${c.acceptance.map((a) => `- ${a}`).join('\n')}` : ''
  // what never waits for the owner, so a faço já runs with no permission asks: Read/Grep/Glob, edits, and the card's own check
  const check = c.check?.command ? ` The check Urus runs after you is \`${c.check.command}\`: run exactly that to prove it, not an ad-hoc script.` : ''
  return `${ctx}You are working on card ${c.id}: ${c.title}\n\nGoal: ${c.goal}${acc}\n\nWork only on this card, inside this project folder. Read files with the Read, Grep and Glob tools, never with shell loops or cat: any other shell command waits for the owner's yes.${check} When you finish, run the checks that prove it (tests, build or the command that shows it works) and end with a short summary of what you did and what the checks showed. ${EXPLAIN_ASK}`
}

// the step restarts with a new worker: brief, step and both reasons, since it no longer remembers
export function freshPrompt(t: Task | undefined, c: Card): string {
  const why = c.sendBacks.map((r, i) => `${i + 1}. ${r}`).join('\n')
  return `${t?.brief ? `The task: ${t.brief}\n\n` : ''}${cardPrompt(c)}\n\nThe owner already sent this step back ${c.sendBacks.length} times. The files in this folder hold the earlier attempt; fix it, do not start over. The reasons:\n${why}\n\nRun the checks again and end with a short summary. ${EXPLAIN_ASK}`
}

export const checkFailPrompt = (command: string, output: string): string => `Urus ran the check \`${command}\` and it failed. Its output (the end):\n\n${tail(output, 3000)}\n\nFix the cause, do not weaken the check, and end with a short summary. ${EXPLAIN_ASK}`

export const sendBackPrompt = (note: string): string => `The owner reviewed your work and sent the card back with this note:\n\n${note}\n\nMake the change, run the checks again, and end with a short summary. ${EXPLAIN_ASK}`
