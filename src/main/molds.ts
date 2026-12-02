import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkMold, parseMold, validMoldName, writeMold, type MoldDto, type MoldInput } from '../shared/molds'

const read = (dir: string, scope: 'project' | 'user'): MoldDto[] => {
  let names: string[] = []
  try { names = readdirSync(dir).filter((f) => f.endsWith('.md')) } catch { return [] }
  const out: MoldDto[] = []
  for (const f of names) {
    const base = f.slice(0, -3)
    try {
      const m = parseMold(readFileSync(join(dir, f), 'utf8'), base)
      if (m && validMoldName(m.name)) out.push({ ...m, scope, on: true })
    } catch { /* an unreadable file is not a mold */ }
  }
  return out
}

// Project molds override user molds with the same name. `off` lists the molds the brain may not use.
export function listMolds(projectDir: string, userHome: string, off: string[]): MoldDto[] {
  const byName = new Map<string, MoldDto>()
  for (const m of read(join(userHome, '.claude', 'agents'), 'user')) byName.set(m.name, m)
  for (const m of read(join(projectDir, '.claude', 'agents'), 'project')) byName.set(m.name, m)
  return [...byName.values()].map((m) => ({ ...m, on: !off.includes(m.name) })).sort((a, b) => a.name.localeCompare(b.name))
}

// The name was validated, so the path cannot leave .claude/agents. `create` refuses to replace a file.
export function saveMold(projectDir: string, input: MoldInput, create: boolean): { ok: true; name: string } | { ok: false; message: string } {
  const r = checkMold(input)
  if (!r.ok) return r
  const dir = join(projectDir, '.claude', 'agents')
  const file = join(dir, `${r.mold.name}.md`)
  if (create && existsSync(file)) return { ok: false, message: `There is already an agent called ${r.mold.name}.` }
  // keep unknown frontmatter lines of the file being edited
  if (!create) { try { const old = parseMold(readFileSync(file, 'utf8'), r.mold.name); if (old) r.mold.extra = old.extra } catch { /* new file */ } }
  mkdirSync(dir, { recursive: true })
  const tmp = file + '.tmp'
  writeFileSync(tmp, writeMold(r.mold))
  renameSync(tmp, file)
  return { ok: true, name: r.mold.name }
}
