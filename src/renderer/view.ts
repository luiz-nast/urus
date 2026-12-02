import { basicSetup, EditorView } from 'codemirror'
import { EditorState, type Extension } from '@codemirror/state'
import { getCM, vim } from '@replit/codemirror-vim'
import type { App, EditorHost } from './app'
import { languageFor } from './languages'
import { fades, FADE_MS, IDLE_HINT, isError, modeInfo, type ModeKey, type Theme } from './status'
import { urusTheme } from './theme'

const ICONS: Record<string, string> = {
  code: '<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5"/>',
  db: '<ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  tree: '<path d="M4 5h6M7 5v14M7 12h6M7 19h6M15 12h5M15 19h5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  term: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="m7.5 10 3 2.5-3 2.5M13 15.5h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
}
const icon = (n: string, size?: number): string =>
  `<svg class="i" aria-hidden="true"${size ? ` style="width:${size}px;height:${size}px"` : ''} viewBox="0 0 24 24">${ICONS[n]}</svg>`

const HINTS: Record<ModeKey, [string, string][]> = {
  normal: [['i', 'insert'], ['v', 'visual'], [':', 'command'], ['Ctrl-O', 'open']],
  insert: [['Esc', 'normal']],
  visual: [['y', 'copy'], ['Esc', 'cancel']],
  vline: [['y', 'copy'], ['Esc', 'cancel']],
  replace: [['Esc', 'normal']],
  command: [['Enter', 'run'], ['Esc', 'cancel']],
}

