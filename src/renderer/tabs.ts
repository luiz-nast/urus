import type { DirEntry } from '../shared/api'
import type { Eol } from '../shared/codec'
import { pathKey } from '../shared/paths'

export interface Tab {
  id: number; path: string | null; eol: Eol; bom: boolean
  mtimeMs: number | null; dirty: boolean; mixedEol: boolean
  // netrw tab: a read-only folder listing, never saved (path stays null)
  kind: 'file' | 'netrw'; dir: string; entries: DirEntry[]; sel: number
}

export class TabStore {
  private list: Tab[] = []
  private nextId = 1
  activeId: number | null = null

  get tabs(): readonly Tab[] { return this.list }
  get active(): Tab | null { return this.list.find((t) => t.id === this.activeId) ?? null }

  add(init: Partial<Omit<Tab, 'id'>>): Tab {
    const tab: Tab = {
      path: null, eol: '\n', bom: false, mtimeMs: null, dirty: false, mixedEol: false,
      kind: 'file', dir: '', entries: [], sel: 0,
      ...init, id: this.nextId++,
    }
    const i = this.list.findIndex((t) => t.id === this.activeId)
    this.list.splice(i + 1, 0, tab)
    this.activeId = tab.id
    return tab
  }

  findByPath(path: string): Tab | undefined {
    const k = pathKey(path)
    return this.list.find((t) => t.path !== null && pathKey(t.path) === k)
  }

  activate(id: number): void {
    if (this.list.some((t) => t.id === id)) this.activeId = id
  }

  next(): void { this.step(1) }
  prev(): void { this.step(-1) }

  close(id: number): void {
    const i = this.list.findIndex((t) => t.id === id)
    if (i < 0) return
    this.list.splice(i, 1)
    if (this.activeId !== id) return
    this.activeId = (this.list[i] ?? this.list[i - 1])?.id ?? null
  }

  update(id: number, patch: Partial<Omit<Tab, 'id'>>): void {
    const t = this.list.find((x) => x.id === id)
    if (t) Object.assign(t, patch)
  }

  dirtyTabs(): Tab[] { return this.list.filter((t) => t.dirty) }

  private step(d: number): void {
    const n = this.list.length
    const i = this.list.findIndex((t) => t.id === this.activeId)
    if (n && i >= 0) this.activeId = this.list[(i + d + n) % n].id
  }
}
