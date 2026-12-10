import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PREVIEW_URL } from '../../shared/board'
import { clampParallel } from '../../shared/worktree'
import { AUTONOMY, REVIEW_POLICIES, type Autonomy, type ReviewPolicy } from '../../shared/review'
import { ASKING, type Asking } from '../../shared/triagem'
import { EFFORTS, MODELS, PERM_MODES, type Effort, type Model, type PermMode } from '../../shared/claude'

// Urus's own notes about a session. The conversation itself lives in the SDK's transcript.
export interface SessionMeta { title?: string; archived?: boolean; created: number; active?: number; started: boolean; mode: PermMode; model: Model; effort: Effort; cost?: number /* dollars this chat has used, summed over its processes */ }
type Meta = Record<string, SessionMeta>

// Lenient read for display: missing or damaged reads as {}.
const read = (file: string): unknown => { try { return JSON.parse(readFileSync(file, 'utf8')) } catch { return {} } }

// A damaged file is copied to <file>.bad-<n> once (same content is not copied twice).
export function keepBad(file: string): void {
  let text: string
  try { text = readFileSync(file, 'utf8') } catch { return }
  for (let n = 1; ; n++) {
    const bad = `${file}.bad-${n}`
    if (!existsSync(bad)) { try { copyFileSync(file, bad) } catch { /* best effort */ } return }
    try { if (readFileSync(bad, 'utf8') === text) return } catch { /* try the next */ }
  }
}

// Read before a write: missing is {}, but a damaged file is kept as .bad-<n> and the write is refused.
function readForWrite(file: string): Record<string, unknown> {
  let text: string
  try { text = readFileSync(file, 'utf8') } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw new Error(`${file} cannot be read (${(e as Error).message}); Urus will not write over it.`)
  }
  try {
    const j = JSON.parse(text) as unknown
    if (j && typeof j === 'object' && !Array.isArray(j)) return j as Record<string, unknown>
  } catch { /* fall through */ }
  keepBad(file)
  throw new Error(`${file} is damaged. A copy was kept as ${file}.bad-N; fix or remove the file, Urus will not write over it.`)
}

export function writeJsonAtomic(file: string, v: unknown): void {
  mkdirSync(join(file, '..'), { recursive: true })
  const tmp = file + '.tmp'
  writeFileSync(tmp, JSON.stringify(v, null, 2))
  renameSync(tmp, file)
}
const write = writeJsonAtomic

// Only what the UI offers is accepted from disk: a cloned repo can plant this file (never bypassPermissions).
function cleanMeta(v: unknown): SessionMeta | null {
  if (!v || typeof v !== 'object') return null
  const m = v as Record<string, unknown>
  const pick = <T extends string>(list: readonly T[], x: unknown, d: T): T => list.find((i) => i === x) ?? d
  return {
    ...(typeof m.title === 'string' ? { title: m.title } : {}),
    ...(m.archived === true ? { archived: true } : {}),
    created: typeof m.created === 'number' ? m.created : 0,
    ...(typeof m.active === 'number' ? { active: m.active } : {}),
    ...(typeof m.cost === 'number' && m.cost > 0 ? { cost: m.cost } : {}),
    started: m.started === true,
    mode: pick(PERM_MODES, m.mode, 'plan'),
    model: pick(MODELS, m.model, 'opus'),
    effort: pick(EFFORTS, m.effort, 'high'),
  }
}

// <project>/.urus/sessions.json (gitignored by the projects store)
export class SessionMetaStore {
  constructor(private dir: string) {}
  private get file() { return join(this.dir, '.urus', 'sessions.json') }
  private raw(): { sessions?: Meta; cards?: Record<string, string> } { return read(this.file) as { sessions?: Meta; cards?: Record<string, string> } }
  all(): Meta {
    return this.clean(this.raw().sessions)
  }
  private clean(src: unknown): Meta {
    const out: Meta = {}
    if (src && typeof src === 'object') for (const [id, v] of Object.entries(src)) { const m = cleanMeta(v); if (m) out[id] = m }
    return out
  }
  private rawForWrite(): { sessions?: unknown; cards?: Record<string, string> } { return readForWrite(this.file) as { sessions?: unknown; cards?: Record<string, string> } }
  get(id: string): SessionMeta | undefined { return this.all()[id] }
  put(id: string, patch: Partial<SessionMeta>): SessionMeta {
    const j = this.rawForWrite()
    const all = this.clean(j.sessions)
    const cur: SessionMeta = all[id] ?? { created: Date.now(), started: false, mode: 'plan', model: 'opus', effort: 'high' }
    all[id] = cleanMeta({ ...cur, ...patch }) ?? cur
    write(this.file, { ...j, sessions: all })
    return all[id]
  }
  // card id -> the SDK session of its worker, so Send back can resume it
  cardSession(card: string): string | undefined {
    const v = this.raw().cards?.[card]
    return typeof v === 'string' ? v : undefined
  }
  setCardSession(card: string, id: string): void {
    const j = this.rawForWrite()
    write(this.file, { ...j, cards: { ...(j.cards ?? {}), [card]: id } })
  }
}

