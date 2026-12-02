import { expect, test } from 'vitest'
import { WindowRegistry } from '../src/main/windows'

test('opening an open project focuses it and never creates a second window', () => {
  const reg = new WindowRegistry<{ id: number }>()
  let n = 0
  const focused: number[] = []
  const create = () => ({ id: ++n })
  const a = reg.openProject('a', create, (w) => focused.push(w.id))
  const b = reg.openProject('a', create, (w) => focused.push(w.id))
  expect(a).toMatchObject({ created: true })
  expect(b).toMatchObject({ created: false })
  expect(b.w).toBe(a.w)
  expect(n).toBe(1)
  expect(focused).toEqual([1])
})

test('different projects get different windows; a closed one can be reopened', () => {
  const reg = new WindowRegistry<{ id: number }>()
  let n = 0
  const create = () => ({ id: ++n })
  const a = reg.openProject('a', create, () => {}).w
  const b = reg.openProject('b', create, () => {}).w
  expect(a).not.toBe(b)
  expect(reg.projectSlugs().sort()).toEqual(['a', 'b'])
  reg.forget('a', a)
  expect(reg.openProject('a', create, () => {}).created).toBe(true)
})

test('forget ignores a stale window object', () => {
  const reg = new WindowRegistry<{ id: number }>()
  const first = reg.openProject('a', () => ({ id: 1 }), () => {}).w
  reg.forget('a', first)
  const second = reg.openProject('a', () => ({ id: 2 }), () => {}).w
  reg.forget('a', first) // late 'closed' of the old window
  expect(reg.openProject('a', () => ({ id: 3 }), () => {}).w).toBe(second)
})

test('home window slot', () => {
  const reg = new WindowRegistry<string>()
  expect(reg.home).toBeNull()
  reg.home = 'h'
  reg.clearHome('x')
  expect(reg.home).toBe('h')
  reg.clearHome('h')
  expect(reg.home).toBeNull()
})
