import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import '@xterm/xterm/css/xterm.css'
import type { UrusApi } from '../shared/api'
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view'
import { StateEffect, StateField, type Extension } from '@codemirror/state'
import { icon } from './icons'
import { clampRatio, DEFAULT_RATIO, MIN_PANE, SPLIT_STEP, termFont, FONT_DEFAULT } from '../shared/layout'

const RATIO_KEY = 'urus-term-ratio'

export interface TermHooks { focusEditor(): void; changed(): void }

// Panel on the right of the editor, with its splitter, and one xterm bound to the shell node-pty runs in main.
export class TermPanel {
  readonly el: HTMLElement
  readonly splitEl: HTMLElement
  private ratio = DEFAULT_RATIO
  private fontPx = termFont(FONT_DEFAULT)
  private body: HTMLElement
  private shellEl: HTMLElement
  private xt: Terminal | null = null
  private fit = new FitAddon()
  private ready: Promise<boolean> = Promise.resolve(false)
  private alive = false
  private starting = false // a keystroke while the shell is still starting must not start a second one
  private fitQueued = false

  constructor(private api: UrusApi, private hooks: TermHooks) {
    this.el = document.createElement('div')
    this.el.className = 'term'
    this.el.hidden = true
    this.el.innerHTML = `
      <header>${icon('term', 16)}<span class="tt">Terminal</span><span class="dim"></span><span class="sp"></span>
        <button class="smallbtn" id="t-run" title="Run selection: select lines with v or V, then Ctrl-J" aria-label="Run selection">${icon('send', 14)}<span class="rl">Run selection <kbd>Ctrl-J</kbd></span></button>
        <button class="smallbtn" id="t-close" aria-label="Close terminal" title="Close terminal (:term)">${icon('x', 14)}</button></header>
      <div class="xt"></div>`
    this.splitEl = document.createElement('div')
    this.splitEl.className = 'vsplit'
    this.splitEl.hidden = true
    this.splitEl.tabIndex = 0
    this.splitEl.setAttribute('role', 'separator')
    this.splitEl.setAttribute('aria-orientation', 'vertical')
    this.splitEl.setAttribute('aria-label', 'Resize terminal')
    this.splitEl.title = 'Drag to resize, double-click to reset'
    try { this.ratio = Number(localStorage.getItem(RATIO_KEY) ?? DEFAULT_RATIO) } catch { /* storage unavailable */ }
    this.wireSplitter()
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
    if (this.el.hidden) { this.el.hidden = false; this.splitEl.hidden = false; this.setRatio(this.ratio, false); this.hooks.changed() }
    if (!this.xt) this.create()
    this.queueFit()
    if (!this.alive && !this.starting) this.ready = this.start()
    if (focus) this.xt!.focus()
  }

  close(): void {
    if (this.el.hidden) return
    this.el.hidden = true
    this.splitEl.hidden = true
    this.hooks.changed()
  }

  focus(): void { this.xt?.focus() }

  setFont(px: number): void {
    this.fontPx = px
    if (this.xt) { this.xt.options.fontSize = px; this.queueFit() }
  }

  // share of the work area the terminal takes; CSS min-widths keep both sides usable when the window shrinks
  private setRatio(r: number, save: boolean): void {
    const w = this.el.parentElement?.clientWidth ?? 0
    this.ratio = clampRatio(r, w)
    this.el.style.flexBasis = `${this.ratio * 100}%`
    const lo = w > 0 ? Math.ceil((MIN_PANE / w) * 100) : 0
    this.splitEl.setAttribute('aria-valuemin', String(lo))
    this.splitEl.setAttribute('aria-valuemax', String(100 - lo))
    this.splitEl.setAttribute('aria-valuenow', String(Math.round(this.ratio * 100)))
    if (save) try { localStorage.setItem(RATIO_KEY, String(this.ratio)) } catch { /* storage unavailable */ }
    this.queueFit() // one fit per frame, however fast the mouse moves
  }

  private wireSplitter(): void {
    const s = this.splitEl
    const ratioAt = (x: number) => { const r = this.el.parentElement!.getBoundingClientRect(); return (r.right - x) / r.width }
    s.onpointerdown = (e) => { if (e.button !== 0) return; e.preventDefault(); s.setPointerCapture(e.pointerId); s.classList.add('drag'); document.body.classList.add('resizing') }
    s.onpointermove = (e) => { if (s.hasPointerCapture(e.pointerId)) this.setRatio(ratioAt(e.clientX), false) }
    const end = (e: PointerEvent) => {
      if (!s.hasPointerCapture(e.pointerId)) return
      s.releasePointerCapture(e.pointerId)
      s.classList.remove('drag')
      document.body.classList.remove('resizing')
      this.setRatio(this.ratio, true)
    }
    s.onpointerup = end
    s.onpointercancel = end
    s.ondblclick = () => this.setRatio(DEFAULT_RATIO, true)
    s.onkeydown = (e) => {
      const d = e.key === 'ArrowLeft' ? SPLIT_STEP : e.key === 'ArrowRight' ? -SPLIT_STEP : 0
      if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); return this.setRatio(e.key === 'Home' ? 0 : 1, true) } // clamped to the minimums
      if (!d) return
      e.preventDefault()
      this.setRatio(this.ratio + d, true)
    }
  }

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
    const xt = new Terminal({ fontFamily: mono, fontSize: this.fontPx, lineHeight: 1.4, cursorBlink: true, scrollback: 5000, allowProposedApi: true })
    this.xt = xt
    xt.loadAddon(this.fit)
    xt.open(this.body)
    this.applyTheme()
    xt.onData((d) => {
      if (this.alive) this.api.termWrite(d)
      else if (!this.starting) { this.xt?.reset(); this.ready = this.start() }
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
    this.starting = true
    this.fit.fit()
    const r = await this.api.termStart(this.xt!.cols, this.xt!.rows).finally(() => { this.starting = false })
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
