// Memory: what Urus learned about the project. CLAUDE.md with the lines learned from send backs marked (each links to its task),
// the learn queue (add or drop a suggestion, with a preview of where it lands), and the project's agents, read only.
import type { MdLine } from '../../shared/sessions'
import type { Suggestion } from '../../shared/review'
import type { MoldDto } from '../../shared/molds'
import type { Ctx, ScreenHandle } from './ctx'
import { loopHTML } from './studio'
import { age, agentOf, esc, face, ic, kbd, plural, renderKeep, rove } from './parts'

const norm = (s: string): string => s.toLowerCase().replace(/^\s*-\s+/, '').replace(/[^a-z0-9]+/g, ' ').trim()
const isHead = (t: string): boolean => /^#{1,6}\s/.test(t)

function lineHTML(l: MdLine, i: number): string {
  const from = l.learned ? (l.taskId ? `<button type="button" class="k-btn sm sx-mm-from" tabindex="-1" data-task="${esc(l.taskId)}" aria-label="Open ${esc(l.taskId)}, where this line came from">${ic('branch', 14)}From ${esc(l.taskId)}</button>` : '<span class="sx-mm-from dim">Learned</span>') : ''
  const label = `Line ${l.n}${l.learned ? `, learned${l.taskId ? ` from ${l.taskId}` : ''}` : ''}: ${l.text.trim() || 'blank'}`
  return `<li class="sx-mm-ln${l.learned ? ' learned' : ''}${isHead(l.text) ? ' head' : ''}" data-fk="l${l.n}" data-l="${l.n}"${l.taskId ? ` data-task="${esc(l.taskId)}"` : ''} tabindex="${i === 0 ? 0 : -1}" aria-label="${esc(label)}"><span class="n" aria-hidden="true">${l.n}</span><span class="tx">${l.text ? esc(l.text) : '&nbsp;'}</span>${from}</li>`
}

function moldHTML(m: MoldDto): string {
  return `<li class="sx-mm-mold" data-on="${m.on}"><span class="fc">${face(agentOf(m.name), 'idle', 36)}</span><div class="bd">
    <div class="sx-row wrap"><b>${esc(m.name)}</b><span class="k-chip mono">${esc(m.model)}</span><span class="k-chip">${m.scope === 'project' ? 'This project' : 'All projects'}</span></div>
    <p>${esc(m.description)}</p>
    <div class="sx-row wrap">${m.tools.map((t) => `<span class="k-chip mono">${esc(t)}</span>`).join('')}<span class="sx-mm-use">${m.on ? 'The brain may use it' : 'Switched off'}</span></div></div></li>`
}

