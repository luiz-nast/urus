import type { ReadResult, UrusApi, WriteRequest } from '../shared/api'
import { joinPath, parentDir, pathKey } from '../shared/paths'
import { findMatch } from '../shared/search'
import { TabStore, type Tab } from './tabs'

export interface EditorHost {
  createDoc(tabId: number, text: string, path: string | null): void
  replaceDoc(tabId: number, text: string): void // :e! (zera o desfazer)
  getText(tabId: number): string
  show(tabId: number): void
  dispose(tabId: number): void
  render(): void
}

const E37 = 'E37: No write since last change (add ! to override)'
const E32 = 'E32: No file name'
const E382 = "E382: Cannot write, 'buftype' option is set"
const E13 = 'E13: File exists (add ! to override)'
const WARN = 'WARNING: The file has been changed since reading it (add ! to override)'

const baseName = (p: string) => p.slice(Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')) + 1)
const dirName = (p: string) => p.slice(0, Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')))
export const tabName = (t: Tab) => (t.kind === 'netrw' ? `netrw ${baseName(t.dir) || t.dir}/` : t.path ? baseName(t.path) : '[No Name]')
const nameOf = tabName
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e))
function lineCount(text: string): number {
  if (text === '') return 0
  const n = text.split('\n').length
  return text.endsWith('\n') ? n - 1 : n
}

export class App {
  readonly store = new TabStore()
  message = ''
  workspace = ''
  private search: { pat: string; dir: 1 | -1 } | null = null

  constructor(readonly api: UrusApi, private host: EditorHost) {}

  // the one door for tree, netrw and picker: an open file is activated, never duplicated
  openFile(path: string): Promise<void> { return this.edit(path, false) }

  // netrw: one read-only listing tab; `focus` names the entry to preselect
  async openNetrw(dir?: string | null, focus?: string): Promise<void> {
    const a = this.store.active
    const target = dir ?? (a?.kind === 'netrw' ? a.dir : a?.path ? parentDir(a.path) : this.workspace)
    if (!target) return this.say('E480: No folder to list')
    const r = await this.api.listDir(target)
    if (r.kind === 'error') return this.say(r.message)
    const up = parentDir(target) !== target ? [{ name: '../', isDir: true }] : []
    const entries = [...up, ...r.entries]
    const want = focus ?? (dir == null && a?.path ? baseName(a.path) : '')
    const sel = Math.max(0, entries.findIndex((e) => e.name.replace(/\/$/, '') === want))
    const tab = this.store.tabs.find((t) => t.kind === 'netrw')
    if (tab) {
      this.store.update(tab.id, { dir: target, entries, sel })
      this.store.activate(tab.id)
      this.host.show(tab.id)
    } else {
      const t = this.store.add({ kind: 'netrw', dir: target, entries, sel })
      this.host.createDoc(t.id, '', null)
      this.host.show(t.id)
    }
    this.say('')
  }

  // :Ex [dir]
  async explore(arg: string | null): Promise<void> {
    if (arg === null) return this.openNetrw()
    const a = this.store.active
    try {
      return await this.openNetrw(await this.api.resolvePath(arg, a?.kind === 'netrw' ? a.dir : a?.path ? dirName(a.path) : this.workspace || null))
    } catch (e) {
      this.say(errMsg(e))
    }
  }

  netrwMove(delta: number): void {
    const t = this.store.active
    if (t?.kind !== 'netrw' || t.entries.length === 0) return
    this.store.update(t.id, { sel: Math.min(t.entries.length - 1, Math.max(0, t.sel + delta)) })
    this.host.render()
  }

  // netrw / and ?: jump to the next entry whose name contains `pat`; `from` lets the incremental prompt search again from where it opened
  netrwFind(pat: string, dir: 1 | -1, from?: number, quiet = false): boolean {
    const t = this.store.active
    if (t?.kind !== 'netrw' || pat === '') return false
    this.search = { pat, dir }
    const i = findMatch(t.entries.map((e) => e.name), pat, from ?? t.sel, dir)
    if (i < 0) { if (!quiet) this.say(`E486: Pattern not found: ${pat}`); return false }
    this.store.update(t.id, { sel: i })
    if (!quiet) this.say('')
    else this.host.render()
    return true
  }

