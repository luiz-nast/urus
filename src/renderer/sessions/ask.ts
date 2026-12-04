// Ask: a free, read-only chat with the scout. Chats on the left (store.askRows), the thread in the middle (thread.ts),
// what the scout looked at on the right. "Make this a task" turns the chat into a brief and opens the intake sheet in Plan.
import type { Item } from '../../shared/chat'
import { briefFromChat } from '../../shared/sessions'
import type { Ctx, ScreenHandle } from './ctx'
import type { Why } from './store'
import { age, esc, face, ic, kbd, plural, renderKeep, rove, typing } from './parts'
import { mountThread } from './thread'

const STARTERS = ['Where is login handled?', 'How is this project organised?', 'Which tests are slow or flaky?', 'Show me where the settings are read']
const ABS = /^([A-Za-z]:[\\/]|\/)/
let lastChat = '' // the chat that was open when the tab was left

/** What the scout read, changed or searched in a chat, from its tool lines. */
function lookedAt(items: Item[]): { files: { path: string; reads: number; changed: boolean }[]; searches: number } {
  const files = new Map<string, { path: string; reads: number; changed: boolean }>()
  let searches = 0
  for (const i of items) {
    if (i.k !== 'tool') continue
    const m = /^(Read|Edited|Wrote) (.+)$/.exec(i.summary)
    if (m) {
      const f = files.get(m[2]) ?? { path: m[2], reads: 0, changed: false }
      if (m[1] === 'Read') f.reads++; else f.changed = true
      files.set(m[2], f)
    } else if (/^Searched (files|for) /.test(i.summary)) searches++
  }
  return { files: [...files.values()], searches }
}

