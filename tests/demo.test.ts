import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, test } from 'vitest'
import { readDemo } from '../src/main/board/demo'

const plant = (json: unknown): string => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-demo-'))
  mkdirSync(join(dir, '.urus'))
  writeFileSync(join(dir, '.urus', 'demo-live.json'), JSON.stringify(json))
  return dir
}
afterEach(() => { delete process.env.URUS_DEMO })

test('without URUS_DEMO the file is never read', () => {
  expect(readDemo(plant({ asks: [] }))).toBeNull()
})
test('a planted file with the wrong shapes cannot break the snapshot', () => {
  process.env.URUS_DEMO = '1'
  const d = readDemo(plant({ worktrees: 'T-1', reviewing: { a: 1 }, cards: [1], running: 5, brain: 3, stops: ['x'] }))
  expect(d).toEqual({ cards: {}, asks: [], running: null, reviewing: [], shooting: [], worktrees: [], brain: '', stops: {} })
})
