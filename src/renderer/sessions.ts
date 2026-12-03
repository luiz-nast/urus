import type { UrusApi } from '../shared/api'
import type { Item } from '../shared/chat'
import { SIGN_IN_HINT } from '../shared/chat'
import { EFFORTS, MODELS, loginChip, type ClaudeSettingsDto, type PermMode, type SessionRow, type SessionSnap } from '../shared/claude'
import { esc, renderMarkdown } from '../shared/markdown'
import { icon } from './icons'
import { ago } from './projects'
import { BoardUI, usd, type Sub } from './board'
import type { AskDecision } from '../shared/claude'

const MODE_LABEL: Record<PermMode, string> = { plan: 'Plan first (nothing changes until you approve)', default: 'Ask before each action', acceptEdits: 'Accept file edits, ask for the rest' }
const secs = (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`)
const isTyping = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.('input,textarea,select,[contenteditable],.cm-editor,.term')

export class SessionsView {
  private rows: SessionRow[] = []
  private cur: string | null = null
  private snap: SessionSnap | null = null
  private sub: Sub = 'chat'
  private showArchived = false
  private renaming: string | null = null
  private drafts = new Map<string, string>()
  private openTools = new Set<string>()
  private els = new Map<string, { el: HTMLElement; sig: string }>()
  private seenAsks = new Set<string>()
  private seenResults = new Set<string>()
  private stick = true
  private chord = false
  private loaded = false
  private settings: ClaudeSettingsDto | null = null
  private board!: BoardUI
  private selToken = 0
  private q: <T extends HTMLElement>(s: string) => T

  constructor(private root: HTMLElement, private api: UrusApi, private slug: string) {
    root.innerHTML = `<div class="ss">
      <div class="sr-only" id="ss-live" aria-live="polite" aria-atomic="true"></div>
      <div class="subbar"><div class="utabs" role="tablist" aria-label="Sessions views">
        <button role="tab" id="st-chat" aria-selected="true">${icon('chat', 16)}Chat</button>
        <button role="tab" id="st-agents" aria-selected="false">${icon('spark', 16)}Agents</button>
        <button role="tab" id="st-kanban" aria-selected="false">${icon('board', 16)}Kanban<span class="bd need" id="ss-kn" hidden></span></button></div>
        <div class="pulse" id="ss-pulse"></div></div>
      <div class="trust" id="ss-trust" role="status" hidden></div>
      <div class="studio" id="ss-studio" aria-label="At their desks"></div>
      <div class="chat" id="ss-chat">
        <aside class="slist" aria-label="Chats">
          <div class="hd"><span>Chats</span><button class="ib" id="ss-new" aria-label="New chat" title="New chat">${icon('plus', 16)}</button></div>
          <div id="ss-list"></div>
          <div class="sfoot"><button class="btn sm ghost" id="ss-arch" aria-pressed="false"></button></div>
        </aside>
        <div class="cmain">
          <div class="cbar" id="ss-bar"></div>
          <div class="feed" id="ss-feed" tabindex="-1" aria-label="Conversation"><div class="fin" id="ss-fin"></div></div>
          <div class="compose"><div class="cin"><textarea id="ss-in" rows="1" aria-label="Message to Claude" placeholder="Talk to Claude. Plan first, then it asks before it changes anything."></textarea><span id="ss-act"></span></div>
            <div class="chints"><span><kbd>i</kbd> to type</span><span><kbd>Shift+Enter</kbd> new line</span><span><kbd>Esc</kbd> leave the box</span><span><kbd>y</kbd> <kbd>a</kbd> <kbd>n</kbd> answer a request</span><span id="ss-who"></span></div></div>
        </div>
      </div>
      <div class="apane" id="ss-agents" hidden></div>
      <div class="wall" id="ss-kanban" hidden></div>
      <div id="ss-drawer"></div>
      <div class="ss-toast" id="ss-toast" role="status" hidden></div></div>`
    this.q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
    this.board = new BoardUI(root, api, slug, {
      say: (m) => this.say(m),
      goto: (s) => this.setSub(s),
      answer: (id, d, note) => this.answerAsk(id, d, note),
      brain: () => this.brain(),
      changed: () => this.boardChanged(),
      focusChat: () => this.q('#ss-in').focus(),
    })
    this.q('#ss-new').onclick = () => void this.newChat()
    this.q('#ss-arch').onclick = () => { this.showArchived = !this.showArchived; this.renderList() }
    for (const s of ['chat', 'agents', 'kanban'] as const) this.q(`#st-${s}`).onclick = () => this.setSub(s)
    const feed = this.q('#ss-feed')
    feed.addEventListener('scroll', () => { this.stick = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 60 })
    feed.addEventListener('toggle', (e) => {
      const d = e.target as HTMLDetailsElement
      if (d.dataset.id) { if (d.open) this.openTools.add(d.dataset.id); else this.openTools.delete(d.dataset.id) }
    }, true)
    feed.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ans]')
      if (b) void this.answer(b.dataset.ask!, b.dataset.ans as 'allow' | 'always' | 'deny')
    })
    const inp = this.q<HTMLTextAreaElement>('#ss-in')
    inp.addEventListener('input', () => { this.grow(); if (this.cur) this.drafts.set(this.cur, inp.value) })
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void this.send() }
      else if (e.key === 'Escape') { e.preventDefault(); inp.blur(); this.q('#ss-feed').focus() }
    })
    document.addEventListener('keydown', (e) => this.keys(e)) // on the document: after a click on the page background focus is on <body>
    api.onClaudeUpdate((s) => this.onUpdate(s))
    api.onClaudeSessions((r) => { this.rows = r; if (!this.renaming) this.renderList(); this.board.renderAll(); this.renderPulse() })
  }

  // ---- loading ----
  async activate(): Promise<void> {
    this.settings = await this.api.claudeSettingsGet().catch(() => null)
    this.renderTrust()
    const r = await this.api.claudeList(this.slug)
    if (r.kind === 'ok') this.rows = r.value
    if (!this.loaded) {
      this.loaded = true
      const first = this.rows.find((x) => !x.archived)
      if (first) await this.select(first.id); else await this.newChat()
    } else if (this.cur) { const o = await this.api.claudeOpen(this.slug, this.cur); if (o.kind === 'ok') this.snap = o.value } // fresh cap and mode after Settings
    await this.board.load()
    this.renderList()
    this.renderAll()
  }

  private async select(id: string): Promise<void> {
    const inp = this.q<HTMLTextAreaElement>('#ss-in')
    const token = ++this.selToken
    const r = await this.api.claudeOpen(this.slug, id)
    if (token !== this.selToken) return // a newer selection won; its result is the one to show
    if (r.kind !== 'ok') { this.say(r.message); return }
    // The draft is saved only now, after the await: what was typed while the chat loaded belongs to the chat that was showing
    // (or, before the first chat exists, is carried into it). Saving before the await lost those keystrokes.
    if (this.cur) this.drafts.set(this.cur, inp.value)
    else if (inp.value && !this.drafts.has(id)) this.drafts.set(id, inp.value)
    this.cur = id
    this.snap = r.value
    this.els.clear()
    this.q('#ss-fin').replaceChildren()
    this.seenAsks = new Set(r.value.state.items.filter((i) => i.k === 'ask').map((i) => i.id))
    this.seenResults = new Set(r.value.state.items.filter((i) => i.k === 'result').map((i) => i.id))
    this.stick = true
    inp.value = this.drafts.get(id) ?? ''
    this.grow()
    this.renderList()
    this.renderAll()
  }

  private async newChat(): Promise<void> {
    const r = await this.api.claudeNew(this.slug)
    if (r.kind !== 'ok') { this.say(r.message); return }
    const l = await this.api.claudeList(this.slug)
    if (l.kind === 'ok') this.rows = l.value
    await this.select(r.value)
    this.q<HTMLTextAreaElement>('#ss-in').focus()
  }

  private onUpdate(s: SessionSnap): void {
    const row = this.rows.find((r) => r.id === s.id)
    const was = row?.badge
    if (row) { row.badge = s.badge; row.title = s.title; if (!this.renaming) this.renderList() }
    if (row && was !== row.badge) { this.board.renderAll(); this.renderPulse() }
    if (s.id !== this.cur) return
    for (const it of s.state.items) {
      if (it.k === 'ask' && it.status === 'pending' && !this.seenAsks.has(it.id)) {
        this.seenAsks.add(it.id)
        this.say(`Claude is asking permission: ${it.title}. Press y to allow once, a to always allow in this project, n to deny.`)
        const inp = this.q<HTMLTextAreaElement>('#ss-in')
        if (inp.value === '' && document.activeElement === inp) inp.blur() // so the y, a and n keys reach the request
      } else if (it.k === 'result' && !this.seenResults.has(it.id)) {
        this.seenResults.add(it.id)
        this.say(it.ok ? `Claude finished. Cost ${usd(it.cost)}.` : it.text)
      } else if (it.k === 'notice' && it.level === 'error' && !this.seenResults.has(it.id)) {
        this.seenResults.add(it.id)
        this.say(it.text)
      }
    }
    this.snap = s
    this.renderAll()
    this.board.renderStudio()
  }

  // ---- actions ----
  private async send(): Promise<void> {
    const inp = this.q<HTMLTextAreaElement>('#ss-in')
    if (!this.cur || !this.snap) return
    if (this.snap.state.running) { this.say('Claude is still replying. Press Stop to interrupt it.'); return }
    const text = inp.value.trim()
    if (!text) return
    inp.value = ''
    this.drafts.delete(this.cur)
    this.grow()
    this.stick = true
    const r = await this.api.claudeSend(this.slug, this.cur, text)
    if (r.kind !== 'ok') { inp.value = text; this.grow(); this.say(r.message) }
  }

  private async answer(askId: string, d: 'allow' | 'always' | 'deny'): Promise<boolean> {
    const note = d === 'deny' ? this.root.querySelector<HTMLInputElement>(`[data-note="${askId}"]`)?.value : undefined
    return this.answerAsk(askId, d, note)
  }

  private async answerAsk(askId: string, d: AskDecision, note?: string): Promise<boolean> {
    const r = await this.api.claudeAnswer(this.slug, askId, d, note)
    if (r.kind !== 'ok' || !r.value) { this.say('That request is no longer waiting.'); return false }
    return true
  }

  private setSub(s: Sub): void {
    this.sub = s
    for (const k of ['chat', 'agents', 'kanban'] as const) this.q(`#st-${k}`).setAttribute('aria-selected', String(k === s))
    this.q('#ss-chat').hidden = s !== 'chat'
    this.q('#ss-agents').hidden = s !== 'agents'
    this.q('#ss-kanban').hidden = s !== 'kanban'
    this.board.renderAll()
  }

  // what the brain (the chat) is doing, for the presence strip and the Agents floor
  private brain(): { state: 'working' | 'need' | 'idle'; now: string } {
    if (this.board.snap?.asks.some((a) => !a.cardId) || this.rows.some((r) => r.badge === 'need')) return { state: 'need', now: '' }
    if (!this.rows.some((r) => r.badge === 'work')) return { state: 'idle', now: '' }
    const items = this.snap?.state.items ?? []
    const tool = [...items].reverse().find((i) => i.k === 'tool' && i.status === 'running')
    return { state: 'working', now: tool?.k === 'tool' ? tool.summary : 'Thinking' }
  }

  // The board changed: the header counters, the Kanban badge and the plan and agent objects at the end of the chat follow it.
  private boardChanged(): void {
    this.renderPulse()
    this.renderFeed()
    const need = this.board.needs
    const kn = this.q('#ss-kn')
    kn.hidden = need === 0
    kn.textContent = String(need)
    const inp = this.q<HTMLTextAreaElement>('#ss-in')
    const fresh = this.board.snap?.asks.find((a) => a.cardId && !this.seenAsks.has(a.id))
    if (fresh) { this.seenAsks.add(fresh.id); if (inp.value === '' && document.activeElement === inp) inp.blur() } // so y, a and n reach the request
  }

  private keys(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey || this.root.offsetParent === null) return // not while another tab is showing
    if (e.key === 'Escape' && this.board.closeDrawer()) { e.preventDefault(); return }
    if (isTyping(e.target) || document.querySelector('.hm-scrim,.scrim')) return
    const k = e.key
    // A draft in the box means these keys are somebody typing after focus slipped to the page: never treat them as commands.
    if (this.q<HTMLTextAreaElement>('#ss-in').value.trim() !== '') { this.chord = false; return }
    if (this.chord) {
      this.chord = false
      const to = ({ c: 'chat', a: 'agents', k: 'kanban' } as Record<string, Sub>)[k]
      if (to) { e.preventDefault(); this.setSub(to) }
      return
    }
    if (k === 'g') { this.chord = true; setTimeout(() => (this.chord = false), 900); return }
    if (k === 'N') { e.preventDefault(); this.board.gonext(); return }
    if (k === 'p' && this.board.approvePlan()) { e.preventDefault(); return }
    const ask = this.snap?.state.items.find((i) => i.k === 'ask' && i.status === 'pending')
    const wask = ask ? undefined : this.board.snap?.asks.find((a) => a.cardId)
    const pending = ask?.id ?? wask?.id
    if (pending && (k === 'y' || k === 'a' || k === 'n')) { e.preventDefault(); void this.answer(pending, k === 'y' ? 'allow' : k === 'a' ? 'always' : 'deny'); return }
    if (k === 'i' && this.sub === 'chat') { e.preventDefault(); this.q('#ss-in').focus() }
  }

  private renderTrust(): void {
    const el = this.q('#ss-trust')
    el.hidden = this.settings?.trusted !== false
    if (el.hidden) return
    el.innerHTML = `<span>This project came from outside Urus. Its .claude settings (hooks, MCP servers, permissions) stay off until you trust it.</span><button class="btn sm" id="ss-trust-go">Trust this project</button>`
    this.q('#ss-trust-go').onclick = async () => {
      const r = await this.api.projectTrust(this.slug)
      if (r.kind !== 'ok') { this.say(r.message); return }
      if (this.settings) this.settings.trusted = true
      this.renderTrust()
      this.say('Project trusted. New chats and cards load its .claude settings.')
    }
  }
  private say(msg: string): void { this.q('#ss-live').textContent = msg }
  private grow(): void { const t = this.q<HTMLTextAreaElement>('#ss-in'); t.style.height = 'auto'; t.style.height = Math.min(140, t.scrollHeight) + 'px' }

  // ---- rendering ----
  private renderAll(): void { this.renderPulse(); this.renderBar(); this.renderFeed(); this.renderComposer() }

  private renderList(): void {
    const list = this.q('#ss-list')
    const shown = this.rows.filter((r) => this.showArchived === r.archived)
    const arch = this.rows.filter((r) => r.archived).length
    const btn = this.q('#ss-arch')
    btn.textContent = this.showArchived ? 'Back to chats' : `Archived (${arch})`
    btn.hidden = !this.showArchived && arch === 0
    list.replaceChildren(...shown.map((r) => {
      const w = document.createElement('div')
      w.className = 'sw'
      if (this.renaming === r.id) {
        w.innerHTML = '<input class="sren" aria-label="Chat title" maxlength="80">'
        const i = w.querySelector('input')!
        i.value = r.title
        const done = (save: boolean) => { if (this.renaming !== r.id) return; this.renaming = null; if (save && i.value.trim() && i.value.trim() !== r.title) void this.api.claudeRename(this.slug, r.id, i.value); this.renderList() }
        i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') done(true); else if (e.key === 'Escape') { done(false); this.q(`[data-sid="${r.id}"]`)?.focus() } }
        i.onblur = () => done(true)
        queueMicrotask(() => { i.focus(); i.select() })
        return w
      }
      const label = r.badge === 'work' ? 'Working' : r.badge === 'need' ? 'Needs you' : 'Idle'
      w.innerHTML = `<button class="si" data-sid="${r.id}" aria-current="${r.id === this.cur}"><span class="t">${esc(r.title)}</span><span class="m"><span class="bd ${r.badge}">${r.badge === 'work' ? '<i class="eq"><b></b><b></b><b></b></i>' : r.badge === 'need' ? icon('alert', 14) : ''}${label}</span><span class="mut3">${ago(r.modified)}</span></span></button>
        <span class="sacts"><button class="ib" data-ren="${r.id}" aria-label="Rename ${esc(r.title)}" title="Rename">${icon('pencil', 14)}</button><button class="ib" data-arch="${r.id}" aria-label="${r.archived ? 'Restore' : 'Archive'} ${esc(r.title)}" title="${r.archived ? 'Restore' : 'Archive'}">${icon(r.archived ? 'plus' : 'archive', 14)}</button></span>`
      w.querySelector<HTMLElement>('.si')!.onclick = () => void this.select(r.id)
      w.querySelector<HTMLElement>('[data-ren]')!.onclick = () => { this.renaming = r.id; this.renderList() }
      w.querySelector<HTMLElement>('[data-arch]')!.onclick = () => void this.api.claudeArchive(this.slug, r.id, !r.archived)
      return w
    }))
    if (shown.length === 0) list.innerHTML = `<p class="mut3" style="padding:6px 10px;margin:0">${this.showArchived ? 'Nothing archived.' : 'No chats yet.'}</p>`
  }

  private renderPulse(): void {
    const s = this.snap
    const working = this.rows.filter((r) => r.badge === 'work').length + this.board.working
    const need = this.board.snap ? this.board.needs : this.rows.reduce((n, r) => n + (r.badge === 'need' ? 1 : 0), 0)
    const review = this.board.review
    const key = s?.state.keySource ?? ''
    const chip = loginChip(key, this.settings?.mode ?? 'login')
    const bad = !!s?.state.items.some((i) => i.k === 'notice' && i.level === 'error' && i.text.includes(SIGN_IN_HINT))
    const cost = s?.state.cost ?? 0
    const cap = s?.cap ?? 5
    const acct = s?.state.account ? `, ${esc(s.state.account)}` : ''
    this.q('#ss-pulse').innerHTML = [
      working ? `<span class="spl">${icon('spark', 14)}<i class="eq"><b></b><b></b><b></b></i>${working} working</span>` : '<span class="spl">No sessions running</span>',
      need ? `<button class="spl need" id="ss-need">${icon('alert', 14)}${need} need${need > 1 ? '' : 's'} you</button>` : '',
      review ? `<button class="spl" id="ss-rev">${icon('check', 14)}${review} to review</button>` : '',
      s?.state.rate ? `<span class="spl warn">${esc(s.state.rate)}</span>` : '',
      `<span class="spl" title="Spent in this chat and its budget">${icon('spark', 14)}<b>${usd(cost)}</b> of ${usd(cap)}<span class="meter" role="meter" aria-valuemin="0" aria-valuemax="${cap}" aria-valuenow="${cost.toFixed(4)}" aria-label="Budget used"><i style="transform:scaleX(${Math.min(1, cost / cap)})"></i></span></span>`,
      `<span class="login${bad ? ' bad' : ''}" title="Urus never reads or stores your login. Claude Code handles it. Change it in Settings.">${icon('shield', 14)}${esc(chip)}${acct}</span>`,
    ].join('')
    const n = this.root.querySelector<HTMLElement>('#ss-need')
    if (n) n.onclick = () => this.board.gonext()
    const rv = this.root.querySelector<HTMLElement>('#ss-rev')
    if (rv) rv.onclick = () => this.setSub('kanban')
    this.q('#ss-who').textContent = `Replies run on: ${chip}`
  }

  private renderBar(): void {
    const s = this.snap
    const bar = this.q('#ss-bar')
    if (!s) { bar.replaceChildren(); return }
    if (bar.contains(document.activeElement) && bar.dataset.sid === s.id && bar.dataset.started === String(s.started)) return // do not rebuild a select the owner has open
    bar.dataset.sid = s.id
    bar.dataset.started = String(s.started)
    const opts = (vals: readonly string[], cur: string) => vals.map((v) => `<option value="${v}"${v === cur ? ' selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')
    bar.innerHTML = `<label>Model <select id="ss-model">${opts(MODELS, s.model)}</select></label>
      <label>Effort <select id="ss-effort"${s.started ? ' disabled title="Effort is fixed once the chat has started"' : ''}>${opts(EFFORTS, s.effort)}</select></label>
      <label>Permissions <select id="ss-mode">${(Object.keys(MODE_LABEL) as PermMode[]).map((m) => `<option value="${m}"${m === s.mode ? ' selected' : ''}>${MODE_LABEL[m]}</option>`).join('')}</select></label>`
    const setModel = () => void this.api.claudeSetModel(this.slug, s.id, this.q<HTMLSelectElement>('#ss-model').value as never, this.q<HTMLSelectElement>('#ss-effort').value as never)
    this.q('#ss-model').onchange = setModel
    this.q('#ss-effort').onchange = setModel
    this.q('#ss-mode').onchange = () => void this.api.claudeSetMode(this.slug, s.id, this.q<HTMLSelectElement>('#ss-mode').value as PermMode)
  }

  private renderComposer(): void {
    const run = this.snap?.state.running ?? false
    const act = this.q('#ss-act')
    const want = run ? 'stop' : 'send'
    if (act.dataset.k !== want) {
      act.dataset.k = want
      const had = act.contains(document.activeElement) // the swapped button held focus: hand it to the box, not to the page
      act.innerHTML = run
        ? `<button class="btn pri" id="ss-stop">${icon('stop', 16)}Stop</button>`
        : `<button class="btn pri" id="ss-send">${icon('send', 16)}Send<kbd>Enter</kbd></button>`
      const b = act.querySelector<HTMLElement>('button')!
      b.onclick = () => { if (run) void this.stop(); else void this.send() }
      if (had) this.q<HTMLTextAreaElement>('#ss-in').focus()
    }
  }

  private async stop(): Promise<void> { if (this.cur) await this.api.claudeStop(this.slug, this.cur) }

  private renderFeed(): void {
    const s = this.snap
    const fin = this.q('#ss-fin')
    if (!s) return
    const items = s.state.items
    if (items.length === 0 && !this.loaded) return
    const order: HTMLElement[] = []
    items.forEach((it, i) => {
      const html = this.itemHtml(it, items[i - 1], s)
      const sig = html
      let e = this.els.get(it.id)
      if (!e) { e = { el: document.createElement('div'), sig: '' }; e.el.dataset.iid = it.id; this.els.set(it.id, e) }
      if (e.sig !== sig) { e.el.innerHTML = html; e.sig = sig }
      order.push(e.el)
    })
    const tail = this.board.chatTail()
    for (const t of tail) {
      let e = this.els.get(t.id)
      if (!e) { e = { el: document.createElement('div'), sig: '' }; e.el.dataset.iid = t.id; this.els.set(t.id, e) }
      if (e.sig !== t.html) { e.el.innerHTML = t.html; e.sig = t.html }
      order.push(e.el)
    }
    if (items.length === 0 && tail.length === 0) {
      const ok = this.settings?.mode === 'key' ? '' : ' It uses your own Claude Code login.'
      const hint = document.createElement('div')
      hint.className = 'calm'
      hint.innerHTML = `<span class="ic">${icon('chat', 24)}</span><h2>Start a chat</h2><p>Claude works inside this project's folder and begins in Plan mode, so nothing changes until you approve.${ok} </p><p class="mut3">Not signed in? ${esc(SIGN_IN_HINT.replace(/`/g, ''))}</p>`
      order.push(hint)
    }
    const same = fin.children.length === order.length && order.every((el, i) => fin.children[i] === el)
    if (!same) fin.replaceChildren(...order)
    if (this.stick) { const f = this.q('#ss-feed'); f.scrollTop = f.scrollHeight }
  }

  private itemHtml(it: Item, prev: Item | undefined, s: SessionSnap): string {
    const model = s.state.model.includes('opus') || s.model === 'opus' ? 'opus' : s.state.model.includes('haiku') || s.model === 'haiku' ? 'haiku' : 'sonnet'
    switch (it.k) {
      case 'user': return `<div class="msg me"><div class="tx">${esc(it.text)}</div></div>`
      case 'text': {
        const first = !prev || prev.k === 'user' || prev.k === 'result'
        const caret = '<span class="caret" aria-hidden="true"></span>'
        const md = renderMarkdown(it.text)
        const body = `<div class="tx">${!it.streaming ? md : md.endsWith('</p>') ? md.slice(0, -4) + caret + '</p>' : md + caret}</div>`
        return first
          ? `<div class="msg"><span class="av lg" style="--c:var(--rose)" aria-hidden="true">C</span><div class="body-col"><div class="who">Claude <span class="model ${model}">${model[0].toUpperCase() + model.slice(1)}</span></div>${body}</div></div>`
          : `<div class="msg cont"><div class="body-col">${body}</div></div>`
      }
      case 'tool': {
        const out = [it.detail && it.detail !== it.summary.replace(/^\w+ /, '') ? `<li>${esc(it.detail)}</li>` : '', it.out ? `<li>${esc(it.out)}</li>` : ''].join('')
        const state = it.status === 'running' ? '<span class="mut3">running</span>' : ''
        return `<details class="tools ${it.status}" data-id="${esc(it.id)}"${this.openTools.has(it.id) ? ' open' : ''}><summary>${icon('chev', 14, 'c')}<span class="sm">${esc(it.summary)}</span>${state}</summary>${out ? `<ul>${out}</ul>` : ''}</details>`
      }
      case 'ask': {
        const plan = it.tool === 'ExitPlanMode'
        const code = plan ? `<div class="ob tx">${renderMarkdown(it.detail)}</div>` : it.detail ? `<code class="scmd">${esc(it.detail)}</code>` : ''
        if (it.status !== 'pending') {
          const t = { allowed: 'Allowed once', always: 'Always allowed in this project', denied: 'Denied' }[it.status]
          return `<div class="obj done" role="group" aria-label="Permission request, answered"><div class="oh">${icon(it.status === 'denied' ? 'x' : 'check', 16)}<span class="ot">${esc(it.title)}</span><span class="mut3">${t}</span></div>${code}</div>`
        }
        return `<div class="obj need" role="group" aria-label="Permission request"><div class="oh">${icon('alert', 18)}<span class="av sm" style="--c:var(--apricot)" aria-hidden="true">C</span><span class="ot">${esc(plan ? 'Claude proposes a plan' : it.title)}</span></div>${code}
          <div class="oa"><button class="btn sm pri" data-ask="${esc(it.id)}" data-ans="allow">${plan ? 'Approve plan' : 'Allow once'}<kbd>y</kbd></button><button class="btn sm" data-ask="${esc(it.id)}" data-ans="always">Always for this project<kbd>a</kbd></button><button class="btn sm ghost danger" data-ask="${esc(it.id)}" data-ans="deny">Deny<kbd>n</kbd></button><input data-note="${esc(it.id)}" aria-label="Tell Claude why (optional)" placeholder="Tell Claude why (optional)" maxlength="200"></div></div>`
      }
      case 'result': return it.ok
        ? `<div class="rfoot"><span>${usd(it.cost)} so far</span><span>${it.turns} turn${it.turns === 1 ? '' : 's'}</span><span>${secs(it.ms)}</span></div>`
        : `<div class="rfoot bad"><span>${esc(it.text)}</span><span>${usd(it.cost)} so far</span></div>`
      case 'notice': return `<div class="notice${it.level === 'error' ? ' err' : ''}">${esc(it.text)}</div>`
    }
  }
}
