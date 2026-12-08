// The Vitrine as plain data: the rooms the owner accepted, newest first, and the one line each of them adds to CHANGELOG.md.
// Pure, pt-BR text for the owner. No DOM. The renderer only draws it (src/renderer/sessions/vitrine.ts).
import type { BoardSnap, Showcase } from './board'

const cut = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const flat = (s: string): string => s.replace(/\s+/g, ' ').trim()

export const SHOWCASE_DIR = '.urus/vitrine' // under the project folder: the photos outlive the room's work folder
export const FRESH_MS = 10 * 60_000 // a room accepted this recently is the one the owner just closed

/** The cheap model writes "Agora dá pra…" and the area (the filter); the areas already in use are offered so the labels repeat. */
export function showcasePrompt(i: { title: string; brief: string; changed: string; lines: string[]; areas: string[] }): string {
  return `The owner accepted work on their project. Write its entry for the Vitrine (the showcase of what the project does now).
Request: ${cut(flat(i.title), 160)}
Brief: ${cut(flat(i.brief), 400) || '(none)'}
What changed: ${cut(flat(i.changed), 600) || '(not said)'}
Done when: ${i.lines.map((l) => cut(flat(l), 120)).join('; ') || '(not said)'}
${i.areas.length ? `Areas already in use: ${i.areas.join(', ')}. Reuse one when it fits.` : ''}

Reply with only JSON: {"line":"...","area":"..."}
- line completes the sentence "Agora dá pra…": starts with a verb in the infinitive, under 80 characters, no final period, in the language of the request, about what the owner can now DO, not about code.
- area is one or two words naming the part of the product (the label of a filter).`
}

/** The model's JSON as {line, area}; null when it is not usable. */
export function parseShowcase(reply: string): { line: string; area: string } | null {
  const m = /\{[\s\S]*\}/.exec(reply)
  if (!m) return null
  let j: { line?: unknown; area?: unknown }
  try { j = JSON.parse(m[0]) } catch { return null }
  if (typeof j.line !== 'string') return null
  const line = cut(flat(j.line).replace(/^agora d[áa] pra\W*/i, '').replace(/[.…\s]+$/, '').replace(/[`[\]]/g, ''), 90)
  const area = cut(flat(typeof j.area === 'string' ? j.area : '').replace(/[`[\]]/g, ''), 24)
  return line ? { line, area: area || 'Geral' } : null
}

const day = (at: number): string => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
/** One CHANGELOG line: newest on top, so the file reads as the story of the main branch. */
export const changelogLine = (id: string, at: number, s: { line: string; area: string }): string => `- ${day(at)} ${id} [${s.area}] ${s.line}`

// shortcut: the line goes above the first bullet of the file; a changelog written by hand with release sections gets it at the top of its first one. Upgrade if owners keep such files.
/** CHANGELOG.md text with the line added (the file is made when it is empty). The same line twice is added once. */
export function addChangelog(md: string, line: string): string {
  const eol = md.includes('\r\n') ? '\r\n' : '\n'
  if (!md.trim()) return `# Changelog${eol}${eol}${line}${eol}`
  const lines = md.split(/\r?\n/)
  if (lines.some((l) => l.trim() === line)) return md
  const first = lines.findIndex((l) => /^[-*] /.test(l))
  if (first >= 0) lines.splice(first, 0, line)
  else { while (lines.length && !lines[lines.length - 1].trim()) lines.pop(); lines.push('', line, '') }
  return lines.join(eol)
}

/** "hoje", "ontem", "há 2 dias", "há 1 semana": calendar days, not 24 h blocks. */
export function whenText(at: number, now: number): string {
  const mid = (t: number): number => new Date(new Date(t).setHours(0, 0, 0, 0)).getTime()
  const d = Math.max(0, Math.round((mid(now) - mid(at)) / 86_400_000))
  if (d === 0) return 'hoje'
  if (d === 1) return 'ontem'
  if (d < 7) return `há ${d} dias`
  if (d < 30) { const w = Math.floor(d / 7); return `há ${w} ${w === 1 ? 'semana' : 'semanas'}` }
  const mo = Math.floor(d / 30)
  return `há ${mo} ${mo === 1 ? 'mês' : 'meses'}`
}

export interface VitrineItem { id: string; title: string; line: string; area: string; lines: string[]; before: string; after: string; at: number; when: string; fresh: boolean }
export interface Vitrine { items: VitrineItem[]; areas: string[]; waiting: { id: string; title: string }[] }

export function buildVitrine(s: Pick<BoardSnap, 'tasks' | 'views'>, now = Date.now()): Vitrine {
  const items: VitrineItem[] = s.tasks
    .filter((t) => t.state === 'merged' && (t.showcase || t.accepted))
    .map((t) => ({ id: t.id, title: t.title, ...(t.showcase ?? { line: t.title, area: 'Geral', at: t.accepted, lines: [], before: '', after: '' }) })) // a room accepted before the Vitrine existed shows its title
    .map((x) => ({ ...x, when: whenText(x.at, now), fresh: now - x.at < FRESH_MS }))
    .sort((a, b) => b.at - a.at)
  return {
    items, areas: [...new Set(items.map((i) => i.area).filter(Boolean))],
    waiting: s.tasks.filter((t) => s.views[t.id]?.room === 'ready').map((t) => ({ id: t.id, title: t.title })),
  }
}
