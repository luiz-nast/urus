import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { BoardService, boardFile, saveBoard } from '../src/main/board/service'
import { readBudget, SessionMetaStore, writeBudget, writeMoldsOff } from '../src/main/claude/meta'
import { ProjectStore } from '../src/main/projects/store'
import { emptyBoard } from '../src/shared/board'

let tmp: string
beforeEach(() => { tmp = mkdtempSync(join(tmpdir(), 'urus-safe-')) })
afterEach(() => rmSync(tmp, { recursive: true, force: true }))
const urus = (...p: string[]) => join(tmp, '.urus', ...p)
const plant = (name: string, text: string) => { mkdirSync(urus(), { recursive: true }); writeFileSync(urus(name), text) }
const bads = (name: string) => readdirSync(urus()).filter((f) => f.startsWith(name + '.bad-'))

describe('shelves.json', () => {
  test('a damaged file is kept as .bad-1, defaults load, and saves are atomic', () => {
    plant('shelves.json', '{"shelves":[{"id":"a","na')
    const s = new ProjectStore(tmp)
    expect(bads('shelves.json')).toEqual(['shelves.json.bad-1'])
    expect(readFileSync(urus('shelves.json.bad-1'), 'utf8')).toBe('{"shelves":[{"id":"a","na')
    expect(s.apply({ op: 'addShelf', name: 'Later' }).kind).toBe('ok')
    expect(JSON.parse(readFileSync(urus('shelves.json'), 'utf8')).shelves).toHaveLength(2)
    expect(readdirSync(urus()).some((f) => f.endsWith('.tmp'))).toBe(false)
    new ProjectStore(tmp) // a good file makes no new copy
    expect(bads('shelves.json')).toHaveLength(1)
  })
})

describe('sessions.json and project.json', () => {
  test('a damaged file is never written over', () => {
    plant('sessions.json', '{"sessions": {')
    const m = new SessionMetaStore(tmp)
    expect(() => m.put('x', { title: 't' })).toThrow(/damaged/)
    expect(() => m.setCardSession('C-1', 'y')).toThrow(/damaged/)
    expect(readFileSync(urus('sessions.json'), 'utf8')).toBe('{"sessions": {')
    expect(bads('sessions.json')).toHaveLength(1)
    plant('project.json', '{"name": "Mine", "budg')
    expect(() => writeBudget(tmp, 5)).toThrow(/damaged/)
    expect(() => writeMoldsOff(tmp, ['a'])).toThrow(/damaged/)
    expect(readFileSync(urus('project.json'), 'utf8')).toBe('{"name": "Mine", "budg')
  })
  test('touchOpened keeps other keys and leaves a damaged project.json alone', () => {
    const s = new ProjectStore(tmp)
    mkdirSync(join(tmp, 'app', '.urus'), { recursive: true })
    const f = join(tmp, 'app', '.urus', 'project.json')
    writeFileSync(f, JSON.stringify({ name: 'App', budgetUsd: 3 }))
    s.touchOpened('app')
    const j = JSON.parse(readFileSync(f, 'utf8'))
    expect(j).toMatchObject({ name: 'App', budgetUsd: 3 })
    expect(typeof j.lastOpened).toBe('number')
    writeFileSync(f, '{oops')
    s.touchOpened('app')
    expect(readFileSync(f, 'utf8')).toBe('{oops')
  })
  test('permission mode from disk is limited to what the UI offers', () => {
    plant('sessions.json', JSON.stringify({ sessions: {
      a: { created: 1, started: true, mode: 'bypassPermissions', model: 'gpt', effort: 'max', title: 'x' },
      b: { created: 2, started: true, mode: 'acceptEdits', model: 'haiku', effort: 'low' },
      c: 'junk',
    } }))
    const m = new SessionMetaStore(tmp)
    expect(m.get('a')).toMatchObject({ mode: 'plan', model: 'opus', effort: 'high', started: true, title: 'x' })
    expect(m.get('b')).toMatchObject({ mode: 'acceptEdits', model: 'haiku', effort: 'low' })
    expect(m.get('c')).toBeUndefined()
    expect(m.put('a', { title: 'y' }).mode).toBe('plan')
  })
  test('readBudget uses the 0.10 to 1000 rule', () => {
    for (const [v, want] of [[1e9, null], [0.01, null], [0.1, 0.1], [1000, 1000], ['5', null]] as const) {
      plant('project.json', JSON.stringify({ budgetUsd: v }))
      expect(readBudget(tmp)).toBe(want)
    }
  })
})

describe('board.json changed on disk', () => {
  test('mutate reloads a newer file instead of overwriting it', () => {
    const svc = new BoardService(tmp)
    svc.mutate(() => 0)
    const other = emptyBoard()
    other.cards.push({ id: 'C-9', title: 'from git', status: 'ready' } as never)
    saveBoard(tmp, other)
    const t = new Date(statSync(boardFile(tmp)).mtimeMs + 5000)
    utimesSync(boardFile(tmp), t, t)
    svc.mutate(() => 0)
    expect(svc.board.cards.map((c) => c.id)).toContain('C-9')
    expect(JSON.parse(readFileSync(boardFile(tmp), 'utf8')).cards.map((c: { id: string }) => c.id)).toContain('C-9')
  })
})
