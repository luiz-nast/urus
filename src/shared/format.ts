// Display helpers shared by the renderer kit and the main process. No Node imports.

/** $0.84, $12.40, $1,234.50; a positive amount under a cent reads "<$0.01"; never 4 decimals. */
export function money(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '$0.00'
  if (n < 0.005) return '<$0.01'
  const [i, d] = n.toFixed(2).split('.')
  return `$${i.replace(/\B(?=(\d{3})+$)/g, ',')}.${d}`
}

const fwd = (p: string): string => p.replace(/\\/g, '/').replace(/\/+$/, '')
const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

/**
 * Never show a raw full path: project-relative first, then "~/..." under the home folder,
 * else ".../parent/name". The full path belongs in a title tooltip only.
 */
export function displayPath(abs: string, o: { project?: string; home?: string } = {}): string {
  const p = fwd(abs)
  const under = (root?: string): string | null => {
    if (!root) return null
    const r = fwd(root)
    if (same(p, r)) return ''
    return p.length > r.length && same(p.slice(0, r.length + 1), r + '/') ? p.slice(r.length + 1) : null
  }
  const rel = under(o.project)
  if (rel !== null) return rel || '.'
  // the renderer has no Node: without a home folder, infer it from the usual user-folder shapes
  const guess = /^(?:[A-Za-z]:\/Users\/[^/]+|\/(?:home|Users)\/[^/]+)/.exec(p)?.[0]
  const home = under(o.home ?? guess)
  if (home !== null) return home ? `~/${home}` : '~'
  const parts = p.split('/').filter(Boolean)
  return parts.length <= 2 ? parts.join('/') : `…/${parts.slice(-2).join('/')}`
}

/** "just now", "11 min", "3 h", "2 d" */
export function ageText(sinceMs: number, nowMs: number): string {
  const s = Math.max(0, Math.round((nowMs - sinceMs) / 1000))
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${Math.max(1, m)} min`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h`
  return `${Math.round(h / 24)} d`
}

/** "waiting 11 min" (or "waiting just now") */
export const waitingText = (sinceMs: number, nowMs: number): string => `waiting ${ageText(sinceMs, nowMs)}`
