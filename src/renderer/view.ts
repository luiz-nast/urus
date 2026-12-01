import { basicSetup, EditorView } from 'codemirror'
import { EditorState, type Extension } from '@codemirror/state'
import { getCM, vim } from '@replit/codemirror-vim'
import type { App, EditorHost } from './app'
import { languageFor } from './languages'

export class View implements EditorHost {
  private app!: App
  private view: EditorView
  private states = new Map<number, EditorState>()
  private current: number | null = null
  private mode = 'NORMAL'
  private tabsEl = document.createElement('div')
  private statusEl = document.createElement('div')
  private msgEl = document.createElement('div')

  constructor(root: HTMLElement) {
    const editorEl = document.createElement('div')
    this.tabsEl.className = 'tabs'
    editorEl.className = 'editor'
    this.statusEl.className = 'status'
    this.msgEl.className = 'msg'
    root.append(this.tabsEl, editorEl, this.statusEl, this.msgEl)
    this.view = new EditorView({ state: EditorState.create({ extensions: [vim(), basicSetup] }), parent: editorEl })
  }

  bind(app: App): void { this.app = app }

  private newState(tabId: number, doc: string, path: string | null): EditorState {
    const ext: Extension[] = [
      vim(), basicSetup,
      EditorView.updateListener.of((u) => {
        if (u.docChanged) this.app.markDirty(tabId)
        else if (u.selectionSet) this.render()
      }),
    ]
    const lang = languageFor(path)
    if (lang) ext.push(lang)
    return EditorState.create({ doc, extensions: ext })
  }

  createDoc(tabId: number, text: string, path: string | null): void {
    this.states.set(tabId, this.newState(tabId, text, path))
  }

  replaceDoc(tabId: number, text: string): void {
    const path = this.app.store.tabs.find((t) => t.id === tabId)?.path ?? null
    const s = this.newState(tabId, text, path)
    this.states.set(tabId, s)
    if (this.current === tabId) this.apply(s)
    this.render()
  }

  getText(tabId: number): string {
    const s = tabId === this.current ? this.view.state : this.states.get(tabId)
    return s ? s.doc.toString() : ''
  }

  show(tabId: number): void {
    if (this.current !== null && this.states.has(this.current)) this.states.set(this.current, this.view.state)
    const s = this.states.get(tabId)
    if (!s) return
    this.current = tabId
    this.apply(s)
    this.render()
    this.view.focus()
  }

  dispose(tabId: number): void {
    this.states.delete(tabId)
    if (this.current === tabId) this.current = null
  }

  // setState recreates the vim plugin, so the mode listener must be re-attached
  private apply(s: EditorState): void {
    this.view.setState(s)
    this.mode = 'NORMAL'
    getCM(this.view)?.on('vim-mode-change', (e: { mode: string; subMode?: string }) => {
      this.mode = (e.mode + (e.subMode ? ` ${e.subMode}` : '')).toUpperCase()
      this.render()
    })
  }

  render(): void {
    if (!this.app) return
    const { tabs, activeId, active } = this.app.store
    this.tabsEl.replaceChildren(...tabs.map((t) => {
      const el = document.createElement('span')
      el.className = 'tab' + (t.id === activeId ? ' active' : '')
      const name = t.path ? t.path.slice(Math.max(t.path.lastIndexOf('\\'), t.path.lastIndexOf('/')) + 1) : '[No Name]'
      el.textContent = name + (t.dirty ? ' ●' : '')
      el.onclick = () => { this.app.store.activate(t.id); this.show(t.id) }
      return el
    }))
    const head = this.view.state.selection.main.head
    const line = this.view.state.doc.lineAt(head)
    this.statusEl.textContent =
      `-- ${this.mode} --  ${active?.path ?? '[No Name]'}${active?.dirty ? ' [+]' : ''}  ${line.number}:${head - line.from + 1}`
    this.msgEl.textContent = this.app.message || ' '
  }
}
