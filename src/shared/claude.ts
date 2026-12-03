// DTOs between main and renderer for Sessions. No Node imports.
import type { ChatState } from './chat'

export type Badge = 'work' | 'need' | 'idle'
export type PermMode = 'plan' | 'default' | 'acceptEdits'
export const PERM_MODES: PermMode[] = ['plan', 'default', 'acceptEdits'] // bypassPermissions is never offered
export const MODELS = ['opus', 'sonnet', 'haiku'] as const
export const EFFORTS = ['low', 'medium', 'high'] as const
export type Model = (typeof MODELS)[number]
export type Effort = (typeof EFFORTS)[number]

export interface SessionRow { id: string; title: string; modified: number; badge: Badge; archived: boolean }
export interface SessionSnap {
  id: string
  title: string
  badge: Badge
  started: boolean
  mode: PermMode
  model: Model
  effort: Effort
  cap: number // budget in USD for this session
  state: ChatState
}
export interface ClaudeSettingsDto { mode: 'login' | 'key'; hasKey: boolean; encryption: boolean; budgetDefault: number; trusted: boolean; projectBudget: number | null; cardBudget: number | null }
export interface ClaudeSettingsInput { mode?: 'login' | 'key'; apiKey?: string | null; budgetDefault?: number; projectBudget?: number | null; cardBudget?: number | null }
export type ClaudeResult<T = void> = { kind: 'ok'; value: T } | { kind: 'error'; message: string }
export type AskDecision = 'allow' | 'always' | 'deny'

// "Claude Code login" when the binary used the owner's login, "API key" when a key did.
export function loginChip(keySource: string, mode: 'login' | 'key'): string {
  if (keySource === '') return mode === 'key' ? 'API key' : 'Claude Code login (personal use)'
  return keySource === 'none' ? 'Claude Code login (personal use)' : 'API key'
}
