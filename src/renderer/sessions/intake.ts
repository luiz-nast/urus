// The Entrada: "Nova sala", Feature or Rápido, and "Make this a task" from Ask. The shell mounts it once in `el` (the .sx-sheet layer);
// it is hidden until open(). A dialog with its own focus trap. Esc and Ctrl Enter are handled here.
// Feature: "Começar já" makes the brain plan alone (mode plan), "Me interroga" lets it ask up to three questions (mode interview).
// The questions and the plan are shown in the Task view (task.ts), in the same look. Rápido: one step, no questions, no plan.
import './entrada.css'
import type { TaskMode } from '../../shared/board'
import { defaultCheck } from '../../shared/checks'
import { av, esc, trapTab } from '../kit'
import type { Ctx, IntakeHandle, IntakeOpts } from './ctx'
import { ic } from './parts'
import { SessionsStore } from './store'

export type Size = 'feature' | 'quick'
const SIZES: { m: Size; name: string; line: string }[] = [
  { m: 'feature', name: 'Feature', line: 'Vira uma sala com branch própria. Até 3 perguntas, já respondidas.' },
  { m: 'quick', name: 'Rápido', line: 'Sem pergunta e sem plano. Uma fatia só, direto pro builder.' },
]

/** The task title from what was typed: the first line, one space between words, at most 80 characters. */
const titleOf = (text: string): string => {
  const line = (text.split('\n').find((l) => l.trim()) ?? '').replace(/\s+/g, ' ').trim()
  return line.length > 80 ? line.slice(0, 79).replace(/\s+\S*$/, '') + '…' : line
}

const SMALL = /\b(typos?|rename|spelling|wording|copy|labels?|comments?|colou?rs?|padding|margin|message|acento|t[ií]tulo|texto|cor)\b/i
/** A hint, never a switch: a short ask about wording or looks suggests Rápido, a long brief looks like Feature. Length alone never nudges past the plan. */
export function suggest(text: string, size: Size): Size | null {
  const t = text.trim()
  if (!t) return null
  if (size === 'feature' && t.length <= 80 && !t.includes('\n') && SMALL.test(t)) return 'quick'
  if (size === 'quick' && (t.length > 220 || t.split('\n').length > 2)) return 'feature'
  return null
}

let draft = { text: '', size: 'feature' as Size } // what was typed when the sheet closed without starting: Esc never loses it

