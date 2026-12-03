import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join, win32 } from 'node:path'
import {
  isReserved, slugify, validSlug,
  type CreateInput, type CreateResult, type Layout, type LayoutOp, type LayoutResult, type ProjectInfo, type ProjectsState, type Shelf, type Strip,
} from '../../shared/projects'
import { keepBad, patchProject, writeJsonAtomic } from '../claude/meta'
import { buildStrip, parseBoard, type StripSource } from '../../shared/board'

// ---- path guard: project paths are resolved only under <root>/<slug> ----
export function projectDir(root: string, slug: unknown): string {
  if (!validSlug(slug)) throw new Error('Invalid project name')
  return win32.join(root, slug)
}

export function inProject(root: string, slug: unknown, rel: unknown): string {
  const dir = projectDir(root, slug)
  if (typeof rel !== 'string' || rel.includes('\0') || rel.length > 4096) throw new Error('Invalid path')
  if (rel === '') return dir
  if (win32.isAbsolute(rel) || /^[a-zA-Z]:/.test(rel) || /^[\\/]/.test(rel)) throw new Error('Path must be inside the project')
  const abs = win32.resolve(dir, rel)
  if (abs !== dir && !abs.toLowerCase().startsWith(dir.toLowerCase() + '\\')) throw new Error('Path must be inside the project')
  return abs
}

const isInside = (parent: string, child: string) => {
  const p = win32.resolve(parent).toLowerCase().replace(/\\+$/, '')
  const c = win32.resolve(child).toLowerCase().replace(/\\+$/, '')
  return c === p || c.startsWith(p + '\\')
}

export interface CreateDeps {
  git(args: string[], cwd: string): Promise<void> // execFile('git', args, { cwd }), no shell
  confirmMove(source: string, dest: string): Promise<boolean>
}

const SHELF_NAME_MAX = 40
const cleanName = (n: unknown) => (typeof n === 'string' ? n.trim().replace(/\s+/g, ' ').slice(0, SHELF_NAME_MAX) : '')
const GIT_URL = /^(https?:\/\/|ssh:\/\/|git@|git:\/\/)[^\s]+$/i

const template = (name: string) => `# ${name}

## What this is
One or two sentences: what this project is for and who it is for.

## How to run
The commands to install, run and test it.

## Conventions
Style, naming, folders, anything Claude should always follow.
`

export class ProjectStore {
  private layout: Layout
  private untrusted: Set<string>

  // `root` is a parameter so tests use a temp dir (the app passes ~/urus-projects)
  constructor(readonly root: string) { this.layout = this.load(); this.untrusted = this.loadTrust() }

  private get file() { return join(this.root, '.urus', 'shelves.json') }

