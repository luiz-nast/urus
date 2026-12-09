// Studio: the cast on a big floor, then the house rules (autonomy, reviewer, parallel tasks), the work (run, spend),
// the loop in numbers and the checks Urus found. Every control is an act; there is no Save button.
import type { DetectedCheck } from '../../shared/checks'
import { RISKY_FILES, RISKY_LINES, type Autonomy, type ReviewPolicy } from '../../shared/review'
import type { MoldDto } from '../../shared/molds'
import type { LoopNumbers } from '../../shared/tasks'
import { groupHTML, groupValue } from '../kit'
import type { Ctx, ScreenHandle } from './ctx'
import { floorHTML } from './floor'
import { ago, age, agentOf, esc, face, ic, kbd, money, plural, renderKeep, rove, tickTimers } from './parts'

const AUTONOMY: { value: Autonomy; label: string; hint: string; say: string }[] = [
  { value: 'ask', label: 'Perguntar antes de mudar', hint: 'O Claude pergunta antes de editar ou rodar qualquer coisa.', say: 'Autonomia agora: perguntar antes de mudar.' },
  { value: 'edits', label: 'Editar na cópia da sala', hint: 'As edições seguem dentro da cópia própria da sala. O resto ainda pergunta.', say: 'Autonomia agora: editar na cópia da sala.' },
]
const REVIEWER: { value: ReviewPolicy; label: string; say: string }[] = [
  { value: 'off', label: 'Desligado', say: 'Leitura desligada: o check é a prova.' },
  { value: 'risky', label: 'Arriscadas ou sem check', say: 'Fatia arriscada, grande ou sem check ganha uma leitura do diff.' },
  { value: 'always', label: 'Sempre', say: 'Toda fatia ganha uma leitura do diff.' },
]
const PARALLEL = [1, 2, 3]
const FROM_NOW = ' Vale a partir da próxima fatia que começar.'

/** the three tiles of the loop, or the honest "not enough yet" */
export function loopHTML(l: LoopNumbers): string {
  if (l.accepted < 3) return `<p class="sx-sd-note">Ainda há poucas salas. Os números aparecem com 3 salas mescladas (${l.accepted} até agora).</p>`
  const tile = (name: string, value: string, line: string): string => `<div class="sx-sd-tile"><span class="nm">${name}</span><b>${esc(value)}</b><span class="ln">${line}</span></div>`
  return `<div class="sx-sd-tiles">
    ${tile('Devolvidas', l.sendBackRate === null ? 'n/d' : `${Math.round(l.sendBackRate * 100)}%`, 'das fatias revisadas voltaram ao menos uma vez. Menos é melhor.')}
    ${tile('Tempo até aceitar', l.medianAcceptMs === null ? 'n/d' : age(0, l.medianAcceptMs), 'mediana, da sala até a mesclagem. Menos tempo indica briefs claros e diffs pequenos.')}
    ${tile('Custo por sala', l.costPerAccepted === null ? 'n/d' : money(l.costPerAccepted), 'nas salas mescladas. Menos é melhor.')}
  </div>
  <p class="sx-sd-note">Baseado em ${plural(l.accepted, 'sala mesclada', 'salas mescladas')}.${l.accepted < 10 ? ' Poucas salas para chamar de tendência.' : ''}</p>`
}

function moldHTML(m: MoldDto): string {
  return `<li class="sx-sd-mold" data-on="${m.on}"><span class="fc">${face(agentOf(m.name), 'idle', 36)}</span><div class="bd">
    <div class="sx-row wrap"><b>${esc(m.name)}</b><span class="k-chip mono">${esc(m.model)}</span><span class="k-chip">${m.scope === 'project' ? 'Este projeto' : 'Todos os projetos'}</span></div>
    <p>${esc(m.description)}</p>
    <div class="sx-row wrap">${m.tools.map((t) => `<span class="k-chip mono">${esc(t)}</span>`).join('')}<span class="sx-sd-use">${m.on ? 'O chef pode usar' : 'Desligado'}</span></div></div></li>`
}

