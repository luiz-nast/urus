import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CHECK_FILES } from '../../shared/checks'

// the files detectChecks reads; a file that is missing is left out, a huge one is cut
export function readCheckFiles(dir: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const f of CHECK_FILES) { try { out[f] = readFileSync(join(dir, f), 'utf8').slice(0, 200_000) } catch { /* not there */ } }
  return out
}
