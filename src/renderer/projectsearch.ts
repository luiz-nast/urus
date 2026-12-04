import { rankFiles } from '../shared/fuzzy'
import { joinPath } from '../shared/paths'
import type { SearchHit } from '../shared/projects'
import type { UrusApi } from '../shared/api'
import { icon } from './icons'

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const PREVIEW_BEFORE = 6
const PREVIEW_LINES = 14
const DEBOUNCE_MS = 180
const abs = (root: string, rel: string) => joinPath(root, rel.replace(/\//g, '\\'))
const mark = (text: string, q: string) => {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1
  return i < 0 ? esc(text) : `${esc(text.slice(0, i))}<mark>${esc(text.slice(i, i + q.length))}</mark>${esc(text.slice(i + q.length))}`
}

type Item = { kind: 'file'; path: string; idx: number[] } | { kind: 'line'; path: string; line: number; text: string }
type Row = { head: string; count?: number } | { item: Item; at: number }

export interface ProjectSearchHost {
  api: UrusApi
  slug: string
  root: string
  open(path: string, line?: number): void
}

// Project search (Ctrl-O in a project window): file names (fuzzy) and text inside files, grouped by file.
// Only ever looks inside the project folder. Returns a closer; onClose runs once on any exit.
export function openProjectSearch(h: ProjectSearchHost, from: Element | null, onClose: (restored: boolean) => void): () => void {
  const scrim = document.createElement('div')
  scrim.className = 'scrim'
  scrim.innerHTML = `<div class="picker" role="dialog" aria-modal="true" aria-label="Search this project">
    <div class="inp">${icon('search')}<input role="combobox" aria-expanded="true" aria-controls="ps-list" aria-autocomplete="list" placeholder="File name or text" autocomplete="off" spellcheck="false" aria-label="File name or text"></div>
    <div class="scope">Looks in <b></b> and every folder inside it. Nowhere else.</div>
    <div class="body"><div class="res" id="ps-list" role="listbox" aria-label="Results"></div><div class="prev" aria-hidden="true"></div></div>
    <div class="foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>Esc</kbd> close</span><span class="note" role="status"></span></div>
  </div>`
  const sb = scrim.querySelector<HTMLElement>('.scope b')!
  sb.textContent = `Projects / ${h.slug}`
  sb.title = h.root
  const input = scrim.querySelector('input')!
  const res = scrim.querySelector<HTMLElement>('.res')!
  const prev = scrim.querySelector<HTMLElement>('.prev')!
  const note = scrim.querySelector<HTMLElement>('.note')!
  let files: string[] = []
  let failure = ''
  let loading = true
  let hits: SearchHit[] = []
  let textState = ''
  let items: Item[] = []
  let sel = 0
  let closed = false
  let previewSeq = 0
  let textSeq = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  const close = () => {
    if (closed) return
    closed = true
    clearTimeout(timer)
    textSeq++
    scrim.remove()
    const back = from instanceof HTMLElement && from.isConnected && from !== document.body
    if (back) from.focus()
    onClose(back)
  }
  const choose = (i: number) => {
    const it = items[i]
    if (!it) return
    close()
    h.open(abs(h.root, it.path), it.kind === 'line' ? it.line : undefined)
  }

  const showPreview = async () => {
    const it = items[sel]
    const seq = ++previewSeq
    if (!it) { prev.replaceChildren(); return }
    const full = abs(h.root, it.path)
    let lines: string[] = []
    let first = 1
    if (it.kind === 'file') {
      const r = await h.api.readPreview(full, 65536).catch(() => null)
      lines = (r ?? '').split('\n').slice(0, PREVIEW_LINES)
    } else {
      const r = await h.api.readFile(full).catch(() => null)
      if (r?.kind === 'ok') {
        first = Math.max(1, it.line - PREVIEW_BEFORE)
        lines = r.text.split('\n').slice(first - 1, first - 1 + PREVIEW_LINES)
      }
    }
    if (seq !== previewSeq || closed) return
    const hitLine = it.kind === 'line' ? it.line : -1
    prev.innerHTML = lines.map((l, i) => `<div class="row${first + i === hitLine ? ' hit' : ''}"><span class="num">${first + i}</span><span class="txt">${esc(l.replace(/\r$/, '')) || ' '}</span></div>`).join('')
  }

  const render = (keep = false) => {
    const q = input.value
    const named = rankFiles(q, files, q === '' ? 100 : 30)
    const byFile = new Map<string, SearchHit[]>()
    for (const x of hits) (byFile.get(x.file) ?? byFile.set(x.file, []).get(x.file)!).push(x)
    items = []
    const rows: Row[] = []
    if (named.length) {
      if (q) rows.push({ head: 'File names', count: named.length })
      for (const n of named) { items.push({ kind: 'file', path: n.path, idx: n.idx }); rows.push({ item: items[items.length - 1], at: items.length - 1 }) }
    }
    if (byFile.size) {
      rows.push({ head: 'Inside files', count: hits.length })
      for (const [file, list] of byFile) {
        rows.push({ head: file, count: list.length })
        for (const x of list) { items.push({ kind: 'line', path: file, line: x.line, text: x.text }); rows.push({ item: items[items.length - 1], at: items.length - 1 }) }
      }
    }
    sel = Math.min(sel, Math.max(0, items.length - 1))
    if (items.length === 0) {
      const msg = failure ? ['Cannot list files', failure] : loading ? ['Reading folder…', ''] : textState === 'busy' ? ['Searching…', ''] : ['Nothing found', q.length > 1 ? 'Try fewer letters or another word' : 'Try fewer letters']
      res.innerHTML = `<div class="empty"><b>${esc(msg[0])}</b><span>${esc(msg[1])}</span></div>`
    } else {
      res.innerHTML = rows.map((r) => {
        if ('head' in r) return `<div class="grp" role="presentation"><span>${esc(r.head)}</span>${r.count != null ? `<span class="hd">${r.count}</span>` : ''}</div>`
        const { item: it, at: i } = r
        if (it.kind === 'file') {
          const on = new Set(it.idx)
          const name = [...it.path].map((c, j) => (on.has(j) ? `<mark>${esc(c)}</mark>` : esc(c))).join('')
          return `<div class="it file${i === sel ? ' on' : ''}" id="ps-${i}" role="option" aria-selected="${i === sel}" data-i="${i}"><span class="pa">${name}</span></div>`
        }
        return `<div class="it ln${i === sel ? ' on' : ''}" id="ps-${i}" role="option" aria-selected="${i === sel}" data-i="${i}" aria-label="${esc(it.path)} line ${it.line}"><span class="no">${it.line}</span><span class="tx">${mark(it.text, q)}</span></div>`
      }).join('')
      input.setAttribute('aria-activedescendant', `ps-${sel}`)
      if (keep) res.querySelector('.on')?.scrollIntoView({ block: 'nearest' })
    }
    void showPreview()
  }

  const searchText = () => {
    const q = input.value
    const seq = ++textSeq
    hits = []
    if (q.length < 2) { textState = ''; note.textContent = q.length === 1 ? 'Type one more letter to search inside files' : ''; return }
    textState = 'busy'
    note.textContent = 'Searching inside files…'
    void h.api.projectSearch(h.slug, q).then((r) => {
      if (closed || seq !== textSeq) return
      textState = ''
      if (r.kind === 'ok') {
        hits = r.hits
        const nf = new Set(r.hits.map((x) => x.file)).size
        note.textContent = r.truncated ? `First ${r.hits.length} matches only` : r.hits.length ? `${r.hits.length} match${r.hits.length === 1 ? '' : 'es'} in ${nf} file${nf === 1 ? '' : 's'}` : 'No text matches'
      } else if (r.kind === 'error') note.textContent = r.message
      render()
    }, () => { if (!closed && seq === textSeq) { textState = ''; note.textContent = 'Text search failed'; render() } })
  }

  input.addEventListener('input', () => {
    sel = 0
    clearTimeout(timer)
    hits = []
    render() // names are instant
    timer = setTimeout(searchText, DEBOUNCE_MS)
    textSeq++ // an older text search must not land on a newer query
  })
  scrim.addEventListener('keydown', (e) => {
    e.stopPropagation() // nothing reaches the editor underneath
    const k = e.key
    if (k === 'Escape') { e.preventDefault(); close() }
    else if (k === 'Tab') e.preventDefault()
    else if (e.target === input) {
      const down = k === 'ArrowDown' || (e.ctrlKey && (k === 'n' || k === 'j'))
      const up = k === 'ArrowUp' || (e.ctrlKey && (k === 'p' || k === 'k'))
      if (down || up) {
        e.preventDefault()
        sel = Math.max(0, Math.min(items.length - 1, sel + (down ? 1 : -1)))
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

  document.body.append(scrim)
  input.focus()
  render()
  void h.api.listFiles(h.root).then((r) => {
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
