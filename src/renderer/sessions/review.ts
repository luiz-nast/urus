// The Review ("Pronto pra ver"): Antes and Depois side by side, the three cards, "Pronto quando", the reviewer line, the folded diff and evidence.
// Aceitar (apricot) starts a merge that waits 18 s in main: the toast has Desfazer, which only cancels. Refazer com nota opens one line that becomes a new slice.
// Descartar asks first and keeps the branch 7 days. Pure markup in reviewHTML(); mountReview() draws, keeps focus and handles clicks.
// A room gets here when nothing blocks the merge (isReviewRoom): open lighter findings and slices with no check show here ("sem prova: o teste é você"). A problem card can also send the owner here to see the findings ("Ver na Review").
import './review.css'
import { buildReview, type ReviewView } from '../../shared/pronto'
import { ACCEPT_GRACE_MS } from '../../shared/tasks'
import { av, esc } from '../kit'
import type { Ctx, ScreenHandle } from './ctx'
import { plural, renderKeep, typing } from './parts'
import type { Pip } from '../../shared/andar'

const MISS = '#miss' // the file could not be read: do not ask again
const photos = new Map<string, string>() // data URLs already read, by room and file
interface Ui { redo: boolean; disc: boolean; pending: boolean; open: ReadonlySet<string>; arm?: boolean } // arm: "Aceitar mesmo assim" waits for a second press
export interface Pics { before: string; after: string }

function frame(label: string, side: string, src: string, alt: string, stamp: boolean, none: string): string {
  return `<figure class="rv-fr"><div class="rv-ph${src ? '' : ' none'}">${src ? `<img src="${src}" alt="${esc(alt)}">` : `<span>${none}</span>`}</div><figcaption><b>${label}</b>${stamp ? '<span class="rv-stamp">Revisado</span>' : ''}<span>${side}</span></figcaption></figure>`
}
// the smooth round check of the approved Review (pixel art stays inside scenes)
export const tkS = (st: Pip): string => st === 'ok'
  ? '<svg class="tks" viewBox="0 0 16 16" role="img" aria-label="feito"><circle cx="8" cy="8" r="8" fill="var(--bd-ok)"/><path d="M4.5 8.3l2.4 2.4 4.6-5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  : st === 'bad'
    ? '<svg class="tks" viewBox="0 0 16 16" role="img" aria-label="travou"><circle cx="8" cy="8" r="8" fill="var(--bd-bad)"/><path d="M5.2 5.2l5.6 5.6M10.8 5.2l-5.6 5.6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>'
  : st === 'run'
    ?'<svg class="tks" viewBox="0 0 16 16" role="img" aria-label="rodando"><circle cx="8" cy="8" r="8" fill="var(--bd-run)"/><path d="M6.3 4.8v6.4l5-3.2z" fill="#fff"/></svg>'
    : '<svg class="tks" viewBox="0 0 16 16" role="img" aria-label="ainda não"><circle cx="8" cy="8" r="7" fill="none" stroke="var(--bd-todo)" stroke-width="2"/></svg>'
const fold = (id: string, ui: Ui, title: string, chip: string, body: string): string =>
  `<details class="rv-fold" data-fold="${id}"${ui.open.has(id) ? ' open' : ''}><summary>${title}<span class="chip">${esc(chip)}</span></summary><div>${body}</div></details>`

// no photo at all and none on the way: one short line that says why and, when the brain wrote an app command, the same button as the Sala
function noPhoto(r: ReviewView): string {
  const cmd = esc(r.previewAsk)
  const text = r.previewAsk ? 'Sem foto ainda: o Urus precisa subir o app pra tirar.' : r.canShoot ? 'Sem foto: o app não abriu ou nada aqui mexe numa tela.' : 'Sem foto: o Urus não sabe subir o app. Ponha "preview" em .urus/project.json.'
  return `<div class="rv-nop" role="note"><span>${text}</span>${r.previewAsk ? `<button type="button" class="rv-pv" data-do="preview" data-cmd="${cmd}" aria-label="Deixar o Urus subir o app pra tirar foto, com o comando ${cmd}">Deixar o Urus subir o app pra foto<code>${cmd}</code></button>` : ''}</div>`
}

