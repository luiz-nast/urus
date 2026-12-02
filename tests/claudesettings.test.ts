import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { ClaudeSettings, type Cipher } from '../src/main/claude/settings'
import { loginChip } from '../src/shared/claude'

const cipher = (ok = true): Cipher => ({ available: () => ok, encrypt: (s) => Buffer.from('enc:' + s), decrypt: (b) => b.toString().slice(4) })
const dir = () => mkdtempSync(join(tmpdir(), 'urus-cs-'))

test('login mode is the default, caps are set, and a key inherited from the shell is dropped', () => {
  const s = new ClaudeSettings(dir(), cipher())
  expect(s.view()).toMatchObject({ mode: 'login', hasKey: false, budgetDefault: 5 })
  const env = s.env({ PATH: 'x', ANTHROPIC_API_KEY: 'shell-key' })
  expect(env.ANTHROPIC_API_KEY).toBeUndefined()
  expect(env.PATH).toBe('x')
  expect(env.CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH).toBe('1')
  expect(env.CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS).toBe('2')
})

test('API key mode stores the key encrypted and passes it only as ANTHROPIC_API_KEY; the view never shows it', () => {
  const d = dir()
  const s = new ClaudeSettings(d, cipher())
  s.save({ mode: 'key', apiKey: 'sk-test-123' })
  expect(JSON.stringify(s.view())).not.toContain('sk-test')
  expect(s.view()).toMatchObject({ mode: 'key', hasKey: true })
  expect(s.env({}).ANTHROPIC_API_KEY).toBe('sk-test-123')
  expect(readFileSync(join(d, 'claude-settings.json'), 'utf8')).not.toContain('sk-test-123')
})

test('key mode without a key, a key without encryption, and bad budgets are refused', () => {
  const s = new ClaudeSettings(dir(), cipher())
  expect(() => s.save({ mode: 'key' })).toThrow(/API key/)
  expect(() => s.save({ budgetDefault: 0 })).toThrow(/budget/)
  expect(() => new ClaudeSettings(dir(), cipher(false)).save({ apiKey: 'k' })).toThrow(/encryption/)
})

test('login chip follows the init message, not the setting, once Claude has started', () => {
  expect(loginChip('', 'login')).toBe('Claude Code login (personal use)')
  expect(loginChip('none', 'key')).toBe('Claude Code login (personal use)')
  expect(loginChip('ANTHROPIC_API_KEY', 'login')).toBe('API key')
})
