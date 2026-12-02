import { Vim } from '@replit/codemirror-vim'
import type { App } from './app'
import { parseSet, type Theme } from './status'

export interface ThemeHost { getTheme(): Theme; setTheme(t: Theme): void }
export interface NavHost { toggleTree(): void; openPicker(): void }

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
  const ex = (name: string, prefix: string | undefined, run: (arg: string | null, bang: boolean) => unknown) =>
    Vim.defineEx(name, prefix, (_cm, p) => { const { bang, arg } = parse(p.argString); void run(arg, bang) })

  ex('write', 'w', (arg, bang) => app.write(arg, bang))
  ex('quit', 'q', (_a, bang) => app.quit(bang))
  ex('wq', 'wq', () => app.writeQuit())
  ex('xit', 'x', () => app.exit())
  ex('edit', 'e', (arg, bang) => app.edit(arg, bang))
  ex('tabnew', 'tabnew', () => app.tabNew())
  ex('Explore', 'Ex', (arg) => app.explore(arg))
  ex('Lexplore', 'Lex', () => nav.toggleTree())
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
  })

  Vim.defineAction('urusNextTab', () => app.nextTab())
  Vim.defineAction('urusPrevTab', () => app.prevTab())
  Vim.defineAction('urusPicker', () => nav.openPicker())
  Vim.defineAction('urusNetrw', () => { void app.openNetrw() })
  Vim.mapCommand('gt', 'action', 'urusNextTab', {}, { context: 'normal' })
  Vim.mapCommand('gT', 'action', 'urusPrevTab', {}, { context: 'normal' })
  Vim.mapCommand('<C-o>', 'action', 'urusPicker', {}, { context: 'normal' })
  Vim.mapCommand('-', 'action', 'urusNetrw', {}, { context: 'normal' })
}