/** Pure markup of the Review. */
export function reviewHTML(r: ReviewView, ui: Ui, pics: Pics = { before: '', after: '' }): string {
  const back = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M8 1L3 6l5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  const diff = r.files.length ? r.files.map((f) => `<div class="dl"><button type="button" class="rv-file" data-do="open" data-file="${esc(f.file)}">${esc(f.file)}</button><span class="a">+${f.add}</span><span class="d">-${f.del}</span></div>`).join('') : '<p class="rv-none">Sem lista de arquivos.</p>'
  const ev = r.evidence.length ? r.evidence.map((e) => `<div class="ev"><code>${esc(e.command)}</code> <b>${e.ok === false ? 'falhou' : e.ok ? 'passou' : 'não rodou'}</b>${e.output ? `<pre>${esc(e.output.length > 700 ? e.output.slice(0, 699) + '…' : e.output)}</pre>` : ''}</div>`).join('') : '<p class="rv-none">Nenhum comando rodou.</p>'
  const right = ui.redo
    ? `<div class="rv-re"><input class="rv-in" data-keep data-fk="rv-note" aria-label="Refazer, uma linha" placeholder="Refazer: o que mudar? Vira uma fatia nova" maxlength="300"><button type="button" class="an-btn" data-do="redo-go" data-fk="rv-go">Criar fatia</button></div>`
    : ui.disc
      ? `<div class="rv-re"><span class="rv-cfm" role="alert">Descartar guarda a branch <code>${esc(r.branch)}</code> por 7 dias.</span><button type="button" class="an-btn dg" data-do="disc-go" data-fk="rv-discgo">Descartar mesmo</button><button type="button" class="an-btn" data-do="disc-no" data-fk="rv-discno">Voltar</button></div>`
      : `<div class="rv-re"><button type="button" class="an-btn" data-do="polish" data-fk="rv-polish"${ui.pending ? ' disabled' : ''} title="As lentes olham o app e a sala faz até 3 voltas. Você ainda aceita no fim.">Lapidar até ficar bom</button><button type="button" class="an-btn" data-do="redo" data-fk="rv-redo"${ui.pending ? ' disabled' : ''} title="Escreva uma linha do que mudar. Ela vira uma fatia nova.">Refazer com nota</button><button type="button" class="an-btn" data-do="disc" data-fk="rv-disc"${ui.pending ? ' disabled' : ''}>Descartar</button></div>`
  return `<div class="rm-crumb"><button type="button" class="rm-back" data-do="back" data-fk="rv-back" aria-label="Voltar ao Andar">${back}Andar</button><h1>${esc(r.title)}</h1><code>${esc(r.branch)}</code><span class="an-pill" data-k="ready">${esc(r.label)}</span></div>
  <div class="rv-grid"><div class="rv-l">${!r.before && !r.after && !r.shooting ? noPhoto(r) : `<div class="rv-photos">${frame('Antes', 'como estava', pics.before, 'Foto da tela antes do trabalho', false, r.shooting ? 'Tirando a foto…' : 'sem foto ainda')}${frame('Depois', 'como ficou', pics.after, 'Foto da tela depois do trabalho', r.reviewed, r.shooting ? 'Tirando a foto…' : 'sem foto ainda')}</div>`}
    <div class="rv-folds">${fold('diff', ui, 'Ver o diff', plural(r.files.length, 'arquivo'), diff)}${fold('ev', ui, 'Ver a evidência', r.tests ? `${r.tests} testes` : plural(r.evidence.length, 'comando'), ev)}</div></div>
  <div class="rv-sums"><div class="rv-sum"><h2>O que mudou</h2><p>${r.changed.split('\n').map(esc).join('<br>')}</p></div><div class="rv-sum"><h2>Por quê</h2><p>${esc(r.why)}</p></div><div class="rv-sum"><h2>O que supus</h2><p>${esc(r.assumed)}</p></div>
    <section class="rv-ticks" aria-label="Pronto quando"><h2>Pronto quando</h2>${r.lines.map((l) => `<div class="l">${tkS(l.st)}<span>${esc(l.text)}</span></div>`).join('')}</section>
    <div class="rv-rvw">${av('reviewer', 'done', 32, { label: false })}<span>${esc(r.reviewer)}</span></div>
    ${r.noProof.length ? `<div class="rv-np" role="note"><b>Sem prova: o teste é você.</b><span>${r.noProof.length === 1 ? 'Uma fatia não tem check' : `${r.noProof.length} fatias não têm check`}: ${esc(r.noProof.join(', '))}. Abra o app e confira antes de aceitar.</span></div>` : ''}
    ${r.findings.length ? `<section class="rv-fnd" aria-label="Achados abertos"><h2>Achados abertos</h2>${r.findings.map((f) => `<div class="fd"><span class="sev" data-s="${f.severity}">${f.severity === 'high' ? 'Grave' : f.severity === 'medium' ? 'Médio' : 'Leve'}</span><span>${esc(f.summary)}${f.file ? ` <code>${esc(f.file)}${f.line ? `:${f.line}` : ''}</code>` : ''}</span><button type="button" class="an-btn sm" data-do="dismiss" data-id="${esc(f.cardId)}" data-i="${f.i}">Não é problema</button></div>`).join('')}</section>` : ''}</div></div>
  <div class="rv-bar"><button type="button" class="an-btn${r.blocked ? '' : ' pr'} lg" data-do="accept" data-fk="rv-accept"${ui.pending ? ' disabled' : ''}>${ui.pending ? 'Juntando…' : r.blocked ? (ui.arm ? 'Aperte de novo para aceitar mesmo assim' : 'Aceitar mesmo assim') : 'Aceitar'}</button><p class="rv-cons">${ui.pending ? 'Entra na <code>main</code> em instantes. Desfazer está no aviso (tecla z).' : `${r.blocked ? esc(r.blocked) + ' ' : ''}Junta <code>${esc(r.branch)}</code> na <code>main</code> e põe na Vitrine. Dá pra desfazer.`}</p>${right}</div>`
}

