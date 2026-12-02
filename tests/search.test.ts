import { afterAll, beforeAll, expect, test } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { searchContent } from '../src/main/projects/search'

let root: string
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'urus-search-'))
  for (const d of ['src', 'node_modules/p', '.git', 'dist', '.urus']) mkdirSync(join(root, d), { recursive: true })
  writeFileSync(join(root, 'a.txt'), 'hello World\nnothing\nworld again')
  writeFileSync(join(root, 'src', 'b.ts'), 'const x = "WORLD"\r\nconst y = 1')
  writeFileSync(join(root, 'node_modules/p/i.js'), 'world')
  writeFileSync(join(root, '.git', 'HEAD'), 'world')
  writeFileSync(join(root, 'dist', 'd.js'), 'world')
  writeFileSync(join(root, '.urus', 'board.json'), 'world')
  writeFileSync(join(root, 'bin.dat'), Buffer.from([0x77, 0x6f, 0x72, 0x6c, 0x64, 0x00, 0x01]))
  writeFileSync(join(root, 'big.txt'), 'world\n' + 'x'.repeat(1_100_000))
  writeFileSync(join(root, 'latin1.txt'), Buffer.from('world caf\xe9', 'latin1'))
})
afterAll(() => rmSync(root, { recursive: true, force: true }))

test('finds hits case-insensitively with relative paths and 1-based lines', async () => {
  const r = await searchContent(root, 'world')
  expect(r.kind).toBe('ok')
  if (r.kind !== 'ok') return
  expect(r.truncated).toBe(false)
  expect(r.hits.map((h) => `${h.file}:${h.line}`).sort()).toEqual(['a.txt:1', 'a.txt:3', 'src/b.ts:1'])
  expect(r.hits.find((h) => h.file === 'src/b.ts')!.text).toBe('const x = "WORLD"') // CR trimmed
})

test('skips ignored folders, binary, over 1 MB and non-UTF-8 files', async () => {
  const r = await searchContent(root, 'world')
  const files = r.kind === 'ok' ? new Set(r.hits.map((h) => h.file)) : new Set()
  for (const f of ['node_modules/p/i.js', '.git/HEAD', 'dist/d.js', '.urus/board.json', 'bin.dat', 'big.txt', 'latin1.txt']) expect(files.has(f)).toBe(false)
})

test('caps the hits and flags truncation', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-search-cap-'))
  try {
    writeFileSync(join(dir, 'many.txt'), Array.from({ length: 700 }, () => 'needle').join('\n'))
    const r = await searchContent(dir, 'needle')
    expect(r).toMatchObject({ kind: 'ok', truncated: true })
    expect(r.kind === 'ok' && r.hits.length).toBe(500)
    const small = await searchContent(dir, 'needle', { cap: 5 })
    expect(small.kind === 'ok' && small.hits.length).toBe(5)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('cancel stops the walk', async () => {
  expect(await searchContent(root, 'world', { cancelled: () => true })).toEqual({ kind: 'cancelled' })
})

test('bad input and missing root', async () => {
  expect((await searchContent(root, '')).kind).toBe('error')
  expect((await searchContent(root, 'x'.repeat(300))).kind).toBe('error')
  expect((await searchContent('rel\\path', 'x')).kind).toBe('error')
  expect((await searchContent(join(root, 'nope'), 'x')).kind).toBe('error')
})
