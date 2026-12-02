import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import type { UrusApi } from '../shared/api'
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view'
import { StateEffect, StateField, type Extension } from '@codemirror/state'
import { icon } from './icons'

export interface TermHooks { focusEditor(): void; changed(): void }

// Bottom panel with one xterm bound to the shell node-pty runs in main.
export class TermPanel {
  readonly el: HTMLElement
  private body: HTMLElement
  private shellEl: HTMLElement
  private xt: Terminal | null = null
  private fit = new FitAddon()
  private ready: Promise<boolean> = Promise.resolve(false)
  private alive = false
  private fitQueued = false

  constructor(private api: UrusApi, private hooks: TermHooks) {
    this.el = document.createElement('div')
    this.el.className = 'term'
    this.el.hidden = true
    this.el.innerHTML = `
      <header>${icon('term', 16)}<span class="tt">Terminal</span><span class="dim"></span><span class="sp"></span>
        <button class="smallbtn" id="t-run" title="Select lines with v or V, then Ctrl-J">${icon('send', 14)}Run selection <kbd>Ctrl-J</kbd></button>
        <button class="smallbtn" id="t-close" aria-label="Close terminal" title="Close terminal (:term)">${icon('x', 14)}</button></header>
      <div class="xt"></div>`
    this.body = this.el.querySelector('.xt')!
    this.shellEl = this.el.querySelector('.dim')!
    this.el.querySelector<HTMLElement>('#t-close')!.onclick = () => { this.close(); hooks.focusEditor() }
    this.el.addEventListener('focusin', () => this.el.classList.add('focus'))
    this.el.addEventListener('focusout', () => this.el.classList.remove('focus'))
    new ResizeObserver(() => this.queueFit()).observe(this.body)
    api.onTermData((d) => this.xt?.write(d))
    api.onTermExit((code) => {
      this.alive = false
      this.xt?.write(`\r\n\x1b[2m[shell exited with code ${code}; press any key to start a new one]\x1b[0m`)
    })
  }

  get isOpen(): boolean { return !this.el.hidden }
  get hasFocus(): boolean { return this.el.contains(document.activeElement) }
  onRun(cb: () => void): void { this.el.querySelector<HTMLElement>('#t-run')!.onclick = cb }

  open(focus: boolean): void {
    if (this.el.hidden) { this.el.hidden = false; this.hooks.changed() }
    if (!this.xt) this.create()
    this.queueFit()
    if (!this.alive) this.ready = this.start()
    if (focus) this.xt!.focus()
  }

  close(): void {
    if (this.el.hidden) return
    this.el.hidden = true
    this.hooks.changed()
  }

  focus(): void { this.xt?.focus() }

  // waits for the shell, so lines sent right after opening are not lost
  async send(data: string): Promise<void> {
    if (await this.ready) this.api.termWrite(data)
  }

  // the panel sets its own colour scheme (dark in both themes), read from the tokens
  applyTheme(): void {
    if (!this.xt) return
    const cs = getComputedStyle(this.el)
    const v = (n: string) => cs.getPropertyValue(n).trim()
    this.xt.options.theme = {
      background: cs.backgroundColor, foreground: v('--text'), cursor: v('--mint'), cursorAccent: cs.backgroundColor,
      selectionBackground: `color-mix(in srgb, ${v('--mint')} 30%, transparent)`,
      black: cs.backgroundColor, red: v('--coral'), green: v('--mint'), yellow: v('--butter'), blue: v('--sky'), magenta: v('--rose'), cyan: v('--peri'), white: v('--text'),
      brightBlack: v('--text-3'), brightRed: v('--coral'), brightGreen: v('--mint'), brightYellow: v('--butter'), brightBlue: v('--sky'), brightMagenta: v('--rose'), brightCyan: v('--peri'), brightWhite: v('--text'),
    }
  }

  private create(): void {
    const mono = getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim()
    const xt = new Terminal({ fontFamily: mono, fontSize: 13, lineHeight: 1.4, cursorBlink: true, scrollback: 5000, allowProposedApi: true })
    this.xt = xt
    xt.loadAddon(this.fit)
    xt.open(this.body)
    this.applyTheme()
    xt.onData((d) => {
      if (!this.alive) { this.xt?.reset(); this.ready = this.start() } else this.api.termWrite(d)
    })
    xt.onResize(({ cols, rows }) => this.api.termResize(cols, rows))
    xt.attachCustomKeyEventHandler((e) => {
      if (e.type !== 'keydown') return true
      if (e.ctrlKey && !e.shiftKey && !e.altKey && e.key === 'j') { e.preventDefault(); this.hooks.focusEditor(); return false }
      if (e.ctrlKey && !e.shiftKey && e.key === 'c' && xt.hasSelection()) { void this.api.writeClipboard(xt.getSelection()); return false }
      return true
    })
  }

  private async start(): Promise<boolean> {
    this.fit.fit()
    const r = await this.api.termStart(this.xt!.cols, this.xt!.rows)
    this.alive = r.ok
    if (r.ok) this.shellEl.textContent = r.shell
    else this.xt?.write(`\x1b[31mCould not start a shell: ${r.message}\x1b[0m`)
    return r.ok
  }

  private queueFit(): void {
    if (this.fitQueued || !this.xt || this.el.hidden) return
    this.fitQueued = true
    requestAnimationFrame(() => { this.fitQueued = false; try { this.fit.fit() } catch { /* not laid out yet */ } })
  }
}

// Mint flash on the lines Ctrl-J sent
const flashEffect = StateEffect.define<number[]>()
export const flashExt: Extension = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(v, tr) {
    v = v.map(tr.changes)
    for (const e of tr.effects) if (e.is(flashEffect)) v = Decoration.set(e.value.map((p) => Decoration.line({ class: 'sent-line' }).range(p)))
    return v
  },
  provide: (f) => EditorView.decorations.from(f),
})
export function flashLines(view: EditorView, lineStarts: number[]): void {
  view.dispatch({ effects: flashEffect.of(lineStarts) })
  setTimeout(() => view.dispatch({ effects: flashEffect.of([]) }), 900)
}

export function toast(bold: string, rest = ''): void {
  const t = document.createElement('div')
  t.className = 'toast'
  t.setAttribute('role', 'status')
  t.innerHTML = `${icon('send', 16)}<span><b></b><span class="r"></span></span>`
  t.querySelector('b')!.textContent = bold
  t.querySelector('.r')!.textContent = rest
  document.body.append(t)
  setTimeout(() => t.remove(), 2700)
}