export function mountAsk(ctx: Ctx): ScreenHandle {
  const { store } = ctx
  let sid: string | null = null
  let busy = false
  let ticks = 0
  ctx.el.innerHTML = `<div class="ak">
    <nav class="ak-list sx-card" aria-label="Your chats">
      <div class="ak-lh"><h2>Chats</h2><button type="button" class="k-btn sm" data-ak="new">${ic('plus', 14)}New chat</button></div>
      <div class="ak-rows"></div>
    </nav>
    <section class="ak-main sx-card" aria-label="Ask">
      <div class="ak-head"><span class="ak-face"></span><h2>Ask about the code</h2><span class="dim">Read-only. Nothing is changed here.</span>
        <button type="button" class="k-btn sm ghost" data-ak="task" aria-describedby="ak-task-why">${ic('spark', 14)}Make this a task${kbd('t')}</button><span class="sr-only" id="ak-task-why"></span></div>
      <div class="ak-th"></div>
      <div class="ak-none" hidden></div>
    </section>
    <aside class="ak-look sx-card" aria-label="Looked at"></aside>
  </div>`
  const q = <T extends HTMLElement>(s: string): T => ctx.el.querySelector<T>(s)!
  const thread = mountThread(q('.ak-th'), ctx, {
    who: 'scout', composer: true, placeholder: 'Ask about the code',
    empty: `<div class="ak-start"><h3>Ask about this project</h3><p>Scout reads the code and answers. It cannot change anything here.</p><div class="ak-sts">${STARTERS.map((t, i) => `<button type="button" class="k-btn" data-starter="${esc(t)}">${esc(t)}${kbd(String(i + 1))}</button>`).join('')}</div></div>`,
  })

  const rows = () => store.askRows().sort((a, b) => b.modified - a.modified)
  const valid = (id: string | null): id is string => !!id && (store.askRows().some((r) => r.id === id) || store.threads.has(id))
  const items = (): Item[] => (sid ? store.threads.get(sid)?.state.items ?? [] : [])

  function choose(id: string | null, focus = false): void {
    sid = id
    if (id) lastChat = id
    thread.set(id)
    paint()
    if (focus) thread.focusInput()
  }

  function paintList(): void {
    const rs = rows()
    const shown = sid && !rs.some((r) => r.id === sid) ? [{ id: sid, title: '', modified: Date.now(), badge: 'idle' as const, archived: false }, ...rs] : rs
    const html = shown.length
      ? shown.map((r) => {
        const on = r.id === sid
        const meta = r.badge === 'work' ? 'Answering' : r.badge === 'need' ? 'Needs you' : age(r.modified) === 'just now' ? 'just now' : `${age(r.modified)} ago`
        return `<button type="button" class="ak-row${r.badge === 'need' ? ' need' : ''}" data-chat="${esc(r.id)}" data-fk="chat:${esc(r.id)}" tabindex="${on || (!sid && r === shown[0]) ? 0 : -1}"${on ? ' aria-current="true"' : ''}><b>${esc(r.title || 'New chat')}</b><span>${meta}</span></button>`
      }).join('')
      : '<p class="ak-quiet">No chats yet.</p>'
    renderKeep(q('.ak-rows'), html)
  }

  function paintHead(): void {
    const s = sid ? store.threads.get(sid) : undefined
    q('.ak-face').innerHTML = face('scout', thread.asking ? 'waiting' : s?.state.running ? 'working' : 'idle', 28, false)
    const its = items()
    const asked = its.some((i) => i.k === 'user')
    const answered = its.some((i) => i.k === 'text' && !i.streaming)
    const b = q<HTMLButtonElement>('[data-ak=task]')
    b.className = `k-btn sm ${asked && answered ? 'ow' : 'ghost'}`
    b.setAttribute('aria-disabled', String(!asked))
    q('#ak-task-why').textContent = asked ? 'The brief is written from this chat and opens in Plan.' : 'Ask something first.'
  }

  function paintLook(): void {
    const { files, searches } = lookedAt(items())
    const list = files.slice(0, 12).map((f) => {
      const note = f.changed ? 'changed' : plural(f.reads, 'read')
      const name = ABS.test(f.path) ? f.path.split(/[\\/]/).pop()! : f.path // never show an absolute path
      return `<div class="ak-f">${ABS.test(f.path) ? `<span class="ak-file mono">${ic('file', 12)}${esc(name)}</span>` : `<button type="button" class="ak-file mono" data-file="${esc(f.path)}">${ic('file', 12)}${esc(name)}</button>`}<small>${note}</small></div>`
    }).join('')
    const changed = files.filter((f) => f.changed).length
    renderKeep(q('.ak-look'), `<h3>Looked at</h3>${files.length ? list : '<p class="ak-quiet">Files Scout reads show up here.</p>'}${files.length > 12 ? `<p class="ak-quiet">and ${files.length - 12} more</p>` : ''}
      ${files.length || searches ? `<hr><p>Scout read ${plural(files.filter((f) => f.reads).length, 'file')}${searches ? ` and searched ${searches === 1 ? 'once' : `${searches} times`}` : ''}. ${changed ? `It changed ${plural(changed, 'file')}.` : '<b>Nothing was changed.</b>'}</p>` : ''}
      <div class="ak-ro">${ic('shield', 14)}<span>Ask is read-only. A task works in its own copy.</span></div>`)
  }

  function paintNone(): void {
    const none = !sid
    q('.ak-th').hidden = none
    const n = q('.ak-none')
    n.hidden = !none
    // no chat yet: the starters in the middle and the composer docked at the bottom, so the screen always has somewhere to type
    if (none) renderKeep(n, `<div class="ak-start"><h3>Ask about this project</h3><p>Scout reads the code and answers. It cannot change anything here.</p><div class="ak-sts">${STARTERS.map((t, i) => `<button type="button" class="k-btn" data-starter="${esc(t)}">${esc(t)}${kbd(String(i + 1))}</button>`).join('')}</div></div>
      <form class="sx-compose ak-dock" data-first-form><div class="cin"><textarea rows="1" data-keep data-fk="ak-first" aria-label="Ask about the code" placeholder="Ask about the code" maxlength="4000" spellcheck="false"></textarea><button type="submit" class="k-btn pri">Send${kbd('Enter')}</button></div></form>`)
  }

  function paint(): void {
    // until there is a chat and something it read, the side columns have nothing to say: the thread gets the room
    q('.ak').dataset.empty = String(!sid && !rows().length)
    q('.ak').dataset.nolook = String(!lookedAt(items()).files.length)
    paintList(); paintHead(); paintLook(); paintNone()
  }

  async function newChat(first?: string): Promise<void> {
    if (busy) return
    busy = true
    const id = await store.newAskChat()
    busy = false
    if (!id) return
    choose(id, !first)
    if (first) await store.send(id, first)
  }

  function makeTask(): void {
    const b = briefFromChat(items())
    if (!b.asked) { ctx.say('Ask something first, then make it a task.'); return }
    ctx.intake.open({ mode: 'plan', title: b.title, brief: b.brief, from: { summary: `A summary of your ${plural(b.asked, 'question')} and what Scout found.`, files: b.files, asked: b.asked } })
  }

  function starter(text: string): void {
    if (sid) void store.send(sid, text)
    else void newChat(text)
  }

  ctx.el.addEventListener('submit', (e) => {
    const form = (e.target as HTMLElement).closest('[data-first-form]')
    if (!form) return
    e.preventDefault()
    const text = form.querySelector<HTMLTextAreaElement>('textarea')?.value.trim() ?? ''
    if (text) void newChat(text); else ctx.say('Type a question first.')
  })
  ctx.el.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && t.dataset.fk === 'ak-first') { e.preventDefault(); t.closest('form')?.requestSubmit() }
  })
  ctx.el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    const chat = t.closest<HTMLElement>('[data-chat]')
    if (chat) { if (chat.dataset.chat !== sid) choose(chat.dataset.chat!); return }
    const st = t.closest<HTMLElement>('[data-starter]')
    if (st) { starter(st.dataset.starter!); return }
    const f = t.closest<HTMLElement>('[data-file]')
    if (f) { ctx.openFile(f.dataset.file!); return }
    const a = t.closest<HTMLElement>('[data-ak]')?.dataset.ak
    if (a === 'new') void newChat()
    else if (a === 'task') makeTask()
  })

  choose(valid(lastChat) ? lastChat : rows()[0]?.id ?? null)

  return {
    update(why: Why, id?: string) {
      if (why === 'thread') {
        thread.update(id)
        if (id === sid) { paintHead(); paintLook(); paintList() }
      } else if (why === 'rows' || why === 'board') {
        if (!valid(sid)) choose(rows()[0]?.id ?? null)
        else paint()
      }
    },
    keys(e) {
      if (e.ctrlKey || e.altKey || e.metaKey) return false
      if (thread.keys(e)) return true
      if (e.key === 't') { makeTask(); return true }
      if (e.key === 'i') { if (sid) thread.focusInput(); else q<HTMLElement>('[data-fk=ak-first]')?.focus(); return true }
      const n = Number(e.key)
      if ((!sid || !items().length) && n >= 1 && n <= STARTERS.length && !typing(e.target)) { starter(STARTERS[n - 1]); return true }
      return rove(e, q('.ak-rows'), '.ak-row')
    },
    focus() { (q('.ak-row[aria-current]') ?? q('.ak-row') ?? q('[data-ak=new]')).focus() },
    tick() { if (++ticks % 30 === 0) paintList() }, // the ages
    destroy() { thread.destroy(); ctx.el.replaceChildren() },
  }
}
