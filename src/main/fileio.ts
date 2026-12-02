import * as fs from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { isAbsolute } from 'node:path'
import { decode, encode, NotUtf8Error } from '../shared/codec'
import type { ReadResult, WriteRequest, WriteResult } from '../shared/api'

const code = (e: unknown) => (e as NodeJS.ErrnoException).code
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e))

export async function readTextFile(path: string): Promise<ReadResult> {
  try {
    const st = await fs.stat(path)
    if (st.isDirectory()) return { kind: 'directory', path }
    return { kind: 'ok', path, ...decode(await fs.readFile(path)), mtimeMs: st.mtimeMs }
  } catch (e) {
    if (e instanceof NotUtf8Error) return { kind: 'not-utf8', path }
    if (code(e) === 'ENOENT') return { kind: 'missing', path }
    throw e
  }
}

const PREVIEW_MAX = 64 * 1024
export const NOT_TEXT = 'Binary or non-UTF-8 file'

export async function readPreview(path: unknown, maxBytes: unknown): Promise<string> {
  if (typeof path !== 'string' || !isAbsolute(path) || path.includes('\0')) throw new Error('Invalid path')
  const n = Math.min(PREVIEW_MAX, Math.max(0, Math.floor(Number(maxBytes)) || 0))
  const fh = await fs.open(path, 'r')
  try {
    const { buffer, bytesRead } = await fh.read(Buffer.alloc(n), 0, n, 0)
    // a full read can end inside a multi-byte character: retry dropping up to 3 trailing bytes
    for (let cut = 0; cut <= (bytesRead === n ? 3 : 0) && cut <= bytesRead; cut++) {
      try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, bytesRead - cut)) } catch { /* retry shorter */ }
    }
    return NOT_TEXT
  } finally { await fh.close() }
}

export async function writeTextFile(req: WriteRequest): Promise<WriteResult> {
  const tmp = `${req.path}.urus-tmp-${randomBytes(6).toString('hex')}`
  try {
    if (req.mustNotExist && (await fs.stat(req.path).then(() => true, () => false))) return { kind: 'exists' }
    if (!req.force && req.expectedMtimeMs !== null) {
      // arquivo sumido conta como mudado
      const mtime = await fs.stat(req.path).then((s) => s.mtimeMs, () => null)
      if (mtime !== req.expectedMtimeMs) return { kind: 'changed-on-disk' }
    }
    const fh = await fs.open(tmp, 'wx')
    try {
      await fh.writeFile(encode(req.text, req.eol, req.bom))
      await fh.sync()
    } finally {
      await fh.close()
    }
    await fs.rename(tmp, req.path)
    return { kind: 'ok', mtimeMs: (await fs.stat(req.path)).mtimeMs }
  } catch (e) {
    await fs.rm(tmp, { force: true }).catch(() => {})
    return { kind: 'error', message: msg(e) }
  }
}
