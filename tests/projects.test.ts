import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ProjectStore, inProject, projectDir } from '../src/main/projects/store'
import { slugify, validSlug } from '../src/shared/projects'

let tmp: string
let root: string
let store: ProjectStore
const gitCalls: { args: string[]; cwd: string }[] = []
const deps = {
  git: async (args: string[], cwd: string) => { gitCalls.push({ args, cwd }) },
  confirmMove: async () => true,
  trash: async (p: string) => { rmSync(p, { recursive: true, force: true }) },
}
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'urus-proj-'))
  root = join(tmp, 'urus-projects')
  store = new ProjectStore(root)
  gitCalls.length = 0
})
afterEach(() => rmSync(tmp, { recursive: true, force: true }))

const blank = (name: string, shelf: string | null = null) => store.create({ name, kind: 'blank', source: '', shelf }, deps)

describe('slugs', () => {
  test('slugify', () => {
    expect(slugify('My Cool App!')).toBe('my-cool-app')
    expect(slugify('  Ação  rápida ')).toBe('acao-rapida')
    expect(slugify('***')).toBe('')
  })
  test('validSlug rejects traversal, reserved names, uppercase', () => {
    for (const s of ['..', '../x', 'a/b', 'a\\b', 'Home', 'home', 'con', 'nul', 'com1', '', '-x', 'x'.repeat(60), 42, null]) expect(validSlug(s)).toBe(false)
    expect(validSlug('my-app')).toBe(true)
  })
})

describe('path guard', () => {
  test('projectDir only for valid slugs', () => {
    expect(projectDir(root, 'a')).toBe(join(root, 'a'))
    expect(() => projectDir(root, '..')).toThrow()
    expect(() => projectDir(root, 'a/..')).toThrow()
  })
  test('inProject keeps paths inside the project folder', () => {
    expect(inProject(root, 'a', 'src/x.ts')).toBe(join(root, 'a', 'src', 'x.ts'))
    expect(inProject(root, 'a', '')).toBe(join(root, 'a'))
    for (const bad of ['..', '../b/x', 'src/../../b', 'C:\\Windows', '\\\\srv\\share\\x', 'C:foo', '/etc/passwd', 'a\0b', 5]) expect(() => inProject(root, 'a', bad as string)).toThrow()
  })
})

