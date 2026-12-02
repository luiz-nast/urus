import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { ENGINES, type ConnectionDto, type ConnectionInput, type Engine } from '../../shared/db'
import type { Target } from './index'

export interface Crypto { encrypt(plain: string): Buffer; decrypt(data: Buffer): string }

interface Stored extends Omit<ConnectionDto, 'hasPassword'> { password?: string } // password: base64 of the encrypted bytes
export class StoreError extends Error {}

const str = (v: unknown, max = 500): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')

// userData/connections.json. Passwords stay in main: callers get DTOs with hasPassword only.
export class ConnectionStore {
  private file: string
  constructor(private dir: string, private crypto: Crypto) { this.file = join(dir, 'connections.json') }

  private load(): Stored[] {
    let text: string
    try { text = readFileSync(this.file, 'utf8') } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw e
    }
    // a corrupt file throws: silently starting empty would let the next save overwrite it
    const j = JSON.parse(text) as { connections?: Stored[] }
    return Array.isArray(j.connections) ? j.connections : []
  }

  private write(list: Stored[]): void {
    mkdirSync(this.dir, { recursive: true })
    const tmp = this.file + '.tmp'
    writeFileSync(tmp, JSON.stringify({ version: 1, connections: list }, null, 2))
    renameSync(tmp, this.file)
  }

  private dto = ({ password, ...c }: Stored): ConnectionDto => ({ ...c, hasPassword: !!password })

  list(): ConnectionDto[] { return this.load().map(this.dto) }

  save(input: ConnectionInput): ConnectionDto {
    const engine = input?.engine as Engine
    if (!ENGINES.includes(engine)) throw new StoreError('Unknown database engine')
    const port = input.port == null ? null : Number(input.port)
    if (port !== null && !(Number.isInteger(port) && port > 0 && port < 65536)) throw new StoreError('Port must be a number from 1 to 65535')
    const list = this.load()
    const old = input.id ? list.find((c) => c.id === input.id) : undefined
    if (input.id && !old) throw new StoreError('That connection no longer exists')
    const next: Stored = {
      id: old?.id ?? randomUUID(),
      name: str(input.name, 100) || 'Untitled connection',
      engine,
      host: engine === 'sqlite' ? '' : str(input.host), port: engine === 'sqlite' ? null : port, database: engine === 'sqlite' ? '' : str(input.database), user: engine === 'sqlite' ? '' : str(input.user), file: engine === 'sqlite' ? str(input.file, 1000) : '',
    }
    if (input.password === undefined) { if (old?.password) next.password = old.password }
    else if (input.password !== null && input.password !== '') {
      if (typeof input.password !== 'string') throw new StoreError('Invalid password')
      next.password = this.crypto.encrypt(input.password).toString('base64')
    }
    this.write(old ? list.map((c) => (c === old ? next : c)) : [...list, next])
    return this.dto(next)
  }

  remove(id: string): void { this.write(this.load().filter((c) => c.id !== id)) }

  // for main only: the connection with its decrypted password
  target(id: string): Target | null {
    const c = this.load().find((x) => x.id === id)
    return c ? this.resolve(c, c.id) : null
  }

  // an unsaved form: stored password is used when the form leaves it untouched
  targetFor(input: ConnectionInput): Target {
    const stored = input.id ? this.load().find((x) => x.id === input.id) : undefined
    const password = input.password === undefined ? (stored ? this.decrypt(stored) : null) : input.password
    return { ...input, password: password || null }
  }

  private decrypt(c: Stored): string | null { return c.password ? this.crypto.decrypt(Buffer.from(c.password, 'base64')) : null }
  private resolve({ password, ...c }: Stored, id: string): Target { return { ...c, id, password: this.decrypt({ ...c, password }) } }
}
