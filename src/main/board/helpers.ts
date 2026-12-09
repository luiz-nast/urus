// Small one-shot queries around a card: the optional reviewer and the line offered for CLAUDE.md after a Send back.
// Both are help, never a gate: a failure is noted and the board goes on. Urus applies what they return; the model only proposes.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Options, PermissionResult, SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { find, type Task } from '../../shared/board'
import { MODELS } from '../../shared/claude'
import { appendLearned, cleanLearnLine, diffSize, isRisky, learnPrompt, LENS_FINDINGS, LUIZ_LENS, parseFindings, reviewDue, reviewerPrompt, REVIEWER_TOOLS, SEVERITIES, type Finding, type ReviewPolicy, type Suggestion } from '../../shared/review'
import { addSuggestion, dropSuggestion, findSuggestion, polishing, stepsOf, takeSuggestion } from '../../shared/tasks'
import { parseShowcase, showcasePrompt } from '../../shared/vitrine'
import { TRIAGE_MS, triagePrompt } from '../../shared/triagem'
import { InputQueue, type QueryFn } from '../claude/manager'
import { insideProject } from './runner'
import { SHOT_DIR } from './shots'
import type { BoardService } from './service'

export interface HelperDeps {
  dir: string
  svc: BoardService
  query: QueryFn
  base(): Partial<Options>
  policy(): ReviewPolicy
  reviewerModel(): string // the model of the "reviewer" mold, '' when there is none
  lens(name: string): { prompt: string; model: string } | null // a mold that works as a lens of a room; null when it is gone or switched off
  diffText?(cwd: string, base: string): Promise<string>
  onWorkers?(n: number): void // a helper process counts against the app-wide cap like a worker
  timeoutMs?: number // a helper that runs longer is stopped (default 3 minutes)
}

const deny = (message: string): PermissionResult => ({ behavior: 'deny', message })
export function writeAtomic(file: string, text: string): void {
  const tmp = file + '.tmp'
  writeFileSync(tmp, text)
  renameSync(tmp, file)
}

export class BoardHelpers {
  private live = new Map<string, Set<{ ac: AbortController; done: Promise<void> }>>() // reviewer runs by task
  constructor(private d: HelperDeps) {}

  // Stop the reviewers of a task and wait until they let go of its folder (before the folder is removed).
  async cancel(taskId: string): Promise<void> {
    const runs = [...(this.live.get(taskId) ?? [])]
    for (const r of runs) r.ac.abort()
    await Promise.allSettled(runs.map((r) => r.done))
  }

  // task ids a reviewer reads right now
  reviewing(): string[] { return [...this.live].filter(([t, set]) => t && set.size > 0).map(([t]) => t) }

  // One query, no session kept; returns the final text and its cost.
  private async oneShot(prompt: string, o: Options, taskId = '', timeoutMs = this.d.timeoutMs ?? 180_000): Promise<{ text: string; usd: number }> {
    const input = new InputQueue()
    input.push({ type: 'user', message: { role: 'user', content: prompt }, parent_tool_use_id: null })
    input.close()
    let text = ''
    let usd = 0
    let failed = ''
    const ac = new AbortController()
    let finish!: () => void
    const run = { ac, done: new Promise<void>((r) => { finish = r }) }
    const timer = setTimeout(() => ac.abort(), timeoutMs)
    timer.unref?.()
    let q: ReturnType<QueryFn> | undefined
    this.d.onWorkers?.(1)
    const set = this.live.get(taskId) ?? new Set(); set.add(run); this.live.set(taskId, set)
    try {
      q = this.d.query({ prompt: input, options: { ...this.d.base(), persistSession: false, abortController: ac, ...o } })
      for await (const m of q as AsyncIterable<SDKMessage>) {
        const r = m as unknown as { type: string; subtype?: string; is_error?: boolean; result?: string; total_cost_usd?: number }
        if (r.type !== 'result') continue
        usd = Number(r.total_cost_usd ?? 0)
        if (r.subtype === 'success' && r.is_error !== true) text = String(r.result ?? ''); else failed = String(r.result || r.subtype || 'stopped')
      }
    } finally {
      clearTimeout(timer)
      try { q?.close() } catch { /* gone */ }
      this.d.onWorkers?.(-1)
      this.live.get(taskId)?.delete(run)
      finish()
    }
    if (failed) throw new Error(failed)
    return { text, usd }
  }

