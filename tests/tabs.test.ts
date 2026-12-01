import { test, expect } from 'vitest'
import { TabStore } from '../src/renderer/tabs'

const ids = (s: TabStore) => s.tabs.map((t) => t.id)

test('add ativa a nova, insere após a ativa e aplica padrões', () => {
  const s = new TabStore()
  const a = s.add({})
  const b = s.add({})
  s.activate(a.id)
  const c = s.add({ path: 'C:/x' })
  expect(ids(s)).toEqual([a.id, c.id, b.id])
  expect(s.activeId).toBe(c.id)
  expect(s.active).toBe(c)
  expect(a).toMatchObject({ path: null, eol: '\n', bom: false, mtimeMs: null, dirty: false, mixedEol: false })
})

test('findByPath usa pathKey; path null nunca casa', () => {
  const s = new TabStore()
  s.add({})
  const t = s.add({ path: String.raw`C:\a\X.txt` })
  expect(s.findByPath('C:/A/x.txt')).toBe(t)
  expect(s.findByPath('C:/A/y.txt')).toBeUndefined()
})

test('next/prev são circulares', () => {
  const s = new TabStore()
  const a = s.add({}); const b = s.add({}); const c = s.add({})
  s.next(); expect(s.activeId).toBe(a.id)
  s.prev(); expect(s.activeId).toBe(c.id)
  s.activate(b.id); s.next(); expect(s.activeId).toBe(c.id)
})

test('close ativa direita, senão esquerda, senão null', () => {
  const s = new TabStore()
  const a = s.add({}); const b = s.add({}); const c = s.add({})
  s.activate(b.id); s.close(b.id)
  expect(s.activeId).toBe(c.id)
  s.close(c.id)
  expect(s.activeId).toBe(a.id)
  s.close(a.id)
  expect(s.activeId).toBeNull()
  expect(s.active).toBeNull()
})

test('close de aba não ativa mantém a ativa', () => {
  const s = new TabStore()
  const a = s.add({}); const b = s.add({})
  s.close(a.id)
  expect(s.activeId).toBe(b.id)
})

test('update e dirtyTabs', () => {
  const s = new TabStore()
  const a = s.add({}); const b = s.add({})
  s.update(b.id, { dirty: true })
  expect(s.dirtyTabs()).toEqual([b])
  expect(a.dirty).toBe(false)
})
