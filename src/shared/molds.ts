// Molds: agent definitions kept as .claude/agents/<name>.md (frontmatter + prompt). A small parser, no YAML dependency.
export const MOLD_NAME_RE = /^[a-z][a-z0-9-]{0,47}$/
export const MOLD_MODELS = ['opus', 'sonnet', 'haiku', 'inherit'] as const
export const MOLD_TOOLS = ['Read', 'Grep', 'Glob', 'Edit', 'Write', 'Bash', 'WebFetch', 'WebSearch'] as const
export const validMoldName = (s: unknown): s is string => typeof s === 'string' && MOLD_NAME_RE.test(s)

export interface Mold { name: string; description: string; model: string; tools: string[]; prompt: string; extra: string[] }
export interface MoldDto extends Mold { scope: 'project' | 'user'; on: boolean }

function unquote(v: string): string {
  const s = v.trim()
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) return s.slice(1, -1).replace(/\\(["\\])/g, '$1')
  if (s.length >= 2 && s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'")
  return s
}

const list = (v: string): string[] => unquote(v.replace(/^\[|\]$/g, '')).split(',').map((x) => unquote(x)).filter(Boolean)

// shortcut: frontmatter is `key: value` lines and `- item` lists; nested YAML is kept verbatim in `extra`, not interpreted.
export function parseMold(text: string, fallbackName: string): Mold | null {
  const t = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(t)
  if (!m) return null
  const mold: Mold = { name: fallbackName, description: '', model: 'inherit', tools: [], prompt: m[2].replace(/^\n+/, '').replace(/\s+$/, ''), extra: [] }
  const lines = m[1].split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const kv = /^([A-Za-z][\w-]*):\s?(.*)$/.exec(line)
    if (!kv) { if (line.trim()) mold.extra.push(line); continue }
    const [, key, val] = kv
    if (key === 'name') mold.name = unquote(val)
    else if (key === 'description') mold.description = unquote(val)
    else if (key === 'model') mold.model = unquote(val) || 'inherit'
    else if (key === 'tools') {
      if (val.trim() === '') { while (i + 1 < lines.length && /^\s*-\s+/.test(lines[i + 1])) mold.tools.push(unquote(lines[++i].replace(/^\s*-\s+/, ''))) }
      else mold.tools = list(val)
    } else mold.extra.push(line)
  }
  return mold
}

const scalar = (s: string): string => {
  const one = s.replace(/\s+/g, ' ').trim()
  return /^[\s"'\[{>|*&!%@`#-]|: | #|:$/.test(one) || one === '' ? `"${one.replace(/(["\\])/g, '\\$1')}"` : one
}

export function writeMold(m: Mold): string {
  const head = ['---', `name: ${m.name}`, `description: ${scalar(m.description)}`, `model: ${m.model}`]
  if (m.tools.length) head.push(`tools: ${m.tools.join(', ')}`)
  head.push(...m.extra, '---')
  return head.join('\n') + '\n' + m.prompt.replace(/\r\n/g, '\n').trim() + '\n'
}

export interface MoldInput { name: unknown; description: unknown; model: unknown; tools: unknown; prompt: unknown }
// Trust boundary: the form (and the brain's proposals) pass through here before anything is written.
export function checkMold(i: MoldInput): { ok: true; mold: Mold } | { ok: false; message: string } {
  if (!validMoldName(i.name)) return { ok: false, message: 'The name uses lowercase letters, digits and hyphens, starts with a letter, up to 48 characters.' }
  const description = typeof i.description === 'string' ? i.description.replace(/\s+/g, ' ').trim() : ''
  if (!description || description.length > 300) return { ok: false, message: 'Say in one sentence (up to 300 characters) when this agent should be used.' }
  if (!MOLD_MODELS.includes(i.model as never)) return { ok: false, message: 'Pick a model: opus, sonnet, haiku or inherit.' }
  const tools = Array.isArray(i.tools) ? i.tools : []
  if (tools.length > MOLD_TOOLS.length || tools.some((t) => !MOLD_TOOLS.includes(t as never))) return { ok: false, message: 'One of the tools is not available.' }
  const prompt = typeof i.prompt === 'string' ? i.prompt.trim() : ''
  if (!prompt || prompt.length > 8000) return { ok: false, message: 'The instructions cannot be empty or longer than 8000 characters.' }
  return { ok: true, mold: { name: i.name, description, model: i.model as string, tools: [...new Set(tools as string[])], prompt, extra: [] } }
}