  // What a reader of a finished step sees: the diff against the base of the room and the evidence of the checks.
  private async material(c: ReturnType<typeof find>, cwd: string, base?: string): Promise<{ diff: string; evidence: string }> {
    const diff = base && cwd !== this.d.dir ? await this.d.diffText?.(cwd, base).catch(() => '') ?? '' : ''
    const evidence = [...c.evidence, ...(c.check ? [{ command: c.check.command, output: c.check.output, ok: c.check.ok !== false }] : [])].map((e) => `$ ${e.command} (${e.ok ? 'passed' : 'failed'})\n${e.output}`).join('\n\n')
    return { diff, evidence }
  }

  // Read one step that reached Review: by policy and risk, when no check proved it, or when `force` (the owner asked). True when the reading ran.
  async review(id: string, force = false): Promise<boolean> {
    const policy = this.d.policy()
    const c = find(this.d.svc.board, id)
    const t = this.d.svc.board.tasks.find((x) => x.id === c.taskId)
    const size = diffSize(c.diff, c.files.length)
    if (c.status !== 'review' || !(force || reviewDue(policy, size, !c.check || c.check.ok === null))) return false
    const cwd = t?.worktree && existsSync(t.worktree) ? t.worktree : this.d.dir
    try {
      const { diff, evidence } = await this.material(c, cwd, t?.base)
      const model = MODELS.find((m) => m === this.d.reviewerModel()) ?? (isRisky(size) ? 'opus' : 'sonnet') // the model of the reader mold, else Sonnet and Opus for a big diff
      const r = await this.oneShot(reviewerPrompt({ title: c.title, goal: c.goal, acceptance: c.acceptance, plan: t?.summary ?? '', stat: c.diff, diff, evidence }), {
        cwd, model, tools: REVIEWER_TOOLS, maxTurns: 12, maxBudgetUsd: model === 'opus' ? 1.5 : 0.5, // a big diff on Opus would hit 0.5 and end with no findings
        canUseTool: async (tool, input) => (REVIEWER_TOOLS.includes(tool) && insideProject(cwd, input) ? { behavior: 'allow', updatedInput: input } : deny('The reviewer only reads files inside the project.')),
      }, c.taskId)
      const findings = parseFindings(r.text)
      if (!findings) { this.d.svc.mutate((b) => { find(b, id).costUsd += r.usd; find(b, id).notes.push('Não deu para ler a resposta da leitura de código.') }); return false }
      this.d.svc.event(id, { t: 'findings', findings, usd: r.usd })
      return true
    } catch (e) {
      try { this.d.svc.mutate((b) => { find(b, id).notes.push(`A leitura não rodou: ${(e as Error).message}`.slice(0, 300)) }) } catch { /* board unusable: nothing more to do */ }
      return false
    }
  }

  // Each lens of the room looks at a step that reached Review, read only, and tells the brain up to 3 points as a recado. Help, never a gate: its points are not findings and block nothing.
  async lensReview(id: string): Promise<void> {
    const c = find(this.d.svc.board, id)
    const t = this.d.svc.board.tasks.find((x) => x.id === c.taskId)
    if (!t || c.status !== 'review' || polishing(t)) return // Lapidar asks the lenses once per round (look), not once per slice
    const cwd = t.worktree && existsSync(t.worktree) ? t.worktree : this.d.dir
    const ranAt = c.history.filter((h) => h.status === 'doing').pop()?.at ?? 0
    const photos = c.shots && c.shots.at >= ranAt ? [c.shots.before, c.shots.after].filter(Boolean).map((f) => join(cwd, SHOT_DIR, f)) : []
    const { diff, evidence } = await this.material(c, cwd, t.base).catch(() => ({ diff: '', evidence: '' }))
    await Promise.all(t.lenses.map(async (name) => {
      const points = await this.askLens(name, this.d.lens(name), { c, t, cwd, photos, diff, evidence })
      if (!points) return
      this.d.svc.mutate((b) => { find(b, id).costUsd += points.usd })
      this.d.svc.event(id, { t: 'say', from: name, to: 'brain', text: points.list.length ? `${points.list.length === 1 ? 'Um ponto' : `${points.list.length} pontos`}: ${points.list.map((p) => p.summary).join(' ')}` : 'Olhei a fatia. Nada a apontar.' })
    }))
  }

