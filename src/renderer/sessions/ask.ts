// Ask: a free, read-only chat with the scout. Chats on the left (store.askRows), the thread in the middle (thread.ts),
// what the scout looked at on the right. "Virar sala" turns the chat into a brief and opens a room in conversation with the chef (the balcão, without the triage).
import type { Item } from '../../shared/chat'
import { briefFromChat } from '../../shared/sessions'
import type { Ctx, ScreenHandle } from './ctx'
import { SessionsStore, type Why } from './store'
import { ago, esc, face, ic, kbd, plural, renderKeep, rove, typing } from './parts'
import { mountThread } from './thread'

const STARTERS = ['Onde o login é tratado?', 'Como este projeto está organizado?', 'Quais testes são lentos ou instáveis?', 'Mostre onde as configurações são lidas']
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
    <nav class="ak-list sx-card" aria-label="Suas conversas">
      <div class="ak-lh"><h2>Conversas</h2><button type="button" class="k-btn sm" data-ak="new">${ic('plus', 14)}Nova conversa</button></div>
      <div class="ak-rows"></div>
    </nav>
    <section class="ak-main sx-card" aria-label="Perguntar">
      <div class="ak-head"><span class="ak-face"></span><h2>Pergunte sobre o código</h2><span class="dim">Só leitura. Nada muda aqui.</span>
        <button type="button" class="k-btn sm ghost" data-ak="task" aria-describedby="ak-task-why">${ic('spark', 14)}Virar sala${kbd('t')}</button><span class="sr-only" id="ak-task-why"></span></div>
      <div class="ak-th"></div>
      <div class="ak-none" hidden></div>
    </section>
    <aside class="ak-look sx-card" aria-label="O que foi lido"></aside>
  </div>`
  const q = <T extends HTMLElement>(s: string): T => ctx.el.querySelector<T>(s)!
  const thread = mountThread(q('.ak-th'), ctx, {
    who: 'scout', composer: true, placeholder: 'Pergunte sobre o código',
    empty: `<div class="ak-start"><h3>Pergunte sobre este projeto</h3><p>O scout lê o código e responde. Ele não muda nada aqui.</p><div class="ak-sts">${STARTERS.map((t, i) => `<button type="button" class="k-btn" data-starter="${esc(t)}">${esc(t)}${kbd(String(i + 1))}</button>`).join('')}</div></div>`,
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
        const meta = r.badge === 'work' ? 'Respondendo' : r.badge === 'need' ? 'Precisa de você' : ago(r.modified)
        return `<button type="button" class="ak-row${r.badge === 'need' ? ' need' : ''}" data-chat="${esc(r.id)}" data-fk="chat:${esc(r.id)}" tabindex="${on || (!sid && r === shown[0]) ? 0 : -1}"${on ? ' aria-current="true"' : ''}><b>${esc(r.title || 'Nova conversa')}</b><span>${meta}</span></button>`
      }).join('')
      : '<p class="ak-quiet">Nenhuma conversa ainda.</p>'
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
    q('#ak-task-why').textContent = asked ? 'O brief sai desta conversa e abre em Plano.' : 'Pergunte algo primeiro.'
  }

  function paintLook(): void {
    const { files, searches } = lookedAt(items())
    const list = files.slice(0, 12).map((f) => {
      const note = f.changed ? 'alterado' : plural(f.reads, 'leitura')
      const name = ABS.test(f.path) ? f.path.split(/[\\/]/).pop()! : f.path // never show an absolute path
      return `<div class="ak-f">${ABS.test(f.path) ? `<span class="ak-file mono">${ic('file', 12)}${esc(name)}</span>` : `<button type="button" class="ak-file mono" data-file="${esc(f.path)}">${ic('file', 12)}${esc(name)}</button>`}<small>${note}</small></div>`
    }).join('')
    const changed = files.filter((f) => f.changed).length
    renderKeep(q('.ak-look'), `<h3>O que foi lido</h3>${files.length ? list : '<p class="ak-quiet">Os arquivos que o scout ler aparecem aqui.</p>'}${files.length > 12 ? `<p class="ak-quiet">e mais ${files.length - 12}</p>` : ''}
      ${files.length || searches ? `<hr><p>O scout leu ${plural(files.filter((f) => f.reads).length, 'arquivo')}${searches ? ` e buscou ${searches === 1 ? 'uma vez' : `${searches} vezes`}` : ''}. ${changed ? `Alterou ${plural(changed, 'arquivo')}.` : '<b>Nada foi alterado.</b>'}</p>` : ''}
      <div class="ak-ro">${ic('shield', 14)}<span>Perguntar é só leitura. Uma sala trabalha na própria cópia.</span></div>`)
  }

  function paintNone(): void {
    const none = !sid
    q('.ak-th').hidden = none
    const n = q('.ak-none')
    n.hidden = !none
    // no chat yet: the starters in the middle and the composer docked at the bottom, so the screen always has somewhere to type
    if (none) renderKeep(n, `<div class="ak-start"><h3>Pergunte sobre este projeto</h3><p>O scout lê o código e responde. Ele não muda nada aqui.</p><div class="ak-sts">${STARTERS.map((t, i) => `<button type="button" class="k-btn" data-starter="${esc(t)}">${esc(t)}${kbd(String(i + 1))}</button>`).join('')}</div></div>
      <form class="sx-compose ak-dock" data-first-form><div class="cin"><textarea rows="1" data-keep data-fk="ak-first" aria-label="Pergunte sobre o código" placeholder="Pergunte sobre o código" maxlength="4000" spellcheck="false"></textarea><button type="submit" class="k-btn pri">Enviar${kbd('Enter')}</button></div></form>`)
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

  // "Virar sala": the summary of the chat goes to the balcão as a conversation with the chef (no triage: the owner already talked it through)
  async function makeTask(): Promise<void> {
    const b = briefFromChat(items())
    if (!b.asked) { ctx.say('Pergunte algo primeiro, depois vire uma sala.'); return }
    const r = await ctx.act({ a: 'balcao', text: b.brief, title: b.title, talk: 'veio da sua conversa no Pergunte' }, { quiet: true })
    const id = r.ok ? SessionsStore.taskIdOf(r.msg) : null
    if (id) { ctx.toast({ text: `${id} criada. O chef leu o resumo da conversa.` }); ctx.go({ task: id }) }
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
    if (text) void newChat(text); else ctx.say('Digite uma pergunta primeiro.')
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
    else if (a === 'task') void makeTask()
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
      if (e.key === 't') { void makeTask(); return true }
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
