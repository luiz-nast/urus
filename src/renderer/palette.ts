import { esc, kbdHTML } from './kit'
import { icon } from './icons'
import type { Row } from './commands'

// Ctrl-K: a real combobox. The input owns focus; the active row is aria-activedescendant. A row that does not apply here
// stays in the list, greyed, and says why; Enter on it explains instead of doing nothing.
export function openPalette(rows: (q: string) => Row[], onClose?: () => void): () => void {
  const back = document.activeElement as HTMLElement | null
  const app = document.getElementById('app')
  const scrim = document.createElement('div')
  scrim.className = 'k-scrim'
  scrim.innerHTML = `<div class="pal" role="dialog" aria-modal="true" aria-label="Command palette">
    <div class="pin">${icon('search', 18)}<input role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" placeholder="Search or run a command" autocomplete="off" spellcheck="false" aria-label="Search or run a command"></div>
    <div class="pls" id="pal-list" role="listbox" aria-label="Results"></div>
    <div class="pft"><span>${kbdHTML('Up')}${kbdHTML('Down')} move</span><span>${kbdHTML('Enter')} run</span><span>${kbdHTML('Tab')} complete</span><span>${kbdHTML('Esc')} close</span><span class="note" role="status" aria-live="polite"></span></div>
  </div>`
  const input = scrim.querySelector('input')!
  const list = scrim.querySelector<HTMLElement>('.pls')!
  const note = scrim.querySelector<HTMLElement>('.note')!
  let cur: Row[] = []
  let sel = 0
  let closed = false

  const close = (): void => {
    if (closed) return
    closed = true
    scrim.remove()
    app?.removeAttribute('inert')
    if (back?.isConnected) back.focus()
    onClose?.()
  }
  const paint = (keep = false): void => {
    let sec = ''
    list.innerHTML = cur.map((r, i) => {
      const head = !input.value.trim() && r.sec !== sec && !r.why ? `<div class="gr" role="presentation">${r.sec}</div>` : ''
      if (!r.why) sec = r.sec
      const off = r.why ? ` aria-disabled="true"` : ''
      const keys = r.keys.length ? `<span class="sc">${r.chip ? `<span class="k-chip">${esc(r.chip)}</span>` : ''}${kbdHTML(...r.keys)}</span>` : r.chip ? `<span class="sc"><span class="k-chip">${esc(r.chip)}</span></span>` : ''
      return `${head}<div class="it" id="pal-${i}" role="option" aria-selected="${i === sel}"${off} data-i="${i}"><span class="ell">${esc(r.label)}</span>${r.why ? `<span class="why">${esc(r.why)}</span>` : keys}</div>`
    }).join('') || '<div class="pal-empty">No command or file by that name. Try fewer letters.</div>'
    if (cur.length) input.setAttribute('aria-activedescendant', `pal-${sel}`); else input.removeAttribute('aria-activedescendant')
    if (keep) list.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }
  const refresh = (): void => { cur = rows(input.value); sel = Math.max(0, cur.findIndex((r) => !r.why)); paint() }
  const choose = (i: number): void => {
    const r = cur[i]
    if (!r) return
    if (r.why) { note.textContent = r.why; return }
    close()
    r.run()
  }

  input.addEventListener('input', refresh)
  scrim.addEventListener('keydown', (e) => {
    e.stopPropagation()
    const k = e.key
    const step = (d: number) => { e.preventDefault(); if (cur.length) { sel = (sel + d + cur.length) % cur.length; note.textContent = ''; paint(true) } }
    if (k === 'Escape') { e.preventDefault(); close() }
    else if (k === 'ArrowDown' || (e.ctrlKey && (k === 'n' || k === 'j'))) step(1)
    else if (k === 'ArrowUp' || (e.ctrlKey && (k === 'p' || k === 'k'))) step(-1)
    else if (k === 'Home' && e.ctrlKey) { e.preventDefault(); sel = 0; paint(true) }
    else if (k === 'Enter') { e.preventDefault(); choose(sel) }
    else if (k === 'Tab') { e.preventDefault(); const r = cur[sel]; if (r && !r.why) { input.value = r.label; refresh() } }
  })
  list.addEventListener('click', (e) => { const it = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (it) choose(Number(it.dataset.i)) })
  list.addEventListener('mousemove', (e) => {
    const it = (e.target as HTMLElement).closest<HTMLElement>('[data-i]')
    if (!it || Number(it.dataset.i) === sel) return
    list.querySelector('[aria-selected=true]')?.setAttribute('aria-selected', 'false')
    sel = Number(it.dataset.i)
    it.setAttribute('aria-selected', 'true')
    input.setAttribute('aria-activedescendant', it.id)
  })
  scrim.addEventListener('mousedown', (e) => { if (e.target === scrim) close() })
  app?.setAttribute('inert', '')
  document.body.append(scrim)
  input.focus()
  refresh()
  return close
}