export function mountStudio(ctx: Ctx): ScreenHandle {
  const { store, el } = ctx
  el.innerHTML = `<div class="sx-sd">
    <div class="sx-sd-floor" id="sx-sd-floor"></div>
    <div class="sx-sd-cols">
      <div class="sx-sd-col" id="sx-sd-rules"></div>
      <div class="sx-sd-col" id="sx-sd-work"></div>
    </div>
  </div>`
  const q = (id: string): HTMLElement => el.querySelector<HTMLElement>(`#${id}`)!
  const floor = q('sx-sd-floor'), rules = q('sx-sd-rules'), work = q('sx-sd-work')

  /** renderKeep, plus focus back on a desk or a radio (renderKeep only knows data-fk) */
  function paint(box: HTMLElement, html: string): void {
    const a = document.activeElement as HTMLElement | null
    const inside = a && box.contains(a) ? a : null
    const radio = inside?.closest<HTMLElement>('[role=radio]')
    const desk = inside?.closest<HTMLElement>('[data-desk]')
    const sel = radio ? `#${radio.closest('[data-kgroup]')?.id} [data-v="${CSS.escape(radio.dataset.v ?? '')}"]` : desk ? `[data-desk="${CSS.escape(desk.dataset.desk ?? '')}"]` : ''
    if (!renderKeep(box, html)) return
    if (sel) box.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true })
  }

  const stops = (): HTMLElement[] => [...floor.querySelectorAll<HTMLElement>('[data-desk]')]
  function setStop(on: HTMLElement | undefined): void { stops().forEach((x) => { x.tabIndex = x === on ? 0 : -1 }) }

  function paintFloor(): void {
    const last = store.askRows()[0]
    // now: 0 keeps the markup the same from one second to the next (the clocks are set by tickTimers), so a redraw only happens on a real change
    paint(floor, floorHTML(store.desks(), 'band', { last: last ? `Última conversa ${ago(last.modified)}` : '', now: 0 }))
    const keep = stops().find((x) => x === document.activeElement)
    setStop(keep ?? stops()[0])
    tickTimers(floor)
  }

  function paintRules(): void {
    const s = store.snap
    if (!s) return
    const aut = groupHTML({ id: 'sx-sd-aut', label: 'Autonomia', kind: 'chips', value: s.autonomy, items: AUTONOMY.map((a) => ({ value: a.value, label: a.label, hint: a.hint, disabled: !s.trusted && a.value === 'edits' })) })
    const rev = groupHTML({ id: 'sx-sd-rev', label: 'Leitura', value: s.reviewer, items: REVIEWER.map((r) => ({ value: r.value, label: r.label })) })
    const par = groupHTML({ id: 'sx-sd-par', label: 'Salas em paralelo', value: String(s.parallel), items: PARALLEL.map((n) => ({ value: String(n), label: String(n) })) })
    paint(rules, `<section class="sx-card sx-sd-rule" aria-labelledby="sx-sd-h-aut">
        <h2 id="sx-sd-h-aut">${ic('lock', 16)}Autonomia</h2>
        ${aut}
        ${s.trusted ? '' : '<p class="sx-sd-note">As edições ficam desligadas até você confiar neste projeto. Use o aviso no topo.</p>'}
        <p class="sx-sd-lock">${ic('lock', 14)}<span><b>Sempre ligado, não importa o que você escolher.</b> Dar push num remoto e apagar fora da cópia da sala são bloqueados. Sua pasta nunca é tocada enquanto uma sala roda.</span></p>
      </section>
      <section class="sx-card sx-sd-rule" aria-labelledby="sx-sd-h-rev">
        <h2 id="sx-sd-h-rev">${ic('eye', 16)}Leitura</h2>
        ${rev}
        <p class="sx-sd-note">Uma leitura nova olha o plano e o diff, só leitura, e ignora estilo. O check é a prova; a leitura entra só quando a fatia é arriscada, fica sem check ou você pede. Arriscada ou grande é mais de ${RISKY_FILES} arquivos ou ${RISKY_LINES} linhas mudadas.</p>
      </section>
      <section class="sx-card sx-sd-rule" aria-labelledby="sx-sd-h-par">
        <h2 id="sx-sd-h-par">${ic('loop', 16)}Salas em paralelo</h2>
        ${par}
        <p class="sx-sd-note">Quantas salas rodam ao mesmo tempo, cada uma na própria cópia.${s.parallel === 3 ? ' Mais salas juntas é mais para revisar. Fique em 1 ou 2 se você revisa devagar.' : ''}</p>
      </section>
      <p class="sx-sd-note">As mudanças valem na hora. Não há botão Salvar.</p>`)
  }

  // the one filled primary, chosen by data: run what is ready, else the things that wait for you, else a new task
  function primary(): string {
    const s = store.snap!
    if (s.queued > 0 && !s.running) return `<button type="button" class="k-btn pri" data-fk="run" data-run>${ic('play', 14)}Rodar ${plural(s.queued, 'fatia pronta', 'fatias prontas')}</button>`
    if (s.needs.length) return `<button type="button" class="k-btn pri" data-fk="needs" data-tasks>${ic('bell', 14)}${s.needs.length === 1 ? '1 coisa precisa' : `${s.needs.length} coisas precisam`} de você</button>`
    return `<button type="button" class="k-btn pri" data-fk="new" data-new>${ic('plus', 14)}Falar com o chef${kbd('n')}</button>`
  }
  const openSteps = () => store.snap?.cards.filter((c) => !c.check && c.status !== 'done') ?? []

  function checksHTML(cs: DetectedCheck[], trusted: boolean): string {
    if (!trusted) return `<p class="sx-sd-note">Os checks ficam desligados até você confiar neste projeto. Use o aviso no topo.</p>`
    if (!cs.length) return `<p class="sx-sd-note">Nenhum check encontrado. Sala sem check faz de você o teste. Uma fatia ainda pode ganhar um à mão, no plano.</p>`
    const n = openSteps().length
    return `<ul class="sx-sd-checks" aria-label="Checks encontrados">${cs.map((c, i) => `<li><span class="nm">${esc(c.kind)}</span><code>${esc(c.command)}</code><span class="from">${esc(c.from)}</span>${n ? `<button type="button" class="k-btn sm" data-fk="use${i}" data-use="${esc(c.command)}">Usar em ${plural(n, 'fatia')}</button>` : '<span class="from">Nenhuma fatia precisa</span>'}</li>`).join('')}</ul>
      <p class="sx-sd-note">O Urus leu estes nos arquivos do projeto. "Usar" dá o comando a toda fatia aberta sem check.</p>`
  }

  function paintWork(): void {
    const s = store.snap
    if (!s) return
    const running = s.running ? store.card(s.running) : undefined
    const state = running ? `Rodando agora: ${esc(running.title)}.` : s.queued ? `${plural(s.queued, 'fatia')} pronta${s.queued === 1 ? '' : 's'} para rodar.` : 'Nada pronto para rodar.'
    paint(work, `<section class="sx-card sx-sd-run" aria-labelledby="sx-sd-h-run">
        <h2 id="sx-sd-h-run">${ic('spark', 16)}Trabalho</h2>
        <p class="sx-sd-big">Você gastou ${esc(money(s.spent))} hoje.</p>
        <p class="sx-sd-note">${state}${s.commits ? '' : ' O projeto ainda não tem commit: o Urus pede um quando a sala começar.'}</p>
        <div class="sx-row wrap">${primary()}</div>
      </section>
      <section class="sx-card" aria-labelledby="sx-sd-h-chk">
        <h2 id="sx-sd-h-chk">${ic('check', 16)}Checks encontrados</h2>
        ${checksHTML(s.checks, s.trusted)}
      </section>
      <section class="sx-card" aria-labelledby="sx-sd-h-m">
        <h2 id="sx-sd-h-m">${ic('spark', 16)}Agentes</h2>
        ${store.molds.length ? `<ul class="sx-sd-molds">${store.molds.map(moldHTML).join('')}</ul>` : '<p class="sx-sd-note">Nenhum agente em .claude/agents.</p>'}
        <p class="sx-sd-note">Só leitura aqui. São arquivos simples em .claude/agents.</p>
      </section>`)
  }

  function paintAll(): void {
    paintFloor(); paintRules(); paintWork()
  }

  // ---- settings ----
  async function change(patch: { autonomy?: Autonomy; reviewer?: ReviewPolicy; parallel?: number }, say: string, undo: typeof patch): Promise<void> {
    const r = await ctx.act({ a: 'settings', ...patch }, { quiet: true })
    if (!r.ok) { delete rules.dataset.sig; paintRules(); return } // the control shows what the board still says
    ctx.say(say)
    ctx.toast({ text: say, undoText: 'Desfazer', undo: () => { void ctx.act({ a: 'settings', ...undo }, { quiet: true }) } })
  }
  rules.addEventListener('change', (e) => {
    const g = e.target as HTMLElement
    const s = store.snap
    if (!s || !g.matches('[data-kgroup]')) return
    const v = groupValue(g)
    if (g.id === 'sx-sd-aut') { const a = AUTONOMY.find((x) => x.value === v); if (a) void change({ autonomy: a.value }, a.say + FROM_NOW, { autonomy: s.autonomy }) }
    else if (g.id === 'sx-sd-rev') { const r = REVIEWER.find((x) => x.value === v); if (r) void change({ reviewer: r.value }, `${r.say} Vale para as salas daqui em diante.`, { reviewer: s.reviewer }) }
    else if (g.id === 'sx-sd-par') void change({ parallel: Number(v) }, `Até ${plural(Number(v), 'sala')} ao mesmo tempo.${FROM_NOW}`, { parallel: s.parallel })
  })

  // ---- the work and the checks ----
  work.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement
    if (t.closest('[data-run]')) void ctx.act({ a: 'run' })
    else if (t.closest('[data-tasks]')) ctx.go({ tab: 'tasks', task: null })
    else if (t.closest('[data-new]')) { ctx.go({ tab: 'tasks', task: null }); document.getElementById('bal-tx')?.focus({ preventScroll: true }) }
    else {
      const b = t.closest<HTMLElement>('[data-use]')
      if (!b) return
      const command = b.dataset.use ?? ''
      const ids = openSteps().map((c) => c.id)
      let done = 0
      for (const id of ids) if ((await ctx.act({ a: 'setcheck', id, command }, { quiet: true })).ok) done++
      if (!done) return
      const say = `${command} agora é o check de ${plural(done, 'fatia')}.`
      ctx.say(say)
      ctx.toast({ text: say, undoText: 'Desfazer', undo: () => { for (const id of ids) void ctx.act({ a: 'setcheck', id, command: '' }, { quiet: true }) } })
    }
  })

  // ---- the floor: one tab stop, h l and arrows move, Enter opens ----
  function open(d: HTMLElement | null): void {
    if (!d) return
    if (d.dataset.task) ctx.go({ task: d.dataset.task })
    else if (d.dataset.a === 'scout') ctx.go({ tab: 'ask' })
    else ctx.say(`${d.getAttribute('aria-label') ?? 'Esta mesa'}. Nada para abrir ainda.`)
  }
  floor.addEventListener('click', (e) => open((e.target as HTMLElement).closest<HTMLElement>('[data-desk]')))
  floor.addEventListener('keydown', (e) => {
    const d = (e.target as HTMLElement).closest<HTMLElement>('[data-desk]')
    if (d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(d) }
  })
  floor.addEventListener('focusin', (e) => setStop((e.target as HTMLElement).closest<HTMLElement>('[data-desk]') ?? undefined))

  paintAll()
  return {
    update: paintAll,
    keys(e) {
      const a = document.activeElement as HTMLElement | null
      if (!a || !el.contains(a) || e.ctrlKey || e.altKey || e.metaKey) return false
      if (floor.contains(a)) return rove(e, floor, '[data-desk]', { horizontal: true })
      const g = a.closest<HTMLElement>('[data-kgroup]')
      if (g && /^[1-9]$/.test(e.key)) { const r = g.querySelectorAll<HTMLElement>('[role=radio]:not([disabled])')[Number(e.key) - 1]; if (r) { r.click(); r.focus(); return true } }
      return false
    },
    focus() { (stops().find((x) => x.tabIndex === 0) ?? stops()[0])?.focus() },
    tick() { tickTimers(floor) },
    destroy() { el.replaceChildren() },
  }
}