  private load(): Layout {
    let raw: unknown = null
    try { raw = JSON.parse(readFileSync(this.file, 'utf8')) } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') keepBad(this.file) // damaged: keep it before the defaults replace it
    }
    return sanitize(raw)
  }

  // Trust lives next to shelves.json, outside every project folder: a repo cannot mark itself trusted.
  // Slugs not listed (projects made before this existed, blank ones) are trusted.
  private get trustFile() { return join(this.root, '.urus', 'trust.json') }
  private loadTrust(): Set<string> {
    try {
      const j = JSON.parse(readFileSync(this.trustFile, 'utf8')) as { untrusted?: unknown }
      return new Set((Array.isArray(j.untrusted) ? j.untrusted : []).filter((s): s is string => validSlug(s)))
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') keepBad(this.trustFile)
      return new Set()
    }
  }
  private saveTrust(): void { writeJsonAtomic(this.trustFile, { untrusted: [...this.untrusted] }) }
  isTrusted(slug: string): boolean { return !this.untrusted.has(slug) }
  setTrusted(slug: unknown): void {
    if (!validSlug(slug)) throw new Error('Invalid project name')
    if (this.untrusted.delete(slug)) this.saveTrust()
  }

  private save(): void {
    writeJsonAtomic(this.file, this.layout)
  }

  // Folders in the root with a valid slug name (dot folders and names with spaces or capitals are not projects).
  private scan(): string[] {
    try {
      return readdirSync(this.root, { withFileTypes: true }).filter((d) => d.isDirectory() && validSlug(d.name)).map((d) => d.name)
    } catch { return [] }
  }

  private meta(slug: string): { name?: string; created?: number; lastOpened?: number | null } {
    try { return JSON.parse(readFileSync(join(this.root, slug, '.urus', 'project.json'), 'utf8')) } catch { return {} }
  }

  state(): ProjectsState {
    const on = new Set(this.scan())
    const ordered = this.layout.order.filter((s) => on.has(s))
    const known = new Set(ordered)
    const rest = [...on].filter((s) => !known.has(s)).sort()
    const projects: ProjectInfo[] = [...ordered, ...rest].map((slug) => {
      const m = this.meta(slug)
      let created = typeof m.created === 'number' ? m.created : 0
      if (!created) try { created = statSync(join(this.root, slug)).birthtimeMs } catch { /* gone */ }
      const shelf = this.layout.assign[slug]
      return {
        slug,
        name: typeof m.name === 'string' && m.name ? m.name : slug,
        shelf: this.layout.shelves.some((s) => s.id === shelf) ? shelf : this.layout.default,
        created,
        lastOpened: typeof m.lastOpened === 'number' ? m.lastOpened : null,
      }
    })
    return { root: this.root, layout: JSON.parse(JSON.stringify(this.layout)) as Layout, projects }
  }

  private err(message: string): LayoutResult { return { kind: 'error', message } }
  private ok(shelfId?: string): LayoutResult { this.save(); return { kind: 'ok', state: this.state(), shelfId } }
  private shelf(id: unknown): Shelf | undefined { return this.layout.shelves.find((s) => s.id === id) }

  apply(op: LayoutOp): LayoutResult {
    const L = this.layout
    switch (op.op) {
      case 'addShelf': {
        const name = cleanName(op.name)
        if (!name) return this.err('A shelf needs a name')
        let id = slugify(name) || 'shelf'
        for (let i = 2; this.shelf(id); i++) id = `${slugify(name) || 'shelf'}-${i}`
        L.shelves.push({ id, name })
        return this.ok(id)
      }
      case 'renameShelf': {
        const s = this.shelf(op.id)
        const name = cleanName(op.name)
        if (!s) return this.err('That shelf no longer exists')
        if (!name) return this.err('A shelf needs a name')
        s.name = name
        return this.ok()
      }
      case 'deleteShelf': {
        if (!this.shelf(op.id)) return this.err('That shelf no longer exists')
        if (op.id === L.default) return this.err('The default shelf cannot be deleted. Make another shelf the default first.')
        for (const slug of Object.keys(L.assign)) if (L.assign[slug] === op.id) L.assign[slug] = L.default
        L.shelves = L.shelves.filter((s) => s.id !== op.id)
        return this.ok()
      }
      case 'setDefault':
        if (!this.shelf(op.id)) return this.err('That shelf no longer exists')
        L.default = op.id
        return this.ok()
      case 'collapse': {
        const s = this.shelf(op.id)
        if (!s) return this.err('That shelf no longer exists')
        if (op.collapsed) s.collapsed = true; else delete s.collapsed
        return this.ok()
      }
      case 'move': return this.moveTo(op.slug, op.shelf, op.index)
      case 'reorder': {
        const p = this.state().projects.find((x) => x.slug === op.slug)
        if (!p || !Number.isFinite(op.delta)) return this.err('That project no longer exists')
        const mates = this.state().projects.filter((x) => x.shelf === p.shelf).map((x) => x.slug)
        const to = Math.min(mates.length - 1, Math.max(0, mates.indexOf(p.slug) + Math.trunc(op.delta)))
        return this.moveTo(p.slug, p.shelf, to)
      }
    }
  }

  // `index` counts inside the target shelf, after the project is lifted out; undefined = last
  private moveTo(slug: string, shelfId: string, index?: number): LayoutResult {
    const st = this.state()
    if (!st.projects.some((p) => p.slug === slug)) return this.err('That project no longer exists')
    if (!this.shelf(shelfId)) return this.err('That shelf no longer exists')
    // materialize the order (projects found on disk but never placed) so positions are stable
    const order = st.projects.map((p) => p.slug).filter((s) => s !== slug)
    const mates = order.filter((s) => st.projects.find((p) => p.slug === s)!.shelf === shelfId)
    const at = index === undefined || index >= mates.length ? mates.length : Math.max(0, Math.trunc(index))
    let pos: number
    if (at < mates.length) pos = order.indexOf(mates[at])
    else pos = mates.length ? order.indexOf(mates[mates.length - 1]) + 1 : order.length
    order.splice(pos, 0, slug)
    this.layout.order = order
    for (const p of st.projects) this.layout.assign[p.slug] = p.shelf
    this.layout.assign[slug] = shelfId
    return this.ok()
  }

  // Undo: put a layout snapshot back. Only shape and known shelves are trusted.
  restore(snapshot: unknown): LayoutResult {
    if (!snapshot || typeof snapshot !== 'object' || !Array.isArray((snapshot as Layout).shelves)) return this.err('Nothing to restore')
    this.layout = sanitize(snapshot)
    return this.ok()
  }

  async create(input: CreateInput, deps: CreateDeps): Promise<CreateResult> {
    const name = typeof input?.name === 'string' ? input.name.trim().replace(/\s+/g, ' ').slice(0, 80) : ''
    const slug = slugify(name)
    if (!slug) return { kind: 'error', message: 'Give the project a name with at least one letter or number.' }
    if (isReserved(slug) || !validSlug(slug)) return { kind: 'error', message: `"${slug}" is reserved. Pick another name.` }
    const dest = projectDir(this.root, slug)
    if (existsSync(dest)) return { kind: 'error', message: `A folder named ${slug} already exists. Pick another name.` }
    const source = typeof input.source === 'string' ? input.source.trim() : ''
    const notes: string[] = []
    mkdirSync(this.root, { recursive: true })

    if (input.kind === 'blank') {
      mkdirSync(dest)
      writeFileSync(join(dest, 'CLAUDE.md'), template(name))
      writeFileSync(join(dest, '.gitignore'), '.urus/sessions.json\n')
      try { await deps.git(['init'], dest) } catch { notes.push('Git was not found, so this project has no repository yet. Install Git and run "git init" in the folder.') }
    } else if (input.kind === 'git') {
      if (!GIT_URL.test(source)) return { kind: 'error', message: 'Enter a git address that starts with https://, ssh:// or git@.' }
      try { await deps.git(['clone', '--', source, dest], this.root) } catch (e) {
        return { kind: 'error', message: `Could not clone: ${lastLine(e)}` }
      }
    } else if (input.kind === 'folder') {
      if (!win32.isAbsolute(source) || source.includes('\0')) return { kind: 'error', message: 'Choose the folder with the Choose folder button.' }
      let isDir = false
      try { isDir = statSync(source).isDirectory() } catch { /* missing */ }
      if (!isDir) return { kind: 'error', message: 'That folder does not exist.' }
      if (isInside(this.root, source) || isInside(source, this.root)) return { kind: 'error', message: 'That folder is already inside the projects folder, or contains it.' }
      if (win32.parse(source).root.toLowerCase() !== win32.parse(this.root).root.toLowerCase()) {
        return { kind: 'error', message: `Urus moves the folder, it never copies it, and a move only works on the same drive. ${win32.parse(source).root} and ${win32.parse(this.root).root} are different drives.` }
      }
      if (win32.dirname(source) === source) return { kind: 'error', message: 'A whole drive cannot become a project.' }
      if (!(await deps.confirmMove(source, dest))) return { kind: 'cancelled' }
      try { renameSync(source, dest) } catch (e) {
        const code = (e as NodeJS.ErrnoException).code
        return { kind: 'error', message: `Could not move the folder${code ? ` (${code})` : ''}. Close programs that use it and try again. Nothing was copied or deleted.` }
      }
    } else return { kind: 'error', message: 'Unknown way to start a project.' }

    mkdirSync(join(dest, '.urus'), { recursive: true })
    const meta = join(dest, '.urus', 'project.json')
    if (!existsSync(meta)) writeJsonAtomic(meta, { name, created: Date.now(), lastOpened: null })
    if (input.kind !== 'blank') hideSessions(dest)

    if (input.kind !== 'blank') { this.untrusted.add(slug); this.saveTrust() } // from outside: its .claude settings stay off until the user trusts it
    const shelf = this.shelf(input.shelf)?.id ?? this.layout.default
    this.layout.order = [...this.state().projects.map((p) => p.slug).filter((s) => s !== slug), slug]
    this.layout.assign[slug] = shelf
    this.save()
    return { kind: 'ok', slug, notes }
  }

  async deleteProject(slug: unknown, trash: (path: string) => Promise<void>): Promise<LayoutResult> {
    let dir: string
    try { dir = projectDir(this.root, slug) } catch (e) { return this.err((e as Error).message) }
    if (!existsSync(dir)) return this.err('That project folder no longer exists')
    try { await trash(dir) } catch (e) { return this.err(`Could not move it to the Recycle Bin: ${lastLine(e)}`) }
    this.layout.order = this.layout.order.filter((s) => s !== slug)
    delete this.layout.assign[slug as string]
    if (this.untrusted.delete(slug as string)) this.saveTrust()
    return this.ok()
  }

  touchOpened(slug: string): void {
    try {
      patchProject(projectDir(this.root, slug), (j) => { if (j.name === undefined) j.name = slug; j.lastOpened = Date.now() })
    } catch { /* a read-only folder or a damaged project.json (kept as .bad) still opens */ }
  }

  // Cross-project strip for projects without a live board service (closed projects): from each .urus/board.json.
  strip(): Strip {
    const src: StripSource[] = []
    for (const p of this.state().projects) {
      try {
        const r = parseBoard(readFileSync(join(this.root, p.slug, '.urus', 'board.json'), 'utf8'))
        if (r.ok) src.push({ slug: p.slug, name: p.name, board: r.board, asks: [] })
      } catch { /* no board yet */ }
    }
    return buildStrip(src)
  }
}

