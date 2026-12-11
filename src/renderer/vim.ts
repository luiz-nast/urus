import { Vim } from '@replit/codemirror-vim'
import type { EditorView } from '@codemirror/view'
import type { App } from './app'
import { lineRange, pastePlan } from '../shared/send'
import { parseSet, type Theme } from './status'

export interface ThemeHost { getTheme(): Theme; setTheme(t: Theme): void }
export interface NavHost {
  toggleTree(): void
  openPicker(): void
  openTerminal(): void
  openHelp(): void
  toggleTerminal(): void
  inSql(cm: any): boolean // the Vim instance is the Databases SQL editor
  runSelection(): boolean // sends the selected lines; false when nothing was sendable
}

let app: App

// Ex commands are global in the vim library, hence one module-level App.
export function setupVim(a: App, themeHost: ThemeHost, nav: NavHost): void {
  app = a
  // "!" arrives as the start of argString (the command name matches \w+ only)
  const parse = (argString: string | undefined) => {
    const s = (argString ?? '').trim()
    const bang = s.startsWith('!')
    const arg = (bang ? s.slice(1) : s).trim()
    return { bang, arg: arg === '' ? null : arg }
  }
  // Ex commands act on files and tabs of the Editor view; in the SQL editor they only explain themselves.
  const sqlMsg: Record<string, string> = { write: 'E32: No file name', wq: 'E32: No file name', xit: 'E32: No file name' }
  const ex = (name: string, prefix: string | undefined, run: (arg: string | null, bang: boolean) => unknown, sqlOk = false) =>
    Vim.defineEx(name, prefix, (cm, p) => {
      if (!sqlOk && nav.inSql(cm)) return app.say(sqlMsg[name] ?? 'Not available in the SQL editor')
      const { bang, arg } = parse(p.argString)
      void run(arg, bang)
    })

  ex('write', 'w', (arg, bang) => app.write(arg, bang))
  ex('quit', 'q', (_a, bang) => app.quit(bang))
  ex('wq', 'wq', () => app.writeQuit())
  ex('xit', 'x', () => app.exit())
  ex('edit', 'e', (arg, bang) => app.edit(arg, bang))
  ex('tabnew', 'tabnew', () => app.tabNew())
  ex('Explore', 'Ex', (arg) => app.explore(arg))
  ex('Lexplore', 'Lex', () => nav.toggleTree())
  ex('terminal', 'term', () => nav.openTerminal())
  ex('help', 'h', () => nav.openHelp(), true)
  ex('keys', 'keys', () => nav.openHelp(), true)
  // replaces the library's :set; shortcut: other options go straight to Vim.setOption (name, noname, name=val)
  ex('set', 'se', (arg) => {
    const r = parseSet(arg)
    if (r.kind === 'theme') { themeHost.setTheme(r.theme); return app.say(`background=${r.theme}`) }
    if (r.kind === 'query') return app.say(`background=${themeHost.getTheme()}`)
    if (r.kind === 'error') return app.say(r.message)
    const m = /^(no)?(\w+)(?:=(.*))?$/.exec(arg ?? '')
    if (!m) return app.say(`E518: Unknown option: ${arg ?? ''}`)
    try {
      Vim.setOption(m[2], m[3] !== undefined ? (/^\d+$/.test(m[3]) ? Number(m[3]) : m[3]) : !m[1])
    } catch { app.say(`E518: Unknown option: ${m[2]}`) }
  }, true)

  // these keys drive the Editor view; in the SQL editor they do nothing
  const editorOnly = (f: (cm: any) => void) => (cm: any) => { if (!nav.inSql(cm)) f(cm) }
  Vim.defineAction('urusNextTab', editorOnly(() => app.nextTab()))
  Vim.defineAction('urusPrevTab', editorOnly(() => app.prevTab()))
  Vim.defineAction('urusPicker', editorOnly(() => nav.openPicker()))
  Vim.defineAction('urusNetrw', editorOnly(() => { void app.openNetrw() }))
  Vim.defineAction('urusTabNew', editorOnly(() => app.tabNew()))
  // Ctrl-J: Visual = send the selected lines (then back to Normal), otherwise toggle the panel
  Vim.defineAction('urusCtrlJ', (cm: any) => {
    if (nav.inSql(cm)) return
    if (!cm.state.vim?.visualMode) return nav.toggleTerminal()
    if (nav.runSelection()) Vim.exitVisualMode(cm)
  })
  // Y / P use the Windows clipboard
  Vim.defineAction('urusCopy', (cm: any) => {
    const v: EditorView = cm.cm6
    const { doc, selection } = v.state
    const { from, to, head } = selection.main
    const vm = cm.state.vim
    let text: string
    if (!vm?.visualMode) text = doc.lineAt(head).text + '\n'
    else if (vm.visualLine) text = doc.sliceString(...lineRange(doc, from, to)) + '\n'
    else text = doc.sliceString(from, to)
    void app.api.writeClipboard(text)
    if (vm?.visualMode) Vim.exitVisualMode(cm)
  })
  Vim.defineAction('urusPaste', (cm: any) => {
    const v: EditorView = cm.cm6
    void app.api.readClipboard().then((clip) => {
      const plan = pastePlan(clip)
      if (!plan || v.state.readOnly) return
      const at = plan.linewise ? v.state.doc.lineAt(v.state.selection.main.head).from : v.state.selection.main.head
      v.dispatch({ changes: { from: at, insert: plan.text }, selection: { anchor: at }, scrollIntoView: true })
    })
  })
  for (const context of ['normal', 'visual', 'insert'] as const) Vim.mapCommand('<C-j>', 'action', 'urusCtrlJ', {}, { context })
  Vim.mapCommand('Y', 'action', 'urusCopy', {}, { context: 'normal' })
  Vim.mapCommand('Y', 'action', 'urusCopy', {}, { context: 'visual' })
  Vim.mapCommand('P', 'action', 'urusPaste', {}, { context: 'normal' })
  Vim.mapCommand('gt', 'action', 'urusNextTab', {}, { context: 'normal' })
  Vim.mapCommand('gT', 'action', 'urusPrevTab', {}, { context: 'normal' })
  Vim.mapCommand('<C-o>', 'action', 'urusPicker', {}, { context: 'normal' })
  for (const context of ['normal', 'visual', 'insert'] as const) Vim.mapCommand('<C-n>', 'action', 'urusTabNew', {}, { context }) // a new tab, like a browser (owner, 2026-12-11)
  Vim.mapCommand('-', 'action', 'urusNetrw', {}, { context: 'normal' })
}