export function mountReview(ctx: Ctx, id: string): ScreenHandle {
  const el = ctx.el
  const ui: Ui & { open: Set<string> } = { redo: false, disc: false, pending: false, open: new Set<string>() }
  let pendT = 0
  const box = document.createElement('div')
  box.className = 'an rv'
  el.replaceChildren(box)

  function pic(file: string): void { // reads a photo once, then draws again
    if (!file) return
    const key = `${id}/${file}`
    if (!photos.has(key)) {
      photos.set(key, '')
      void ctx.store.api.shotGet(ctx.store.slug, id, file).then((x) => { photos.set(key, x.kind === 'ok' && x.value ? x.value : MISS); paint() }).catch(() => { photos.set(key, MISS); paint() })
    }
  }
  const read = (file: string): string => { const g = photos.get(`${id}/${file}`) ?? ''; return g === MISS ? '' : g }
  function paint(): void {
    const s = ctx.store.snap
    const r = s && buildReview(s, id)
    if (!r) return
    pic(r.before); pic(r.after)
    renderKeep(box, reviewHTML(r, ui, { before: read(r.before), after: read(r.after) }))
  }
  const act = async (a: Parameters<Ctx['act']>[0], o?: Parameters<Ctx['act']>[1]) => ctx.act(a, o)

  async function accept(): Promise<void> {
    if (ui.pending) return
    const sn = ctx.store.snap
    if (sn && buildReview(sn, id)?.blocked && !ui.arm) { ui.arm = true; paint(); focusOn('rv-accept'); return } // a blocked merge needs a second, deliberate press
    ui.arm = false
    const r = await act({ a: 'acceptLater', task: id }, { quiet: true })
    if (!r.ok) return
    ui.pending = true; paint()
    clearTimeout(pendT)
    pendT = window.setTimeout(() => { ui.pending = false; paint() }, ACCEPT_GRACE_MS + 8000) // a merge that failed leaves the room here: Aceitar comes back
    const title = ctx.store.task(id)?.title ?? id
    ctx.toast({
      lead: 'Aceito.', text: `${title} entra na main em ${ACCEPT_GRACE_MS / 1000} s.`, undoText: 'Desfazer', ms: ACCEPT_GRACE_MS,
      hold: (on) => { void act({ a: 'acceptHold', task: id, on }, { quiet: true }) },
      undo: () => { void act({ a: 'acceptUndo', task: id }).then(() => { clearTimeout(pendT); ui.pending = false; paint(); el.querySelector<HTMLElement>('[data-fk=rv-accept]')?.focus({ preventScroll: true }) }) },
    })
  }
  const focusOn = (fk: string): void => { el.querySelector<HTMLElement>(`[data-fk=${fk}]`)?.focus({ preventScroll: true }) } // the Aceitar bar is always in view: focusing it must not scroll the photos away (live run 2026-12-10)
  function set(p: Partial<Pick<typeof ui, 'redo' | 'disc'>>, focus: string): void { Object.assign(ui, p); paint(); focusOn(focus) }
  async function redo(): Promise<void> {
    const note = el.querySelector<HTMLInputElement>('[data-fk=rv-note]')?.value.trim() ?? ''
    if (!note) { ctx.say('Escreva o que mudar primeiro.'); focusOn('rv-note'); return }
    await act({ a: 'redo', task: id, note }) // the room starts working again: the shell shows the Sala
  }
  async function discard(): Promise<void> {
    const r = await act({ a: 'discardTask', task: id, keep: true })
    if (r.ok) ctx.go({ task: null })
  }
  const click = (e: Event): void => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')
    if (!t) return
    switch (t.dataset.do) {
      case 'back': ctx.go({ task: null }); break
      case 'accept': void accept(); break
      case 'polish': void act({ a: 'polish', task: id }); break // the shell shows the Lapidar screen
      case 'redo': set({ redo: true, disc: false }, 'rv-note'); break
      case 'redo-go': void redo(); break
      case 'disc': set({ disc: true, redo: false }, 'rv-discno'); break
      case 'disc-no': set({ disc: false }, 'rv-disc'); break
      case 'disc-go': void discard(); break
      case 'preview': void act({ a: 'previewOk', task: id, command: t.dataset.cmd ?? '' }); break
      case 'open': ctx.openFile(t.dataset.file ?? ''); break
      case 'dismiss': void act({ a: 'dismissFinding', id: t.dataset.id ?? '', i: Number(t.dataset.i), on: true }, { quiet: true }); break
    }
  }
  const keydown = (e: KeyboardEvent): void => {
    if ((e.target as HTMLElement).dataset.fk !== 'rv-note') return
    if (e.key === 'Enter') { e.preventDefault(); void redo() }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); set({ redo: false }, 'rv-redo') } // in the line Esc closes it, it does not only leave the field
  }
  const toggle = (e: Event): void => { const d = e.target as HTMLElement; const k = d.dataset?.fold; if (k) { if ((d as HTMLDetailsElement).open) ui.open.add(k); else ui.open.delete(k) } }
  el.addEventListener('click', click)
  el.addEventListener('keydown', keydown)
  el.addEventListener('toggle', toggle, true)
  paint()
  return {
    update() { paint() },
    keys(e) {
      if (typing(e.target)) return false
      if (e.key === 'a') { void accept(); return true }
      if (e.key === 'z' && ui.pending) { document.querySelector<HTMLElement>('.k-toast [data-undo]')?.click(); return true } // Desfazer from the keyboard
      if (ui.pending) return false // while the merge waits, Refazer and Descartar are off
      if (e.key === 'l') { void act({ a: 'polish', task: id }); return true }
      if (e.key === 'r') { set({ redo: true, disc: false }, 'rv-note'); return true }
      if (e.key === 'x') { set({ disc: true, redo: false }, 'rv-discno'); return true }
      return false
    },
    back() { if (ui.arm) { ui.arm = false; paint(); focusOn('rv-accept'); return true } if (!ui.redo && !ui.disc) return false; const f = ui.redo ? 'rv-redo' : 'rv-disc'; set({ redo: false, disc: false }, f); return true },
    focus() { focusOn('rv-accept') },
    destroy() { clearTimeout(pendT); el.removeEventListener('click', click); el.removeEventListener('keydown', keydown); el.removeEventListener('toggle', toggle, true); el.replaceChildren() },
  }
}
