import type { DirEntry, UrusApi } from '../shared/api'
import { joinPath, pathKey } from '../shared/paths'
import { icon } from './icons'

const EXT_COLOR: Record<string, string> = {
  ts: 'sky', tsx: 'sky', js: 'butter', mjs: 'butter', cjs: 'butter', json: 'apricot', css: 'rose', html: 'coral',
  md: 'mint', py: 'peri', sql: 'peri',
}
export const colorOf = (name: string) => `var(--${EXT_COLOR[name.slice(name.lastIndexOf('.') + 1).toLowerCase()] ?? 'text-3'})`

// Lazy folder tree: a folder is listed the first time it opens. Rows are roving-tabindex treeitems.
export class Tree {
  private root = ''
  private kids = new Map<string, DirEntry[] | string>() // listing, or the error message
  private open = new Set<string>()
  private current: string | null = null
  private focused: string | null = null

  constructor(
    private list: HTMLElement,
    private api: UrusApi,
    private onOpenFile: (path: string) => void,
    private onEscape: () => void,
  ) {
    list.addEventListener('click', (e) => {
      const row = (e.target as HTMLElement).closest<HTMLElement>('.trow')
      if (row) this.activate(row)
    })
    list.addEventListener('focusin', (e) => {
      this.focused = (e.target as HTMLElement).closest<HTMLElement>('.trow')?.dataset.path ?? this.focused
    })
    list.addEventListener('keydown', (e) => this.key(e))
  }

  async setRoot(root: string): Promise<void> {
    this.root = root
    this.kids.clear()
    this.open.clear()
    this.focused = null
    await this.load(root)
    this.render()
  }

  setCurrent(path: string | null): void {
    this.current = path
    const k = path && pathKey(path)
    for (const r of this.list.querySelectorAll<HTMLElement>('.trow[data-file]')) {
      const on = k !== null && pathKey(r.dataset.path!) === k
      r.classList.toggle('on', on)
      if (on) r.setAttribute('aria-current', 'true')
      else r.removeAttribute('aria-current')
    }
  }

  private async load(dir: string): Promise<void> {
    const r = await this.api.listDir(dir)
    this.kids.set(dir, r.kind === 'ok' ? r.entries : r.message)
  }

  private async toggle(dir: string, want?: boolean): Promise<void> {
    const open = want ?? !this.open.has(dir)
    if (open === this.open.has(dir)) return
    if (!open) this.open.delete(dir)
    else {
      this.open.add(dir)
      if (!this.kids.has(dir)) { this.render(); await this.load(dir) }
    }
    this.render()
  }

  private activate(row: HTMLElement): void {
    const path = row.dataset.path!
    if (row.hasAttribute('data-dir')) void this.toggle(path)
    else this.onOpenFile(path)
  }

  private key(e: KeyboardEvent): void {
    const row = (e.target as HTMLElement).closest<HTMLElement>('.trow')
    if (!row || e.ctrlKey || e.altKey || e.metaKey) return
    const rows = [...this.list.querySelectorAll<HTMLElement>('.trow')]
    const i = rows.indexOf(row)
    const isDir = row.hasAttribute('data-dir')
    const open = row.getAttribute('aria-expanded') === 'true'
    const go = (j: number) => rows[Math.min(rows.length - 1, Math.max(0, j))]?.focus()
    if (e.key === 'ArrowDown' || e.key === 'j') go(i + 1)
    else if (e.key === 'ArrowUp' || e.key === 'k') go(i - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(rows.length - 1)
    else if (e.key === 'Enter' || e.key === ' ') this.activate(row)
    else if (e.key === 'ArrowRight' || e.key === 'l') { if (isDir && !open) void this.toggle(row.dataset.path!, true); else if (isDir) go(i + 1) }
    else if (e.key === 'ArrowLeft' || e.key === 'h') {
      if (isDir && open) void this.toggle(row.dataset.path!, false)
      else { // up to the parent row (the nearest row with a smaller level)
        const lvl = Number(row.getAttribute('aria-level'))
        for (let j = i - 1; j >= 0; j--) if (Number(rows[j].getAttribute('aria-level')) < lvl) { rows[j].focus(); break }
      }
    } else if (e.key === 'Escape') this.onEscape()
    else return
    e.preventDefault()
  }

  private render(): void {
    const had = this.list.contains(document.activeElement)
    const want = this.focused ?? this.current
    const rows: HTMLElement[] = []
    const note = (text: string, level: number) => {
      const n = document.createElement('div')
      n.className = 'note'
      n.style.paddingLeft = `${26 + level * 14}px`
      n.textContent = text
      rows.push(n)
    }
    const walk = (dir: string, level: number) => {
      const es = this.kids.get(dir)
      if (es === undefined) return note('Loading…', level)
      if (typeof es === 'string') return note(es, level)
      for (const e of es) {
        const path = joinPath(dir, e.name)
        const row = document.createElement('div')
        row.className = 'trow'
        row.setAttribute('role', 'treeitem')
        row.setAttribute('aria-level', String(level + 1))
        row.dataset.path = path
        row.tabIndex = -1
        row.title = path
        const label = document.createElement('span')
        label.className = 'nm'
        label.textContent = e.name
        if (e.isDir) {
          const open = this.open.has(path)
          row.dataset.dir = ''
          row.setAttribute('aria-expanded', String(open))
          row.style.paddingLeft = `${8 + level * 14}px`
          row.innerHTML = `${icon('chev', undefined, 'chev' + (open ? ' open' : ''))}<span class="fi dir">${icon('folder')}</span>`
          row.append(label)
          rows.push(row)
          if (open) walk(path, level + 1)
        } else {
          row.dataset.file = ''
          row.style.paddingLeft = `${26 + level * 14}px`
          row.innerHTML = `<span class="fi" style="--c:${colorOf(e.name)}">${icon('file')}</span>`
          row.append(label)
          rows.push(row)
        }
      }
    }
    walk(this.root, 0)
    this.list.replaceChildren(...rows)
    const treeRows = rows.filter((r) => r.classList.contains('trow'))
    const stop = treeRows.find((r) => r.dataset.path === want) ?? treeRows[0]
    if (stop) stop.tabIndex = 0
    this.setCurrent(this.current)
    if (had) stop?.focus()
  }
}
