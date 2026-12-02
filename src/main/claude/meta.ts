import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Effort, Model, PermMode } from '../../shared/claude'

// Urus's own notes about a session. The conversation itself lives in the SDK's transcript.
export interface SessionMeta { title?: string; archived?: boolean; created: number; started: boolean; mode: PermMode; model: Model; effort: Effort }
type Meta = Record<string, SessionMeta>

const read = (file: string): unknown => { try { return JSON.parse(readFileSync(file, 'utf8')) } catch { return {} } }
function write(file: string, v: unknown): void {
  mkdirSync(join(file, '..'), { recursive: true })
  const tmp = file + '.tmp'
  writeFileSync(tmp, JSON.stringify(v, null, 2))
  renameSync(tmp, file)
}

// <project>/.urus/sessions.json (gitignored by the projects store)
export class SessionMetaStore {
  constructor(private dir: string) {}
  private get file() { return join(this.dir, '.urus', 'sessions.json') }
  private raw(): { sessions?: Meta; cards?: Record<string, string> } { return read(this.file) as { sessions?: Meta; cards?: Record<string, string> } }
  all(): Meta {
    const j = this.raw()
    return j.sessions && typeof j.sessions === 'object' ? j.sessions : {}
  }
  get(id: string): SessionMeta | undefined { return this.all()[id] }
  put(id: string, patch: Partial<SessionMeta>): SessionMeta {
    const j = this.raw()
    const all = this.all()
    const cur: SessionMeta = all[id] ?? { created: Date.now(), started: false, mode: 'plan', model: 'opus', effort: 'high' }
    all[id] = { ...cur, ...patch }
    write(this.file, { ...j, sessions: all })
    return all[id]
  }
  // card id -> the SDK session of its worker, so Send back can resume it
  cardSession(card: string): string | undefined {
    const v = this.raw().cards?.[card]
    return typeof v === 'string' ? v : undefined
  }
  setCardSession(card: string, id: string): void {
    const j = this.raw()
    write(this.file, { ...j, cards: { ...(j.cards ?? {}), [card]: id } })
  }
}

// Per-project settings live beside the project's own notes in .urus/project.json; other keys are kept.
export function readBudget(dir: string): number | null {
  const v = (read(join(dir, '.urus', 'project.json')) as { budgetUsd?: unknown }).budgetUsd
  return typeof v === 'number' && v > 0 ? v : null
}

export function writeBudget(dir: string, usd: number | null): void {
  const file = join(dir, '.urus', 'project.json')
  const j = read(file) as Record<string, unknown>
  if (usd === null) delete j.budgetUsd; else j.budgetUsd = usd
  write(file, j)
}

const projectJson = (dir: string) => join(dir, '.urus', 'project.json')
function patchProject(dir: string, f: (j: Record<string, unknown>) => void): void {
  const j = read(projectJson(dir)) as Record<string, unknown>
  f(j)
  write(projectJson(dir), j)
}

export const DEFAULT_CARD_BUDGET = 2
export function readCardBudget(dir: string): number {
  const v = (read(projectJson(dir)) as { cardBudgetUsd?: unknown }).cardBudgetUsd
  return typeof v === 'number' && v >= 0.1 && v <= 1000 ? v : DEFAULT_CARD_BUDGET
}
export const writeCardBudget = (dir: string, usd: number | null): void => patchProject(dir, (j) => { if (usd === null) delete j.cardBudgetUsd; else j.cardBudgetUsd = usd })

// molds the brain may not pull (the file stays; only the toggle is stored)
export function readMoldsOff(dir: string): string[] {
  const v = (read(projectJson(dir)) as { moldsOff?: unknown }).moldsOff
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}
export const writeMoldsOff = (dir: string, off: string[]): void => patchProject(dir, (j) => { if (off.length) j.moldsOff = off; else delete j.moldsOff })
