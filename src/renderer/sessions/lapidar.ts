// The Lapidar screen: the rounds with their photos, the points the lens "Luiz" found, the conditions that stop it. "Chega, tá bom assim" (apricot) stops it.
// The Aceitar is never here: when Lapidar stops, the room goes back to the Review. Pure markup in lapidarHTML(); mountLapidar() draws, reads photos and handles clicks.
import './lapidar.css'
import { buildLapidar, type LapidarView } from '../../shared/lapidar'
import { av, esc } from '../kit'
import type { Ctx, ScreenHandle } from './ctx'
import { renderKeep, typing } from './parts'

const MISS = '#miss' // the file could not be read: do not ask again
const photos = new Map<string, string>() // data URLs already read, by room and file
const glyph = (st: string, n: number): string => (st === 'ok' ? '✓' : String(n))

/** Pure markup of the Lapidar screen. */
export function lapidarHTML(v: LapidarView, src: (file: string) => string = () => ''): string {
  const back = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M8 1L3 6l5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  const pips = v.pips.map((p) => `<i class="${p.st === 'run' ? 'now' : p.st === 'todo' ? 'off' : ''}" title="Volta ${p.n}, ${p.st === 'ok' ? 'feita' : p.st === 'run' ? 'rodando' : 'ainda não'}">${glyph(p.st, p.n)}</i>`).join('')
  const rounds = v.rounds.map((r) => {
    const img = r.photo ? src(r.photo) : ''
    const body = r.st === 'todo' ? `<div class="lp-empty">${r.n === v.max ? `Foto depois dos pontos` : 'Foto quando a volta chegar'}</div>`
      : `<figure class="lp-fr"><div class="lp-ph${img ? '' : ' none'}">${img ? `<img src="${img}" alt="Foto da volta ${r.n}">` : '<span>sem foto ainda</span>'}</div></figure>`
    return `<div class="lp-rd" data-st="${r.st}"><div class="h"><span class="n">${glyph(r.st, r.n)}</span>${esc(r.title)}</div>${body}<p class="sub">${esc(r.sub)}</p></div>`
  }).join('')
  const stops = v.stops.map((s) => `<div class="lp-stop"><span class="oc" aria-hidden="true"></span><span>${esc(s.text)}<small>${esc(s.small)}</small></span></div>`).join('')
  const pts = v.points.length ? v.points.map((p, i) => `<li data-st="${p.st}"><i>${p.st === 'ok' ? '✓' : i + 1}</i>${esc(p.text)}<em>${esc(p.tag)}</em></li>`).join('') : '<li class="lp-wait"><i>…</i>As lentes ainda olham o app.<em>olhando</em></li>'
  return `<div class="rm-crumb"><button type="button" class="rm-back" data-do="back" data-fk="lp-back" aria-label="Voltar ao Andar">${back}Andar</button><h1>${esc(v.title)}</h1><code>${esc(v.branch)}</code><span class="an-pill" data-k="lap">${esc(v.label)}</span><span class="lp-pips" role="img" aria-label="Voltas: ${v.pips.map((p) => `${p.n} ${p.st === 'ok' ? 'feita' : p.st === 'run' ? 'agora' : 'ainda não'}`).join(', ')}">${pips}</span></div>
  <div class="lp-grid"><div class="lp-l"><div class="lp-rounds">${rounds}</div>
    <p class="lp-eg"><b>E agora?</b> ${esc(v.eg)}</p>
    <section class="lp-stops" aria-label="Quando para"><div class="sh"><h2>Para quando qualquer uma destas acontecer</h2><button type="button" class="an-btn pr" data-do="stop" data-fk="lp-stop">Chega, tá bom assim</button></div><div class="row">${stops}</div></section></div>
  <aside class="lp-lens" aria-label="Lente Luiz"><div class="top2"><h2>Lente “Luiz”</h2><span class="chip">vestindo a roupa do Luiz</span></div>
    <div class="ms-stage lp-scene"><p class="ms-say">${esc(v.says)}</p><div class="an-seat" data-a="luiz" data-s="working"><div class="an-dk">${av('luiz', 'working', 190, { label: false })}<span class="top"></span><span class="lap"></span><span class="leg l"></span><span class="leg r"></span></div><div class="an-nm"><b>lente Luiz</b><span>olhando o app rodando</span></div></div></div>
    <ul class="lp-pts">${pts}</ul></aside></div>`
}

export function mountLapidar(ctx: Ctx, id: string): ScreenHandle {
  const el = ctx.el
  const box = document.createElement('div')
  box.className = 'an rm lp' // rm: the colours of the scene (room.css)
  el.replaceChildren(box)
  function pic(file: string): void { // reads a photo once, then draws again
    const key = `${id}/${file}`
    if (!file || photos.has(key)) return
    photos.set(key, '')
    void ctx.store.api.shotGet(ctx.store.slug, id, file).then((x) => { photos.set(key, x.kind === 'ok' && x.value ? x.value : MISS); paint() }).catch(() => { photos.set(key, MISS); paint() })
  }
  const read = (file: string): string => { const g = photos.get(`${id}/${file}`) ?? ''; return g === MISS ? '' : g }
  function paint(): void {
    const s = ctx.store.snap
    const v = s && buildLapidar(s, id)
    if (!v) return
    v.rounds.forEach((r) => pic(r.photo))
    renderKeep(box, lapidarHTML(v, read))
  }
  let sent = false
  async function stop(): Promise<void> {
    if (sent) return
    sent = true
    const r = await ctx.act({ a: 'polishStop', task: id }) // the room goes back to the Review by itself
    if (!r.ok) sent = false
  }
  const click = (e: Event): void => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')
    if (t?.dataset.do === 'back') ctx.go({ task: null })
    else if (t?.dataset.do === 'stop') void stop()
  }
  el.addEventListener('click', click)
  paint()
  return {
    update() { paint() },
    keys(e) {
      if (typing(e.target)) return false
      if (e.key === 'c') { void stop(); return true }
      return false
    },
    focus() { el.querySelector<HTMLElement>('[data-fk=lp-stop]')?.focus() },
    destroy() { el.removeEventListener('click', click); el.replaceChildren() },
  }
}