const baseName = (p: string) => p.slice(Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')) + 1)
const THEME_KEY = 'urus-theme'

export class View implements EditorHost {
  private app!: App
  private view: EditorView
  private states = new Map<number, EditorState>()
  private current: number | null = null
  private vimMode: ModeKey = 'normal'
  private modeLabel = 'Normal'
  private cmdOpen = false
  private shown: string | null = null
  private fadeTimer: ReturnType<typeof setTimeout> | undefined
  private root: HTMLElement
  private tabsEl: HTMLElement
  private stageEl: HTMLElement
  private pathEl: HTMLElement
  private posEl: HTMLElement
  private hintsEl: HTMLElement
  private pillLb: HTMLElement
  private msgEl: HTMLElement
  private editorView: HTMLElement
  private dbView: HTMLElement
  private navTabs: Record<'editor' | 'db', HTMLElement>
  private themeBtns: Record<Theme, HTMLElement>
  private empty: HTMLElement

  constructor(root: HTMLElement) {
    this.root = root
    root.dataset.mode = 'normal'
    root.innerHTML = `
      <header class="top">
        <div class="brand"><span class="mark" aria-hidden="true"></span>Urus</div>
        <div class="seg" role="tablist" aria-label="Workspace">
          <button role="tab" id="nav-editor" aria-selected="true">${icon('code')}Editor</button>
          <button role="tab" id="nav-db" aria-selected="false">${icon('db')}Databases</button>
        </div>
        <div class="grow"></div>
        <div class="seg themeseg" role="group" aria-label="Theme">
          <button id="th-dark" aria-pressed="true" title="Dark theme (:set background=dark)">${icon('moon')}Dark</button>
          <button id="th-light" aria-pressed="false" title="Light theme (:set background=light)">${icon('sun')}Light</button>
        </div>
      </header>
      <main class="editor-view" id="v-editor">
        <nav class="rail" aria-label="Tools">
          <button disabled title="Coming soon" aria-label="File tree (coming soon)">${icon('tree')}</button>
          <button disabled title="Coming soon" aria-label="Directory buffer (coming soon)">${icon('list')}</button>
          <button disabled title="Coming soon" aria-label="Go to file (coming soon)">${icon('search')}</button>
          <button disabled title="Coming soon" aria-label="Terminal (coming soon)">${icon('term')}</button>
        </nav>
        <section class="work">
          <div class="tabs" role="tablist" aria-label="Open files"></div>
          <div class="stage"></div>
        </section>
      </main>
      <main class="db-view" id="v-db" hidden>
        <section class="panel"><div class="empty"><b>Databases</b><span>Databases arrive in the next update</span></div></section>
      </main>
      <footer class="status">
        <div class="pillwrap"><div class="pill"><span class="gl"></span><span class="lb" role="status">Normal</span></div></div>
        <div class="path"></div>
        <span class="sp"></span>
        <span class="hints" style="display:flex;gap:4px"></span>
        <span class="pos">1:1</span>
      </footer>
      <div class="cmd"><span class="msg" role="status"></span></div>`
    const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
    this.tabsEl = q('.tabs'); this.stageEl = q('.stage'); this.pathEl = q('.path'); this.posEl = q('.pos')
    this.hintsEl = q('.hints'); this.pillLb = q('.pill .lb'); this.msgEl = q('.cmd .msg')
    this.editorView = q('#v-editor'); this.dbView = q('#v-db')
    this.navTabs = { editor: q('#nav-editor'), db: q('#nav-db') }
    this.themeBtns = { dark: q('#th-dark'), light: q('#th-light') }
    this.empty = document.createElement('div')
    this.empty.className = 'empty'
    this.empty.innerHTML = '<b>Nothing open</b><span>Press : then e to open a file</span>'

    this.navTabs.editor.onclick = () => this.setView('editor')
    this.navTabs.db.onclick = () => this.setView('db')
    this.themeBtns.dark.onclick = () => this.setTheme('dark')
    this.themeBtns.light.onclick = () => this.setTheme('light')
    let saved: Theme = 'dark'
    try { if (localStorage.getItem(THEME_KEY) === 'light') saved = 'light' } catch { /* storage unavailable */ }
    this.setTheme(saved)

    this.view = new EditorView({ state: EditorState.create({ extensions: this.baseExt() }), parent: this.stageEl })
    // the ex prompt is a panel with an input; vim emits no mode event for it
    this.stageEl.addEventListener('focusin', (e) => this.setCmd((e.target as HTMLElement).closest('.cm-vim-panel') !== null))
    this.stageEl.addEventListener('focusout', () => this.setCmd(false))
    this.paintMode()
  }

  bind(app: App): void { this.app = app }

  setTheme(t: Theme): void {
    document.documentElement.dataset.theme = t
    try { localStorage.setItem(THEME_KEY, t) } catch { /* storage unavailable */ }
    this.themeBtns.dark.setAttribute('aria-pressed', String(t === 'dark'))
    this.themeBtns.light.setAttribute('aria-pressed', String(t === 'light'))
  }

  getTheme(): Theme { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark' }

  private setView(v: 'editor' | 'db'): void {
    this.editorView.hidden = v !== 'editor'
    this.dbView.hidden = v !== 'db'
    this.navTabs.editor.setAttribute('aria-selected', String(v === 'editor'))
    this.navTabs.db.setAttribute('aria-selected', String(v === 'db'))
    if (v === 'editor') this.view.focus()
  }

  private baseExt(): Extension[] { return [vim(), basicSetup, urusTheme] }

  private newState(tabId: number, doc: string, path: string | null): EditorState {
    const ext: Extension[] = [
      ...this.baseExt(),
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
    this.setMode('normal', 'Normal')
    getCM(this.view)?.on('vim-mode-change', (e: { mode: string; subMode?: string }) => {
      const m = modeInfo(e.mode, e.subMode)
      this.setMode(m.key, m.label)
      this.render()
    })
  }

  private setMode(key: ModeKey, label: string): void {
    this.vimMode = key
    this.modeLabel = label
    this.paintMode()
  }

  private setCmd(open: boolean): void {
    if (open === this.cmdOpen) return
    this.cmdOpen = open
    this.paintMode()
    this.render()
  }

  private paintMode(): void {
    const key = this.cmdOpen ? 'command' : this.vimMode
    const label = this.cmdOpen ? 'Command' : this.modeLabel
    this.root.dataset.mode = key
    if (this.pillLb.textContent !== label) {
      this.pillLb.textContent = label
      this.pillLb.style.animation = 'none'
      void this.pillLb.offsetWidth
      this.pillLb.style.animation = ''
    }
    this.hintsEl.replaceChildren(...HINTS[key].map(([k, t]) => {
      const h = document.createElement('span')
      h.className = 'hint'
      h.innerHTML = `<kbd>${k}</kbd>${t}`
      return h
    }))
  }

  private message(): void {
    const m = this.app.message
    if (m === this.shown) return
    this.shown = m
    clearTimeout(this.fadeTimer)
    this.msgEl.textContent = m || IDLE_HINT
    this.msgEl.className = 'msg' + (m === '' ? ' idle' : isError(m) ? ' err' : '')
    if (fades(m)) this.fadeTimer = setTimeout(() => { if (this.app.message === m) { this.app.message = ''; this.message() } }, FADE_MS)
  }

  render(): void {
    if (!this.app) return
    const { tabs, activeId, active } = this.app.store
    this.tabsEl.replaceChildren(...tabs.map((t) => {
      const name = t.path ? baseName(t.path) : '[No Name]'
      const on = t.id === activeId
      const el = document.createElement('div')
      el.className = 'tab' + (on ? ' on' : '') + (t.dirty ? ' dirty' : '')
      el.setAttribute('role', 'tab')
      el.setAttribute('aria-selected', String(on))
      el.tabIndex = on ? 0 : -1
      el.innerHTML = `<span class="nm"></span><button class="x" tabindex="-1">${t.dirty ? '<span class="mod"></span>' : ''}${icon('x')}</button>`
      el.querySelector('.nm')!.textContent = name
      el.querySelector('.x')!.setAttribute('aria-label', `Close ${name}${t.dirty ? ' (unsaved)' : ''}`)
      el.title = t.path ?? name
      const activate = () => { this.app.store.activate(t.id); this.show(t.id) }
      el.onclick = (e) => {
        if ((e.target as HTMLElement).closest('.x')) this.app.closeTab(t.id, false)
        else activate()
      }
      el.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate() }
      }
      return el
    }))
    const plus = document.createElement('button')
    plus.className = 'newtab'
    plus.title = 'New tab (:tabnew)'
    plus.setAttribute('aria-label', 'New tab')
    plus.innerHTML = icon('plus', 14)
    plus.onclick = () => this.app.tabNew()
    this.tabsEl.append(plus)

    if (active) {
      const head = this.view.state.selection.main.head
      const line = this.view.state.doc.lineAt(head)
      this.posEl.textContent = `${line.number}:${head - line.from + 1}`
      this.pathEl.replaceChildren()
      const nm = document.createElement('b')
      nm.className = 'nm'
      nm.textContent = active.path ?? '[No Name]'
      this.pathEl.append(nm)
      if (active.dirty) this.pathEl.insertAdjacentHTML('beforeend', '<span class="mod" title="Unsaved changes"></span><span class="unsaved">unsaved</span>')
      this.view.dom.hidden = false
      this.empty.remove()
    } else {
      this.posEl.textContent = ''
      this.pathEl.replaceChildren()
      this.view.dom.hidden = true
      if (!this.empty.isConnected) this.stageEl.append(this.empty)
    }
    this.message()
  }
}