function lastLine(e: unknown): string {
  const s = String((e as { stderr?: unknown })?.stderr || (e instanceof Error ? e.message : e)).trim()
  return s.split(/\r?\n/).filter(Boolean).pop()?.slice(0, 200) ?? 'unknown error'
}

// A cloned or adopted repo keeps its own .gitignore; hide the session file through .git/info/exclude instead.
function hideSessions(dir: string): void {
  try {
    const info = join(dir, '.git', 'info')
    if (!existsSync(join(dir, '.git'))) return
    mkdirSync(info, { recursive: true })
    const f = join(info, 'exclude')
    const have = existsSync(f) ? readFileSync(f, 'utf8') : ''
    if (!have.includes('.urus/sessions.json')) appendFileSync(f, (have && !have.endsWith('\n') ? '\n' : '') + '.urus/sessions.json\n')
  } catch { /* best effort */ }
}

function sanitize(raw: unknown): Layout {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<Layout>
  const shelves: Shelf[] = []
  for (const s of Array.isArray(o.shelves) ? o.shelves : []) {
    const id = typeof s?.id === 'string' && /^[a-z0-9-]{1,48}$/.test(s.id) ? s.id : ''
    const name = cleanName(s?.name)
    if (id && name && !shelves.some((x) => x.id === id)) shelves.push(s.collapsed === true ? { id, name, collapsed: true } : { id, name })
  }
  if (shelves.length === 0) shelves.push({ id: 'now', name: 'Now' })
  const def = shelves.some((s) => s.id === o.default) ? (o.default as string) : shelves[0].id
  const assign: Record<string, string> = {}
  if (o.assign && typeof o.assign === 'object') {
    for (const [slug, shelf] of Object.entries(o.assign)) if (validSlug(slug) && shelves.some((s) => s.id === shelf)) assign[slug] = shelf
  }
  const order = [...new Set((Array.isArray(o.order) ? o.order : []).filter((s): s is string => validSlug(s)))]
  return { shelves, default: def, assign, order }
}
