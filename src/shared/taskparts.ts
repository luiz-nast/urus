// Pure pieces of the Task view: the rows of `git diff --stat`, the note to the builder, and what a check proves in plain words.
import type { Finding } from './review'

export interface StatRow { file: string; add: number; del: number }
/** Rows of `git diff --stat` ("src/a.ts | 12 ++++---"); the bar is split in the same share as the + and - marks. */
export function parseStat(text: string): StatRow[] {
  const out: StatRow[] = []
  for (const l of text.split('\n')) {
    const m = /^\s*(.+?)\s+\|\s+(\d+)\s*([+-]*)\s*$/.exec(l)
    if (!m) continue
    const n = Number(m[2])
    const p = (m[3].match(/\+/g) ?? []).length
    const q = (m[3].match(/-/g) ?? []).length
    const add = p + q ? Math.round((n * p) / (p + q)) : n
    out.push({ file: m[1], add, del: n - add })
  }
  return out
}

/** One bullet per ticked finding: the start of the note to the builder. A dismissed finding is never listed. */
export const findingBullets = (fs: Finding[], picked: Iterable<number>): string =>
  [...picked].sort((a, b) => a - b).map((i) => fs[i]).filter((f) => f && !f.dismissed).map((f) => `- ${f.summary}${f.file ? ` (${f.file}${f.line ? `, line ${f.line}` : ''})` : ''}`).join('\n')

/** What passing this command shows, in words a non-programmer can judge. The command stays as the second line. */
export function passText(command: string): string {
  const c = command.toLowerCase()
  if (/typecheck|type-check|\btsc\b|cargo check|mypy|pyright/.test(c)) return 'The code compiles with no type errors.'
  if (/\btest\b|pytest|jest|vitest|go test/.test(c)) return 'The tests pass.'
  if (/lint|ruff|eslint|vet|clippy/.test(c)) return 'The linter reports nothing wrong.'
  if (/build/.test(c)) return 'The project builds.'
  return 'The command succeeds.'
}

/** The Tasks list filter: a stage chip ("all", "needs" or a stage) and the "/" text, which looks in the id, the title and what the task does now. */
export interface RowLike { id: string; title: string; now: string; group: string; needs: number }
export function rowMatches(r: RowLike, chip: string, query: string): boolean {
  const q = query.trim().toLowerCase()
  const inChip = chip === 'all' || (chip === 'needs' ? r.needs > 0 : r.group === chip)
  return inChip && (!q || `${r.id} ${r.title} ${r.now}`.toLowerCase().includes(q))
}
