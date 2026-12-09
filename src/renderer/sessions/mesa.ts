// The Mesa: one desk of the room, close up. On the left the stage (the wall line, the speech balloon, the desk, the last note of the mural);
// on the right what it does now, "E agora?", the files, the short log, what changed and "Mandar recado". Pure markup in mesaHTML().
// Esc goes back to the Sala. Order: the brain thread gives the log of the brain; the others read the history of their slice.
import './mesa.css'
import { buildMesa, speakerName, type MesaView } from '../../shared/room'
import type { Who } from '../../shared/andar'
import { av, esc } from '../kit'
import type { Ctx, ScreenHandle } from './ctx'
import { clock, renderKeep, tickTimers } from './parts'
import { tk } from './room'

const AGENTS: Who[] = ['brain', 'builder', 'reviewer']
export const isWho = (a: string | null): a is Who => AGENTS.includes(a as Who)
export const isSeat = (a: string | null): a is string => !!a // a Who or a lens (its mold name): a name that is not on the floor sends the Mesa back to the Sala

function msgLine(m: NonNullable<MesaView['last']>): string {
  return `<div class="ms-msg"><span class="mi">${m.from === 'you' ? '<span class="rm-you" aria-hidden="true">V</span>' : av(m.from, 'idle', 20, { label: false })}</span><div><i>${esc(clock(m.at))}</i> <b>${esc(speakerName(m.from))} → ${esc(speakerName(m.to))}</b><span>${esc(m.text)}</span></div></div>`
}

/** Pure markup of the Mesa. `extra` are the log lines the thread of the brain adds. */
export function mesaHTML(m: MesaView, extra: string[] = []): string {
  const lines = [...m.log.map((l) => `<i>${esc(clock(l.at))}</i> ${esc(l.text)}`), ...extra.map((t) => `<i>·</i> ${esc(t)}`)].slice(-7)
  const chips = m.chips.map((c) => `<span class="chip">${c.since ? `<span class="sx-tm" data-since="${c.since}"></span> ` : ''}${esc(c.text)}</span>`).join('')
  const dis = m.canNote ? '' : ' disabled'
  const you = m.state === 'waiting'
  return `<div class="rm-crumb"><button type="button" class="rm-back" data-do="back" data-fk="ms-back" aria-label="Voltar à Sala"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M8 1L3 6l5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg>Sala</button><h1>${esc(m.name)}</h1><span class="rm-sub">em ${esc(m.title)}</span><code>${esc(m.branch)}</code></div>
  <div class="ms-grid"><div class="ms-stage" data-you="${you ? 1 : 0}">
    <div class="ms-wall" aria-hidden="true"><div class="ms-wb"><h2>Pronto quando</h2><div class="l">${tk(m.req?.st ?? 'todo')}<span>${esc(m.req?.text ?? 'O cérebro ainda escreve as linhas.')}</span></div></div></div>
    <p class="ms-say"><span class="sr-only">${esc(m.name)} diz: </span>${esc(m.say)}</p>
    <div class="an-seat" data-a="${m.agent}" data-s="${m.state}"><div class="an-dk">${av(m.agent, m.state, 190, { label: false })}<span class="top"></span><span class="lap"></span><span class="leg l"></span><span class="leg r"></span></div><div class="an-nm"><b>${esc(m.name)}</b><span>${esc(m.line)}</span></div></div>
    <div class="ms-mu"><h2>Mural, última mensagem</h2>${m.last ? msgLine(m.last) : '<p class="ms-none">Ninguém falou com esta mesa ainda.</p>'}<p class="ho"><b>Entrega pra:</b> ${esc(m.to)}</p></div></div>
  <div class="ms-panel">
    <section class="ms-card"><h3>O que está fazendo agora</h3><p class="now">${esc(m.now)}</p><div class="chips">${chips}</div></section>
    <section class="ms-card eag"><h3>E agora?</h3><p>${esc(m.next)}</p></section>
    ${m.files.length ? `<section class="ms-card"><h3>Arquivos</h3><div class="files">${m.files.map((f) => `<div><span class="pa">${esc(f.path)}</span>${f.add ? `<span class="pl">+${f.add}</span>` : ''}${f.del ? `<span class="mi2">−${f.del}</span>` : ''}<em>${esc(f.note)}</em></div>`).join('')}</div></section>` : ''}
    ${m.out ? `<details open class="ms-diff ms-out"><summary>O que falhou${m.out.command ? `<span class="chip">${esc(m.out.command)}</span>` : ''}</summary><div><pre>${esc(m.out.output.length > 1800 ? m.out.output.slice(-1800) : m.out.output || 'Sem saída.')}</pre></div></details>` : ''}
    <section class="ms-card"><h3>Registro</h3><div class="log" role="log" aria-label="Registro de ${esc(m.name)}">${lines.map((l) => `${l}<br>`).join('')}<i>agora</i> <span class="cur" aria-hidden="true"></span></div></section>
    ${m.stat.length ? `<details open class="ms-diff"><summary>Ver o que mudou<span class="chip">${m.files.length} ${m.files.length === 1 ? 'arquivo' : 'arquivos'}</span></summary><div>${m.stat.map((l) => `<span class="dl">${esc(l)}</span>`).join('')}</div></details>` : ''}
    <div class="ms-say2"><input class="ms-in" data-keep data-fk="ms-note" aria-label="Recado" placeholder="${m.canNote ? `Mandar um recado pro ${esc(m.name)}` : m.agent === 'brain' ? `O ${esc(m.name)} lê recados quando termina a vez dele` : m.state === 'waiting' || m.agent === 'builder' || m.agent === 'reviewer' ? `O ${esc(m.name)} ainda não lê recados durante a fatia` : `A ${esc(m.name)} só olha: não lê recados`}" maxlength="500"${dis}><button type="button" class="an-btn pr" data-do="note"${dis}>Mandar recado</button>${m.canStop ? '<button type="button" class="an-btn" data-do="stop" data-fk="ms-stop">Parar</button>' : ''}</div>
    ${m.canStop ? '<p class="ms-hint">Parar termina esta tentativa. Dá pra tentar de novo depois.</p>' : ''}
  </div></div>`
}

