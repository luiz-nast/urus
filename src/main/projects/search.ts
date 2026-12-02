import { readdir, readFile, stat } from 'node:fs/promises'
import { win32 } from 'node:path'
import type { SearchHit, SearchResult } from '../../shared/projects'
import { IGNORED, isAbsolutePath } from '../files'

export const HIT_CAP = 500
export const MAX_FILE_BYTES = 1024 * 1024
const SKIP = new Set([...IGNORED, '.urus'])

// Text search over one folder tree. Skips ignored folders, symlinks, binary (NUL in the first 8 KB),
// files over 1 MB and anything that is not valid UTF-8. `cancelled` is polled between files.
export async function searchContent(
  root: unknown,
  query: unknown,
  opts: { cap?: number; cancelled?: () => boolean } = {},
): Promise<SearchResult> {
  if (!isAbsolutePath(root)) return { kind: 'error', message: 'Path must be absolute' }
  if (typeof query !== 'string' || query.length === 0 || query.length > 200) return { kind: 'error', message: 'Search text must be 1 to 200 characters' }
  const cap = opts.cap ?? HIT_CAP
  const q = query.toLowerCase()
  const hits: SearchHit[] = []
  const queue = ['']
  for (let i = 0; i < queue.length; i++) {
    const rel = queue[i]
    let ds
    try {
      ds = await readdir(rel ? win32.join(root, rel) : root, { withFileTypes: true })
    } catch {
      if (i === 0) return { kind: 'error', message: 'Cannot read the project folder' }
      continue
    }
    for (const d of ds) {
      if (opts.cancelled?.()) return { kind: 'cancelled' }
      const r = rel ? `${rel}/${d.name}` : d.name
      if (d.isDirectory()) { if (!SKIP.has(d.name)) queue.push(r); continue }
      if (!d.isFile()) continue
      const abs = win32.join(root, rel, d.name)
      let buf: Buffer
      try {
        if ((await stat(abs)).size > MAX_FILE_BYTES) continue
        buf = await readFile(abs)
      } catch { continue }
      if (buf.subarray(0, 8000).includes(0)) continue
      const text = buf.toString('utf8')
      if (text.includes('�')) continue
      const lines = text.split('\n')
      for (let n = 0; n < lines.length; n++) {
        if (!lines[n].toLowerCase().includes(q)) continue
        if (hits.length >= cap) return { kind: 'ok', hits, truncated: true }
        hits.push({ file: r, line: n + 1, text: lines[n].replace(/\r$/, '').trim().slice(0, 240) })
      }
    }
  }
  return { kind: 'ok', hits, truncated: false }
}
