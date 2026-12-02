export const IDLE_HINT = 'Press : for commands'
export const FADE_MS = 6000

// Vim errors (E37: ...) stay until the next command; anything else fades.
export const isError = (m: string): boolean => /^E\d+:/.test(m)
export const fades = (m: string): boolean => m !== '' && !isError(m)

export type ModeKey = 'normal' | 'insert' | 'visual' | 'vline' | 'replace' | 'command'

export function modeInfo(mode: string, subMode?: string): { key: ModeKey; label: string } {
  if (mode === 'insert') return { key: 'insert', label: 'Insert' }
  if (mode === 'replace') return { key: 'replace', label: 'Replace' }
  if (mode === 'visual') {
    if (subMode === 'linewise') return { key: 'vline', label: 'Visual line' }
    if (subMode === 'blockwise') return { key: 'visual', label: 'Visual block' }
    return { key: 'visual', label: 'Visual' }
  }
  return { key: 'normal', label: 'Normal' }
}

export type Theme = 'dark' | 'light'
export type SetResult =
  | { kind: 'theme'; theme: Theme }
  | { kind: 'query' }
  | { kind: 'error'; message: string }
  | { kind: 'other' }

// ":set background=light", ":set bg=dark", ":set background?"; anything else is not ours.
export function parseSet(arg: string | null): SetResult {
  const m = /^(background|bg)\s*(\?|=\s*(\S*))?$/.exec((arg ?? '').trim())
  if (!m) return { kind: 'other' }
  if (m[2] === '?') return { kind: 'query' }
  if (m[3] === 'light' || m[3] === 'dark') return { kind: 'theme', theme: m[3] }
  if (m[3] === undefined) return { kind: 'query' }
  return { kind: 'error', message: `E474: Invalid argument: ${arg!.trim()}` }
}