export function mountMesa(ctx: Ctx, id: string, agent: string): ScreenHandle {
  const el = ctx.el
  const view = (): MesaView | null => { const s = ctx.store.snap; const m = s ? buildMesa(s, id, agent, ctx.store.sel.step) : null; if (m && ctx.store.threads.get(sid())?.state.running) m.canNote = false; return m }
  const sid = (): string => ctx.store.task(id)?.sessionId ?? ''
  const threadLines = (): string[] => {
    if (agent !== 'brain') return []
    const items = ctx.store.threads.get(sid())?.state.items ?? []
    return items.flatMap((it) => (it.k === 'tool' ? [it.summary] : it.k === 'text' ? [it.text.split('\n').find((x) => x.trim())?.trim().slice(0, 90) ?? ''] : [])).filter(Boolean).slice(-6)
  }
  function paint(): void {
    const m = view()
    if (!m) { queueMicrotask(() => ctx.go({ agent: null })); return } // the desk is gone: back to the Sala, after the mount
    if (agent === 'brain' && sid() && !ctx.store.threads.has(sid())) void ctx.store.openThread(sid())
    renderKeep(el, `<div class="an rm ms">${mesaHTML(m, threadLines())}</div>`)
    tickTimers(el)
  }
  async function note(): Promise<void> {
    const inp = el.querySelector<HTMLInputElement>('.ms-in')
    const text = inp?.value.trim()
    if (!inp || !text) return
    const r = await ctx.store.send(sid(), text)
    if (r.ok) { inp.value = ''; ctx.toast({ text: `Recado enviado pro ${speakerName(agent)}.` }) }
  }
  const click = (e: Event): void => {
    const d = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')?.dataset.do
    if (d === 'back') ctx.go({ agent: null })
    else if (d === 'note') void note()
    else if (d === 'stop') { const m = view(); if (m?.cardId) void ctx.act({ a: 'stop', id: m.cardId }); else if (sid()) void ctx.store.stopThread(sid()) }
  }
  const keydown = (e: KeyboardEvent): void => { if (e.key === 'Enter' && (e.target as HTMLElement).classList.contains('ms-in')) { e.preventDefault(); void note() } }
  el.addEventListener('click', click)
  el.addEventListener('keydown', keydown)
  paint()
  return {
    update() { paint() },
    tick() { tickTimers(el) },
    keys(e) {
      if (e.key !== 'i') return false
      const inp = el.querySelector<HTMLInputElement>('.ms-in:not([disabled])')
      if (!inp) return false
      inp.focus()
      return true
    },
    back() { ctx.go({ agent: null }); return true },
    focus() { el.querySelector<HTMLElement>('.rm-back')?.focus({ preventScroll: true }) },
    destroy() { el.removeEventListener('click', click); el.removeEventListener('keydown', keydown); el.replaceChildren() },
  }
}
