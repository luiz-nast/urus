import type { Cell } from './db'

// Pure view model for LIST / STRUCT / MAP cells; the renderer only turns it into DOM.
export type NestedKind = 'list' | 'struct' | 'map'
export type Nested =
  | { kind: 'scalar' }
  | { kind: 'list'; chips: string[]; more: number }
  | { kind: 'struct'; pairs: { k: string; v: string }[]; more: number }
  | { kind: 'map'; pairs: { k: string; v: string }[]; more: number }
  | { kind: 'bars'; bars: { key: string; value: string; h: number }[]; more: number } // h: 0..1 of the tallest bar
export interface TreeLine { depth: number; text: string }

const SHOWN = 4 // chips / pairs shown inline before "+N"
const BARS = 48
const NUM = /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/

export function nestedKind(type: string): NestedKind | null {
  const t = type.trim()
  if (/^MAP\(/i.test(t)) return 'map'
  if (/^STRUCT\(/i.test(t)) return 'struct'
  if (/(\[\d*\]|^LIST\()/i.test(t) && !/^(UNION|STRUCT|MAP)/i.test(t)) return 'list'
  return null
}

const isEntry = (v: Cell): v is { key: Cell; value: Cell } => !!v && typeof v === 'object' && !Array.isArray(v) && 'key' in v && 'value' in v && Object.keys(v).length === 2

// One-line text of any value.
export function show(v: Cell): string {
  if (v === null) return 'NULL'
  if (Array.isArray(v)) return '[' + v.map(show).join(', ') + ']'
  if (typeof v === 'object') return '{' + Object.entries(v).map(([k, x]) => `${k}: ${show(x)}`).join(', ') + '}'
  return String(v)
}

const numeric = (v: Cell): boolean => typeof v === 'number' || (typeof v === 'string' && NUM.test(v))

function entriesOf(v: Cell, kind: NestedKind): { k: Cell; v: Cell }[] | null {
  if (kind === 'map' && Array.isArray(v) && v.every(isEntry)) return v.map((e) => ({ k: (e as { key: Cell }).key, v: (e as { value: Cell }).value }))
  if (kind === 'struct' && v && typeof v === 'object' && !Array.isArray(v)) return Object.entries(v).map(([k, x]) => ({ k, v: x }))
  return null
}

export function nestedView(value: Cell, type: string): Nested {
  if (value === null || typeof value !== 'object') return { kind: 'scalar' }
  const kind = nestedKind(type) ?? (Array.isArray(value) ? 'list' : 'struct')
  if (kind === 'list' && Array.isArray(value)) return { kind: 'list', chips: value.slice(0, SHOWN).map(show), more: Math.max(0, value.length - SHOWN) }
  const es = entriesOf(value, kind)
  if (!es) return { kind: 'list', chips: [show(value)], more: 0 }
  if (kind === 'map' && es.length > 0 && es.every((e) => numeric(e.v))) {
    const nums = es.map((e) => Math.abs(Number(e.v)))
    const max = Math.max(...nums) || 1
    return { kind: 'bars', bars: es.slice(0, BARS).map((e, i) => ({ key: show(e.k), value: show(e.v), h: Math.max(0.06, nums[i] / max) })), more: Math.max(0, es.length - BARS) }
  }
  return { kind: kind as 'struct' | 'map', pairs: es.slice(0, SHOWN).map((e) => ({ k: show(e.k), v: show(e.v) })), more: Math.max(0, es.length - SHOWN) }
}

// Indented tree for the popover. The top-level type says if an array is a MAP; deeper levels go by shape.
export function treeLines(value: Cell, type: string, cap = 500): TreeLine[] {
  const out: TreeLine[] = []
  const walk = (v: Cell, kind: NestedKind | null, depth: number, label: string, sep: string) => {
    if (out.length >= cap) return
    if (v === null || typeof v !== 'object') return void out.push({ depth, text: label + sep + show(v) })
    const k = kind ?? (Array.isArray(v) ? 'list' : 'struct')
    const es = entriesOf(v, k)
    if (k === 'list' && Array.isArray(v)) {
      out.push({ depth, text: label + sep + `list (${v.length})` })
      v.forEach((x, i) => walk(x, null, depth + 1, `[${i}]`, ' '))
    } else if (es) {
      out.push({ depth, text: label + sep + `${k} (${es.length})` })
      es.forEach((e) => walk(e.v, null, depth + 1, show(e.k), k === 'map' ? ' → ' : ': '))
    } else out.push({ depth, text: label + sep + show(v) })
    if (out.length >= cap && out[out.length - 1].text !== '…') out.push({ depth: 0, text: '…' })
  }
  walk(value, nestedKind(type), 0, '', '')
  return out
}