describe('layout', () => {
  test('default shelf is "Now" and new projects land there', async () => {
    const s0 = store.state()
    expect(s0.layout.shelves.map((s) => s.name)).toEqual(['Now'])
    expect(s0.projects).toEqual([])
    const r = await blank('First')
    expect(r.kind).toBe('ok')
    const s = store.state()
    expect(s.projects.map((p) => [p.slug, p.name, p.shelf])).toEqual([['first', 'First', s.layout.default]])
  })

  test('trust: blank is trusted, git and adopted folders are not, and it persists and can be granted', async () => {
    await blank('Mine')
    const g = await store.create({ name: 'cl', kind: 'git', source: 'https://github.com/a/b.git', shelf: null }, deps)
    expect(g.kind).toBe('ok')
    expect(store.isTrusted('mine')).toBe(true)
    expect(store.isTrusted('cl')).toBe(false)
    expect(new ProjectStore(root).isTrusted('cl')).toBe(false)
    expect(() => store.setTrusted('../x')).toThrow()
    store.setTrusted('cl')
    expect(new ProjectStore(root).isTrusted('cl')).toBe(true)
  })

  test('shelves persist across instances', async () => {
    store.apply({ op: 'addShelf', name: 'Later' })
    await blank('A')
    const again = new ProjectStore(root).state()
    expect(again.layout.shelves.map((s) => s.name)).toEqual(['Now', 'Later'])
    expect(again.projects).toHaveLength(1)
  })

  test('move between shelves and reorder', async () => {
    const later = (store.apply({ op: 'addShelf', name: 'Later' }) as { shelfId: string }).shelfId
    for (const n of ['a', 'b', 'c']) await blank(n)
    store.apply({ op: 'move', slug: 'b', shelf: later })
    let s = store.state()
    expect(s.projects.filter((p) => p.shelf === later).map((p) => p.slug)).toEqual(['b'])
    store.apply({ op: 'move', slug: 'c', shelf: later, index: 0 })
    s = store.state()
    expect(s.projects.filter((p) => p.shelf === later).map((p) => p.slug)).toEqual(['c', 'b'])
    store.apply({ op: 'reorder', slug: 'c', delta: 1 })
    s = store.state()
    expect(s.projects.filter((p) => p.shelf === later).map((p) => p.slug)).toEqual(['b', 'c'])
    store.apply({ op: 'reorder', slug: 'c', delta: 5 }) // clamps
    expect(store.state().projects.filter((p) => p.shelf === later).map((p) => p.slug)).toEqual(['b', 'c'])
    expect(store.state().projects.filter((p) => p.shelf !== later).map((p) => p.slug)).toEqual(['a'])
  })

  test('delete shelf moves its projects to the default shelf', async () => {
    const later = (store.apply({ op: 'addShelf', name: 'Later' }) as { shelfId: string }).shelfId
    await blank('a', later)
    await blank('b', later)
    const def = store.state().layout.default
    const r = store.apply({ op: 'deleteShelf', id: later })
    expect(r.kind).toBe('ok')
    const s = store.state()
    expect(s.layout.shelves.map((x) => x.id)).toEqual([def])
    expect(s.projects.map((p) => p.shelf)).toEqual([def, def])
    expect(existsSync(join(root, 'a'))).toBe(true) // folders untouched
  })

  test('the default shelf cannot be deleted; setDefault changes it', () => {
    const def = store.state().layout.default
    expect(store.apply({ op: 'deleteShelf', id: def }).kind).toBe('error')
    const later = (store.apply({ op: 'addShelf', name: 'Later' }) as { shelfId: string }).shelfId
    store.apply({ op: 'setDefault', id: later })
    expect(store.state().layout.default).toBe(later)
    expect(store.apply({ op: 'deleteShelf', id: def }).kind).toBe('ok')
  })

  test('rename and validation', () => {
    const def = store.state().layout.default
    expect(store.apply({ op: 'renameShelf', id: def, name: '  Active  ' }).kind).toBe('ok')
    expect(store.state().layout.shelves[0].name).toBe('Active')
    expect(store.apply({ op: 'renameShelf', id: def, name: '   ' }).kind).toBe('error')
    expect(store.apply({ op: 'renameShelf', id: 'nope', name: 'x' }).kind).toBe('error')
    expect(store.apply({ op: 'move', slug: 'ghost', shelf: def }).kind).toBe('error')
    expect(store.apply({ op: 'addShelf', name: 'x'.repeat(100) }).kind).toBe('ok')
    expect(store.state().layout.shelves[1].name.length).toBeLessThanOrEqual(40)
  })

  test('restore (undo) puts a snapshot back', async () => {
    const later = (store.apply({ op: 'addShelf', name: 'Later' }) as { shelfId: string }).shelfId
    await blank('a')
    const snap = store.state().layout
    store.apply({ op: 'move', slug: 'a', shelf: later })
    store.apply({ op: 'deleteShelf', id: later })
    expect(store.restore(snap).kind).toBe('ok')
    const s = store.state()
    expect(s.layout.shelves.map((x) => x.id)).toContain(later)
    expect(s.projects[0].shelf).toBe(s.layout.default)
    expect(store.restore({ nonsense: true }).kind).toBe('error')
  })

  test('a folder dropped into the root appears on the default shelf; dot dirs and odd names do not', () => {
    mkdirSync(join(root, 'dropped'), { recursive: true })
    mkdirSync(join(root, '.urus'), { recursive: true })
    mkdirSync(join(root, 'Has Spaces'), { recursive: true })
    expect(store.state().projects.map((p) => p.slug)).toEqual(['dropped'])
  })
})

