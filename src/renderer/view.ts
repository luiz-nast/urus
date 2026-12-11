import { basicSetup, EditorView } from 'codemirror'
import { EditorState, Prec, type Extension } from '@codemirror/state'
import { ViewPlugin, type ViewUpdate } from '@codemirror/view'
import { getCM, vim } from '@replit/codemirror-vim'
import { tabName, type App, type EditorHost } from './app'
import { icon } from './icons'
import { tip, kbdHTML } from './kit'
import { buildCommands, keyName, matchKey, paletteRows, WHICH_KEYS, type Cmd, type Ctx, type Extra } from './commands'
import { openPalette } from './palette'
import { openHelp } from './help'
import { rankFiles } from '../shared/fuzzy'
import { joinPath } from '../shared/paths'
import { displayPath } from '../shared/format'
import { openPicker } from './picker'
import { colorOf, Tree } from './tree'
import type { Tab } from './tabs'
import type { NavHost } from './vim'
import { languageFor } from './languages'
import { fades, FADE_MS, IDLE_HINT, isError, modeInfo, type ModeKey, type Theme } from './status'
import { urusTheme } from './theme'
import { flashExt, flashLines, TermPanel, toast } from './terminal'
import { DbView } from './dbview'
import { HomeView, spineColor } from './projects'
import { openProjectSearch } from './projectsearch'
import { SessionsView } from './sessions/index'
import { openClaudeSettings } from './claudesettings'
import { linesToSend, payload, sentMessage } from '../shared/send'
import { netrwAction } from '../shared/netrwkeys'
import type { McpStatusDto } from '../shared/api'
import { clampFont, FONT_DEFAULT, lineHeight, nextFont, termFont } from '../shared/layout'

type Hint = [string, string, boolean?] // key, text, highlighted
const HINTS: Record<ModeKey, Hint[]> = {
  normal: [['i', 'insert'], ['v', 'visual'], [':', 'command'], ['Ctrl O', 'open']],
  insert: [['Esc', 'normal']],
  visual: [['Ctrl J', '', true], ['Y', 'copy'], ['Esc', 'cancel']],
  vline: [['Ctrl J', '', true], ['Y', 'copy'], ['Esc', 'cancel']],
  replace: [['Esc', 'normal']],
  command: [['Enter', 'run'], ['Esc', 'cancel']],
}

const MARK = '<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="ub" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--apricot)"/><stop offset="1" style="stop-color:var(--rose)"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#ub)"/><path d="M5 21l2-5 5-3h8l4 3 3 1v4h-3a3 3 0 0 0-6 0h-6a3 3 0 0 0-6 0Z" style="fill:var(--on-accent)"/><circle cx="10" cy="21" r="2.4" style="fill:var(--apricot)"/><circle cx="23" cy="21" r="2.4" style="fill:var(--apricot)"/></svg>'

// "~" on every row below the last line, like Vim; drawn outside the document so it never scrolls or selects
const tildes = ViewPlugin.fromClass(class {
  el = document.createElement('div')
  constructor(private v: EditorView) {
    this.el.className = 'cm-tildes'
    this.el.setAttribute('aria-hidden', 'true')
    v.dom.append(this.el)
    v.scrollDOM.addEventListener('scroll', this.onScroll)
    this.measure()
  }
  onScroll = (): void => this.measure()
  update(u: ViewUpdate): void { if (u.docChanged || u.geometryChanged || u.viewportChanged) this.measure() }
  measure(): void {
    const v = this.v
    v.requestMeasure({
      read: () => {
        const end = v.coordsAtPos(v.state.doc.length)
        const box = v.dom.getBoundingClientRect()
        const g = v.dom.querySelector<HTMLElement>('.cm-gutters')
        return { end, box, w: g?.offsetWidth ?? 0, lh: v.defaultLineHeight }
      },
      write: ({ end, box, w, lh }) => {
        const room = end ? box.bottom - end.bottom : 0
        const n = Math.max(0, Math.floor(room / lh))
        this.el.style.cssText = `top:${end ? end.bottom - box.top : 0}px;width:${w}px;line-height:${lh}px`
        const text = n ? '~\n'.repeat(n) : ''
        if (this.el.textContent !== text) this.el.textContent = text
      },
    })
  }
  destroy(): void { this.v.scrollDOM.removeEventListener('scroll', this.onScroll); this.el.remove() }
})

