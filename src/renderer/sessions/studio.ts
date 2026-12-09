// The Chef tab: one line that says where things stand, the three controls (how much to spend, how many at once, how much to be asked),
// what the kitchen is doing now, the spend, and "Mais ajustes" (closed): reading by another model, autonomy, agents and the checks Urus found.
// Every control is an act; there is no Save button.
import { buildAndar } from '../../shared/andar'
import type { BoardAct, ProposedMold } from '../../shared/board'
import { ASKING_LEVELS, chefSummary, SPEND, spendOf, usd, type SpendId } from '../../shared/chef'
import type { DetectedCheck } from '../../shared/checks'
import { RISKY_FILES, RISKY_LINES, type Autonomy, type ReviewPolicy } from '../../shared/review'
import type { Asking } from '../../shared/triagem'
import type { MoldDto } from '../../shared/molds'
import type { LoopNumbers } from '../../shared/tasks'
import { av, groupHTML, groupValue } from '../kit'
import type { Ctx, ScreenHandle } from './ctx'
import { age, agentOf, esc, face, ic, money, plural, renderKeep, rove } from './parts'

const AUTONOMY: { value: Autonomy; label: string; hint: string; say: string }[] = [
  { value: 'ask', label: 'Perguntar antes de mudar', hint: 'O dev pergunta antes de editar ou rodar qualquer coisa.', say: 'Autonomia agora: perguntar antes de mudar.' },
  { value: 'edits', label: 'Editar na cópia da sala', hint: 'As edições seguem dentro da cópia própria da sala. O resto ainda pergunta.', say: 'Autonomia agora: editar na cópia da sala.' },
]
const REVIEWER: { value: ReviewPolicy; label: string; say: string }[] = [
  { value: 'off', label: 'Desligada', say: 'Leitura desligada: o check é a prova.' },
  { value: 'risky', label: 'Arriscadas ou sem check', say: 'Fatia arriscada, grande ou sem check ganha uma leitura do diff.' },
  { value: 'always', label: 'Sempre', say: 'Toda fatia ganha uma leitura do diff.' },
]
const PARALLEL = [1, 2, 3]
const KITCHEN = 5 // rooms listed in "Na cozinha agora"; the Escritório has the rest
const FROM_NOW = ' Vale a partir da próxima fatia que começar.'
const LOCK = 'Travado: este projeto veio de fora do Urus, então o chef pergunta antes de mudar qualquer coisa. Use o aviso no topo para confiar.'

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

function proposalHTML(m: ProposedMold): string {
  return `<li class="sx-sd-mold" data-prop="${esc(m.name)}"><span class="fc">${face(agentOf(m.name), 'idle', 36)}</span><div class="bd">
    <div class="sx-row wrap"><b>${esc(m.name)}</b><span class="k-chip mono">${esc(m.model)}</span><span class="k-chip">Proposto pelo chef</span></div>
    <p>${esc(m.description)}</p>
    <div class="sx-row wrap">${m.tools.map((t) => `<span class="k-chip mono">${esc(t)}</span>`).join('')}</div>
    <div class="sx-row wrap"><button type="button" class="k-btn sm pri" data-mold="approve">Aprovar</button><button type="button" class="k-btn sm" data-mold="reject">Recusar</button></div></div></li>`
}

