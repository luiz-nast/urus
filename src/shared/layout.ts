// terminal splitter and shared font size: pure rules, the DOM code only applies them
export const MIN_PANE = 240
export const DEFAULT_RATIO = 0.4
export const SPLIT_STEP = 0.02

// share of the work area the terminal takes, kept so neither side drops below MIN_PANE
export function clampRatio(ratio: number, total: number): number {
  const r = Number.isFinite(ratio) ? ratio : DEFAULT_RATIO
  if (!(total > 0)) return DEFAULT_RATIO
  const lo = MIN_PANE / total
  const hi = 1 - lo
  return lo > hi ? 0.5 : Math.min(hi, Math.max(lo, r))
}

export const FONT_MIN = 10
export const FONT_MAX = 28
export const FONT_DEFAULT = 14

export const clampFont = (n: number): number => (Number.isFinite(n) ? Math.min(FONT_MAX, Math.max(FONT_MIN, Math.round(n))) : FONT_DEFAULT)

// Ctrl-+ / Ctrl-- / Ctrl-0; one size drives editor, SQL editor and terminal
export function nextFont(size: number, step: 'in' | 'out' | 'reset'): number {
  return step === 'reset' ? FONT_DEFAULT : clampFont(size + (step === 'in' ? 1 : -1))
}

// terminal text runs one px under the editor (13 vs 14 by default); line height keeps the 24/14 proportion
export const termFont = (size: number): number => Math.max(FONT_MIN - 1, size - 1)
export const lineHeight = (size: number): number => Math.round((size * 12) / 7)