const baseName = (p: string) => p.slice(Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/')) + 1)
const THEME_KEY = 'urus-theme'
const TIP_KEY = 'urus-tip-dismissed'
const FONT_KEY = 'urus-font'

export class View implements EditorHost, NavHost {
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
  private db: DbView
  private edMode: [ModeKey, string] = ['normal', 'Normal']
  private navTabs: Record<'home' | 'editor' | 'db', HTMLElement>
  private homeEl: HTMLElement
  private home: HomeView | null = null
  private sessions: SessionsView | null = null
  private pendEl: HTMLElement
  private pjEl: HTMLElement
  private cmds: Cmd[] = []
  private chord = ''
  private chordT: ReturnType<typeof setTimeout> | undefined
  private wkEl: HTMLElement | null = null
  private wkT: ReturnType<typeof setTimeout> | undefined
  private files: string[] | null = null
  private closePalette: (() => void) | null = null
  private theme: Theme = 'dark'
  private viewName: 'home' | 'editor' | 'db' = 'home'
  private project: string | null
  private themeBtn: HTMLElement
  private empty: HTMLElement
  private treeEl: HTMLElement
  private tree: Tree
  private netrwEl: HTMLElement
  private railBtns: Record<'tree' | 'netrw' | 'pick', HTMLElement>
  private segBtns: Record<'tree' | 'netrw', HTMLElement>
  private tipEl: HTMLElement
  private projName: HTMLElement
  private term: TermPanel
  private closePicker: (() => void) | null = null
  private lastFileId: number | null = null
  private font = FONT_DEFAULT
  private nprompt!: HTMLElement
  private ninput!: HTMLInputElement
  private nlabel!: HTMLElement
  private nsearch = { dir: 1 as 1 | -1, base: 0 }

  // project: the slug of this window's project (from ?project=), or null in the home window
  constructor(root: HTMLElement, project: string | null = null) {
    this.root = root
    this.project = project
    root.dataset.mode = 'normal'
    if (project) { root.dataset.project = project; root.style.setProperty('--pc', spineColor(project)) }
    root.innerHTML = `
      <header class="top">
        <button class="brand" id="brand" aria-label="${project ? 'Urus, Sessions' : 'Urus, Projects'}">${MARK}Urus</button>
        ${project ? `<button class="tb-home" id="go-home" ${tip('Back to the home window', 'Alt H')} aria-label="Home, Alt H">${icon('home', 16)}Home <kbd>Alt H</kbd></button><button class="tb-chip" id="pchip" ${tip('Project')} aria-label="${project}"><span class="spn"></span><span class="nm"></span><span class="count" hidden></span></button>` : ''}
        <div class="vtabs" role="tablist" aria-label="Views">
          <button role="tab" id="nav-home" aria-selected="true">${icon(project ? 'chat' : 'board')}${project ? 'Sessions' : 'Projects'}</button>
          <button role="tab" id="nav-editor" aria-selected="false" tabindex="-1">${icon('code')}Editor</button>
          <button role="tab" id="nav-db" aria-selected="false" tabindex="-1">${icon('db')}Databases</button>
        </div>
        <span class="push"></span>
        <button class="srch" id="open-palette" ${tip('Commands and files', 'Ctrl K')} aria-label="Search or run, Ctrl K">${icon('search', 16)}<span class="grow">Search or run</span><kbd>Ctrl K</kbd></button>
        <button class="ibtn" id="open-settings" ${tip('Settings')} aria-label="Settings">${icon('gear', 18)}</button>
        <button class="ibtn" id="themebtn" ${tip('Switch theme', ':set bg=light')} aria-label="Switch theme" aria-pressed="false">${icon('moon', 18)}</button>
      </header>
      ${project
        ? '<main class="ss-view" id="v-home"></main>'
        : '<main id="v-home"></main>'}
      <main class="editor-view" id="v-editor" hidden>
        <nav class="rail" aria-label="Tools">
          <button id="r-tree" aria-pressed="true" ${tip('File tree', ':Lex')} aria-label="File tree">${icon('tree')}</button>
          <button id="r-netrw" aria-pressed="false" ${tip('Directory buffer', ':Ex')} aria-label="Directory buffer">${icon('list')}</button>
          <button id="r-pick" ${tip('Go to file', 'Ctrl O')} aria-label="Go to file">${icon('search')}</button>
          <button id="r-term" aria-pressed="false" ${tip('Terminal', 'Ctrl J')} aria-label="Terminal">${icon('term')}</button>
        </nav>
        <aside class="tree" id="tree" aria-label="Files">
          <div class="side-h"><div class="nseg" role="group" aria-label="File navigation">
            <button id="sg-tree" aria-pressed="true">${icon('tree')}Tree</button>
            <button id="sg-netrw" aria-pressed="false" title="Directory buffer (:Ex)">${icon('list')}Netrw</button></div></div>
          <div class="proj"><span class="pn"></span><button id="open-folder" ${tip('Open folder')} aria-label="Open folder">${icon('folder', 16)}</button></div>
          <div class="list" role="tree" aria-label="Files"></div>
          <div class="tip" id="tip"><p><b>Tip.</b> Press <kbd>-</kbd> in any buffer to open its folder as a netrw listing.</p><button id="tip-x" aria-label="Dismiss tip">${icon('x', 14)}</button></div>
        </aside>
        <section class="work">
          <div class="ed">
            <div class="tabs" role="tablist" aria-label="Open files"></div>
            <div class="stage"></div>
          </div>
        </section>
      </main>
      <main class="db-view" id="v-db" hidden>
        
      </main>
      <footer class="status" aria-label="Status">
        <span class="modepill st-edb"><i class="gl"></i><span class="lb" role="status">Normal</span></span>
        <span class="pend mono st-edb" aria-hidden="true"></span>
        <div class="path st-ed"></div>
        <span class="st-pj" role="status"></span>
        <span class="st-slot" id="st-slot"></span>
        <span class="sp"></span>
        <span class="mcpchip" hidden>MCP</span>
        <span class="hints st-edb"></span>
        <span class="hints st-dbh">${kbdHTML('Ctrl-Enter')}<span class="hint-t">Run</span>${kbdHTML('p')}<span class="hint-t">Profile column</span>${kbdHTML('/')}<span class="hint-t">Filter tables</span></span>
        <span class="pos st-ed">1:1</span>
        <button class="st-help" id="st-help" aria-label="Shortcuts">${kbdHTML('?')} Shortcuts</button>
      </footer>
      <div class="cmd"><span class="msg" role="status"></span></div>`
    const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
    this.tabsEl = q('.tabs'); this.stageEl = q('.stage'); this.pathEl = q('.path'); this.posEl = q('.pos')
    this.hintsEl = q('.hints'); this.pillLb = q('.modepill .lb'); this.msgEl = q('.cmd .msg')
    this.editorView = q('#v-editor'); this.dbView = q('#v-db'); this.homeEl = q('#v-home'); this.pendEl = q('.pend'); this.pjEl = q('.st-pj')
    this.navTabs = { home: q('#nav-home'), editor: q('#nav-editor'), db: q('#nav-db') }
    if (project) {
      q('#pchip .nm').textContent = project
      q('#go-home').onclick = () => void window.urus.homeOpen()
      this.sessions = new SessionsView(q('#v-home'), window.urus, project, { openFile: (rel, line) => { void this.openAt(joinPath(this.app.workspace, rel.replace(/\//g, '\\')), line) } })
    }
    q('#open-settings').onclick = () => void openClaudeSettings(window.urus, project !== null, () => { void this.sessions?.activate() }, { get: () => this.getTheme(), set: (t) => this.setTheme(t) })
    this.themeBtn = q('#themebtn')
    this.treeEl = q('#tree'); this.tipEl = q('#tip'); this.projName = q('.proj .pn')
    this.railBtns = { tree: q('#r-tree'), netrw: q('#r-netrw'), pick: q('#r-pick') }
    this.segBtns = { tree: q('#sg-tree'), netrw: q('#sg-netrw') }
    this.term = new TermPanel(window.urus, { focusEditor: () => this.view.focus(), changed: () => { q('#r-term').setAttribute('aria-pressed', String(this.term.isOpen)); this.paintMode() } })
    this.term.onRun(() => { if (this.vimMode === 'visual' || this.vimMode === 'vline') this.runSelection(); else toast('Select lines first: ', 'V then Ctrl J') })
    q('.work').append(this.term.splitEl, this.term.el)
    q('#r-term').onclick = () => { if (this.term.isOpen) { this.term.close(); this.view.focus() } else this.term.open(true) }
    this.netrwEl = document.createElement('div')
    this.netrwEl.className = 'netrw'
    this.netrwEl.hidden = true
    this.stageEl.prepend(this.netrwEl)
    this.nprompt = document.createElement('div')
    this.nprompt.className = 'nprompt cm-vim-panel' // the class makes the focus handlers below show Command mode
    this.nprompt.hidden = true
    this.nprompt.innerHTML = '<span class="pf"></span><input type="text" spellcheck="false" autocomplete="off" aria-label="Search entries">'
    this.nlabel = this.nprompt.querySelector('.pf')!
    this.ninput = this.nprompt.querySelector('input')!
    this.wireSearchPrompt()
    this.netrwEl.after(this.nprompt)
    this.tree = new Tree(q('.tree .list'), window.urus, (p) => { void this.app.openFile(p) }, () => this.view.focus())
    this.railBtns.tree.onclick = () => { if (this.app.store.active?.kind === 'netrw') this.showTree(); else this.toggleTree() }
    this.railBtns.netrw.onclick = this.segBtns.netrw.onclick = () => { // using netrw once means the tip has done its job
      if (!this.tipEl.hidden) { this.tipEl.hidden = true; try { localStorage.setItem(TIP_KEY, '1') } catch { /* storage unavailable */ } }
      void this.app.openNetrw()
    }
    this.railBtns.pick.onclick = () => this.openPicker()
    this.segBtns.tree.onclick = () => this.showTree()
    q('#open-folder').onclick = () => { void window.urus.pickFolder().then((w) => w && this.setWorkspace(w)) }
    if (project) q('#open-folder').hidden = true // a project window stays in its project folder
    q('#tip-x').onclick = () => {
      this.tipEl.hidden = true
      try { localStorage.setItem(TIP_KEY, '1') } catch { /* storage unavailable */ }
      this.segBtns.netrw.focus()
    }
    try { if (localStorage.getItem(TIP_KEY) === '1') this.tipEl.hidden = true } catch { /* storage unavailable */ }
    this.netrwEl.addEventListener('click', (e) => {
      const ent = (e.target as HTMLElement).closest<HTMLElement>('[data-ne]')
      if (ent) this.app.netrwSelect(Number(ent.dataset.ne))
      this.view.focus()
    })
    // Ctrl-O outside the editor (tree, buttons); inside it the Vim mapping applies
    document.addEventListener('keydown', (e) => {
      // in a project window Ctrl-O is project search on every tab; in the home window it is the picker, in the Editor only
      if (e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && e.key === 'o' && !(e.target as HTMLElement).closest('.cm-editor, .scrim') && (!this.editorView.hidden || (this.project !== null && this.viewName !== 'db'))) {
        e.preventDefault()
        this.openPicker()
      }
    })
    // Ctrl-J outside the editor and terminal (tree, buttons); inside the editor the Vim mapping applies
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && e.key === 'j' && !(e.target as HTMLElement).closest('.cm-editor, .term, .scrim') && !this.editorView.hidden) {
        e.preventDefault()
        this.toggleTerminal()
      }
    })
    this.db = new DbView(this.dbView, window.urus, { mode: (k, l) => this.setMode(k, l), cmd: (o) => this.setCmd(o), toast, status: (h) => { if (this.viewName === 'db') this.root.querySelector<HTMLElement>('#st-slot')!.innerHTML = h } })
    this.empty = document.createElement('div')
    this.empty.className = 'empty'
    this.empty.innerHTML = '<b>Nothing open</b><span>Press : then e to open a file</span>'

    this.navTabs.home.onclick = () => this.setView('home')
    this.navTabs.editor.onclick = () => this.setView('editor')
    this.navTabs.db.onclick = () => this.setView('db')
    this.themeBtn.onclick = () => this.setTheme(this.theme === 'dark' ? 'light' : 'dark')
    let saved: Theme = 'dark'
    try { if (localStorage.getItem(THEME_KEY) === 'light') saved = 'light' } catch { /* storage unavailable */ }
    this.setTheme(saved)

    this.view = new EditorView({ state: EditorState.create({ extensions: this.baseExt() }), parent: this.stageEl })
    // the ex prompt is a panel with an input; vim emits no mode event for it
    this.stageEl.addEventListener('focusin', (e) => this.setCmd((e.target as HTMLElement).closest('.cm-vim-panel') !== null))
    this.stageEl.addEventListener('focusout', () => this.setCmd(false))
    window.urus.onFontZoom((step) => this.setFont(nextFont(this.font, step)))
    try { this.setFont(clampFont(Number(localStorage.getItem(FONT_KEY) ?? FONT_DEFAULT))) } catch { this.setFont(FONT_DEFAULT) }
    this.paintMode()
    this.initCommands()
    for (const b of Object.values(this.navTabs)) b.onkeydown = (e) => this.tabKeys(e)
    q('#brand').onclick = () => this.setView('home')
    q('#open-palette').onclick = () => this.openPalette()
    if (project) q('#pchip').onclick = () => this.setView('home')
    window.urus.onStripChange(() => { if (this.viewName === 'home') void this.paintCounts() })
    if (!project) this.home = new HomeView(this.homeEl, window.urus)
    this.setView('home')
  }

  // one size for the editor, the SQL editor and the terminal; the line height follows
  private setFont(n: number): void {
    this.font = n
    const st = document.documentElement.style
    st.setProperty('--ed-fs', `${n}px`)
    st.setProperty('--lh', `${lineHeight(n)}px`)
    this.term.setFont(termFont(n))
    this.view.requestMeasure()
    try { localStorage.setItem(FONT_KEY, String(n)) } catch { /* storage unavailable */ }
  }

  // netrw / and ?: a prompt styled like the Vim one; typing moves the selection, Enter keeps it, Esc puts it back
  private openNetrwSearch(dir: 1 | -1): void {
    const t = this.app.store.active
    if (t?.kind !== 'netrw') return
    this.nsearch = { dir, base: t.sel }
    this.nlabel.textContent = dir === 1 ? '/' : '?'
    this.ninput.value = ''
    this.nprompt.hidden = false
    this.ninput.focus()
  }

  private closeNetrwSearch(): void {
    if (this.nprompt.hidden) return
    this.nprompt.hidden = true
    this.view.focus()
  }

  private wireSearchPrompt(): void {
    const { ninput: inp } = this
    inp.addEventListener('input', () => {
      const { dir, base } = this.nsearch
      if (!this.app.netrwFind(inp.value, dir, base, true)) this.app.netrwJump(base)
    })
    inp.addEventListener('keydown', (e) => {
      e.stopPropagation() // not the document shortcuts, not Vim
      if (e.key === 'Escape') { e.preventDefault(); this.app.netrwJump(this.nsearch.base); this.closeNetrwSearch() }
      else if (e.key === 'Enter') {
        e.preventDefault()
        const { dir, base } = this.nsearch
        const pat = inp.value
        this.closeNetrwSearch()
        if (pat === '') this.app.netrwJump(base)
        else this.app.netrwFind(pat, dir, base) // again from where it opened, so a miss leaves E486 and the selection there
      }
    })
    inp.addEventListener('blur', () => { this.nprompt.hidden = true })
  }

  bind(app: App): void { this.app = app }

  setTheme(t: Theme): void {
    document.documentElement.dataset.theme = t
    try { localStorage.setItem(THEME_KEY, t) } catch { /* storage unavailable */ }
    this.term?.applyTheme()
    this.theme = t
    this.themeBtn.setAttribute('aria-pressed', String(t === 'light'))
    this.themeBtn.innerHTML = icon(t === 'dark' ? 'moon' : 'sun', 18)
  }

  getTheme(): Theme { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark' }

  toggleTree(): void {
    this.treeEl.hidden = !this.treeEl.hidden
    this.railBtns.tree.setAttribute('aria-pressed', String(!this.treeEl.hidden && this.app.store.active?.kind !== 'netrw'))
  }

  private showTree(): void {
    if (this.treeEl.hidden) this.toggleTree()
    if (this.app.store.active?.kind !== 'netrw') return
    const back = this.app.store.tabs.find((t) => t.id === this.lastFileId)
    if (back) { this.app.store.activate(back.id); this.show(back.id) } else this.openPicker()
  }

  // the Ex prompt hands focus back to the editor after the command, so focus once that is done
  openTerminal(): void { this.term.open(true); setTimeout(() => this.term.focus(), 0) }

  // Ctrl-J: closed -> open and focus; open -> move focus between terminal and editor
  toggleTerminal(): void {
    if (!this.term.isOpen) this.term.open(true)
    else if (this.term.hasFocus) this.view.focus()
    else this.term.focus()
  }

  // Ctrl-J in Visual modes: whole lines touched by the selection go to the shell. False = nothing sent.
  inSql(cm: { cm6?: EditorView }): boolean { return this.db.ownsEditor(cm?.cm6?.dom) }

  runSelection(): boolean {
    const st = this.view.state
    const { from, to } = st.selection.main
    const last = to > from && st.doc.lineAt(to).from === to ? to - 1 : to // selection ending at a line start does not touch that line
    const lines = []
    for (let n = st.doc.lineAt(from).number; n <= st.doc.lineAt(last).number; n++) lines.push(st.doc.line(n))
    const per = lines.map((l) => linesToSend(l.text))
    const send = per.flatMap((p) => p.send)
    const skipped = per.reduce((s, p) => s + p.skipped, 0)
    if (send.length === 0) {
      this.app.say('Nothing to send')
      toast('Nothing to send', ', the selection is blank or only comments')
      return false
    }
    flashLines(this.view, lines.filter((_, i) => per[i].send.length > 0).map((l) => l.from))
    this.term.open(false) // a closed terminal opens first, then the lines go in
    void this.term.send(payload(send))
    const msg = sentMessage(send.length, skipped)
    const cut = msg.indexOf(',')
    toast(cut < 0 ? msg : msg.slice(0, cut), cut < 0 ? ' to terminal' : ' to terminal' + msg.slice(cut))
    return true
  }

  openPicker(): void {
    if (this.closePicker) return
    const done = (restored: boolean) => { this.closePicker = null; if (!restored && !this.editorView.hidden) this.view.focus() }
    this.closePicker = this.project
      ? openProjectSearch({ api: window.urus, slug: this.project, root: this.app.workspace, open: (p, line) => { void this.openHit(p, line) } }, document.activeElement, done)
      : openPicker(this.app, document.activeElement, done)
  }

  // a search hit: show the Editor, open the file, put the cursor on the line
  private async openHit(path: string, line?: number): Promise<void> {
    this.setView('editor')
    await this.app.openFile(path)
    if (line) this.jumpTo(line)
  }

  private jumpTo(line: number, col = 1): void {
    const doc = this.view.state.doc
    const ln = doc.line(Math.min(Math.max(1, line), doc.lines))
    const at = ln.from + Math.min(Math.max(1, col) - 1, ln.length)
    this.view.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: 'center' }) })
    this.view.focus()
  }

  // an MCP client opens a file: the same path as a search hit, with a column
  async openAt(path: string, line?: number, col?: number): Promise<void> {
    this.setView('editor')
    await this.app.openFile(path)
    if (line && this.app.store.findByPath(path)) this.jumpTo(line, col)
  }

  // what an MCP client may see of this window: the view, the cursor and the selection (text capped)
  mcpSnapshot(): { view: string; mode: string; line: number; col: number; selection: { text: string; startLine: number; endLine: number } | null } {
    const st = this.view.state
    const m = st.selection.main
    const ln = st.doc.lineAt(m.head)
    return {
      view: this.viewName === 'home' ? (this.project ? 'sessions' : 'projects') : this.viewName === 'db' ? 'databases' : 'editor',
      mode: this.vimMode, line: ln.number, col: m.head - ln.from + 1,
      selection: m.empty ? null : { text: st.sliceDoc(m.from, Math.min(m.to, m.from + 20_000)), startLine: st.doc.lineAt(m.from).number, endLine: st.doc.lineAt(m.to).number },
    }
  }

  setMcp(s: McpStatusDto): void {
    const chip = this.root.querySelector<HTMLElement>('.mcpchip')!
    chip.hidden = !s.running
    chip.title = s.client && s.at ? `MCP server is on. Last used by ${s.client} at ${new Date(s.at).toLocaleTimeString()}` : 'MCP server is on. No app has used it yet.'
  }

  // files opened from the command line or a second launch belong to the Editor
  showEditor(): void { this.setView('editor') }

  setProjectName(name: string): void {
    this.root.querySelector('#pchip .nm')!.textContent = name
  }

  setWorkspace(root: string): void {
    this.app.workspace = root
    this.projName.textContent = baseName(root.replace(/[\\/]+$/, '')) || root
    this.projName.title = root
    void this.tree.setRoot(root)
  }

  private setView(v: 'home' | 'editor' | 'db'): void {
    this.viewName = v
    this.root.dataset.view = v
    this.homeEl.hidden = v !== 'home'
    this.editorView.hidden = v !== 'editor'
    this.dbView.hidden = v !== 'db'
    this.navTabs.home.setAttribute('aria-selected', String(v === 'home'))
    this.navTabs.editor.setAttribute('aria-selected', String(v === 'editor'))
    this.navTabs.db.setAttribute('aria-selected', String(v === 'db'))
    if (v === 'editor') { this.setMode(...this.edMode); this.view.requestMeasure(); if (this.app) this.view.focus() }
    else if (v === 'db') void this.db.activate()
    else if (this.sessions) void this.sessions.activate()
    else void this.home?.activate()
    this.paintStatus()
  }

  // ---- the command layer: one registry for keys, the ? sheet and the palette ----
  private ctx(): Ctx { return { view: this.viewName, project: this.project !== null } }

  private initCommands(): void {
    this.cmds = buildCommands({
      go: (v) => this.setView(v),
      home: () => { void window.urus.homeOpen() },
      palette: () => this.openPalette(),
      help: () => this.openHelp(),
      settings: () => this.root.querySelector<HTMLElement>('#open-settings')!.click(),
      theme: () => this.setTheme(this.theme === 'dark' ? 'light' : 'dark'),
      picker: () => this.openPicker(),
      terminal: () => this.toggleTerminal(),
      netrw: () => { this.setView('editor'); void this.app.openNetrw() },
      newTab: () => { if (!this.app) return; this.setView('editor'); this.app.tabNew() },
      newProject: () => { if (this.home) { this.setView('home'); this.home.newProject() } else void window.urus.homeOpen(true) },
    })
    document.addEventListener('keydown', (e) => this.onKey(e))
    // "?" is search in the editors; say once where the shortcut sheet is
    let qHint = false
    document.addEventListener('keydown', (e) => {
      if (qHint || e.key !== '?' || this.vimMode !== 'normal' || this.cmdOpen || this.viewName === 'home' || !(e.target as HTMLElement).closest('.cm-editor')) return
      qHint = true
      toast('Press F1', ' for shortcuts')
    }, true)
    this.stageEl.addEventListener('keydown', (e) => this.whichKey(e), true)
    this.stageEl.addEventListener('focusout', () => this.hideWhichKey())
  }

  private onKey(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.isComposing) return
    const name = keyName(e)
    if (!name) return
    const t = e.target as HTMLElement
    const mod = e.ctrlKey || e.altKey || e.metaKey
    if (document.querySelector('.k-scrim, .scrim, .hm-scrim')) return
    if (t.closest('input, textarea, select, [contenteditable=true], .cm-editor, .xterm') && !mod && name !== 'F1') return
    if (t.closest('.xterm') && name !== 'F1') return // the shell keeps its own Ctrl keys
    if (e.key === 'Escape') { this.chord = ''; return }
    const m = matchKey(this.cmds, this.ctx(), this.chord, name)
    clearTimeout(this.chordT)
    if (m.kind === 'run') { e.preventDefault(); this.chord = ''; m.cmd.run!(name); return }
    if (m.kind === 'pending') { e.preventDefault(); this.chord = name; this.chordT = setTimeout(() => { this.chord = '' }, 900); return }
    this.chord = ''
  }

  openHelp(): void { openHelp(this.cmds, this.ctx()) }

  private async loadFiles(): Promise<void> {
    if (this.files || !this.app?.workspace) return
    const r = await window.urus.listFiles(this.app.workspace).catch(() => null)
    this.files = r?.kind === 'ok' ? r.files : []
  }

  openPalette(): void {
    if (this.closePalette) return
    void this.loadFiles()
    const extras = (q: string): Extra[] => {
      if (!q.trim() || !this.files) return []
      return rankFiles(q, this.files, 6).map((f) => ({
        id: 'file:' + f.path, label: f.path, sec: 'Open', chip: 'File',
        run: () => { this.setView('editor'); void this.app.openFile(joinPath(this.app.workspace, f.path.replace(/\//g, '\\'))) },
      }))
    }
    this.closePalette = openPalette((q) => paletteRows(this.cmds, extras(q), this.ctx(), q), () => { this.closePalette = null })
  }

  // ---- which-key: after g or z in Normal mode, a short pause shows what can follow ----
  private whichKey(e: KeyboardEvent): void {
    if (this.wkEl || this.wkT) { this.hideWhichKey(); return }
    if (e.ctrlKey || e.altKey || e.metaKey || this.vimMode !== 'normal' || this.cmdOpen) return
    const w = WHICH_KEYS[e.key]
    if (!w || this.app?.store.active?.kind !== 'file') return
    this.pendEl.textContent = e.key
    this.wkT = setTimeout(() => {
      this.wkT = undefined
      const el = document.createElement('div')
      el.className = 'whichkey'
      el.setAttribute('role', 'status')
      el.innerHTML = `<h4>${w.t}</h4><div class="g3">${w.items.map((i) => `<div>${kbdHTML(...i[0].split(' '))}${i[1]}</div>`).join('')}</div>`
      this.wkEl = el
      this.root.querySelector('.work')!.append(el)
    }, 350)
  }

  private hideWhichKey(): void {
    clearTimeout(this.wkT)
    this.wkT = undefined
    this.wkEl?.remove()
    this.wkEl = null
    this.pendEl.textContent = ''
  }

  // the status bar changes per view; the CSS shows the parts that belong to it
  private paintStatus(): void {
    const v = this.viewName
    const help = this.root.querySelector<HTMLElement>('#st-help')!
    help.innerHTML = `${kbdHTML(v === 'home' ? '?' : 'F1')} Shortcuts`
    help.setAttribute('aria-label', `Shortcuts, ${v === 'home' ? '?' : 'F1'}`)
    help.onclick = () => this.openHelp()
    this.root.querySelector<HTMLElement>('#st-slot')!.replaceChildren()
    this.navTabs.home.tabIndex = v === 'home' ? 0 : -1
    this.navTabs.editor.tabIndex = v === 'editor' ? 0 : -1
    this.navTabs.db.tabIndex = v === 'db' ? 0 : -1
    if (v === 'home') void this.paintCounts()
    if (v === 'db') this.db.paintStatus()
  }

  // Projects: counts and what is running; a project window: how many things wait on the chip
  private async paintCounts(): Promise<void> {
    const strip = await window.urus.projectsStrip().catch(() => null)
    if (!strip) return
    if (this.project) {
      const n = strip.needs.filter((r) => r.slug === this.project).length
      const chip = this.root.querySelector<HTMLElement>('#pchip .count')!
      chip.hidden = n === 0
      chip.textContent = String(n)
      this.root.querySelector('#pchip')!.setAttribute('aria-label', `${this.project}, ${n ? `${n} ${n === 1 ? 'precisa' : 'precisam'} de você` : 'nada precisa de você'}`)
      return
    }
    const st = await window.urus.projectsState().catch(() => null)
    const spent = [...strip.needs, ...strip.working].reduce((a, r) => a + r.cost, 0)
    const bit = (n: number, one: string, many = one) => `<span class="it">${n} ${n === 1 ? one : many}</span>`
    this.pjEl.innerHTML = `${st ? bit(st.projects.length, 'project', 'projects') : ''}${strip.needs.length ? `<span class="it need">${icon('bell', 14)}${strip.needs.length} need${strip.needs.length === 1 ? 's' : ''} you</span>` : ''}${bit(strip.working.length, 'agent working', 'agents working')}<span class="it" title="Cost so far of the work running now">Running now <b class="tab">${spent < 0.005 ? '<$0.01' : '$' + spent.toFixed(2)}</b></span>`
  }

  private baseExt(): Extension[] { return [vim(), basicSetup, urusTheme, flashExt, tildes] }

  // netrw tab: empty read-only doc. List keys run before Vim; ":" "/" and "gt" still reach it.
  private netrwExt(): Extension[] {
    const run: Record<string, () => void> = {
      down: () => this.app.netrwMove(1), up: () => this.app.netrwMove(-1),
      enter: () => { void this.app.netrwEnter() }, parent: () => { void this.app.netrwUp() },
      search: () => this.openNetrwSearch(1), searchBack: () => this.openNetrwSearch(-1),
      next: () => this.app.netrwRepeat(false), prev: () => this.app.netrwRepeat(true),
      terminal: () => this.toggleTerminal(),
    }
    return [
      Prec.highest(EditorView.domEventHandlers({
        keydown: (e) => {
          const a = netrwAction({ key: e.key, ctrl: e.ctrlKey, meta: e.metaKey, alt: e.altKey, inPanel: (e.target as HTMLElement).closest('.cm-vim-panel') !== null })
          if (a === 'pass') return false
          e.preventDefault() // 'swallow' has no action: a read-only listing takes no insert, visual or delete
          run[a]?.()
          return true
        },
      })),
      ...this.baseExt(),
      EditorState.readOnly.of(true),
      EditorView.editorAttributes.of({ class: 'strip' }), // CodeMirror rewrites the class list on focus changes, so a toggled class would be lost
    ]
  }

  private newState(tabId: number, doc: string, path: string | null): EditorState {
    if (this.app.store.tabs.find((t) => t.id === tabId)?.kind === 'netrw') return EditorState.create({ doc: '', extensions: this.netrwExt() })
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
    // vim's jump list is global and its bookmarks read offsets through this same view: after the swap an old offset past the
    // new doc's end threw on the next G or gg, and the key was typed into the file instead (owner, 2026-12-11). Retire them.
    const old = getCM(this.view) as { marks?: Record<string, { offset: number | null }> } | null
    for (const m of Object.values(old?.marks ?? {})) m.offset = null
    this.view.setState(s)
    this.edMode = ['normal', 'Normal']
    this.setMode('normal', 'Normal')
    getCM(this.view)?.on('vim-mode-change', (e: { mode: string; subMode?: string }) => {
      const m = modeInfo(e.mode, e.subMode)
      this.edMode = [m.key, m.label]
      this.setMode(m.key, m.label)
      this.render()
    })
  }

  // arrow keys move along the view tabs and open the one they land on
  private tabKeys(e: KeyboardEvent): void {
    const order = ['home', 'editor', 'db'] as const
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const to = order[(order.indexOf(this.viewName) + d + 3) % 3]
    this.setView(to)
    this.navTabs[to].focus()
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
    this.hintsEl.replaceChildren(...HINTS[key].map(([k, t, go]) => {
      const h = document.createElement('span')
      h.className = 'hint' + (go ? ' go' : '')
      h.innerHTML = `<kbd>${k}</kbd>${t || (this.term?.isOpen ? 'Run selection in terminal' : 'Open terminal and run selection')}`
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

  private renderNetrw(t: Tab): void {
    const ban = document.createElement('div')
    ban.className = 'ban'
    ban.title = t.dir
    ban.textContent = `" netrw  ${displayPath(t.dir, { project: this.app.workspace })}   j k move   Enter open   - up   : command`
    const rows = t.entries.map((e, i) => {
      const r = document.createElement('div')
      r.className = 'ent' + (e.isDir ? ' dir' : '') + (i === t.sel ? ' on' : '')
      r.dataset.ne = String(i)
      r.innerHTML = e.isDir ? `<span class="fi dir">${icon('folder')}</span>` : `<span class="fi" style="--c:${colorOf(e.name)}">${icon('file')}</span>`
      const nm = document.createElement('span')
      nm.className = 'nm'
      nm.textContent = e.isDir && e.name !== '../' ? e.name + '/' : e.name
      r.append(nm)
      return r
    })
    this.netrwEl.replaceChildren(ban, ...rows)
    this.netrwEl.querySelector('.on')?.scrollIntoView({ block: 'nearest' })
  }

  render(): void {
    if (!this.app) return
    const { tabs, activeId, active } = this.app.store
    this.tabsEl.replaceChildren(...tabs.map((t) => {
      const name = tabName(t)
      const on = t.id === activeId
      const el = document.createElement('div')
      el.className = 'tab' + (on ? ' on' : '') + (t.dirty ? ' dirty' : '')
      el.setAttribute('role', 'tab')
      el.setAttribute('aria-selected', String(on))
      el.tabIndex = on ? 0 : -1
      el.innerHTML = `<span class="nm"></span><button class="x" tabindex="-1">${t.dirty ? '<span class="mod"></span>' : ''}${icon('x')}</button>`
      el.querySelector('.nm')!.textContent = name
      el.querySelector('.x')!.setAttribute('aria-label', `Close ${name}${t.dirty ? ' (unsaved)' : ''}`)
      el.title = t.kind === 'netrw' ? t.dir : t.path ?? name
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

    const netrw = active?.kind === 'netrw'
    this.netrwEl.hidden = !netrw
    if (!netrw) this.nprompt.hidden = true
    if (netrw) this.renderNetrw(active)
    if (active?.kind === 'file') this.lastFileId = active.id
    this.tree.setCurrent(active?.kind === 'file' ? active.path : null)
    this.editorView.classList.toggle('netrwmode', netrw) // the listing is the folder view; the tree panel would show it twice
    this.railBtns.tree.setAttribute('aria-pressed', String(!netrw && !this.treeEl.hidden))
    this.railBtns.netrw.setAttribute('aria-pressed', String(netrw))
    this.segBtns.netrw.setAttribute('aria-pressed', String(netrw))
    this.segBtns.tree.setAttribute('aria-pressed', String(!netrw))

    if (active) {
      const head = this.view.state.selection.main.head
      const line = this.view.state.doc.lineAt(head)
      this.posEl.textContent = netrw ? `Entry ${active.sel + 1}` : `Ln ${line.number}, Col ${head - line.from + 1}`
      this.pathEl.replaceChildren()
      const shown = (p: string): string => displayPath(p, { project: this.app.workspace })
      const full = netrw ? active.dir : active.path ?? ''
      const cut = (p: string): string[] => p.split(/[\\/]/)
      const segs = (netrw ? ['netrw', ...cut(shown(active.dir))] : active.path ? cut(shown(active.path)) : ['[No Name]']).filter(Boolean)
      const nav = document.createElement('span')
      nav.className = 'crumb'
      nav.title = full
      nav.innerHTML = segs.map((x, i) => `${i ? '<span class="sep" aria-hidden="true">/</span>' : ''}<span${i === segs.length - 1 ? ' class="nm"' : ''}></span>`).join('')
      nav.querySelectorAll('span:not(.sep)').forEach((el, i) => { el.textContent = segs[i] })
      this.pathEl.append(nav)
      if (active.dirty) this.pathEl.insertAdjacentHTML('beforeend', '<span class="mod" title="Unsaved changes"></span><span class="unsaved">Unsaved</span>')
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
