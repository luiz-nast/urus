import { test, expect, beforeAll, afterAll } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isAbsolutePath, listDir, listFiles, sortEntries } from '../src/main/files'

test('sortEntries: dirs first, case-insensitive', () => {
  const r = sortEntries([
    { name: 'b.txt', isDir: false }, { name: 'Zeta', isDir: true },
    { name: 'A.txt', isDir: false }, { name: 'alpha', isDir: true },
  ])
  expect(r.map((e) => e.name)).toEqual(['alpha', 'Zeta', 'A.txt', 'b.txt'])
})

test('isAbsolutePath validates input', () => {
  expect(isAbsolutePath('C:\\x\\y')).toBe(true)
  expect(isAbsolutePath('rel\\y')).toBe(false)
  expect(isAbsolutePath(42)).toBe(false)
  expect(isAbsolutePath('C:\\x\0y')).toBe(false)
  expect(isAbsolutePath('')).toBe(false)
})

let root: string
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'urus-files-'))
  for (const d of ['src', 'node_modules/pkg', '.git/objects', 'out', 'dist', 'src/deep']) mkdirSync(join(root, d), { recursive: true })
  for (const f of ['a.txt', 'src/b.ts', 'src/deep/c.ts', 'node_modules/pkg/i.js', '.git/HEAD', 'out/o.js', 'dist/d.js'])
    writeFileSync(join(root, f), 'x')
})
afterAll(() => rmSync(root, { recursive: true, force: true }))

test('listFiles skips ignored folders and uses / separators', async () => {
  const r = await listFiles(root)
  expect(r.kind).toBe('ok')
  if (r.kind !== 'ok') return
  expect([...r.files].sort()).toEqual(['a.txt', 'src/b.ts', 'src/deep/c.ts'])
  expect(r.truncated).toBe(false)
})

test('listFiles stops at the cap and flags truncated', async () => {
  const r = await listFiles(root, 2)
  expect(r.kind === 'ok' && r.files.length).toBe(2)
  expect(r.kind === 'ok' && r.truncated).toBe(true)
  const exact = await listFiles(root, 3)
  expect(exact.kind === 'ok' && exact.truncated).toBe(false)
})

test('listDir returns sorted entries; errors are typed, not thrown', async () => {
  const r = await listDir(root)
  expect(r.kind === 'ok' && r.entries.map((e) => e.name)).toEqual(['.git', 'dist', 'node_modules', 'out', 'src', 'a.txt'])
  const bad = await listDir(join(root, 'nope'))
  expect(bad.kind).toBe('error')
  const file = await listDir(join(root, 'a.txt'))
  expect(file.kind).toBe('error')
  expect((await listDir('rel')).kind).toBe('error')
  expect((await listFiles('rel')).kind).toBe('error')
})