export function mountMemory(ctx: Ctx): ScreenHandle {
  const { store, el } = ctx
  el.innerHTML = `<div class="sx-mm"><section class="sx-card sx-mm-doc" id="sx-mm-doc" aria-label="CLAUDE.md"></section><div class="sx-mm-side" id="sx-mm-side"></div></div>`
  const doc = el.querySelector<HTMLElement>('#sx-mm-doc')!
  const side = el.querySelector<HTMLElement>('#sx-mm-side')!
  const sugs = (): Suggestion[] => [...(store.snap?.suggestions ?? [])].sort((a, b) => a.at - b.at)
  const adds = (): HTMLElement[] => [...side.querySelectorAll<HTMLElement>('[data-add]')]
  const rows = (): HTMLElement[] => [...doc.querySelectorAll<HTMLElement>('.sx-mm-ln')]

  function paintDoc(): void {
    const md = store.snap?.claudeMd
    if (!md) return
    const top = sugs()[0]
    const preview = top ? `<li class="sx-mm-prev" aria-label="Preview of the first suggestion at line ${md.landsAt}"><span class="n" aria-hidden="true">+</span><span class="tx">${esc(`- ${top.line}`)}</span><span class="k-chip">Preview, line ${md.landsAt}</span></li>` : ''
    const learned = md.lines.filter((l) => l.learned).length
    const head = `<header class="sx-mm-head"><h2>CLAUDE.md</h2>${md.exists ? `<span class="k-chip mono">${plural(md.lines.length, 'line')}${md.truncated ? ' shown' : ''}</span><span class="k-chip ok">${learned} learned</span><button type="button" class="k-btn sm ghost" data-fk="edit" data-edit>Open in the editor</button>` : ''}</header>`
    let body: string
    if (!md.exists) {
      body = `<div class="sx-mm-none"><h3>No CLAUDE.md yet</h3><p>This project has no CLAUDE.md. Accepting a suggestion creates the file with a "Learned in Urus" section.</p>${preview ? `<ol class="sx-mm-lines" aria-label="What the file would start with">${preview}</ol>` : ''}</div>`
    } else {
      const at = md.landsAt <= md.lines.length ? md.landsAt : 0
      const items = md.lines.map((l, i) => (l.n === at ? preview : '') + lineHTML(l, i)).join('') + (at ? '' : preview)
      body = `<ol class="sx-mm-lines" aria-label="Lines of CLAUDE.md">${items}</ol>${md.truncated ? `<p class="sx-mm-trunc" role="note">Showing the first ${md.lines.length} lines. Open the editor to read the rest.</p>` : ''}`
    }
    renderKeep(doc, head + body)
  }

  function paintSide(): void {
    const s = store.snap
    if (!s) return
    const list = sugs()
    const learned = s.claudeMd.lines.filter((l) => l.learned)
    const first = list.findIndex((x) => !learned.some((l) => norm(l.text) === norm(x.line)))
    const sg = list.map((x, i) => {
      const dup = learned.find((l) => norm(l.text) === norm(x.line))
      return `<li class="sx-mm-sg" data-sug="${esc(x.id)}"><p class="ln">${esc(x.line)}</p>
        <p class="mt">${x.taskId ? `<button type="button" class="sx-link" data-fk="from${esc(x.id)}" data-task="${esc(x.taskId)}">From ${esc(x.taskId)}</button>, ` : ''}${esc(age(x.at))} ago.</p>
        <p class="mt${dup ? ' dup' : ''}">${dup ? `Already covered by line ${dup.n}, so adding it would repeat it.` : `If you add it now, it lands as line ${s.claudeMd.landsAt}.`}</p>
        <div class="sx-row"><button type="button" class="k-btn sm${i === first ? ' pri' : ' ow'}" data-fk="add${esc(x.id)}" data-add="${esc(x.id)}">Add${i === first ? kbd('a') : ''}</button><button type="button" class="k-btn sm ghost" data-fk="drop${esc(x.id)}" data-drop="${esc(x.id)}">Drop${i === first ? kbd('d') : ''}</button></div></li>`
    }).join('')
    const molds = store.molds
    renderKeep(side, `<section class="sx-card" aria-labelledby="sx-mm-h-loop"><h2 id="sx-mm-h-loop">${ic('loop', 16)}The loop in numbers</h2>${loopHTML(s.loop)}</section>
      <section class="sx-card sx-mm-queue${list.length ? ' warm' : ''}" aria-labelledby="sx-mm-h-q">
        <h2 id="sx-mm-h-q">${ic('note', 16)}Pending suggestions${list.length ? `<span class="k-chip need" aria-label="${plural(list.length, 'suggestion')}">${list.length}</span>` : ''}</h2>
        ${list.length ? `<ul class="sx-mm-sgs">${sg}</ul>` : '<p class="sx-mm-empty">No suggestions. They show up after you send something back.</p>'}
      </section>
      <section class="sx-card" aria-labelledby="sx-mm-h-m">
        <h2 id="sx-mm-h-m">${ic('spark', 16)}Agents</h2>
        ${molds.length ? `<ul class="sx-mm-molds">${molds.map(moldHTML).join('')}</ul>` : '<p class="sx-mm-empty">No agents found in .claude/agents.</p>'}
        <p class="sx-mm-empty">Read only here. They are plain files in .claude/agents.</p>
      </section>`)
  }

  const paint = (): void => { paintDoc(); paintSide() }
  const done = (): void => { if (!el.contains(document.activeElement)) (adds()[0] ?? rows()[0])?.focus({ preventScroll: true }) }
  async function decide(id: string, accept: boolean): Promise<void> {
    await ctx.act(accept ? { a: 'suggestAccept', id } : { a: 'suggestDrop', id })
    done()
  }
  const task = (id: string | undefined): void => { if (id) ctx.go({ task: id }) }

  side.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    const a = t.closest<HTMLElement>('[data-add]'), d = t.closest<HTMLElement>('[data-drop]')
    if (a) void decide(a.dataset.add!, true)
    else if (d) void decide(d.dataset.drop!, false)
    else task(t.closest<HTMLElement>('[data-task]')?.dataset.task)
  })
  doc.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    if (t.closest('[data-edit]')) ctx.openFile('CLAUDE.md')
    else task(t.closest<HTMLElement>('[data-task]')?.dataset.task)
  })
  doc.addEventListener('focusin', (e) => {
    const r = (e.target as HTMLElement).closest<HTMLElement>('.sx-mm-ln')
    if (r) rows().forEach((x) => { x.tabIndex = x === r ? 0 : -1 })
  })
  doc.addEventListener('keydown', (e) => {
    const r = (e.target as HTMLElement).closest<HTMLElement>('.sx-mm-ln')
    if (r && e.key === 'Enter' && r.dataset.task) { e.preventDefault(); task(r.dataset.task) }
  })

  paint()
  return {
    update: paint,
    keys(e) {
      if (e.ctrlKey || e.altKey || e.metaKey) return false
      const a = document.activeElement as HTMLElement | null
      if (e.key === 'a' || e.key === 'd') { // only on the suggestion that has focus: a stray key must not write CLAUDE.md. Elsewhere it moves focus to the filled one.
        const sug = a?.closest<HTMLElement>('[data-sug]')
        if (!sug) { const first = side.querySelector<HTMLElement>('[data-add].pri') ?? adds()[0]; if (!first) return false; first.focus(); ctx.say('Press Enter to add this suggestion to CLAUDE.md.'); return true }
        void decide(sug.dataset.sug!, e.key === 'a')
        return true
      }
      if (e.key === 'j' || e.key === 'k' || e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
        if (a && side.contains(a) && a.closest('[data-sug]')) {
          const own = a.closest('[data-sug]')!.querySelector<HTMLElement>('[data-add]')
          if (own && own !== a) { own.focus(); return true }
          return rove(e, side, '[data-add]')
        }
        if (a && doc.contains(a)) return rove(e, doc, '.sx-mm-ln')
        const n = adds()[0] ?? rows().find((r) => r.tabIndex === 0) ?? rows()[0]
        if (!n) return false
        n.focus()
        return true
      }
      return false
    },
    focus() { (adds()[0] ?? rows().find((r) => r.tabIndex === 0) ?? rows()[0])?.focus() },
    destroy() { el.replaceChildren() },
  }
}
