import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export interface Cipher { available(): boolean; encrypt(s: string): Buffer; decrypt(b: Buffer): string }
interface Stored { mode: 'login' | 'key'; budgetDefault: number; keyEnc?: string }

export const DEFAULT_BUDGET = 5
export const validBudget = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0.1 && n <= 1000

// App-level Claude settings in userData. Urus never touches Claude credentials: the only secret is an API key the owner types,
// encrypted with safeStorage and passed to the child as ANTHROPIC_API_KEY.
export class ClaudeSettings {
  constructor(private dir: string, private cipher: Cipher) {}
  private get file() { return join(this.dir, 'claude-settings.json') }
  private read(): Stored {
    try {
      const j = JSON.parse(readFileSync(this.file, 'utf8')) as Partial<Stored>
      return { mode: j.mode === 'key' ? 'key' : 'login', budgetDefault: validBudget(j.budgetDefault) ? j.budgetDefault : DEFAULT_BUDGET, keyEnc: typeof j.keyEnc === 'string' ? j.keyEnc : undefined }
    } catch { return { mode: 'login', budgetDefault: DEFAULT_BUDGET } }
  }
  private write(s: Stored): void { mkdirSync(this.dir, { recursive: true }); writeFileSync(this.file, JSON.stringify(s, null, 2)) }

  view(): { mode: 'login' | 'key'; hasKey: boolean; encryption: boolean; budgetDefault: number } {
    const s = this.read()
    return { mode: s.mode, hasKey: !!s.keyEnc, encryption: this.cipher.available(), budgetDefault: s.budgetDefault }
  }

  save(input: { mode?: unknown; apiKey?: unknown; budgetDefault?: unknown }): void {
    const s = this.read()
    if (input.mode === 'login' || input.mode === 'key') s.mode = input.mode
    if (input.budgetDefault !== undefined) {
      if (!validBudget(input.budgetDefault)) throw new Error('The budget must be between 0.10 and 1000 dollars')
      s.budgetDefault = input.budgetDefault
    }
    if (input.apiKey === null) delete s.keyEnc
    else if (typeof input.apiKey === 'string' && input.apiKey.trim() !== '') {
      if (!this.cipher.available()) throw new Error('Password encryption is not available on this system, so the key cannot be stored')
      s.keyEnc = this.cipher.encrypt(input.apiKey.trim()).toString('base64')
    }
    if (s.mode === 'key' && !s.keyEnc) throw new Error('Add an API key first, or choose the Claude Code login')
    this.write(s)
  }

  // The environment for the child process: login mode drops any API key inherited from the shell so the chip tells the truth.
  env(base: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
    const s = this.read()
    const env: NodeJS.ProcessEnv = { ...base, CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH: '1', CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS: '2' }
    if (s.mode === 'key' && s.keyEnc) {
      try { env.ANTHROPIC_API_KEY = this.cipher.decrypt(Buffer.from(s.keyEnc, 'base64')) } catch { /* unreadable key: the child then reports the sign-in problem */ }
    } else delete env.ANTHROPIC_API_KEY
    return env
  }
}
