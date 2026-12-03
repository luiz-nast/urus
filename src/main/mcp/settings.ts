import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import type { Cipher } from '../claude/settings'

interface Stored { enabled: boolean; port: number; tokenEnc?: string }

export const DEFAULT_PORT = 47327
export const validPort = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1024 && n <= 65535

// userData/mcp.json: whether the MCP server is on, its port, and the bearer token (encrypted with safeStorage).
export class McpSettings {
  constructor(private dir: string, private cipher: Cipher) {}
  private get file() { return join(this.dir, 'mcp.json') }
  private read(): Stored {
    try {
      const j = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<Stored>
      return { enabled: j.enabled === true, port: validPort(j.port) ? j.port : DEFAULT_PORT, tokenEnc: typeof j.tokenEnc === 'string' ? j.tokenEnc : undefined }
    } catch { return { enabled: false, port: DEFAULT_PORT } }
  }
  private write(s: Stored): void { mkdirSync(this.dir, { recursive: true }); writeFileSync(this.file, JSON.stringify(s, null, 2)) }

  get enabled(): boolean { return this.read().enabled }
  get port(): number { return this.read().port }

  // the plain token, or '' when none exists yet or it cannot be decrypted
  token(): string {
    const s = this.read()
    if (!s.tokenEnc) return ''
    try { return this.cipher.decrypt(Buffer.from(s.tokenEnc, 'base64')) } catch { return '' }
  }

  // 32 random bytes as hex; the old token stops working at once
  newToken(): string {
    if (!this.cipher.available()) throw new Error('Password encryption is not available on this system, so the MCP token cannot be stored')
    const t = randomBytes(32).toString('hex')
    const s = this.read()
    s.tokenEnc = this.cipher.encrypt(t).toString('base64')
    this.write(s)
    return t
  }

  // the token is created the first time the server is turned on
  save(input: { enabled?: unknown; port?: unknown }): void {
    const s = this.read()
    if (input.port !== undefined) {
      if (!validPort(input.port)) throw new Error('The port must be a whole number from 1024 to 65535')
      s.port = input.port
    }
    if (typeof input.enabled === 'boolean') s.enabled = input.enabled
    this.write(s)
    // roll back when the token cannot be made, so mcp.json never says "on" without a token
    if (s.enabled && this.token() === '') {
      try { this.newToken() } catch (e) { this.write({ ...this.read(), enabled: false }); throw e }
    }
  }
}
