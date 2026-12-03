import type { UrusApi } from '../shared/api'
import type { StripRow } from '../shared/board'
import { slugify, type CreateKind, type Layout, type LayoutOp, type LayoutResult, type ProjectInfo, type ProjectsState, type Shelf, type Strip } from '../shared/projects'
import { icon } from './icons'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const colorOf = (slug: string) => {
  let h = 0
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return (h % 6) + 1
}
export const spineColor = (slug: string) => `var(--av-${colorOf(slug)})`

export function ago(ms: number, now = Date.now()): string {
  const m = Math.max(0, Math.round((now - ms) / 60000))
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  if (d === 1) return 'yesterday'
  if (d < 30) return `${d} days ago`
  return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function hl(t: string, q: string): string {
  const i = q ? t.toLowerCase().indexOf(q.toLowerCase()) : -1
  return i < 0 ? esc(t) : `${esc(t.slice(0, i))}<mark>${esc(t.slice(i, i + q.length))}</mark>${esc(t.slice(i + q.length))}`
}

const FOCUSABLE = 'button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]'

// The Projects tab of the home window: strip, shelves with compact cards on a plank, dialogs, Undo.
export class HomeView {
  private state: ProjectsState | null = null
  private strip: Strip = { needs: [], working: [] }
  private q = ''
  private renaming: string | null = null
  private focusSlug: string | null = null
  private overlay: HTMLElement | null = null
  private returnFocus: HTMLElement | null = null
  private toastTimer: ReturnType<typeof setTimeout> | undefined
  private live: HTMLElement
  private body: HTMLElement
  private menu: HTMLElement | null = null

  constructor(private host: HTMLElement, private api: UrusApi) {
    host.className = 'hm-view'
    host.innerHTML = `<div class="hm-wrap">
      <div class="hm-head">
        <div class="t"><h1>Projects</h1><p class="pmut" id="hm-sub"></p></div>
        <label class="hm-srch">${icon('search', 16)}<span class="sr">Search projects</span><input id="hm-q" placeholder="Search projects" autocomplete="off" spellcheck="false"><kbd>/</kbd></label>
        <button class="pbtn" id="hm-newshelf" type="button">${icon('plus', 14)}New shelf</button>
        <button class="pbtn pri" id="hm-new" type="button">${icon('plus', 14)}New project <kbd>n</kbd></button>
      </div>
      <div id="hm-strip"></div>
      <div id="hm-shelves" style="display:flex;flex-direction:column;gap:20px"></div>
    </div>
    <div class="sr" id="hm-live" role="status" aria-live="polite"></div>`
    this.live = host.querySelector('#hm-live')!
    this.body = host.querySelector('#hm-shelves')!
    const q = host.querySelector<HTMLInputElement>('#hm-q')!
    q.addEventListener('input', () => { this.q = q.value; this.renderShelves() })
    q.addEventListener('keydown', (e) => {
      e.stopPropagation()
      if (e.key === 'Escape') { q.value = ''; this.q = ''; this.renderShelves(); this.focusFirst() }
    })
    host.querySelector('#hm-new')!.addEventListener('click', () => this.newProject())
    host.querySelector('#hm-newshelf')!.addEventListener('click', () => void this.apply({ op: 'addShelf', name: 'New shelf' }, { rename: true }))
    host.addEventListener('click', (e) => this.onClick(e))
    host.addEventListener('keydown', (e) => this.onKey(e))
    host.addEventListener('dragstart', (e) => {
      const c = (e.target as HTMLElement).closest<HTMLElement>('.hm-card')
      if (!c) return
      e.dataTransfer?.setData('text/plain', c.dataset.slug!)
      c.dataset.drag = '1'
    })
    host.addEventListener('dragend', (e) => {
      delete (e.target as HTMLElement).closest<HTMLElement>('.hm-card')?.dataset.drag
      host.querySelectorAll('.hm-shelf.over').forEach((s) => s.classList.remove('over'))
    })
    host.addEventListener('dragover', (e) => {
      const s = (e.target as HTMLElement).closest<HTMLElement>('.hm-shelf')
      if (!s) return
      e.preventDefault()
      host.querySelectorAll('.hm-shelf.over').forEach((x) => x !== s && x.classList.remove('over'))
      s.classList.add('over')
    })
    host.addEventListener('drop', (e) => {
      const s = (e.target as HTMLElement).closest<HTMLElement>('.hm-shelf')
      const slug = e.dataTransfer?.getData('text/plain')
      host.querySelectorAll('.hm-shelf.over').forEach((x) => x.classList.remove('over'))
      if (!s || !slug) return
      e.preventDefault()
      void this.moveTo(slug, s.dataset.shelf!)
    })
    document.addEventListener('keydown', (e) => this.onGlobalKey(e))
    api.onStripChange(() => { if (this.visible) void this.refreshStrip() })
    document.addEventListener('mousedown', (e) => { if (this.menu && !(e.target as HTMLElement).closest('.pmenu, [aria-haspopup]')) this.closeMenu() })
  }

  get visible(): boolean { return !this.host.hidden }
  get root(): string { return this.state?.root ?? '' }

  async activate(): Promise<void> {
    await this.refresh()
    this.focusFirst()
  }

  async refresh(): Promise<void> {
    const [state, strip] = await Promise.all([this.api.projectsState(), this.api.projectsStrip().catch(() => ({ needs: [], working: [] }) as Strip)])
    this.state = state
    this.strip = strip
    this.render()
  }

  // ---- render ----
  private render(): void {
    const st = this.state
    if (!st) return
    const n = st.projects.length
    this.host.querySelector('#hm-sub')!.textContent = n === 0
      ? 'Nothing here yet. A project is a folder with its own window.'
      : `${n} project${n === 1 ? '' : 's'}. ${this.strip.working.length} working, ${this.strip.needs.length} waiting for you.`
    this.host.querySelector('#hm-strip')!.innerHTML = this.stripHTML()
    this.renderShelves()
  }

  // Needs you and Doing now across projects. Allow once answers a permission ask in place, only while its session is live.
  private stripHTML(): string {
    const needs = this.strip.needs
    const work = this.strip.working
    const open = (r: StripRow, label: string) => `<button class="pbtn sm" type="button" data-act="open" data-slug="${esc(r.slug)}" aria-label="${label} ${esc(r.name)}: ${esc(r.title)}">${label}</button>`
    const need = (r: StripRow) => `<div class="hm-srow"><span class="hm-lnk">${esc(r.name)}</span><span class="txt" title="${esc(r.title)}${r.detail ? ' — ' + esc(r.detail) : ''}">${esc(r.title)}${r.detail ? ` <code>${esc(r.detail.length > 80 ? r.detail.slice(0, 79) + '…' : r.detail)}</code>` : ''}</span>${r.askId ? `<button class="pbtn sm pri" type="button" data-act="allow" data-slug="${esc(r.slug)}" data-ask="${esc(r.askId)}" aria-label="Allow once in ${esc(r.name)}: ${esc(r.title)}">Allow once</button>` : ''}${open(r, 'Open')}</div>`
    const doing = (r: StripRow) => `<div class="hm-srow"><span class="hm-lnk">${esc(r.name)}</span><span class="txt" title="${esc(r.now)}">${esc(r.title)}${r.now ? ' · ' + esc(r.now) : ''}</span><span class="hm-cost">$${r.cost.toFixed(2)}</span>${open(r, 'Watch')}</div>`
    return `<section class="hm-strip${needs.length ? ' need' : ''}" aria-label="What needs you across projects">
      <div><h2>${icon('bell', 16)}Needs you <span class="pbd need">${needs.length}</span></h2>${needs.map(need).join('') || '<div class="hm-calm">Nothing waits for you. Enjoy the quiet.</div>'}</div>
      <div><h2>${icon('spark', 16)}Doing now <span class="pbd work">${work.length}</span></h2>${work.map(doing).join('') || '<div class="hm-calm">No agent is working right now.</div>'}</div></section>`
  }

  // the strip changes while the window is idle: main says so, and only the strip is redrawn
  async refreshStrip(): Promise<void> {
    if (!this.state) return
    this.strip = await this.api.projectsStrip().catch(() => this.strip)
    const n = this.state.projects.length
    const sub = this.host.querySelector('#hm-sub')
    if (sub && n) sub.textContent = `${n} project${n === 1 ? '' : 's'}. ${this.strip.working.length} working, ${this.strip.needs.length} waiting for you.`
    const host = this.host.querySelector('#hm-strip')!
    // redraw even with focus inside, then give focus back to the same button by key
    const a = host.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null
    const key = a ? { act: a.dataset.act, slug: a.dataset.slug, ask: a.dataset.ask } : null
    host.innerHTML = this.stripHTML()
    if (!key) return
    const btns = [...host.querySelectorAll<HTMLElement>('button')]
    const hit = btns.find((b) => b.dataset.act === key.act && b.dataset.slug === key.slug && b.dataset.ask === key.ask) ?? btns[0]
    hit?.focus()
  }

  private cardHTML(p: ProjectInfo, q: string): string {
    const meta = p.lastOpened ? `Opened ${ago(p.lastOpened)}` : `Created ${ago(p.created)}`
    return `<div class="hm-card" draggable="true" data-slug="${esc(p.slug)}" style="--bk:${spineColor(p.slug)}"><span class="sp"></span>
      <button class="hm-open" type="button" data-act="open" data-slug="${esc(p.slug)}" aria-label="Open ${esc(p.name)} in its own window. ${esc(meta)}." title="Enter opens it in its own window. m moves it to another shelf."><span class="nm">${hl(p.name, q)}</span><span class="meta">${esc(meta)}</span></button>
      <button class="pib hm-more" type="button" data-act="pmenu" data-slug="${esc(p.slug)}" aria-label="Actions for ${esc(p.name)}" aria-haspopup="menu" aria-expanded="false">${icon('more', 16)}</button></div>`
  }

  private renderShelves(): void {
    const st = this.state
    if (!st) return
    const q = this.q.trim().toLowerCase()
    const { layout } = st
    const parts = layout.shelves.map((sh) => {
      const all = st.projects.filter((p) => p.shelf === sh.id)
      const list = q ? all.filter((p) => p.name.toLowerCase().includes(q) || p.slug.includes(q)) : all
      if (q && list.length === 0) return ''
      const open = q ? true : !sh.collapsed
      const title = this.renaming === sh.id
        ? `<input class="pin ren" id="hm-ren" value="${esc(sh.name)}" aria-label="Shelf name" data-id="${esc(sh.id)}" maxlength="40">`
        : `<button class="fold" type="button" data-act="fold" data-id="${esc(sh.id)}" aria-expanded="${open}">${icon('chevd', 16)}<span>${esc(sh.name)}</span></button>`
      const count = q ? `${list.length} of ${all.length}` : `${all.length} ${all.length === 1 ? 'project' : 'projects'}`
      const body = !open
        ? `<div class="hm-spines" aria-hidden="true">${all.map((p) => `<i style="--bk:${spineColor(p.slug)}" title="${esc(p.name)}"></i>`).join('')}</div>`
        : `<div class="hm-row">${list.map((p) => this.cardHTML(p, q)).join('') || `<div class="hm-empty">${icon('shelf', 22)}<div class="tx"><b>This shelf is empty.</b><span>Drag a project here, or focus a project and press <kbd>m</kbd> to move it.</span></div></div>`}</div>`
      return `<section class="hm-shelf" data-shelf="${esc(sh.id)}" aria-label="Shelf ${esc(sh.name)}"><div class="hm-sh">${title}<span class="ct">${count}</span>${sh.id === layout.default ? '<span class="pbd def" title="New projects start here">Default</span>' : ''}<span class="pgrow"></span>
        <button class="pib" type="button" data-act="shmenu" data-id="${esc(sh.id)}" aria-label="Shelf actions for ${esc(sh.name)}" aria-haspopup="menu" aria-expanded="false">${icon('more', 18)}</button></div>${body}<div class="hm-plank"></div></section>`
    }).join('')
    if (st.projects.length === 0 && !q) {
      this.body.innerHTML = `<div class="hm-big"><h2>No projects yet</h2><p>A project is a folder inside ${esc(st.root)} with its own window, its own terminal and its own search. Start with a blank folder, a git address or a folder you already have.</p><button class="pbtn pri" type="button" data-act="newproject">${icon('plus', 14)}New project</button></div>`
    } else {
      this.body.innerHTML = parts || `<div class="hm-big"><h2>No project matches "${esc(this.q)}"</h2><p>Search looks at project names. Press <kbd>Esc</kbd> in the search field to clear it.</p></div>`
    }
    if (this.renaming) {
      const i = this.host.querySelector<HTMLInputElement>('#hm-ren')
      i?.focus()
      i?.select()
      i?.addEventListener('keydown', (e) => {
        e.stopPropagation()
        if (e.key === 'Enter') { e.preventDefault(); void this.commitRename(i, true) }
        else if (e.key === 'Escape') { e.preventDefault(); void this.commitRename(i, false) }
      })
      i?.addEventListener('blur', () => { if (this.renaming) void this.commitRename(i, true) })
    } else if (this.focusSlug) {
      this.host.querySelector<HTMLElement>(`.hm-open[data-slug="${CSS.escape(this.focusSlug)}"]`)?.focus()
      this.focusSlug = null
    }
  }

  private focusFirst(): void {
    this.host.querySelector<HTMLElement>('.hm-open')?.focus()
  }

  // ---- state changes, each with a way back ----
  private say(text: string, undo?: () => Promise<void>): void {
    this.live.textContent = ''
    this.live.textContent = text
    document.querySelectorAll('.hm-toast').forEach((t) => t.remove())
    clearTimeout(this.toastTimer)
    const t = document.createElement('div')
    t.className = 'hm-toast'
    t.innerHTML = `<span></span>${undo ? '<button type="button">Undo</button>' : ''}`
    t.querySelector('span')!.textContent = text
    t.querySelector('button')?.addEventListener('click', () => { t.remove(); void undo!() })
    document.body.append(t)
    this.toastTimer = setTimeout(() => t.remove(), 6500)
  }

  private async apply(op: LayoutOp, o: { rename?: boolean; done?: (r: Extract<LayoutResult, { kind: 'ok' }>) => string; focus?: string } = {}): Promise<boolean> {
    const before: Layout | null = this.state ? (JSON.parse(JSON.stringify(this.state.layout)) as Layout) : null
    const r = await this.api.layoutApply(op)
    if (r.kind === 'error') { this.say(r.message); return false }
    this.state = r.state
    if (o.focus) this.focusSlug = o.focus
    if (o.rename && r.shelfId) this.renaming = r.shelfId
    this.render()
    if (o.rename) return true
    const text = o.done?.(r)
    if (text) this.say(text, before ? () => this.undo(before, o.focus) : undefined)
    return true
  }

  private async undo(layout: Layout, focus?: string): Promise<void> {
    const r = await this.api.layoutRestore(layout)
    if (r.kind === 'error') return this.say(r.message)
    this.state = r.state
    if (focus) this.focusSlug = focus
    this.render()
    this.say('Undone')
  }

  private async moveTo(slug: string, shelf: string, index?: number): Promise<void> {
    const p = this.state?.projects.find((x) => x.slug === slug)
    const sh = this.state?.layout.shelves.find((x) => x.id === shelf)
    if (!p || !sh || (p.shelf === shelf && index === undefined)) return
    await this.apply({ op: 'move', slug, shelf, index }, { focus: slug, done: () => `Moved ${p.name} to ${sh.name}` })
  }

  private async commitRename(input: HTMLInputElement, ok: boolean): Promise<void> {
    const id = input.dataset.id!
    if (this.renaming !== id) return
    this.renaming = null
    const name = input.value.trim()
    const sh = this.state?.layout.shelves.find((s) => s.id === id)
    if (ok && name && sh && name !== sh.name) await this.apply({ op: 'renameShelf', id, name }, { done: () => `Renamed the shelf to ${name}` })
    else this.render()
    this.host.querySelector<HTMLElement>(`.fold[data-id="${CSS.escape(id)}"]`)?.focus()
  }

  private async open(slug: string): Promise<void> {
    const ok = await this.api.projectOpen(slug)
    if (!ok) { this.say('That project folder is gone.'); void this.refresh() }
  }

  // ---- input ----
  private onClick(e: MouseEvent): void {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
    if (!el) return
    const slug = el.dataset.slug ?? ''
    const id = el.dataset.id ?? ''
    switch (el.dataset.act) {
      case 'open': void this.open(slug); break
      case 'allow': void this.api.stripAllow(slug, el.dataset.ask ?? '').then((ok) => { this.say(ok ? 'Allowed once.' : 'That request is no longer waiting. Open the project to see where it stands.'); void this.refreshStrip() }); break
      case 'newproject': this.newProject(); break
      case 'fold': {
        const sh = this.state?.layout.shelves.find((s) => s.id === id)
        if (sh) void this.apply({ op: 'collapse', id, collapsed: !sh.collapsed }).then(() => this.host.querySelector<HTMLElement>(`.fold[data-id="${CSS.escape(id)}"]`)?.focus())
        break
      }
      case 'pmenu': this.projectMenu(el, slug); break
      case 'shmenu': this.shelfMenu(el, id); break
    }
  }

  private cardOf(t: EventTarget | null): HTMLElement | null { return (t as HTMLElement | null)?.closest<HTMLElement>('.hm-card') ?? null }

  private onKey(e: KeyboardEvent): void {
    if (this.overlay || (e.target as HTMLElement).matches('input,textarea,select') || e.ctrlKey || e.altKey || e.metaKey) return
    const card = this.cardOf(e.target)
    const k = e.key
    if (card && (k === 'm' || k === '[' || k === ']')) {
      e.preventDefault()
      const slug = card.dataset.slug!
      if (k === 'm') this.moveMenu(card.querySelector<HTMLElement>('.hm-open')!, slug)
      else void this.apply({ op: 'reorder', slug, delta: k === ']' ? 1 : -1 }, { focus: slug })
    } else if (card && ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'h', 'j', 'k', 'l'].includes(k)) {
      e.preventDefault()
      this.moveFocus(card, k)
    }
  }

  // arrows / h j k l: nearest card in that direction by position (shelves are grids of unequal width)
  private moveFocus(from: HTMLElement, k: string): void {
    const dir = { ArrowRight: [1, 0], l: [1, 0], ArrowLeft: [-1, 0], h: [-1, 0], ArrowDown: [0, 1], j: [0, 1], ArrowUp: [0, -1], k: [0, -1] }[k]!
    const a = from.getBoundingClientRect()
    let best: HTMLElement | null = null
    let bestD = Infinity
    for (const c of this.host.querySelectorAll<HTMLElement>('.hm-card')) {
      if (c === from) continue
      const b = c.getBoundingClientRect()
      const dx = (b.left + b.width / 2 - (a.left + a.width / 2)) * dir[0]
      const dy = (b.top + b.height / 2 - (a.top + a.height / 2)) * dir[1]
      if ((dir[0] && dx <= 4) || (dir[1] && dy <= 4)) continue
      const cross = dir[0] ? Math.abs(b.top - a.top) : Math.abs(b.left - a.left)
      const d = (dir[0] ? dx : dy) + cross * 3
      if (d < bestD) { bestD = d; best = c }
    }
    best?.querySelector<HTMLElement>('.hm-open')?.focus()
  }

  private onGlobalKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      if (this.menu) { e.preventDefault(); this.closeMenu(true) } else if (this.overlay) { e.preventDefault(); this.closeOverlay() }
      return
    }
    if (this.overlay && e.key === 'Tab') return this.trap(e)
    if (!this.visible || this.overlay || this.menu || document.querySelector('.hm-scrim, .scrim') || e.ctrlKey || e.altKey || e.metaKey) return
    if ((e.target as HTMLElement).matches('input,textarea,select,.cm-content')) return
    if (e.key === '/') { e.preventDefault(); this.host.querySelector<HTMLInputElement>('#hm-q')!.focus() }
    else if (e.key === 'n') { e.preventDefault(); this.newProject() }
  }

  // ---- menus ----
  private closeMenu(restore = false): void {
    if (!this.menu) return
    this.menu.remove()
    this.menu = null
    const from = this.returnFocus
    this.host.querySelectorAll('[aria-expanded="true"][aria-haspopup]').forEach((b) => b.setAttribute('aria-expanded', 'false'))
    if (restore && from?.isConnected) from.focus()
  }

  private popup(from: HTMLElement, html: string, onPick: (el: HTMLElement) => void): void {
    this.closeMenu()
    this.returnFocus = from
    if (from.hasAttribute('aria-haspopup')) from.setAttribute('aria-expanded', 'true')
    const m = document.createElement('div')
    m.className = 'pmenu'
    m.setAttribute('role', 'menu')
    m.innerHTML = html
    const r = from.getBoundingClientRect()
    document.body.append(m)
    m.style.left = `${Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8))}px`
    m.style.top = `${Math.min(r.bottom + 4, innerHeight - m.offsetHeight - 8)}px`
    m.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button[data-pick]')
      if (!b || (b as HTMLButtonElement).disabled) return
      this.closeMenu()
      onPick(b)
    })
    m.addEventListener('keydown', (e) => {
      const items = [...m.querySelectorAll<HTMLElement>('button:not([disabled])')]
      const i = items.indexOf(document.activeElement as HTMLElement)
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
      } else if (e.key === 'Tab') { e.preventDefault(); this.closeMenu(true) }
    })
    this.menu = m
    m.querySelector<HTMLElement>('button:not([disabled])')?.focus()
  }

  private projectMenu(from: HTMLElement, slug: string): void {
    const p = this.state?.projects.find((x) => x.slug === slug)
    if (!p) return
    this.popup(from, `<div class="t">${esc(p.name)}</div>
      <button role="menuitem" data-pick="open">${icon('folder', 16)}Open in its own window</button>
      <button role="menuitem" data-pick="move">${icon('shelf', 16)}Move to another shelf…</button><hr>
      <button role="menuitem" data-pick="del" class="danger">${icon('trash', 16)}Move to the Recycle Bin…</button>`, (b) => {
      if (b.dataset.pick === 'open') void this.open(slug)
      else if (b.dataset.pick === 'move') this.moveMenu(from, slug)
      else this.confirmDelete(p)
    })
  }

  private moveMenu(from: HTMLElement, slug: string): void {
    const st = this.state
    const p = st?.projects.find((x) => x.slug === slug)
    if (!st || !p) return
    this.popup(from, `<div class="t">Move ${esc(p.name)} to</div>${st.layout.shelves.map((s) => `<button role="menuitem" data-pick="${esc(s.id)}" ${s.id === p.shelf ? 'disabled' : ''}><span class="ck">${s.id === p.shelf ? icon('check', 16) : ''}</span>${esc(s.name)}</button>`).join('')}`, (b) => {
      void this.moveTo(slug, b.dataset.pick!)
    })
  }

  private shelfMenu(from: HTMLElement, id: string): void {
    const st = this.state
    const sh = st?.layout.shelves.find((s) => s.id === id)
    if (!st || !sh) return
    const isDef = st.layout.default === id
    this.popup(from, `<div class="t">${esc(sh.name)}</div>
      <button role="menuitem" data-pick="rename">${icon('pencil', 16)}Rename</button>
      <button role="menuitem" data-pick="def" ${isDef ? 'disabled' : ''}><span class="ck">${isDef ? icon('check', 16) : ''}</span>Make default shelf</button><hr>
      <button role="menuitem" data-pick="del" class="danger" ${isDef ? 'disabled title="The default shelf cannot be deleted"' : ''}>${icon('trash', 16)}Delete shelf</button>`, (b) => {
      if (b.dataset.pick === 'rename') { this.renaming = id; this.renderShelves() }
      else if (b.dataset.pick === 'def') void this.apply({ op: 'setDefault', id }, { done: () => `New projects now start on ${sh.name}` })
      else {
        const n = st.projects.filter((p) => p.shelf === id).length
        const def = st.layout.shelves.find((s) => s.id === st.layout.default)?.name ?? 'the default shelf'
        void this.apply({ op: 'deleteShelf', id }, { done: () => `Shelf "${sh.name}" deleted. ${n ? `${n} project${n > 1 ? 's' : ''} moved to ${def}.` : 'It was empty.'}` })
      }
    })
  }

  // ---- dialogs ----
  private openOverlay(html: string, label: string): HTMLElement {
    this.closeOverlay()
    this.returnFocus = document.activeElement as HTMLElement | null
    const s = document.createElement('div')
    s.className = 'hm-scrim'
    s.innerHTML = `<div class="hm-modal" role="dialog" aria-modal="true" aria-label="${esc(label)}">${html}</div>`
    s.addEventListener('mousedown', (e) => { if (e.target === s) this.closeOverlay() })
    document.body.append(s)
    this.overlay = s
    ;(s.querySelector<HTMLElement>('[data-first]') ?? s.querySelector<HTMLElement>(FOCUSABLE))?.focus()
    return s
  }

  private closeOverlay(): void {
    if (!this.overlay) return
    this.overlay.remove()
    this.overlay = null
    if (this.returnFocus?.isConnected) this.returnFocus.focus()
  }

  private trap(e: KeyboardEvent): void {
    const f = [...(this.overlay?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((x) => x.offsetParent !== null)
    if (!f.length) return
    const [a, b] = [f[0], f[f.length - 1]]
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus() }
    else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus() }
  }

  private confirmDelete(p: ProjectInfo): void {
    const s = this.openOverlay(`<h2>Move ${esc(p.name)} to the Recycle Bin?</h2>
      <p class="pmut">The folder <span class="mono">${esc(this.state!.root)}\\${esc(p.slug)}</span> and everything in it goes to the Recycle Bin. You can restore it from there.</p>
      <p class="hm-err" role="alert"></p>
      <div class="hm-acts"><span class="pgrow"></span><button class="pbtn" type="button" data-first data-close>Keep project</button><button class="pbtn danger" type="button" id="del-ok">${icon('trash', 16)}Move to the Recycle Bin</button></div>`, 'Delete project')
    s.querySelector('[data-close]')!.addEventListener('click', () => this.closeOverlay())
    s.querySelector<HTMLButtonElement>('#del-ok')!.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement
      btn.disabled = true
      const r = await this.api.projectDelete(p.slug)
      if (r.kind === 'error') { s.querySelector('.hm-err')!.textContent = r.message; btn.disabled = false; return }
      this.state = r.state
      this.closeOverlay()
      this.render()
      this.focusFirst()
      this.say(`${p.name} is in the Recycle Bin`)
    })
  }

  newProject(): void {
    const st = this.state
    if (!st) return
    const shelves = st.layout.shelves
    const taken = new Set(st.projects.map((p) => p.slug))
    const s = this.openOverlay(`<div class="hm-acts"><h2>New project</h2><span class="pgrow"></span><button class="pib" type="button" data-close aria-label="Close">${icon('x', 16)}</button></div>
      <label class="hm-f">Name<input class="pin" id="np-n" data-first placeholder="My cool app" autocomplete="off" spellcheck="false" aria-describedby="np-e" maxlength="80"></label>
      <div class="hm-where">${icon('folder', 18)}<div><div class="pmut3" style="font-size:var(--t-xs)">It will live in</div><div class="path" id="np-p">${esc(st.root)}\\</div></div></div>
      <div class="hm-f" id="np-tl">Start from<div class="hm-opts" role="radiogroup" aria-labelledby="np-tl">
        <label class="hm-opt"><input type="radio" name="tpl" value="blank" checked><span><b>Blank folder</b><span>An empty folder with a short CLAUDE.md and git ready.</span></span></label>
        <label class="hm-opt"><input type="radio" name="tpl" value="git"><span><b>From a git address</b><span>Clones a repository into the folder.</span></span></label>
        <label class="hm-opt"><input type="radio" name="tpl" value="folder"><span><b>From a folder I have</b><span>Moves it into the projects folder after you confirm. It is never copied.</span></span></label></div></div>
      <div class="hm-f" id="np-src" hidden><span id="np-sl">Address</span><div class="hm-acts"><input class="pin" id="np-x" aria-labelledby="np-sl" autocomplete="off" spellcheck="false"><button class="pbtn" type="button" id="np-pick" hidden>Choose folder…</button></div></div>
      <label class="hm-f">Shelf<select class="pin" id="np-s">${shelves.map((x: Shelf) => `<option value="${esc(x.id)}" ${x.id === st.layout.default ? 'selected' : ''}>${esc(x.name)}${x.id === st.layout.default ? ' (default)' : ''}</option>`).join('')}</select></label>
      <p class="hm-err" id="np-e" role="alert"></p>
      <div class="hm-acts"><span class="pgrow"></span><button class="pbtn" type="button" data-close>Cancel</button><button class="pbtn pri" type="button" id="np-ok" disabled>Create and open</button></div>`, 'New project')
    const $ = <T extends HTMLElement>(sel: string) => s.querySelector<T>(sel)!
    const name = $<HTMLInputElement>('#np-n')
    const ok = $<HTMLButtonElement>('#np-ok')
    const err = $('#np-e')
    const src = $<HTMLInputElement>('#np-x')
    const kind = (): CreateKind => s.querySelector<HTMLInputElement>('input[name=tpl]:checked')!.value as CreateKind
    const check = () => {
      const sl = slugify(name.value)
      $('#np-p').textContent = `${st.root}\\${sl}`
      const bad = !name.value.trim() ? '' : !sl ? 'Use at least one letter or number.' : taken.has(sl) ? `A folder named ${sl} already exists. Pick another name.` : sl === 'home' ? '"home" is reserved.' : ''
      err.textContent = bad
      ok.disabled = !sl || !!bad || (kind() !== 'blank' && !src.value.trim())
    }
    name.addEventListener('input', check)
    src.addEventListener('input', check)
    s.querySelectorAll('input[name=tpl]').forEach((r) => r.addEventListener('change', () => {
      const k = kind()
      $('#np-src').hidden = k === 'blank'
      $('#np-pick').hidden = k !== 'folder'
      $('#np-sl').textContent = k === 'git' ? 'Address' : 'Folder'
      src.readOnly = k === 'folder'
      src.placeholder = k === 'git' ? 'https://github.com/you/repo.git' : 'No folder chosen yet'
      src.value = ''
      check()
      if (k === 'git') src.focus()
    }))
    $('#np-pick').addEventListener('click', async () => {
      const p = await this.api.pickDirectory()
      if (p) { src.value = p; check() }
    })
    s.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => this.closeOverlay()))
    const go = async () => {
      if (ok.disabled) return
      ok.disabled = true
      err.textContent = ''
      const r = await this.api.projectCreate({ name: name.value, kind: kind(), source: src.value, shelf: $<HTMLSelectElement>('#np-s').value })
      if (r.kind === 'error') { err.textContent = r.message; ok.disabled = false; return }
      if (r.kind === 'cancelled') { err.textContent = 'Nothing was moved.'; ok.disabled = false; return }
      this.closeOverlay()
      await this.refresh()
      this.say(r.notes.length ? `Created ${r.slug}. ${r.notes.join(' ')}` : `Created ${st.root}\\${r.slug}`)
      void this.open(r.slug)
    }
    ok.addEventListener('click', () => void go())
    s.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target as HTMLElement).matches('input[type=text],#np-n,#np-x')) { e.preventDefault(); void go() } })
  }
}
