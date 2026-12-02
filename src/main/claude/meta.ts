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
  all(): Meta {
    const j = read(this.file) as { sessions?: Meta }
    return j.sessions && typeof j.sessions === 'object' ? j.sessions : {}
  }
  get(id: string): SessionMeta | undefined { return this.all()[id] }
  put(id: string, patch: Partial<SessionMeta>): SessionMeta {
    const all = this.all()
    const cur: SessionMeta = all[id] ?? { created: Date.now(), started: false, mode: 'plan', model: 'opus', effort: 'high' }
    all[id] = { ...cur, ...patch }
    write(this.file, { sessions: all })
    return all[id]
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
