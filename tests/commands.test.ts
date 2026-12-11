import { describe, expect, it } from 'vitest'
import { keyName, matchKey, paletteRows, score, sheetGroups, whyNot, type Cmd, type Ctx } from '../src/renderer/commands'

const ran: string[] = []
const run = (id: string) => () => { ran.push(id) }
const CMDS: Cmd[] = [
  { id: 'home', t: 'Go Home', k: ['Alt', 'H'], bind: ['Alt H'], sc: 'all', sec: 'Go to', run: run('home'), av: (c) => c.project, need: 'this is the home window' },
  { id: 'ed', t: 'Go to Editor', k: [], sc: 'all', sec: 'Go to', run: run('ed') },
  { id: 'palette', t: 'Command palette', k: ['Ctrl', 'K'], bind: ['Ctrl K'], sc: 'all', sec: 'Do', run: run('palette') },
  { id: 'help', t: 'Shortcuts', k: ['?'], sc: 'all', sec: 'Do', run: run('help'), av: (c) => c.view === 'home', need: 'in the editor ? is search, press F1' },
  { id: 'gc', t: 'Go to Chat', k: ['g', 'c'], sc: 'sessions', sec: 'Go to', run: run('gc') },
  { id: 'term', t: 'Toggle terminal', k: ['Ctrl', 'J'], bind: ['Ctrl J'], sc: 'editor', sec: 'Do', run: run('term') },
  { id: 'native', t: 'Netrw', k: ['-'], sc: 'editor', sec: 'Do' },
]
const home: Ctx = { view: 'home', project: false }
const proj: Ctx = { view: 'home', project: true }
const editor: Ctx = { view: 'editor', project: true }

describe('keys', () => {
  it('names keys and chords', () => {
    expect(keyName({ key: 'k', ctrlKey: true })).toBe('Ctrl K')
    expect(keyName({ key: 'h', altKey: true })).toBe('Alt H')
    expect(keyName({ key: '?' })).toBe('?')
    expect(keyName({ key: 'F1' })).toBe('F1')
    expect(keyName({ key: 'Enter', ctrlKey: true })).toBe('Ctrl Enter')
    expect(keyName({ key: 'N', ctrlKey: true, shiftKey: true })).toBe('Ctrl Shift N') // a new project, not a new tab
    expect(keyName({ key: 'n', ctrlKey: true })).toBe('Ctrl N')
    expect(keyName({ key: '+', ctrlKey: true, shiftKey: true })).toBe('Ctrl +') // Shift is how + is typed
    expect(keyName({ key: 'Shift' })).toBeNull()
  })
  it('runs a bound key only where it applies', () => {
    expect(matchKey(CMDS, home, '', 'Ctrl K')).toMatchObject({ kind: 'run', cmd: { id: 'palette' } })
    expect(matchKey(CMDS, editor, '', '?').kind).toBe('none') // av blocks it in the editor
    expect(matchKey(CMDS, home, '', 'Ctrl J').kind).toBe('none') // wrong view
    expect(matchKey(CMDS, home, '', '-').kind).toBe('none') // no run = native
  })
  it('chords: first key waits, second runs', () => {
    expect(matchKey(CMDS, proj, '', 'g').kind).toBe('pending')
    expect(matchKey(CMDS, proj, 'g', 'c')).toMatchObject({ kind: 'run', cmd: { id: 'gc' } })
    expect(matchKey(CMDS, home, '', 'g').kind).toBe('none') // sessions only
    expect(matchKey(CMDS, proj, 'g', 'x').kind).toBe('none')
  })
})

describe('score', () => {
  it('ranks prefix, word start, substring, letters in order', () => {
    const s = (q: string, t: string) => score(q, t)
    expect(s('go', 'Go to Chat')).toBeGreaterThan(s('chat', 'Go to Chat'))
    expect(s('chat', 'Go to Chat')).toBeGreaterThan(s('hat', 'Go to Chat'))
    expect(s('hat', 'Go to Chat')).toBeGreaterThan(s('gch', 'Go to Chat'))
    expect(s('zzz', 'Go to Chat')).toBe(-1)
    expect(s('', 'anything')).toBe(0)
  })
})

describe('palette', () => {
  it('empty query lists only what applies here', () => {
    const ids = paletteRows(CMDS, [], editor, '').map((r) => r.id)
    expect(ids).toContain('term')
    expect(ids).not.toContain('gc')
    expect(ids).not.toContain('native')
    expect(ids).not.toContain('help')
  })
  it('a query also finds commands that do not apply, greyed with the reason, after the ones that do', () => {
    const rows = paletteRows(CMDS, [], editor, 'go')
    expect(rows.map((r) => r.id)).toEqual(['home', 'ed', 'gc'])
    expect(rows[2].why).toBe('Not available here, because it works in a project (Sessions)')
    const h = paletteRows(CMDS, [], home, 'go')
    expect(h.find((r) => r.id === 'home')?.why).toBe('Not available here, because this is the home window')
  })
  it('ranks the better match first and keeps extras', () => {
    const rows = paletteRows(CMDS, [{ id: 'f1', label: 'src/xterm.ts', sec: 'Open', chip: 'File', run: run('f1') }], editor, 'term')
    expect(rows.map((r) => r.id)).toEqual(['term', 'f1'])
    expect(rows[1].chip).toBe('File')
  })
  it('a row runs its command', () => {
    ran.length = 0
    paletteRows(CMDS, [], editor, 'terminal')[0].run()
    expect(ran).toEqual(['term'])
  })
  it('whyNot is null when it applies', () => {
    expect(whyNot(CMDS[2], editor)).toBeNull()
  })
})

describe('sheet', () => {
  it('puts this view first and filters', () => {
    const g = sheetGroups(CMDS, editor, 'all')
    expect(g[0].scope).toBe('editor')
    expect(g[0].here).toBe(true)
    expect(sheetGroups(CMDS, editor, 'everywhere').map((x) => x.scope)).toEqual(['all'])
    expect(sheetGroups(CMDS, editor, 'here').map((x) => x.scope)).toEqual(['editor', 'all'])
    expect(sheetGroups(CMDS, editor, 'all', 'terminal').flatMap((x) => x.rows.map((r) => r.id))).toEqual(['term'])
  })
})