describe('create', () => {
  test('blank: CLAUDE.md, project.json, .gitignore, git init', async () => {
    const r = await blank('My App')
    expect(r).toEqual({ kind: 'ok', slug: 'my-app', notes: [] })
    const dir = join(root, 'my-app')
    const md = readFileSync(join(dir, 'CLAUDE.md'), 'utf8')
    expect(md).toContain('# My App')
    for (const h of ['## What this is', '## How to run', '## Conventions']) expect(md).toContain(h)
    expect(JSON.parse(readFileSync(join(dir, '.urus', 'project.json'), 'utf8')).name).toBe('My App')
    expect(readFileSync(join(dir, '.gitignore'), 'utf8')).toContain('.urus/sessions.json')
    expect(gitCalls).toEqual([{ args: ['init'], cwd: dir }])
  })

  test('blank without git still creates the project and says so', async () => {
    const r = await store.create({ name: 'x', kind: 'blank', source: '', shelf: null }, { ...deps, git: async () => { throw new Error('spawn git ENOENT') } })
    expect(r.kind).toBe('ok')
    expect((r as { notes: string[] }).notes[0]).toMatch(/git/i)
    expect(existsSync(join(root, 'x', 'CLAUDE.md'))).toBe(true)
  })

  test('duplicate, empty and reserved names are refused in plain words', async () => {
    await blank('dup')
    expect(await blank('Dup')).toMatchObject({ kind: 'error', message: expect.stringContaining('already exists') })
    expect((await blank('***')).kind).toBe('error')
    expect((await blank('Home')).kind).toBe('error')
  })

  test('git: clone through args array, rejects option-looking and odd addresses', async () => {
    const ok = await store.create({ name: 'cl', kind: 'git', source: 'https://github.com/a/b.git', shelf: null }, deps)
    expect(ok.kind).toBe('ok')
    expect(gitCalls[0]).toEqual({ args: ['clone', '--', 'https://github.com/a/b.git', join(root, 'cl')], cwd: root })
    for (const bad of ['--upload-pack=calc', '-c x=y', 'ext::sh -c calc', 'C:\\repo', 'a b', '']) {
      expect((await store.create({ name: 'z' + Math.random().toString(36).slice(2, 6), kind: 'git', source: bad, shelf: null }, deps)).kind).toBe('error')
    }
  })

  test('folder: renames (never copies) after confirmation, refuses inside root', async () => {
    const src = join(tmp, 'old-project')
    mkdirSync(src)
    writeFileSync(join(src, 'f.txt'), 'hi')
    let asked: [string, string] | null = null
    const r = await store.create({ name: 'Old', kind: 'folder', source: src, shelf: null }, { ...deps, confirmMove: async (a, b) => { asked = [a, b]; return true } })
    expect(r.kind).toBe('ok')
    expect(asked).toEqual([src, join(root, 'old')])
    expect(existsSync(src)).toBe(false)
    expect(readFileSync(join(root, 'old', 'f.txt'), 'utf8')).toBe('hi')
    expect(existsSync(join(root, 'old', '.urus', 'project.json'))).toBe(true)
    expect(existsSync(join(root, 'old', 'CLAUDE.md'))).toBe(false) // existing content is not templated over
    const inside = join(root, 'old')
    expect((await store.create({ name: 'again', kind: 'folder', source: inside, shelf: null }, deps)).kind).toBe('error')
    expect((await store.create({ name: 'rel', kind: 'folder', source: 'old-project', shelf: null }, deps)).kind).toBe('error')
    expect((await store.create({ name: 'gone', kind: 'folder', source: join(tmp, 'missing'), shelf: null }, deps)).kind).toBe('error')
  })

  test('folder: declined confirmation leaves the folder in place', async () => {
    const src = join(tmp, 'keep')
    mkdirSync(src)
    const r = await store.create({ name: 'keep', kind: 'folder', source: src, shelf: null }, { ...deps, confirmMove: async () => false })
    expect(r.kind).toBe('cancelled')
    expect(existsSync(src)).toBe(true)
    expect(existsSync(join(root, 'keep'))).toBe(false)
  })

  test('folder: a different drive is refused', async () => {
    const r = await store.create({ name: 'far', kind: 'folder', source: 'Z:\\somewhere\\else', shelf: null }, deps)
    expect(r.kind).toBe('error')
  })
})

describe('delete and opened', () => {
  test('deleteProject goes through trash and leaves the layout', async () => {
    await blank('gone')
    const trashed: string[] = []
    const r = await store.deleteProject('gone', async (p) => { trashed.push(p) })
    expect(r.kind).toBe('ok')
    expect(trashed).toEqual([join(root, 'gone')])
    await expect(store.deleteProject('../x', async () => {})).resolves.toMatchObject({ kind: 'error' })
  })

  test('touchOpened stamps lastOpened', async () => {
    await blank('t')
    expect(store.state().projects[0].lastOpened).toBeNull()
    store.touchOpened('t')
    expect(store.state().projects[0].lastOpened).toBeTypeOf('number')
  })

  test('strip reads board.json cards', async () => {
    await blank('b')
    const card = (id: string, status: string) => ({ id, title: id, goal: '', status, createdBy: 'human' })
    writeFileSync(join(root, 'b', '.urus', 'board.json'), JSON.stringify({ v: 1, cards: [card('C-1', 'needs'), card('C-2', 'doing'), card('C-3', 'done')] }))
    const s = store.strip()
    expect(s.needs.map((r) => r.card)).toEqual(['C-1'])
    expect(s.working.map((r) => r.card)).toEqual(['C-2'])
    writeFileSync(join(root, 'b', '.urus', 'board.json'), '{not json')
    expect(store.strip()).toEqual({ needs: [], working: [] })
  })
})
