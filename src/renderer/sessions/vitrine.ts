// The Vitrine: what the project does now, one stop per accepted room, newest first. Antes and Depois, "Agora dá pra…", the ✓ lines and the area
// (a chip that filters). On top: the rooms that wait for the owner's OK before they get here. Pure markup in vitrineHTML(); mountVitrine() draws and handles clicks.
import './vitrine.css'
import { buildVitrine, type Vitrine } from '../../shared/vitrine'
import { esc } from '../kit'
import type { Ctx, ScreenHandle } from './ctx'
import { renderKeep, typing } from './parts'
import { tkS } from './review'

const MISS = '#miss' // the file could not be read: do not ask again
const photos = new Map<string, string>() // data URLs already read, by room and file

const frame = (label: string, src: string, alt: string): string =>
  `<figure class="vi-pc"><div class="vi-ph${src ? '' : ' none'}">${src ? `<img src="${src}" alt="${esc(alt)}">` : '<span>sem foto</span>'}</div><figcaption>${label}</figcaption></figure>`

/** Pure markup of the Vitrine; `filter` is an area or 'all'; `pic` gives the photo (a data URL) of a room's file. */
export function vitrineHTML(v: Vitrine, filter: string, pic: (id: string, file: string) => string = () => ''): string {
  const shown = v.items.filter((i) => filter === 'all' || i.area === filter)
  const chips = v.areas.length ? `<div class="vi-flt" role="group" aria-label="Filtrar por área"><span>Área</span>${['all', ...v.areas].map((a, i) => `<button type="button" data-filter="${esc(a)}" data-fk="vi-f-${i}" aria-pressed="${a === filter}">${a === 'all' ? 'Todas' : esc(a)}</button>`).join('')}</div>` : ''
  const ban = v.waiting.map((w) => `<button type="button" class="vi-ban" data-open="${esc(w.id)}" data-fk="vi-w-${esc(w.id)}"><span class="vi-bang" aria-hidden="true">!</span><b>${esc(w.title)}</b><span>espera o seu OK pra entrar na Vitrine</span><span class="vi-ver">Ver</span></button>`).join('')
  const item = (i: Vitrine['items'][number]): string => `<article class="vi-ti${i.fresh ? ' fresh' : ''}" data-task="${esc(i.id)}"><time class="vi-when">${esc(i.when)}</time><div class="vi-vc">
    ${frame('Antes', pic(i.id, i.before), `Tela antes de ${i.title}`)}${frame('Depois', pic(i.id, i.after), `Tela depois de ${i.title}`)}
    <div class="vi-vt"><p class="vi-ey">Agora dá pra…</p><h2>${esc(i.line)}</h2>${i.lines.length ? `<ul>${i.lines.map((l) => `<li>${tkS('ok')}<span>${esc(l)}</span></li>`).join('')}</ul>` : ''}
    <div class="vi-tags">${i.area ? `<button type="button" class="vi-chip" data-filter="${esc(i.area)}" aria-label="Filtrar por ${esc(i.area)}">${esc(i.area)}</button>` : ''}<span>${esc(i.title)}</span></div></div></div></article>`
  const body = shown.length ? `<div class="vi-tl">${shown.map(item).join('')}</div>`
    : `<div class="vi-empty"><b>${v.items.length ? 'Nada nesta área.' : 'A Vitrine está vazia.'}</b><p>${v.items.length ? 'Escolha outra área, ou Todas.' : 'Quando você aceitar uma sala, ela entra aqui com o antes e o depois, o que dá pra fazer agora e a linha no CHANGELOG.md.'}</p></div>`
  return `<div class="vi-h"><div><h1>Vitrine</h1><p>O que o projeto já faz. Uma parada por feature aceita na <code>main</code>, da mais nova pra mais antiga.</p></div>${chips}</div>${ban}${body}`
}

export function mountVitrine(ctx: Ctx): ScreenHandle {
  const el = ctx.el
  let filter = 'all'
  const box = document.createElement('div')
  box.className = 'vi'
  el.replaceChildren(box)

  const read = (id: string, file: string): string => {
    if (!file) return ''
    const key = `${ctx.store.slug}/${id}/${file}`
    if (!photos.has(key)) {
      photos.set(key, '')
      void ctx.store.api.shotGet(ctx.store.slug, id, file).then((x) => { photos.set(key, x.kind === 'ok' && x.value ? x.value : MISS); paint() }).catch(() => { photos.set(key, MISS); paint() })
    }
    const g = photos.get(key) ?? ''
    return g === MISS ? '' : g
  }
  function paint(): void {
    const s = ctx.store.snap
    if (!s) return
    const v = buildVitrine(s)
    if (filter !== 'all' && !v.areas.includes(filter)) filter = 'all' // the area is gone
    renderKeep(box, vitrineHTML(v, filter, read))
  }
  const pick = (f: string): void => { filter = f; paint(); box.querySelector<HTMLElement>(`[data-filter="${CSS.escape(f)}"][data-fk]`)?.focus() }
  const open = (id: string): void => ctx.go({ task: id })
  const click = (e: Event): void => {
    const t = e.target as HTMLElement
    const f = t.closest<HTMLElement>('[data-filter]')
    if (f) { pick(f.dataset.filter ?? 'all'); return }
    const o = t.closest<HTMLElement>('[data-open]')
    if (o) open(o.dataset.open ?? '')
  }
  el.addEventListener('click', click)
  paint()
  return {
    update() { paint() },
    keys(e) {
      if (typing(e.target)) return false
      const v = ctx.store.snap && buildVitrine(ctx.store.snap)
      if (!v) return false
      if (e.key === 'w' && v.waiting.length) { open(v.waiting[0].id); return true } // the room that waits for your OK
      const n = Number(e.key) // 1 is Todas, 2 and on the areas
      if (n >= 1 && n <= v.areas.length + 1 && v.areas.length) { pick(n === 1 ? 'all' : v.areas[n - 2]); return true }
      return false
    },
    focus() { (box.querySelector<HTMLElement>('.vi-ban,[data-filter][data-fk]'))?.focus() },
    destroy() { el.removeEventListener('click', click); el.replaceChildren() },
  }
}