  // the incremental prompt puts the selection back when the pattern stops matching
  netrwJump(i: number): void {
    const t = this.store.active
    if (t?.kind === 'netrw' && i >= 0 && i < t.entries.length) { this.store.update(t.id, { sel: i }); this.host.render() }
  }

  // n / N
  netrwRepeat(reverse: boolean): void {
    if (!this.search) return this.say('E35: No previous regular expression')
    this.netrwFind(this.search.pat, (reverse ? -this.search.dir : this.search.dir) as 1 | -1)
  }

  netrwSelect(i: number): void {
    const t = this.store.active
    if (t?.kind === 'netrw' && i >= 0 && i < t.entries.length) { this.store.update(t.id, { sel: i }); void this.netrwEnter() }
  }

  async netrwEnter(): Promise<void> {
    const t = this.store.active
    const e = t?.kind === 'netrw' ? t.entries[t.sel] : undefined
    if (!t || !e) return
    if (e.name === '../') return this.netrwUp()
    const p = joinPath(t.dir, e.name)
    return e.isDir ? this.openNetrw(p) : this.openFile(p)
  }

  async netrwUp(): Promise<void> {
    const t = this.store.active
    if (t?.kind === 'netrw' && parentDir(t.dir) !== t.dir) return this.openNetrw(parentDir(t.dir), baseName(t.dir))
  }

  async openPaths(paths: string[]): Promise<void> {
    for (const p of paths) await this.edit(p, false)
    if (this.store.tabs.length === 0) this.tabNew()
  }

  async edit(arg: string | null, bang: boolean): Promise<void> {
    const tab = this.store.active
    if (arg === null) {
      if (!tab) return
      if (tab.kind === 'netrw') return this.openNetrw(tab.dir) // :e refreshes the listing
      if (!tab.path) return this.say(E32)
      if (tab.dirty && !bang) return this.say(E37)
      const r = await this.read(tab.path)
      if (!r) return
      // a aba pode ter sido fechada ou editada durante a leitura
      if (!this.store.tabs.some((t) => t.id === tab.id)) return
      if (tab.dirty && !bang) return this.say(E37)
      if (r.kind !== 'ok') return this.say(this.readMessage(r))
      this.store.update(tab.id, { eol: r.eol, bom: r.bom, mtimeMs: r.mtimeMs, mixedEol: r.mixedEol, dirty: false })
      this.host.replaceDoc(tab.id, r.text)
      return this.say('')
    }
    let path: string
    try {
      path = await this.api.resolvePath(arg, tab?.kind === 'netrw' ? tab.dir : tab?.path ? dirName(tab.path) : null)
    } catch (e) {
      return this.say(errMsg(e))
    }
    const existing = this.store.findByPath(path)
    if (existing) {
      this.store.activate(existing.id)
      this.host.show(existing.id)
      return this.say('')
    }
    const r = await this.read(path)
    if (!r) return
    if (r.kind === 'directory' || r.kind === 'not-utf8') return this.say(this.readMessage(r))
    const init = r.kind === 'ok'
      ? { path: r.path, eol: r.eol, bom: r.bom, mtimeMs: r.mtimeMs, mixedEol: r.mixedEol }
      : { path: r.path }
    const t = this.store.add(init)
    this.host.createDoc(t.id, r.kind === 'ok' ? r.text : '', t.path)
    this.host.show(t.id)
    this.say('')
  }

