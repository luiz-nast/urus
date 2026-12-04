import { rankFiles } from '../shared/fuzzy'
import { joinPath } from '../shared/paths'
import { icon } from './icons'
import { colorOf } from './tree'
import type { App } from './app'

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const PREVIEW_LINES = 14

// "Go to file": modal fuzzy finder over the workspace. Returns a closer; onClose runs once on any exit.
export function openPicker(app: App, from: Element | null, onClose: (restored: boolean) => void): () => void {
  const scrim = document.createElement('div')
  scrim.className = 'scrim'
  scrim.innerHTML = `<div class="picker" role="dialog" aria-modal="true" aria-label="Go to file">
    <div class="inp">${icon('search')}<input role="combobox" aria-expanded="true" aria-controls="pk-list" aria-autocomplete="list" placeholder="Type a file name" autocomplete="off" spellcheck="false" aria-label="File name"><span class="cnt" aria-hidden="true"></span></div>
    <div class="body"><div class="res" id="pk-list" role="listbox" aria-label="Files"></div><div class="prev" aria-hidden="true"><div class="pf"></div><div class="pl"></div></div></div>
    <div class="foot"><span><kbd>Up</kbd> <kbd>Down</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span><span class="note" role="status"></span><button class="browse" type="button">Browse…</button></div>
  </div>`
  const input = scrim.querySelector('input')!
  const res = scrim.querySelector<HTMLElement>('.res')!
  const prevFile = scrim.querySelector<HTMLElement>('.prev .pf')!
  const prev = scrim.querySelector<HTMLElement>('.prev .pl')!
  const cnt = scrim.querySelector<HTMLElement>('.cnt')!
  const body = scrim.querySelector<HTMLElement>('.body')!
  const note = scrim.querySelector<HTMLElement>('.note')!
  const browse = scrim.querySelector<HTMLElement>('.browse')!
  let files: string[] = []
  let failure = ''
  let loading = true
  let list: { path: string; idx: number[] }[] = []
  let sel = 0
  let closed = false
  let previewSeq = 0

  const close = () => {
    if (closed) return
    closed = true
    scrim.remove()
    const back = from instanceof HTMLElement && from.isConnected && from !== document.body
    if (back) from.focus()
    onClose(back)
  }
  const choose = (i: number) => {
    const it = list[i]
    if (!it) return
    close()
    void app.openFile(joinPath(app.workspace, it.path.replace(/\//g, '\\')))
  }

  const showPreview = async () => {
    const it = list[sel]
    const seq = ++previewSeq
    if (!it) { prev.replaceChildren(); prevFile.textContent = ''; return }
    prevFile.textContent = it.path
    const r = await app.api.readPreview(joinPath(app.workspace, it.path.replace(/\//g, '\\')), 65536).catch(() => null)
    if (seq !== previewSeq || closed) return
    const lines = r != null ? r.split('\n').slice(0, PREVIEW_LINES) : []
    const q = input.value.trim().toLowerCase()
    const hit = Math.max(0, q ? lines.findIndex((l) => l.toLowerCase().includes(q)) : 0) // first line that holds the query, else the top
    prev.innerHTML = lines.map((l, i) => `<div class="row${i === hit ? ' hit' : ''}"><span class="num">${i + 1}</span><span class="txt">${esc(l.replace(/\r$/, '')) || ' '}</span></div>`).join('')
  }

  const render = (keep = false) => {
    list = rankFiles(input.value, files)
    sel = Math.min(sel, Math.max(0, list.length - 1))
    cnt.textContent = files.length ? `${list.length} of ${files.length.toLocaleString('en-US')}` : ''
    body.style.height = `${Math.min(340, Math.max(220, list.length * 40 + 60))}px` // few results, short panel
    if (list.length === 0) {
      const msg = failure ? ['Cannot list files', failure] : loading ? ['Reading folder…', ''] : ['Nothing by that name', 'Try fewer letters']
      res.innerHTML = `<div class="empty"><b>${esc(msg[0])}</b><span>${esc(msg[1])}</span></div>`
    } else {
      res.innerHTML = list.map((x, i) => {
        const at = new Set(x.idx)
        const cut = x.path.lastIndexOf('/') + 1
        const chars = [...x.path].map((c, j) => (at.has(j) ? `<mark>${esc(c)}</mark>` : esc(c)))
        const base = x.path.slice(cut)
        return `<div class="it${i === sel ? ' on' : ''}" id="pk-${i}" role="option" aria-selected="${i === sel}" data-i="${i}"><span class="fi" style="--c:${colorOf(base)}">${icon('file')}</span><span class="pa">${chars.slice(cut).join('')}</span><span class="dr" title="${esc(x.path)}">${cut ? chars.slice(0, cut - 1).join('') : ''}</span></div>`
      }).join('') + '<div class="more">No more matches</div>'
      input.setAttribute('aria-activedescendant', `pk-${sel}`)
      if (keep) res.querySelector('.on')?.scrollIntoView({ block: 'nearest' })
    }
    void showPreview()
  }

  input.addEventListener('input', () => { sel = 0; render() })
  scrim.addEventListener('keydown', (e) => {
    e.stopPropagation() // nothing reaches the editor underneath
    const k = e.key
    if (k === 'Escape') { e.preventDefault(); close() }
    else if (k === 'Tab') { // two stops: input and Browse
      e.preventDefault()
      ;(document.activeElement === input ? browse : input).focus()
    } else if (e.target === input) {
      const down = k === 'ArrowDown' || (e.ctrlKey && (k === 'n' || k === 'j'))
      const up = k === 'ArrowUp' || (e.ctrlKey && (k === 'p' || k === 'k'))
      if (down || up) {
        e.preventDefault()
        sel = Math.min(list.length - 1, Math.max(0, sel + (down ? 1 : -1)))
        render(true)
      } else if (k === 'Enter') { e.preventDefault(); choose(sel) }
    }
  })
  res.addEventListener('click', (e) => {
    const it = (e.target as HTMLElement).closest<HTMLElement>('[data-i]')
    if (it) choose(Number(it.dataset.i))
  })
  res.addEventListener('mousemove', (e) => {
    const it = (e.target as HTMLElement).closest<HTMLElement>('[data-i]')
    if (!it || Number(it.dataset.i) === sel) return
    sel = Number(it.dataset.i)
    res.querySelector('.on')?.classList.remove('on')
    it.classList.add('on')
    void showPreview()
  })
  scrim.addEventListener('mousedown', (e) => { if (e.target === scrim) close() })
  browse.addEventListener('click', () => { close(); void app.openDialog() })

  document.body.append(scrim)
  input.focus()
  render()
  void app.api.listFiles(app.workspace).then((r) => {
    if (closed) return
    loading = false
    if (r.kind === 'ok') {
      files = r.files
      if (r.truncated) note.textContent = `First ${r.files.length.toLocaleString('en-US')} files only`
    } else failure = r.message
    render()
  })
  return close
}