export function mountIntake(el: HTMLElement, ctx: Ctx): IntakeHandle {
  let on = false
  let size: Size = 'feature'
  let from: IntakeOpts['from']
  let seedTitle = ''
  let wantAsk = false // opened as "interview": Ctrl+Enter keeps that choice
  let busy: '' | 'go' | 'ask' = ''
  let back: HTMLElement | null = null
  let sugTimer = 0
  let box!: HTMLElement
  const q = <T extends HTMLElement>(s: string): T => el.querySelector<T>(s)!

  function proofDefault(): string {
    const snap = ctx.store.snap
    return snap?.trusted === false ? '' : defaultCheck(snap?.checks ?? [])
  }

  function fromBlock(): string {
    if (!from) return ''
    return `<div class="in-from">${av('scout', 'done', 28, { label: false })}<div class="in-fc"><b>Trazido do Pergunte</b><span>${esc(from.summary)} Edite à vontade. Feature vem marcada: "Me interroga" deixa você responder antes, e um check novo sempre espera o seu OK.</span>${from.files.length ? `<span class="in-files" role="list" aria-label="Arquivos que o Scout leu">${from.files.map((f) => `<span class="k-chip mono" role="listitem">${ic('file', 12)}${esc(/^([A-Za-z]:[\\/]|\/)/.test(f) ? f.split(/[\\/]/).pop()! : f)}</span>`).join('')}</span>` : ''}</div></div>`
  }

  function render(o: IntakeOpts): void {
    el.innerHTML = `<div class="en" role="dialog" aria-modal="true" aria-labelledby="in-h" tabindex="-1">
      <div class="rm-crumb"><button type="button" class="rm-back" data-in="cancel" aria-label="Voltar ao Andar (Esc)"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M8 1L3 6l5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>Andar</button><h1 id="in-h">${from ? 'Transformar em sala' : 'Nova sala'}</h1></div>
      <div class="en-col">
        <div class="en-mode in-modes" role="radiogroup" aria-label="Tamanho do pedido">${SIZES.map((x) => `<button type="button" class="in-mode" role="radio" data-mode="${x.m}" aria-checked="false" tabindex="-1"><b>${x.name}</b><span>${x.line}</span></button>`).join('')}</div>
        ${fromBlock()}
        <div class="en-field"><label for="in-tx"><small>O que você quer?</small></label><textarea id="in-tx" class="in-tx" rows="${from ? 3 : 1}" placeholder="Descreva do jeito que você contaria pra um colega" spellcheck="false" data-first></textarea></div>
        <div class="in-sug" aria-live="polite"></div>
        <div class="en-note"><span id="in-av"></span><span id="in-live"></span></div>
        <div class="en-plan" id="in-plan" hidden><h3>O que vai acontecer</h3><ol><li><i>1</i>Uma fatia só<em id="in-prova"></em></li></ol>
          <p class="en-sup"><b>Suposições</b> Nenhuma ainda: se o builder tiver alguma, ela aparece na sala e você corrige lá.</p>
          <div class="in-proof"><label for="in-proof">Comando de prova</label><input id="in-proof" class="sx-field mono" value="${esc(proofDefault())}" placeholder="npm test" spellcheck="false" autocomplete="off"></div></div>
        <p class="in-err" role="alert" hidden></p>
        <div class="en-acts">
          <button type="button" class="en-go" data-in="go" aria-describedby="in-why"></button>
          <button type="button" class="k-btn lg" data-in="ask"></button>
          <span class="en-hint" id="in-why"></span>
        </div>
      </div>
    </div>`
    box = q('.en')
    const tx = q<HTMLTextAreaElement>('.in-tx')
    tx.value = o.brief ?? o.title ?? (from ? '' : draft.text)
    paint()
    grow()
  }

  function paint(): void {
    const tx = q<HTMLTextAreaElement>('.in-tx')
    const proof = q<HTMLInputElement>('#in-proof')
    for (const b of el.querySelectorAll<HTMLElement>('.in-mode')) { const s = b.dataset.mode === size; b.setAttribute('aria-checked', String(s)); b.tabIndex = s ? 0 : -1 }
    const quick = size === 'quick'
    const empty = !tx.value.trim()
    const go = q<HTMLButtonElement>('[data-in=go]')
    const ask = q<HTMLButtonElement>('[data-in=ask]')
    go.className = `en-go${busy === 'go' ? ' load' : ''}`
    go.textContent = busy === 'go' ? 'Começando' : quick ? 'Começar' : 'Começar já'
    ask.hidden = quick
    ask.textContent = busy === 'ask' ? 'Chamando o cérebro' : 'Me interroga'
    for (const b of [go, ask]) b.setAttribute('aria-disabled', String(empty || !!busy))
    q('#in-why').innerHTML = empty
      ? 'Descreva o que você quer primeiro.'
      : quick ? 'Era grande? <button type="button" class="en-lnk" data-use="feature">Mudar pra Feature</button>' : 'Começar já deixa o cérebro planejar com as respostas que ele marcaria. Ctrl Enter.'
    q('#in-plan').hidden = !quick
    const p = proof.value.trim()
    const snap = ctx.store.snap
    q('#in-prova').textContent = p ? `prova: ${p}` : 'sem prova'
    q('#in-av').innerHTML = quick ? av('scout', 'working', 30, { label: false }) : av('brain', 'working', 30, { label: false })
    const live = q('#in-live')
    live.innerHTML = quick
      ? `É pequeno: cabe numa frase. Não tem pergunta nem plano. Vai direto pro builder.${p ? '' : snap?.trusted === false ? ' O projeto ainda não é de confiança, então esta fatia fica sem check.' : ' Ainda não achei um comando de prova, então esta fatia fica sem check. Escreva um abaixo.'}`
      : 'Eu leio o código em silêncio e monto o plano em fatias, cada uma com a sua prova. A sala abre sozinha quando o plano chega; só um check novo espera o seu OK. Prefere ser consultado? Me interroga faz até 3 perguntas.'
    live.parentElement!.classList.toggle('warn', quick && !p)
  }

  function grow(): void {
    const tx = q<HTMLTextAreaElement>('.in-tx')
    tx.style.height = 'auto'
    tx.style.height = Math.min(200, Math.max(tx.scrollHeight, from ? 84 : 30)) + 'px'
  }

  function pick(m: Size, focus = false): void {
    size = m
    paint()
    showSuggest()
    if (focus) q(`[data-mode=${m}]`).focus()
  }

  function showSuggest(): void {
    const s = suggest(q<HTMLTextAreaElement>('.in-tx').value, size)
    const w = q('.in-sug')
    if (!s || from) { w.replaceChildren(); return }
    const name = SIZES.find((x) => x.m === s)!.name
    w.innerHTML = `<span>${s === 'quick' ? 'Pedido pequeno? Rápido pula o plano.' : 'Esse pedido é grande. Use Feature pra aprovar o plano antes?'}</span><button type="button" class="k-btn sm" data-use="${s}">Usar ${name}</button>`
  }

  function fail(msg: string): void {
    const e = q('.in-err')
    e.hidden = !msg
    e.textContent = msg
  }

  async function submit(how: 'go' | 'ask' = 'go'): Promise<void> {
    if (busy) return
    const tx = q<HTMLTextAreaElement>('.in-tx')
    const text = tx.value.trim()
    if (!text) { ctx.say('Descreva o que você quer primeiro.'); tx.focus(); return }
    busy = how; fail(''); paint()
    const mode: TaskMode = size === 'quick' ? 'quick' : how === 'ask' ? 'interview' : 'plan'
    const check = mode === 'quick' ? q<HTMLInputElement>('#in-proof').value.trim() : undefined
    const r = await ctx.act({ a: 'task', mode, title: from && seedTitle ? seedTitle : titleOf(text), brief: text, check }, { quiet: true })
    busy = ''
    if (!r.ok) { if (on) { fail(`${r.msg} Seu texto foi mantido.`); paint() } return }
    const id = SessionsStore.taskIdOf(r.msg)
    const notStarted = id ? r.msg !== `${id} created.` : true // "T-5 created, but the brain did not start: ..."
    ctx.toast({ text: notStarted ? r.msg : mode === 'quick' ? `${id} começou. O builder trabalha numa cópia só dele.` : mode === 'plan' ? `${id} criada. O cérebro lê o código e a sala abre sozinha quando o plano chegar.` : `${id} criada. O cérebro vai te fazer algumas perguntas.` })
    close(false)
    draft = { text: '', size } // after close(), which keeps what was typed
    if (id) ctx.go({ task: id })
  }

  function close(restore = true): void {
    if (!on) return
    window.clearTimeout(sugTimer)
    if (!from) draft = { text: q<HTMLTextAreaElement>('.in-tx').value, size }
    on = false
    el.hidden = true
    el.replaceChildren()
    for (const s of el.parentElement?.children ?? []) s.removeAttribute('inert')
    const to = back?.isConnected ? back : el.parentElement?.querySelector<HTMLElement>('#sx-new')
    back = null
    if (restore) to?.focus()
  }

  el.addEventListener('input', (e) => {
    const t = e.target as HTMLElement
    if (t.classList.contains('in-tx')) {
      fail(''); paint(); grow()
      window.clearTimeout(sugTimer)
      sugTimer = window.setTimeout(() => { if (on) showSuggest() }, 600)
    } else if (t.id === 'in-proof') paint()
  })
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    const m = t.closest<HTMLElement>('.in-mode')
    if (m) { pick(m.dataset.mode as Size); if ((e as MouseEvent).detail > 0) q('.in-tx').focus(); return } // a mouse pick goes on to the text; a key pick stays on the card
    const u = t.closest<HTMLElement>('[data-use]')
    if (u) { pick(u.dataset.use as Size); q('.in-tx').focus(); return }
    const b = t.closest<HTMLElement>('[data-in]')?.dataset.in
    if (b === 'cancel') close()
    else if (b === 'go' || b === 'ask') void submit(b)
  })
  const onKey = (e: KeyboardEvent): boolean => {
    if (!on || e.isComposing) return false
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return true }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void submit(wantAsk && size === 'feature' ? 'ask' : 'go'); return true }
    if (e.key === 'Tab') { trapTab(e, box); return true }
    const n = Number(e.key)
    const t = e.target as HTMLElement
    const radio = t.closest<HTMLElement>('[role=radio]')
    const free = !t.closest('textarea,input') // focus on the body: the number keys pick the mode
    if ((radio || e.altKey || free) && !e.ctrlKey && !e.metaKey && n >= 1 && n <= 2) { e.preventDefault(); pick(SIZES[n - 1].m, !!radio); return true }
    const to = radio ? ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key] : undefined
    if (to) { e.preventDefault(); pick(SIZES[(SIZES.findIndex((x) => x.m === size) + to + SIZES.length) % SIZES.length].m, true); return true }
    return false
  }
  el.addEventListener('keydown', (e) => { onKey(e) })

  return {
    open(o = {}) {
      if (!on) back = document.activeElement as HTMLElement | null
      on = true
      from = o.from
      seedTitle = o.title ?? ''
      wantAsk = o.mode === 'interview'
      size = o.mode ? (o.mode === 'quick' ? 'quick' : 'feature') : from ? 'feature' : draft.size
      busy = ''
      render(o)
      for (const s of el.parentElement?.children ?? []) if (s !== el && s.id !== 'sx-live') s.setAttribute('inert', '') // the live region keeps announcing
      el.hidden = false
      const tx = q<HTMLTextAreaElement>('.in-tx')
      tx.focus()
      tx.setSelectionRange(tx.value.length, tx.value.length)
      showSuggest()
    },
    close() { close() },
    key: onKey,
    get isOpen() { return on },
  }
}
