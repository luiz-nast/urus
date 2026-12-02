import { test, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ConnectionStore, type Crypto } from '../src/main/db/store'
import type { ConnectionInput } from '../src/shared/db'

// fake "encryption": reversible, but visibly not plain text
const fake: Crypto = {
  encrypt: (s) => Buffer.from('enc:' + s.split('').reverse().join('')),
  decrypt: (b) => b.toString().slice(4).split('').reverse().join(''),
}
const pgInput = (o: Partial<ConnectionInput> = {}): ConnectionInput => ({
  name: 'Local', engine: 'postgres', host: 'localhost', port: 5432, database: 'app', user: 'me', file: '', ...o,
})

let dir: string
let store: ConnectionStore
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'urus-db-')); store = new ConnectionStore(dir, fake) })
afterEach(() => rmSync(dir, { recursive: true, force: true }))

test('round trip: save, list, reload from disk', () => {
  const c = store.save(pgInput({ password: 'hunter2' }))
  expect(c.id).toMatch(/[0-9a-f-]{36}/)
  expect(c).toMatchObject({ name: 'Local', engine: 'postgres', host: 'localhost', port: 5432, hasPassword: true })
  expect(new ConnectionStore(dir, fake).list()).toEqual([c])
})

test('password never appears in the DTO, and is encrypted on disk', () => {
  const c = store.save(pgInput({ password: 'hunter2' }))
  expect(JSON.stringify(store.list())).not.toContain('hunter2')
  expect(Object.keys(c)).not.toContain('password')
  const raw = readFileSync(join(dir, 'connections.json'), 'utf8')
  expect(raw).not.toContain('hunter2')
  expect(store.target(c.id)?.password).toBe('hunter2')
})

test('password undefined keeps, string replaces, null clears', () => {
  const id = store.save(pgInput({ password: 'one' })).id
  store.save(pgInput({ id, name: 'Renamed' }))
  expect(store.target(id)).toMatchObject({ name: 'Renamed', password: 'one' })
  store.save(pgInput({ id, password: 'two' }))
  expect(store.target(id)?.password).toBe('two')
  expect(store.save(pgInput({ id, password: null })).hasPassword).toBe(false)
  expect(store.target(id)?.password).toBeNull()
})

test('targetFor: untouched form uses the stored password, typed one wins', () => {
  const id = store.save(pgInput({ password: 'one' })).id
  expect(store.targetFor(pgInput({ id })).password).toBe('one')
  expect(store.targetFor(pgInput({ id, password: 'typed' })).password).toBe('typed')
  expect(store.targetFor(pgInput()).password).toBeNull()
})

test('targetFor: stored password is not reused when host, port, user or engine changed', () => {
  const id = store.save(pgInput({ password: 'one' })).id
  expect(store.targetFor(pgInput({ id, host: 'evil.example' })).password).toBeNull()
  expect(store.targetFor(pgInput({ id, port: 5433 })).password).toBeNull()
  expect(store.targetFor(pgInput({ id, user: 'other' })).password).toBeNull()
  expect(store.targetFor(pgInput({ id, engine: 'mysql' })).password).toBeNull()
  expect(store.targetFor(pgInput({ id, database: 'other', name: 'x' })).password).toBe('one')
})

test('targetFor validates like save', () => {
  expect(() => store.targetFor(pgInput({ engine: 'oracle' as never }))).toThrow()
  expect(() => store.targetFor(pgInput({ port: 0 }))).toThrow()
  expect(() => store.targetFor(pgInput({ password: 5 as never }))).toThrow()
})

test('remove deletes; unknown id and bad input are rejected', () => {
  const id = store.save(pgInput()).id
  store.remove(id)
  expect(store.list()).toEqual([])
  expect(() => store.save(pgInput({ id: 'nope' }))).toThrow()
  expect(() => store.save(pgInput({ engine: 'oracle' as never }))).toThrow()
  expect(() => store.save(pgInput({ port: 70000 }))).toThrow()
})

test('write is atomic: no temp file left, a corrupt file is not overwritten', () => {
  store.save(pgInput())
  expect(readdirSync(dir)).toEqual(['connections.json'])
  writeFileSync(join(dir, 'connections.json'), '{ broken')
  expect(() => store.list()).toThrow()
  expect(() => store.save(pgInput())).toThrow()
  expect(readFileSync(join(dir, 'connections.json'), 'utf8')).toBe('{ broken')
})

test('file engines keep the file path and drop the server fields', () => {
  for (const engine of ['sqlite', 'duckdb'] as const) {
    const c = store.save({ name: 'Notes', engine, host: 'h', port: 5432, database: 'd', user: 'u', file: 'C:\\data\\notes.db' })
    expect(c).toMatchObject({ engine, file: 'C:\\data\\notes.db', port: null, host: '', user: '' })
  }
})
