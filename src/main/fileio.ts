import * as fs from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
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
