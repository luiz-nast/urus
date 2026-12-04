import { isNumericType, type Cell, type QueryColumn } from './db'
import { show } from './nested'

// Pure helpers for the Databases grid: chips, sparklines, column widths, totals, profile, CSV, recent queries.

export const COL_MIN = 80
export const COL_MAX = 240

function fmtNum(v: Cell): string {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : NaN
  return Number.isNaN(n) ? show(v) : n.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

const isEntry = (e: Cell): boolean => !!e && typeof e === 'object' && !Array.isArray(e) && Object.keys(e).length === 2 && 'key' in e && 'value' in e

/** One-line chip text for a LIST / STRUCT / MAP cell, e.g. "[5 items]" or "{ok: 3,950, late: 140 +1}". Null for scalars. */
export function chipText(v: Cell): string | null {
  if (v === null || typeof v !== 'object') return null
  let pairs: [string, Cell][]
  if (Array.isArray(v)) {
    if (!(v.length > 0 && v.every(isEntry))) return `[${v.length} ${v.length === 1 ? 'item' : 'items'}]`
    pairs = (v as { key: Cell; value: Cell }[]).map((e) => [show(e.key), e.value])
  } else pairs = Object.entries(v)
  return '{' + pairs.slice(0, 2).map(([k, x]) => `${k}: ${fmtNum(x)}`).join(', ') + (pairs.length > 2 ? ` +${pairs.length - 2}` : '') + '}'
}

/** Heights 0..1 for a sparkline of at most `bins` bars; longer series are averaged per bucket. Min height keeps zero visible. */
export function sparkBins(values: number[], bins = 12): number[] {
  const v = values.filter((x) => Number.isFinite(x))
  if (v.length === 0) return []
  const n = Math.min(bins, v.length)
  const out: number[] = []
  for (let b = 0; b < n; b++) {
    const part = v.slice(Math.floor((b * v.length) / n), Math.floor(((b + 1) * v.length) / n))
    out.push(part.reduce((s, x) => s + x, 0) / part.length)
  }
  const max = Math.max(...out.map(Math.abs)) || 1
  return out.map((x) => Math.max(0.06, Math.abs(x) / max))
}

/** Pixel width for a column from its header and a sample of cell texts: clamped to 80..240. */
export function colWidth(name: string, samples: string[]): number {
  const longest = Math.max(name.length, ...samples.slice(0, 50).map((s) => s.length))
  return Math.max(COL_MIN, Math.min(COL_MAX, Math.round(longest * 7.6 + 28)))
}

export const isNumCol = (c: QueryColumn, rows: Cell[][], i: number): boolean =>
  isNumericType(c.type) || (!c.type && typeof rows.find((r) => r[i] !== null)?.[i] === 'number')

const num = (v: Cell): number | null => {
  if (typeof v === 'number') return v
  if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v)) return Number(v)
  return null
}

/** Sum per numeric column; undefined for other columns. NULLs are skipped. */
export function totals(rows: Cell[][], numeric: boolean[]): (number | undefined)[] {
  return numeric.map((isN, i) => (isN ? rows.reduce((s, r) => s + (num(r[i]) ?? 0), 0) : undefined))
}

export interface Profile {
  total: number
  nulls: number
  distinct: number
  min: string | null
  max: string | null
  numeric: boolean
  bins: number[] // heights 0..1, numeric columns only
  top: { value: string; count: number; share: number }[]
}

export function profileColumn(rows: Cell[][], i: number, type: string, binCount = 12, topN = 5): Profile {
  const vals = rows.map((r) => r[i])
  const present = vals.filter((v) => v !== null)
  const keys = present.map((v) => show(v))
  const counts = new Map<string, number>()
  for (const k of keys) counts.set(k, (counts.get(k) ?? 0) + 1)
  const nums = present.map(num)
  const isNum = present.length > 0 && (isNumericType(type) || !type) && nums.every((n) => n !== null)
  let min: string | null = null, max: string | null = null
  let bins: number[] = []
  if (isNum) {
    const ns = nums as number[]
    const lo = Math.min(...ns), hi = Math.max(...ns)
    min = String(lo); max = String(hi)
    const raw = new Array<number>(binCount).fill(0)
    for (const n of ns) raw[hi === lo ? 0 : Math.min(binCount - 1, Math.floor(((n - lo) / (hi - lo)) * binCount))]++
    const tall = Math.max(...raw)
    bins = raw.map((c) => c / tall)
  } else if (keys.length) {
    const sorted = keys.slice().sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    min = sorted[0]; max = sorted[sorted.length - 1]
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, topN)
    .map(([value, count]) => ({ value, count, share: present.length ? count / present.length : 0 }))
  return { total: rows.length, nulls: vals.length - present.length, distinct: counts.size, min, max, numeric: isNum, bins, top }
}

const csvCell = (v: Cell): string => {
  if (v === null) return ''
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v)
  return /[",\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s
}
export const toCsv = (columns: QueryColumn[], rows: Cell[][]): string =>
  [columns.map((c) => csvCell(c.name)).join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\r\n')

/** Case-insensitive substring filter on table names; empty query keeps all. */
export const filterNames = <T extends { name: string }>(items: T[], q: string): T[] => {
  const s = q.trim().toLowerCase()
  return s ? items.filter((t) => t.name.toLowerCase().includes(s)) : items
}

export interface Recent { sql: string; at: number }
/** Newest first, no duplicates (same text moves to the top), at most `cap`. Blank text is ignored. */
export function pushRecent(list: Recent[], sql: string, at: number, cap = 8): Recent[] {
  const t = sql.trim()
  if (!t) return list
  return [{ sql: t, at }, ...list.filter((r) => r.sql !== t)].slice(0, cap)
}

/** A short human name for a saved query: a leading "-- name" comment, else "orders by country" / "Rows of orders" / the first words. */
export function queryName(sql: string): string {
  const t = sql.trim()
  const note = /^--\s*(.+)/.exec(t)
  if (note) return note[1].trim().slice(0, 40)
  const from = /\bfrom\s+"?([\w.]+)"?/i.exec(t)
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)
  if (from) {
    const table = from[1].split('.').pop()!
    const grp = /\bgroup\s+by\s+([\w.]+)/i.exec(t)
    if (grp) {
      let col = grp[1]
      if (/^\d+$/.test(col)) {
        const first = /^\s*select\s+(?:distinct\s+)?(.+?)\s+from\b/is.exec(t)?.[1].split(',')[0].trim() ?? ''
        col = /\bas\s+"?(\w+)"?$/i.exec(first)?.[1] ?? first.split('.').pop()!.replace(/\W/g, '')
      }
      return cap(`${table} by ${col.split('.').pop()}`)
    }
    if (/^\s*select\s+count\(\*\)/i.test(t)) return `Count of ${table}`
    return `Rows of ${table}`
  }
  const one = t.replace(/\s+/g, ' ')
  return one.length > 32 ? one.slice(0, 31) + '…' : one
}