  // One lens, read only, on a slice: its points sorted by severity (at most 3), or null when the lens is gone, failed or answered nothing readable
  private async askLens(name: string, lens: { prompt: string; model: string } | null, o: { c: ReturnType<typeof find>; t: Task; cwd: string; photos: string[]; diff: string; evidence: string }): Promise<{ list: Finding[]; usd: number } | null> {
    try {
      if (!lens) return null
      const { c, t, cwd } = o
      const r = await this.oneShot(reviewerPrompt({ title: c.title, goal: c.goal, acceptance: c.acceptance, plan: t.summary, stat: c.diff, diff: o.diff, evidence: o.evidence }, { name, prompt: lens.prompt, photos: o.photos }), {
        cwd, model: MODELS.find((m) => m === lens.model) ?? 'sonnet', tools: REVIEWER_TOOLS, maxTurns: 10, maxBudgetUsd: 0.5, // no Edit, Write or Bash: a lens cannot change anything
        canUseTool: async (tool, input) => (REVIEWER_TOOLS.includes(tool) && insideProject(cwd, input) ? { behavior: 'allow', updatedInput: input } : deny('A lens only reads files inside the project.')),
      }, c.taskId)
      const list = parseFindings(r.text)?.sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity)).slice(0, LENS_FINDINGS)
      return list ? { list, usd: r.usd } : null
    } catch { return null } // a lens that fails is silent: the room goes on
  }

  // Lapidar: the lens "Luiz" and the room's own lenses look at the app as it is now. Up to 3 important points (not 'low'), the worst first; [] when there are none; null when no lens could look.
  async look(taskId: string): Promise<string[] | null> {
    const b = this.d.svc.board
    const t = b.tasks.find((x) => x.id === taskId)
    const cs = t ? stepsOf(b, t).filter((x) => x.status !== 'inbox') : []
    const c = [...cs].reverse().find((x) => x.shots) ?? cs[cs.length - 1]
    if (!t || !c) return null
    const cwd = t.worktree && existsSync(t.worktree) ? t.worktree : this.d.dir
    const photos = c.shots ? [c.shots.after].filter(Boolean).map((f) => join(cwd, SHOT_DIR, f)) : []
    const withDiff = [...cs].reverse().find((x) => x.diff) ?? c
    const { diff, evidence } = await this.material(withDiff, cwd, t.base).catch(() => ({ diff: '', evidence: '' }))
    const names = ['luiz', ...t.lenses.filter((n) => n !== 'luiz')]
    const got = await Promise.all(names.map((n) => this.askLens(n, this.d.lens(n) ?? (n === 'luiz' ? LUIZ_LENS : null), { c: { ...c, title: t.title, goal: t.brief || t.title, acceptance: [], diff: withDiff.diff }, t, cwd, photos, diff, evidence })))
    const ok = got.filter((x): x is { list: Finding[]; usd: number } => !!x)
    if (!ok.length) return null
    this.d.svc.mutate((x) => { find(x, c.id).costUsd += ok.reduce((s, y) => s + y.usd, 0) })
    return ok.flatMap((x) => x.list).filter((f) => f.severity !== 'low').sort((a, b2) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b2.severity)).slice(0, 3).map((f) => f.summary)
  }

  // The brain's one line for CLAUDE.md after a Send back; '' when it has none or the call failed.
  async draftLine(id: string, reason: string): Promise<string> {
    try {
      const c = find(this.d.svc.board, id)
      // the worker's own words are not fed back into a rule: summary stays empty
      const r = await this.oneShot(learnPrompt({ title: c.title, goal: c.goal, reason, summary: '' }), {
        cwd: this.d.dir, model: 'haiku', tools: [], maxTurns: 1, maxBudgetUsd: 0.1, canUseTool: async () => deny('No tools here.'),
      })
      this.d.svc.mutate((b) => { find(b, id).costUsd += r.usd }) // the draft is paid by the step it is about
      return cleanLearnLine(r.text)
    } catch { return '' }
  }

  // The counter's triage: one short question to Haiku, no tools, no settings, so no file of the repository can decide the route. The raw text (or null on any failure) goes to triageOf.
  async triage(text: string, prefer = false): Promise<string | null> {
    try {
      const r = await this.oneShot(triagePrompt(text, prefer), { cwd: this.d.dir, model: 'haiku', tools: [], maxTurns: 1, maxBudgetUsd: 0.05, settingSources: [], canUseTool: async () => deny('No tools here.') }, '', TRIAGE_MS)
      return r.text
    } catch { return null }
  }

  // The Vitrine entry of an accepted room: the "Agora dá pra…" line and its area. Null when the cheap model has nothing usable; the caller then falls back to the title.
  async showcase(taskId: string): Promise<{ line: string; area: string } | null> {
    try {
      const b = this.d.svc.board
      const t = b.tasks.find((x) => x.id === taskId)
      if (!t) return null
      const cs = stepsOf(b, t).filter((c) => c.status !== 'inbox')
      const areas = [...new Set(b.tasks.map((x) => x.showcase?.area ?? '').filter(Boolean))]
      const r = await this.oneShot(showcasePrompt({ title: t.title, brief: t.brief, changed: cs.map((c) => c.changed || c.summary).filter(Boolean).join(' '), lines: cs.map((c) => c.title), areas }), {
        cwd: this.d.dir, model: 'haiku', tools: [], maxTurns: 1, maxBudgetUsd: 0.1, canUseTool: async () => deny('No tools here.'),
      }, '', Math.min(this.d.timeoutMs ?? 20_000, 20_000)) // Aceitar waits for this line: a stalled model must not hold it
      const c0 = cs[0]
      if (c0) this.d.svc.mutate((x) => { find(x, c0.id).costUsd += r.usd }) // paid by the room's first step, like the CLAUDE.md draft
      return parseShowcase(r.text)
    } catch { return null }
  }

  // After a Send back without a line from the owner: the brain offers one, kept as a suggestion. Null when it has none.
  async learn(id: string, reason: string): Promise<Suggestion | null> {
    const line = await this.draftLine(id, reason)
    try { return line ? this.d.svc.mutate((b) => addSuggestion(b, { cardId: id, line })) : null } catch { return null }
  }

  // The owner kept the line in the Send back panel (maybe edited): it goes into CLAUDE.md now. Returns the line written, '' when it was there already.
  learnNow(id: string, line: string): string {
    const s = this.d.svc.mutate((b) => addSuggestion(b, { cardId: id, line }))
    return s ? this.acceptSuggestion(s.id) : ''
  }

  // Accept: the line goes into CLAUDE.md (atomic write) first, then the board forgets the suggestion. A write error leaves both as they were.
  acceptSuggestion(id: string): string {
    const s = findSuggestion(this.d.svc.board, id)
    const file = join(this.d.dir, 'CLAUDE.md')
    let md = ''
    try { md = readFileSync(file, 'utf8') } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw new Error(`CLAUDE.md cannot be read (${(e as Error).message})`) }
    writeAtomic(file, appendLearned(md, s.line))
    this.d.svc.mutate((b) => { takeSuggestion(b, id) })
    return s.line
  }

  dropSuggestion(id: string): void { this.d.svc.mutate((b) => { dropSuggestion(b, id) }) }
}