  async write(arg: string | null, bang: boolean): Promise<boolean> {
    const tab = this.store.active
    if (!tab) return false
    if (tab.kind === 'netrw') { this.say(E382); return false }
    let target = tab.path
    if (arg !== null) {
      try {
        target = await this.api.resolvePath(arg, tab.path ? dirName(tab.path) : null)
      } catch (e) {
        this.say(errMsg(e))
        return false
      }
    }
    if (!target) {
      this.say(E32)
      return false
    }
    const wasMixed = tab.mixedEol
    const own = tab.path !== null && pathKey(target) === pathKey(tab.path)
    const adopt = tab.path === null
    const text = this.host.getText(tab.id)
    const req: WriteRequest = {
      path: target, text, eol: tab.eol, bom: tab.bom,
      expectedMtimeMs: own ? tab.mtimeMs : null,
      force: bang,
      // sem mtime (nunca lida/gravada) não há como detectar arquivo criado depois
      mustNotExist: (!own || tab.mtimeMs === null) && !bang,
    }
    let res
    try {
      res = await this.api.writeFile(req)
    } catch (e) {
      this.say(errMsg(e))
      return false
    }
    if (res.kind === 'changed-on-disk') { this.say(WARN); return false }
    if (res.kind === 'exists') { this.say(E13); return false }
    if (res.kind === 'error') { this.say(res.message); return false }
    let msg = `"${baseName(target)}" ${lineCount(text)}L written`
    if (own || adopt) {
      // texto digitado durante a gravação mantém a aba dirty
      const stale = this.store.tabs.some((t) => t.id === tab.id) && this.host.getText(tab.id) !== text
      this.store.update(tab.id, { path: target, mtimeMs: res.mtimeMs, mixedEol: false, ...(stale ? {} : { dirty: false }) })
      if (wasMixed) msg += `; Line endings were mixed; unified to ${tab.eol === '\r\n' ? 'CRLF' : 'LF'}`
    }
    this.say(msg)
    return true
  }

  quit(bang: boolean): void {
    if (this.store.activeId !== null) this.closeTab(this.store.activeId, bang)
  }

  closeTab(id: number, bang: boolean): void {
    const tab = this.store.tabs.find((t) => t.id === id)
    if (!tab) return
    if (tab.dirty && !bang) return this.say(E37)
    this.store.close(tab.id)
    this.host.dispose(tab.id)
    const next = this.store.active
    if (!next) return this.api.quit()
    this.host.show(next.id)
    this.say('')
  }

  async writeQuit(): Promise<void> {
    const id = this.store.activeId
    if (id !== null && (await this.write(null, false))) this.closeTab(id, false)
  }

  async exit(): Promise<void> {
    if (this.store.active?.dirty) await this.writeQuit()
    else this.quit(false)
  }

  tabNew(): void {
    const t = this.store.add({})
    this.host.createDoc(t.id, '', null)
    this.host.show(t.id)
    this.host.render()
  }

  nextTab(): void { this.store.next(); this.showActive() }
  prevTab(): void { this.store.prev(); this.showActive() }

  async openDialog(): Promise<void> {
    let p: string | null
    try {
      p = await this.api.showOpenDialog()
    } catch (e) {
      return this.say(errMsg(e))
    }
    if (p !== null) await this.edit(p, false)
  }

  markDirty(tabId: number): void {
    this.store.update(tabId, { dirty: true })
    this.host.render()
  }

  handleCloseRequest(): void {
    this.api.confirmClose(this.store.dirtyTabs().map(nameOf))
  }

  private showActive(): void {
    const t = this.store.active
    if (t) this.host.show(t.id)
    this.host.render()
  }

  say(message: string): void {
    this.message = message
    this.host.render()
  }

  private async read(path: string): Promise<ReadResult | null> {
    try {
      return await this.api.readFile(path)
    } catch (e) {
      this.say(errMsg(e))
      return null
    }
  }

  private readMessage(r: ReadResult): string {
    const n = baseName(r.path)
    if (r.kind === 'directory') return `"${n}" is a directory`
    if (r.kind === 'not-utf8') return `"${n}" is not valid UTF-8; not opened`
    return `"${n}" no longer exists` // missing em :e (releitura)
  }
}
