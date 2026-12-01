import { Vim } from '@replit/codemirror-vim'
import type { App } from './app'

let app: App

// Ex commands are global in the vim library, hence one module-level App.
export function setupVim(a: App): void {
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

  Vim.defineAction('urusNextTab', () => app.nextTab())
  Vim.defineAction('urusPrevTab', () => app.prevTab())
  Vim.defineAction('urusOpenDialog', () => { void app.openDialog() })
  Vim.mapCommand('gt', 'action', 'urusNextTab', {}, { context: 'normal' })
  Vim.mapCommand('gT', 'action', 'urusPrevTab', {}, { context: 'normal' })
  Vim.mapCommand('<C-o>', 'action', 'urusOpenDialog', {}, { context: 'normal' })
}