export function mountStudio(ctx: Ctx): ScreenHandle {
  const { store, el } = ctx
  el.innerHTML = `<div class="sx-sd">
    <header class="sx-sd-hd"><h1>Chef</h1><p class="sx-sd-sum" id="sx-sd-sum" aria-live="polite"></p></header>
    <div class="sx-sd-cols">
      <section class="sx-card sx-sd-ctls" id="sx-sd-ctls" aria-label="Ajustes principais"></section>
      <div class="sx-sd-col"><section class="sx-card" id="sx-sd-kit" aria-labelledby="sx-sd-h-kit"></section><section class="sx-card" id="sx-sd-spend" aria-labelledby="sx-sd-h-spend"></section></div>
    </div>
    <div id="sx-sd-more"></div>
  </div>`
  const q = (id: string): HTMLElement => el.querySelector<HTMLElement>(`#${id}`)!
  const sum = q('sx-sd-sum'), ctls = q('sx-sd-ctls'), kit = q('sx-sd-kit'), spend = q('sx-sd-spend'), more = q('sx-sd-more')
  let moreOpen = false
  let propsSeen = false // opened once for the waiting proposals; the owner may close it again

  /** renderKeep, plus focus back on a radio (renderKeep only knows data-fk) */
  function paint(box: HTMLElement, html: string): void {
    const a = document.activeElement as HTMLElement | null
    const radio = a && box.contains(a) ? a.closest<HTMLElement>('[role=radio]') : null
    const sel = radio ? `#${radio.closest('[data-kgroup]')?.id} [data-v="${CSS.escape(radio.dataset.v ?? '')}"]` : ''
    if (!renderKeep(box, html)) return
    if (sel) box.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true })
  }

  function control(o: { id: string; title: string; hint: string; items: { value: string; label: string; disabled?: boolean }[]; value: string; note: string; locked?: boolean }): string {
    return `<div class="sx-sd-ctl"><h2 id="${o.id}-h">${o.title}</h2><p class="sx-sd-note">${o.hint}</p>
      ${groupHTML({ id: o.id, label: o.title, value: o.value, items: o.items.map((i) => ({ ...i, disabled: i.disabled || o.locked })) })}
      <p class="sx-sd-note" id="${o.id}-n">${o.note}</p></div>`
  }

  function paintCtls(): void {
    const s = store.snap
    if (!s) return
    const lvl = spendOf(s.cardCap, s.roomCap)
    const spendItems: { value: string; label: string; disabled?: boolean }[] = SPEND.map((x) => ({ value: x.id, label: `${x.label} · ${usd(x.card)}` }))
    if (lvl === 'custom') spendItems.push({ value: 'custom', label: `Personalizado · ${usd(s.cardCap)}`, disabled: true })
    const cur = ASKING_LEVELS.find((l) => l.id === s.asking) ?? ASKING_LEVELS[1]
    const line = chefSummary({ card: s.cardCap, parallel: s.parallel, asking: s.asking })
    if (sum.textContent !== line) sum.textContent = line // aria-live: only announce a real change
    paint(ctls, `${control({ id: 'sx-sd-spd', title: 'Quanto gastar por pedido', hint: 'O teto de uma fatia. A conversa com o chef tem o teto da sala.', items: spendItems, value: lvl,
        note: `Cada fatia até ${usd(s.cardCap)}; cada sala até ${usd(s.roomCap)}.${lvl === 'custom' ? ' Um valor que você mesmo guardou: escolha um nível para trocar.' : ''}` })}
      ${control({ id: 'sx-sd-par', title: 'Quantos ao mesmo tempo', hint: 'Salas que rodam juntas, cada uma na própria cópia.', items: PARALLEL.map((n) => ({ value: String(n), label: n === 1 ? '1 sala' : `${n} salas` })), value: String(s.parallel),
        note: s.parallel === 3 ? 'Mais salas juntas é mais para revisar. Fique em 1 ou 2 se você revisa devagar.' : 'Tudo vale na hora. Não há botão Salvar.' })}
      ${control({ id: 'sx-sd-ask', title: 'Quanto me perguntar', hint: 'Até onde o chef decide sozinho antes de falar com você.', items: ASKING_LEVELS.map((l) => ({ value: l.id, label: l.label })), value: s.asking, locked: !s.trusted,
        note: s.trusted ? `${esc(cur.hint)} Pode fazer espera por você em qualquer nível, e um check novo nunca roda sem o seu OK.` : `${ic('lock', 14)} ${esc(LOCK)}` })}`)
  }

  function paintKitchen(): void {
    const s = store.snap
    if (!s) return
    const busy = (r: { seats: { state: string }[] }): number => Number(r.seats.some((x) => x.state === 'working'))
    const rooms = buildAndar(s).rooms.sort((a, b) => busy(b) - busy(a) || Number(b.you) - Number(a.you)) // where a dev works now first (Precisa de você already lists the owner's rooms), then the owner's
    const row = (r: (typeof rooms)[number]): string => {
      const seat = r.seats.find((x) => x.state === 'waiting') ?? r.seats.find((x) => x.state === 'working') ?? r.seats[r.seats.length - 1]
      return `<li><button type="button" class="sx-sd-room"${r.you ? ' data-you' : ''} data-fk="k-${esc(r.id)}" data-room="${esc(r.id)}" aria-label="${esc(`${r.title}, ${r.label}. ${r.now}`)}">${av(seat.agent, seat.state, 36, { label: false })}<span class="tx"><b>${esc(r.title)}</b><span>${esc(r.now)}</span></span><span class="sx-sd-pill">${esc(r.label)}</span></button></li>`
    }
    paint(kit, `<h2 id="sx-sd-h-kit">${ic('spark', 16)}Na cozinha agora</h2>
      ${rooms.length ? `<ul class="sx-sd-rooms">${rooms.slice(0, KITCHEN).map(row).join('')}</ul>${rooms.length > KITCHEN ? `<p class="sx-sd-note">e mais ${plural(rooms.length - KITCHEN, 'sala')} no Escritório.</p>` : ''}` : '<p class="sx-sd-note">A cozinha está vazia. Fale com o chef no balcão do Escritório.</p>'}`)
  }

  function paintSpend(): void {
    const s = store.snap
    if (!s) return
    const u = s.usage
    paint(spend, `<h2 id="sx-sd-h-spend">${ic('spark', 16)}Gasto</h2>
      <p class="sx-sd-big">Hoje: ${esc(usd(s.spent))}</p>
      ${u ? `<p class="sx-sd-note">Semana: ${Math.round(u.week)}% do plano do Claude</p><span class="k-meter sx-sd-meter${u.week > 80 ? ' warm' : ''}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(u.week)}" aria-label="Uso da semana do plano do Claude"><i style="width:${Math.min(100, Math.round(u.week))}%"></i></span>` : '<p class="sx-sd-note">A barra do plano aparece quando o app do Claude está aberto neste computador.</p>'}`)
  }

  const openSteps = () => store.snap?.cards.filter((c) => !c.check && c.status !== 'done') ?? []

  function checksHTML(cs: DetectedCheck[], trusted: boolean): string {
    if (!trusted) return `<p class="sx-sd-note">Os checks ficam desligados até você confiar neste projeto. Use o aviso no topo.</p>`
    if (!cs.length) return `<p class="sx-sd-note">Nenhum check encontrado. Sala sem check faz de você o teste. Uma fatia ainda pode ganhar um à mão, no plano.</p>`
    const n = openSteps().length
    return `<ul class="sx-sd-checks" aria-label="Checks encontrados">${cs.map((c, i) => `<li><span class="nm">${esc(c.kind)}</span><code>${esc(c.command)}</code><span class="from">${esc(c.from)}</span>${n ? `<button type="button" class="k-btn sm" data-fk="use${i}" data-use="${esc(c.command)}">Usar em ${plural(n, 'fatia')}</button>` : '<span class="from">Nenhuma fatia precisa</span>'}</li>`).join('')}</ul>
      <p class="sx-sd-note">O Urus leu estes nos arquivos do projeto. "Usar" dá o comando a toda fatia aberta sem check. É o único jeito de um comando novo rodar, e só com o seu clique.</p>`
  }

  function paintMore(): void {
    const s = store.snap
    if (!s) return
    const aut = groupHTML({ id: 'sx-sd-aut', label: 'Autonomia', kind: 'chips', value: s.autonomy, items: AUTONOMY.map((a) => ({ value: a.value, label: a.label, hint: a.hint, disabled: !s.trusted && a.value === 'edits' })) })
    const rev = groupHTML({ id: 'sx-sd-rev', label: 'Leitura por outro modelo', value: s.reviewer, items: REVIEWER.map((r) => ({ value: r.value, label: r.label })) })
    if (s.molds.length && !propsSeen) { moreOpen = true; propsSeen = true } // a proposal waits: Mais ajustes opens on it (the Andar's "Aprovar" lands here)
    if (!s.molds.length) propsSeen = false
    paint(more, `<details class="sx-card sx-sd-more" id="sx-sd-det"${moreOpen ? ' open' : ''}><summary>Mais ajustes <span class="sx-sd-sub">leitura, autonomia, agentes e checks</span>${ic('chevd', 16)}</summary>
      <div class="sx-sd-grid">
        <div class="sx-sd-ctl"><h2>${ic('eye', 16)}Leitura por outro modelo</h2>${rev}
          <p class="sx-sd-note">O check é a prova. Uma leitura do diff entra só quando a fatia é arriscada (mais de ${RISKY_FILES} arquivos ou ${RISKY_LINES} linhas), fica sem check ou você pede.</p></div>
        <div class="sx-sd-ctl"><h2>${ic('lock', 16)}Autonomia</h2>${aut}
          ${s.trusted ? '' : '<p class="sx-sd-note">As edições ficam desligadas até você confiar neste projeto. Use o aviso no topo.</p>'}
          <p class="sx-sd-lock">${ic('lock', 14)}<span><b>Sempre ligado, não importa o que você escolher.</b> Dar push num remoto e apagar fora da cópia da sala são bloqueados. Sua pasta nunca é tocada enquanto uma sala roda.</span></p></div>
        <div class="sx-sd-ctl wide"><h2>${ic('spark', 16)}Agentes</h2>
          ${s.molds.length ? `<h3 class="sx-sd-h3" id="sx-sd-props">Esperam sua aprovação</h3><ul class="sx-sd-molds">${s.molds.map(proposalHTML).join('')}</ul><h3 class="sx-sd-h3">Já no projeto</h3>` : ''}
          ${store.molds.length ? `<ul class="sx-sd-molds">${store.molds.map(moldHTML).join('')}</ul>` : '<p class="sx-sd-note">Nenhum agente em .claude/agents.</p>'}
          <p class="sx-sd-note">Os devs e ajudantes que o chef pode chamar. Só leitura aqui: são arquivos simples em .claude/agents.</p></div>
        <div class="sx-sd-ctl wide"><h2 id="sx-sd-h-chk">${ic('check', 16)}Checks encontrados</h2>${checksHTML(s.checks, s.trusted)}</div>
      </div></details>`)
  }

  function paintAll(): void { paintCtls(); paintKitchen(); paintSpend(); paintMore() }

  // ---- settings ----
  async function change(patch: Omit<Extract<BoardAct, { a: 'settings' }>, 'a'>, say: string, undo: typeof patch | null): Promise<void> {
    const r = await ctx.act({ a: 'settings', ...patch }, { quiet: true })
    if (!r.ok) { for (const b of [ctls, more]) delete b.dataset.sig; paintCtls(); paintMore(); return } // the control shows what the board still says
    ctx.say(say)
    ctx.toast({ text: say, ...(undo ? { undoText: 'Desfazer', undo: () => { void ctx.act({ a: 'settings', ...undo }, { quiet: true }) } } : {}) })
  }
  const onChange = (e: Event): void => {
    const g = e.target as HTMLElement
    const s = store.snap
    if (!s || !g.matches('[data-kgroup]')) return
    const v = groupValue(g)
    if (g.id === 'sx-sd-spd') {
      const x = SPEND.find((y) => y.id === v)
      const was = spendOf(s.cardCap, s.roomCap)
      if (x) void change({ spend: x.id as SpendId }, `Até ${usd(x.card)} por fatia e ${usd(x.room)} por sala.${FROM_NOW}`, was === 'custom' ? null : { spend: was })
    } else if (g.id === 'sx-sd-par') void change({ parallel: Number(v) }, `Até ${plural(Number(v), 'sala')} ao mesmo tempo.${FROM_NOW}`, { parallel: s.parallel })
    else if (g.id === 'sx-sd-ask') { const l = ASKING_LEVELS.find((y) => y.id === v); if (l) void change({ asking: l.id as Asking }, `${l.say} Vale para os próximos pedidos.${l.id === 'tudo' ? '' : ' As edições na cópia da sala ficam ligadas, se o projeto é confiável.'}`, { asking: s.asking, autonomy: s.autonomy }) }
    else if (g.id === 'sx-sd-aut') { const a = AUTONOMY.find((x) => x.value === v); if (a) void change({ autonomy: a.value }, a.say + FROM_NOW, { autonomy: s.autonomy }) }
    else if (g.id === 'sx-sd-rev') { const r = REVIEWER.find((x) => x.value === v); if (r) void change({ reviewer: r.value }, `${r.say} Vale para as salas daqui em diante.`, { reviewer: s.reviewer }) }
  }
  ctls.addEventListener('change', onChange)
  more.addEventListener('change', onChange)
  more.addEventListener('toggle', (e) => { const d = e.target as HTMLDetailsElement; const was = moreOpen; moreOpen = d.open; if (d.open && !was) d.scrollIntoView({ block: 'start' }) }, true)

  // ---- the kitchen opens a room; the checks ----
  kit.addEventListener('click', (e) => { const r = (e.target as HTMLElement).closest<HTMLElement>('[data-room]'); if (r) ctx.go({ task: r.dataset.room }) })
  more.addEventListener('click', async (e) => {
    const mb = (e.target as HTMLElement).closest<HTMLElement>('[data-mold]')
    if (mb) {
      const name = mb.closest<HTMLElement>('[data-prop]')?.dataset.prop ?? ''
      await ctx.act({ a: 'mold', name, decision: mb.dataset.mold === 'approve' ? 'approve' : 'reject' })
      return
    }
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-use]')
    if (!b) return
    const command = b.dataset.use ?? ''
    const ids = openSteps().map((c) => c.id)
    let done = 0
    for (const id of ids) if ((await ctx.act({ a: 'setcheck', id, command }, { quiet: true })).ok) done++
    if (!done) return
    const say = `${command} agora é o check de ${plural(done, 'fatia')}.`
    ctx.say(say)
    ctx.toast({ text: say, undoText: 'Desfazer', undo: () => { for (const id of ids) void ctx.act({ a: 'setcheck', id, command: '' }, { quiet: true }) } })
  })

  paintAll()
  return {
    update: paintAll,
    keys(e) {
      if (e.ctrlKey || e.altKey || e.metaKey) return false
      const a = document.activeElement as HTMLElement | null
      const inside = !!a && el.contains(a)
      if (inside && kit.contains(a) && rove(e, kit, '[data-room]')) return true
      if (e.key === 'm') {
        const d = q('sx-sd-det') as HTMLDetailsElement
        d.open = moreOpen = !d.open // moreOpen now, not in the async toggle: a repaint in between must not close it
        d.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true })
        if (d.open) d.scrollIntoView({ block: 'start' })
        return true
      }
      if (!inside && e.key === 'j') { kit.querySelector<HTMLElement>('[data-room]')?.focus(); return !!kit.querySelector('[data-room]') }
      // a digit picks inside the group that has the focus; from the page body it is the "Quanto me perguntar" control
      const g = (inside ? a.closest<HTMLElement>('[data-kgroup]') : q('sx-sd-ask'))
      if (g && /^[1-9]$/.test(e.key)) { const r = g.querySelectorAll<HTMLElement>('[role=radio]:not([disabled])')[Number(e.key) - 1]; if (r) { r.click(); r.focus(); return true } }
      return false
    },
    focus() { q('sx-sd-ask').querySelector<HTMLElement>('[aria-checked=true]')?.focus() },
    destroy() { el.replaceChildren() },
  }
}