// Per-project settings live beside the project's own notes in .urus/project.json; other keys are kept.
export function readBudget(dir: string): number | null {
  const v = (read(join(dir, '.urus', 'project.json')) as { budgetUsd?: unknown }).budgetUsd
  return typeof v === 'number' && v >= 0.1 && v <= 1000 ? v : null
}

export function writeBudget(dir: string, usd: number | null): void {
  const file = join(dir, '.urus', 'project.json')
  const j = readForWrite(file)
  if (usd === null) delete j.budgetUsd; else j.budgetUsd = usd
  write(file, j)
}

const projectJson = (dir: string) => join(dir, '.urus', 'project.json')
export function patchProject(dir: string, f: (j: Record<string, unknown>) => void): void {
  const j = readForWrite(projectJson(dir))
  f(j)
  write(projectJson(dir), j)
}

export const DEFAULT_CARD_BUDGET = 2
export function readCardBudget(dir: string): number {
  const v = (read(projectJson(dir)) as { cardBudgetUsd?: unknown }).cardBudgetUsd
  return typeof v === 'number' && v >= 0.1 && v <= 1000 ? v : DEFAULT_CARD_BUDGET
}
export const writeCardBudget = (dir: string, usd: number | null): void => patchProject(dir, (j) => { if (usd === null) delete j.cardBudgetUsd; else j.cardBudgetUsd = usd })

// how many tasks may run at once (1 to 3, default 1)
export const readParallel = (dir: string): number => clampParallel((read(projectJson(dir)) as { parallelTasks?: unknown }).parallelTasks)
export const writeParallel = (dir: string, n: number): void => patchProject(dir, (j) => { if (clampParallel(n) === 1) delete j.parallelTasks; else j.parallelTasks = clampParallel(n) })

// project.json "asking" ("Quanto me perguntar": tudo | plano | essencial, default plano). P5 wires the Chef tab to it; the counter reads it now: tudo skips the triage.
export const readAsking = (dir: string): Asking => ASKING.find((p) => p === (read(projectJson(dir)) as { asking?: unknown }).asking) ?? 'plano'
export const writeAsking = (dir: string, v: Asking): void => patchProject(dir, (j) => { if (v === 'plano') delete j.asking; else j.asking = v })

// project.json "reviewer" (off | risky | always, default risky; a saved off reads off) and "autonomy" (ask | edits, default ask); anything else on disk reads as the default
export const readReviewer = (dir: string): ReviewPolicy => REVIEW_POLICIES.find((p) => p === (read(projectJson(dir)) as { reviewer?: unknown }).reviewer) ?? 'risky'
export const writeReviewer = (dir: string, v: ReviewPolicy): void => patchProject(dir, (j) => { if (v === 'risky') delete j.reviewer; else j.reviewer = v })
// null: nothing saved (the asking level decides); a saved 'ask' is the owner's explicit Perguntar and stays
export const readAutonomy = (dir: string): Autonomy | null => AUTONOMY.find((p) => p === (read(projectJson(dir)) as { autonomy?: unknown }).autonomy) ?? null
export const writeAutonomy = (dir: string, v: Autonomy): void => patchProject(dir, (j) => { j.autonomy = v })

// project.json "preview": { command, url } starts the app for the photos of a room; the owner wrote it, so it needs no extra yes
export function readPreviewCommand(dir: string): { command: string; url: string } | null {
  const p = (read(projectJson(dir)) as { preview?: { command?: unknown; url?: unknown } }).preview
  return p && typeof p.command === 'string' && p.command.trim() && typeof p.url === 'string' && PREVIEW_URL.test(p.url) ? { command: p.command.trim().slice(0, 300), url: p.url } : null
}

// molds the brain may not pull (the file stays; only the toggle is stored)
export function readMoldsOff(dir: string): string[] {
  const v = (read(projectJson(dir)) as { moldsOff?: unknown }).moldsOff
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}
export const writeMoldsOff = (dir: string, off: string[]): void => patchProject(dir, (j) => { if (off.length) j.moldsOff = off; else delete j.moldsOff })
