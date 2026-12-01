import type { ReadResult, UrusApi, WriteRequest } from '../shared/api'
import { pathKey } from '../shared/paths'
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
const E13 = 'E13: File exists (add ! to override)'
const WARN = 'WARNING: The file has been changed since reading it (add ! to override)'

const baseName = (p: string) => p.slice(Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')) + 1)
const dirName = (p: string) => p.slice(0, Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')))
const nameOf = (t: Tab) => (t.path ? baseName(t.path) : '[No Name]')
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e))
function lineCount(text: string): number {
  if (text === '') return 0
  const n = text.split('\n').length
  return text.endsWith('\n') ? n - 1 : n
}

export class App {
  readonly store = new TabStore()
  message = ''

  constructor(private api: UrusApi, private host: EditorHost) {}

  async openPaths(paths: string[]): Promise<void> {
    for (const p of paths) await this.edit(p, false)
    if (this.store.tabs.length === 0) this.tabNew()
  }

  async edit(arg: string | null, bang: boolean): Promise<void> {
    const tab = this.store.active
    if (arg === null) {
      if (!tab) return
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
      path = await this.api.resolvePath(arg, tab?.path ? dirName(tab.path) : null)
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

  private closeTab(id: number, bang: boolean): void {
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

  private say(message: string): void {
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
