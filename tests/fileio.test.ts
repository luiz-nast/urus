import { test, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'node:fs/promises'
import * as os from 'node:os'
import * as path from 'node:path'
import { readPreview, readTextFile, writeTextFile } from '../src/main/fileio'
import { encode } from '../src/shared/codec'
import type { WriteRequest } from '../src/shared/api'

let dir: string
beforeEach(async () => { dir = await fs.mkdtemp(path.join(os.tmpdir(), 'urus-')) })
afterEach(async () => {
  for (const f of await fs.readdir(dir)) await fs.chmod(path.join(dir, f), 0o666).catch(() => {})
  await fs.rm(dir, { recursive: true, force: true })
})

const req = (p: string, o: Partial<WriteRequest> = {}): WriteRequest =>
  ({ path: p, text: 'a\nb', eol: '\n', bom: false, expectedMtimeMs: null, force: false, mustNotExist: false, ...o })

test('lê arquivo existente com mtime', async () => {
  const p = path.join(dir, 'a.txt')
  await fs.writeFile(p, 'a\r\nb\r\n')
  const r = await readTextFile(p)
  expect(r).toMatchObject({ kind: 'ok', path: p, text: 'a\nb\n', eol: '\r\n', bom: false, mixedEol: false })
  if (r.kind === 'ok') expect(r.mtimeMs).toBe((await fs.stat(p)).mtimeMs)
})
test('arquivo inexistente', async () => {
  const p = path.join(dir, 'nope')
  expect(await readTextFile(p)).toEqual({ kind: 'missing', path: p })
})
test('diretório', async () => expect(await readTextFile(dir)).toEqual({ kind: 'directory', path: dir }))
test('não UTF-8', async () => {
  const p = path.join(dir, 'b.bin')
  await fs.writeFile(p, new Uint8Array([0xff, 0xfe, 0x00]))
  expect(await readTextFile(p)).toEqual({ kind: 'not-utf8', path: p })
})
test('grava e devolve novo mtime', async () => {
  const p = path.join(dir, 'w.txt')
  const r = await writeTextFile(req(p, { text: 'x\ny', eol: '\r\n', bom: true }))
  expect(r.kind).toBe('ok')
  expect(new Uint8Array(await fs.readFile(p))).toEqual(encode('x\ny', '\r\n', true))
  if (r.kind === 'ok') expect(r.mtimeMs).toBe((await fs.stat(p)).mtimeMs)
  expect(await fs.readdir(dir)).toEqual(['w.txt'])
})
test('recusa se mtime mudou', async () => {
  const p = path.join(dir, 'w.txt')
  await fs.writeFile(p, 'orig')
  const r = await writeTextFile(req(p, { expectedMtimeMs: 1 }))
  expect(r).toEqual({ kind: 'changed-on-disk' })
  expect(await fs.readFile(p, 'utf8')).toBe('orig')
})
test('force ignora mtime', async () => {
  const p = path.join(dir, 'w.txt')
  await fs.writeFile(p, 'orig')
  expect((await writeTextFile(req(p, { expectedMtimeMs: 1, force: true }))).kind).toBe('ok')
  expect(await fs.readFile(p, 'utf8')).toBe('a\nb')
})
test('expectedMtimeMs null grava arquivo novo', async () => {
  const p = path.join(dir, 'new.txt')
  expect((await writeTextFile(req(p))).kind).toBe('ok')
  expect(await fs.readFile(p, 'utf8')).toBe('a\nb')
})
test('mustNotExist com arquivo existente', async () => {
  const p = path.join(dir, 'w.txt')
  await fs.writeFile(p, 'orig')
  expect(await writeTextFile(req(p, { mustNotExist: true }))).toEqual({ kind: 'exists' })
  expect(await fs.readFile(p, 'utf8')).toBe('orig')
})
test('diretório pai inexistente', async () => {
  const r = await writeTextFile(req(path.join(dir, 'no', 'x.txt')))
  expect(r.kind).toBe('error')
  if (r.kind === 'error') expect(r.message).not.toBe('')
})
test('somente leitura não deixa temporário', async () => {
  const p = path.join(dir, 'ro.txt')
  await fs.writeFile(p, 'orig')
  await fs.chmod(p, 0o444)
  expect((await writeTextFile(req(p))).kind).toBe('error')
  expect((await fs.readdir(dir)).filter((f) => f.includes('.urus-tmp-'))).toEqual([])
})

test('readPreview: bounded prefix, cut chars, binary, bad paths', async () => {
  const p = path.join(dir, 'big.txt')
  await fs.writeFile(p, 'é'.repeat(40000))
  expect((await readPreview(p, 1e9)).length).toBe(32768)
  expect(await readPreview(p, 3)).toBe('é')
  await fs.writeFile(p, Buffer.from([0xff, 0xfe, 0x00, 0x80]))
  expect(await readPreview(p, 100)).toBe('Binary or non-UTF-8 file')
  await expect(readPreview('rel.txt', 10)).rejects.toThrow()
  await expect(readPreview(p + '\0x', 10)).rejects.toThrow()
})
