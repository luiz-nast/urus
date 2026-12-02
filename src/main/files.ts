import { readdir } from 'node:fs/promises'
import { win32 } from 'node:path'
import type { DirEntry, ListDirResult, ListFilesResult } from '../shared/api'

export const IGNORED = new Set(['.git', 'node_modules', 'out', 'dist'])
export const FILE_CAP = 20000

// IPC input is untrusted: only absolute, NUL-free strings reach the filesystem
export function isAbsolutePath(p: unknown): p is string {
  return typeof p === 'string' && p.length > 0 && p.length <= 4096 && !p.includes('\0') && win32.isAbsolute(p)
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' }) || (a < b ? -1 : a > b ? 1 : 0)

export function sortEntries(entries: DirEntry[]): DirEntry[] {
  return entries.slice().sort((a, b) => Number(b.isDir) - Number(a.isDir) || byName(a.name, b.name))
}

function failure(e: unknown, p: string): { kind: 'error'; message: string } {
  const code = (e as NodeJS.ErrnoException)?.code
  return { kind: 'error', message: `Cannot read "${win32.basename(p) || p}"${code ? `: ${code}` : ''}` }
}

export async function listDir(path: unknown): Promise<ListDirResult> {
  if (!isAbsolutePath(path)) return { kind: 'error', message: 'E480: Path must be absolute' }
  try {
    const ds = await readdir(path, { withFileTypes: true })
    return { kind: 'ok', entries: sortEntries(ds.map((d) => ({ name: d.name, isDir: d.isDirectory() }))) }
  } catch (e) {
    return failure(e, path)
  }
}

// Breadth first, so a truncated list keeps the shallow files. Symlinks are skipped (no loops).
export async function listFiles(root: unknown, cap = FILE_CAP): Promise<ListFilesResult> {
  if (!isAbsolutePath(root)) return { kind: 'error', message: 'E480: Path must be absolute' }
  const files: string[] = []
  const queue = ['']
  for (let q = 0; q < queue.length; q++) {
    const rel = queue[q]
    let ds
    try {
      ds = await readdir(rel ? win32.join(root, rel) : root, { withFileTypes: true })
    } catch (e) {
      if (q === 0) return failure(e, root)
      continue // unreadable subfolder: skip it
    }
    for (const d of ds) {
      const r = rel ? `${rel}/${d.name}` : d.name
      if (d.isDirectory()) {
        if (!IGNORED.has(d.name)) queue.push(r)
      } else if (d.isFile()) {
        if (files.length >= cap) return { kind: 'ok', files, truncated: true }
        files.push(r)
      }
    }
  }
  return { kind: 'ok', files, truncated: false }
}
