// The Task view: header, stage rail, one scrolling column of sections, a sticky action bar.
// Shaping: question, plan (tick, add a check, approve), the brain thread. Open: steps with Peek, Stop, Retry, permissions.
// Review: honest verdict, findings, diff, evidence, Accept, the send back panel. Conflict and check failed come from states.ts.
// Done: summary only. There is no undo merge on purpose. Reads the store only; every change is a board act.
import { ASK_CAP, type AskDto, type Card, type Status } from '../../shared/board'
import { renderMarkdown } from '../../shared/markdown'
import { reviewDue, diffSize, type Finding } from '../../shared/review'
import { findingBullets, parseStat, passText, type StatRow } from '../../shared/taskparts'
import type { StepView } from '../../shared/sessions'
import { groupHTML, groupValue, switchHTML, switchOn } from '../kit'
import type { Ctx, ScreenHandle } from './ctx'
import { age, checkChip, clock, esc, face, ic, kbd, money, plural, renderKeep, rove, stageChip, stageText, stepDots, taskTitle, tickTimers, timerHTML, typing, verdictText } from './parts'
import { confirmDiscard, failNote, mountCheckFailed, mountConflict, restartNotice, skeleton } from './states'
import { mountThread, type ThreadHandle } from './thread'
import { openWallDrawer } from './tasks'

// ---- pure pieces ----
// the worker writes Markdown; its rules (---) are not shown
const md = (s: string): string => renderMarkdown(s.replace(/^\s*-{3,}\s*$/gm, ''))
const PASS_PT: Record<string, string> = { 'The code compiles with no type errors.': 'o código compila sem erro de tipo', 'The tests pass.': 'os testes passam', 'The linter reports nothing wrong.': 'o linter não acha problema', 'The project builds.': 'o projeto compila', 'The command succeeds.': 'o comando termina sem erro' }
const cut = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const REASONS: [string, string][] = [['Caminho errado', 'Este é o caminho errado.'], ['Falta um caso', 'Falta tratar um caso.'], ['Grande demais', 'Está grande demais. Faça menor.'], ['Fora do meu estilo', 'Não segue o meu estilo.']]
const SEV_PT: Record<Finding['severity'], string> = { high: 'Grave', medium: 'Médio', low: 'Leve' }
const SEV: Record<Finding['severity'], string> = { high: 'bad', medium: 'warm', low: '' }
const ST_TEXT: Record<Status, string> = { inbox: 'Proposta', ready: 'Pronta, espera uma mesa', doing: 'Trabalhando', needs: 'Espera você', review: 'Pronta pra revisar', done: 'Feita', blocked: 'Travada', failed: 'Falhou' }
const ST_ICON: Record<Status, string> = { inbox: 'clock', ready: 'clock', doing: 'spark', needs: 'warn', review: 'eye', done: 'check', blocked: 'lock', failed: 'xmark' }
const ST_CHIP: Partial<Record<Status, string>> = { done: 'ok', failed: 'bad', blocked: 'bad', needs: 'warm' }

interface SB { step: string; note: string; dirty: boolean; learnOn: boolean; learn: string; learnDirty: boolean; drafted: string; leaving: boolean }

// the brain is not replying and left no plan and no question: it stopped (login expired, an error, or it only talked). The shell also asks it: a stopped brain keeps the Task view, which has "Try again".
export function brainStopOf(store: Pick<Ctx['store'], 'threads'>, sessionId: string): string | null {
  const s = store.threads.get(sessionId)
  if (!s || s.state.running || !s.state.items.some((it) => it.k !== 'user')) return null
  const it = [...s.state.items].reverse().find((x) => (x.k === 'text' || x.k === 'notice' || (x.k === 'result' && !x.ok)) && x.text)
  return it && 'text' in it ? it.text : ''
}

export function mountTask(ctx: Ctx, id: string): ScreenHandle {
  const el = ctx.el
  const store = ctx.store
  let stopped = false // the shaping section shows "the brain stopped"
  const noCommit = (c: { reason?: string }): boolean => /nenhum commit|no git commit yet/.test(c.reason ?? '')
  const S = {
    off: new Set<string>(), // plan steps the owner unticked
    peek: new Set<string>(), // step ids whose Peek is open
    ticks: new Map<string, Set<number>>(), // findings to send back, by step
    seeded: new Map<string, string>(), // step id -> signature of the findings the ticks were seeded from
    addCheck: '', // step id whose "Add a check" chooser is open
    sb: null as SB | null,
    busy: false,
    kind: '',
    step: '',
  }
  const hosts = new Map<string, { el: HTMLElement; sig: string; h: { destroy(): void } | null }>()
  const want = new Map<string, { sig: string; mount: (h: HTMLElement) => { destroy(): void } }>()
  let th: ThreadHandle | null = null
  let thFor = ''
  let built = false
  let armed: { btn: HTMLElement; off(): void } | null = null
  const q = <T extends HTMLElement>(s: string): T | null => el.querySelector<T>(s)

  // ---- reading the store ----
  const T = () => store.task(id)
  const V = () => store.view(id)
  const cardsOf = (): Card[] => store.steps(id)
  const askOf = (cardId: string): AskDto | undefined => store.snap?.asks.find((a) => a.cardId === cardId)
  const reviewable = (): Card[] => cardsOf().filter((c) => c.status === 'review')
  const index = (cid: string): number => cardsOf().findIndex((c) => c.id === cid) + 1
  const sigOf = (c: Card): string => c.findings.map((f) => `${f.file}:${f.line}:${f.summary}`).join('|')
  // ticks are seeded from the findings and seeded again when they change (the reviewer answers late; a send back clears them)
  const ticksOf = (c: Card): Set<number> => {
    const sig = sigOf(c)
    if (S.seeded.get(c.id) !== sig) { S.seeded.set(c.id, sig); S.ticks.set(c.id, new Set(c.findings.map((f, i) => (f.severity !== 'low' ? i : -1)).filter((i) => i >= 0))) }
    const set = S.ticks.get(c.id)!
    for (const i of [...set]) if (c.findings[i]?.dismissed) set.delete(i)
    return set
  }
  const tickCount = (): number => reviewable().reduce((n, c) => n + ticksOf(c).size, 0)
  const kindOf = (): string => {
    const t = T(); const v = V()
    if (!t || !v) return ''
    if (v.stage === 'done') return 'done'
    if (v.stage === 'parked') return 'parked'
    if (v.stage === 'shaping') return store.proposed(id).length ? 'plan' : t.ask ? 'ask' : 'shaping'
    if (t.conflict) return 'conflict'
    return reviewable().length || v.stage === 'review' ? 'review' : 'steps'
  }

  // ---- header and rail ----
  function headHTML(): string {
    const t = T()!; const v = V()!
    const parked = v.stage === 'parked'
    const done = v.stage === 'done'
    const meta = `<div class="tk-meta">${stageChip(v.stage, { label: stageText(v) })}<span class="k-cost">${esc(money(v.cost))}</span>${v.steps.length ? checkChip(v.check, v.checks) : ''}${t.branch ? `<span class="k-chip mono tk-br" aria-label="Branch">${ic('branch', 12)}${esc(t.branch)}</span>` : ''}</div>`
    return `<div class="tk-top"><button type="button" class="k-btn sm ghost" data-do="back" data-fk="back">${ic('back', 14)}Voltar ao andar${kbd('Esc')}</button>
      <span class="k-chip mono">${esc(t.id)}</span><h1 class="tk-title">${esc(taskTitle(t, id))}</h1>${meta}
      ${done ? '' : `<button type="button" class="k-btn sm${parked ? ' pri' : ''}" data-do="park" data-fk="park">${parked ? 'Retomar' : 'Estacionar'}</button><button type="button" class="k-btn sm ghost warn" data-do="discard" data-fk="discard">Descartar sala</button>`}</div>`
  }

  type Rn = { sec: string; label: string; sub: string; st: 'done' | 'cur' | 'you' | 'todo' }
  function railItems(): Rn[] {
    const t = T()!; const v = V()!
    const k = kindOf()
    const cs = cardsOf()
    const done = cs.filter((c) => c.status === 'done').length
    const plan: Rn = k === 'plan' ? { sec: 'plan', label: 'Plano', sub: 'Espera você', st: 'you' }
      : k === 'ask' ? { sec: 'plan', label: 'Plano', sub: 'O cérebro pergunta', st: 'you' }
      : k === 'shaping' ? { sec: 'plan', label: 'Plano', sub: 'O cérebro está escrevendo', st: 'cur' }
      : { sec: 'plan', label: 'Plano', sub: t.mode === 'quick' ? 'Rápido, sem plano' : `${plural(cs.length, 'fatia')} aprovada${cs.length === 1 ? '' : 's'}`, st: 'done' }
    const open = v.stage === 'ready' || v.stage === 'running' || v.stage === 'needs'
    const steps: Rn = { sec: 'steps', label: 'Fatias', sub: cs.length ? `${done} de ${cs.length} prontas` : k === 'plan' || k === 'ask' || k === 'shaping' ? 'Depois da aprovação' : 'Nenhuma ainda', st: k === 'steps' ? (v.stage === 'needs' ? 'you' : 'cur') : open ? 'cur' : cs.length && done === cs.length ? 'done' : k === 'review' || k === 'conflict' || k === 'done' ? 'done' : 'todo' }
    const review: Rn = { sec: 'review', label: 'Revisão', sub: k === 'done' ? `Aceita ${clock(t.accepted)}` : k === 'conflict' ? 'Mesclagem parou' : k === 'review' ? 'Espera você' : 'Depois das fatias', st: k === 'done' ? 'done' : k === 'review' || k === 'conflict' ? 'you' : 'todo' }
    const learned: Rn = { sec: 'learned', label: 'Aprendido', sub: t.learned.length ? `${t.learned.length} ${t.learned.length === 1 ? 'linha' : 'linhas'}` : 'Nada ainda', st: k === 'done' && t.learned.length ? 'done' : 'todo' }
    return [{ sec: 'brief', label: 'Pedido', sub: `Criado ${clock(t.created)}`, st: 'done' }, plan, steps, review, learned]
  }
  function railHTML(): string {
    const items = railItems()
    const cur = Math.max(0, items.findIndex((r) => r.st === 'cur' || r.st === 'you'))
    return `<h2 class="tk-rh">Etapas</h2>${items.map((r, i) => `<button type="button" class="tk-rn" data-st="${r.st}" data-do="go" data-sec="${r.sec}" tabindex="${i === cur ? 0 : -1}"${r.st === 'cur' || r.st === 'you' ? ' aria-current="step"' : ''}><span class="c">${r.st === 'done' ? ic('check', 14) : ''}</span><span class="tx"><b>${r.label}</b><small>${esc(r.sub)}</small></span></button>`).join('')}`
  }

  // ---- sections ----
  function briefHTML(): string {
    const t = T()!
    const b = (t.brief || t.title).trim()
    if (b === t.title.trim()) return '' // the title says it all
    return `<section class="tk-sec sum" id="tk-sec-brief" aria-label="Pedido">${b.length > 150 ? `<details><summary><b>Pedido</b>${esc(cut(b, 150))}</summary><p class="tk-full">${esc(b)}</p></details>` : `<p class="tk-line"><b>Pedido</b>${esc(b)}</p>`}</section>`
  }
  function questionHTML(): string {
    const t = T()!; const a = t.ask!
    return `<section class="tk-sec you en" id="tk-sec-plan" role="group" aria-label="Pergunta do cérebro" tabindex="-1"><div class="hd">${face('brain', 'waiting', 30, false)}<h2>${t.deep ? `Pergunta ${a.n}` : `Pergunta ${a.n} de ${ASK_CAP}`}</h2><span class="k-chip warm">esperando ${esc(age(t.updated))}</span></div>
      <div class="en-q"><p>${esc(a.text)}</p><div class="en-opts" role="group" aria-label="Respostas">${a.options.map((o, i) => `<button type="button" class="en-opt"${i === a.pick ? ' data-rec' : ''} data-do="answer" data-text="${esc(o)}" data-fk="ans-${i}">${esc(o)}${i === a.pick ? '<span class="rec">Recomendada</span>' : ''}${kbd(String(i + 1))}</button>`).join('')}</div></div>
      ${t.summary ? `<h3 class="tk-h">O plano até agora</h3><div class="tk-lead">${md(t.summary)}</div>` : ''}
      <div class="tk-other"><input class="sx-field" data-do-enter="answer-text" data-keep data-fk="other" aria-label="Ou responda com as suas palavras" placeholder="Ou responda com as suas palavras" maxlength="1000"><button type="button" class="k-btn" data-do="answer-text" data-fk="answer-text">Enviar resposta</button></div>
      <div class="en-acts"><button type="button" class="en-go" data-do="start-now" data-fk="start-now">Começar já</button>${t.deep ? '' : '<button type="button" class="k-btn lg" data-do="ask-more" data-fk="ask-more">Me interroga</button>'}<span class="en-hint">Começar já aceita as respostas marcadas e abre a sala. O resto vira suposição.</span></div></section>`
  }
  function planHTML(): string {
    const t = T()!; const v = V()!
    const ps = store.proposed(id)
    const chooser = (c: Card): string => {
      const found = store.snap?.checks ?? []
      return `<div class="tk-addck" role="group" aria-label="Pôr um check em ${esc(c.title)}">${found.length ? found.map((d) => `<button type="button" class="k-btn sm" data-do="setcheck" data-id="${esc(c.id)}" data-cmd="${esc(d.command)}">${esc(d.kind)}<code>${esc(d.command)}</code></button>`).join('') : '<span class="dim">Não achei nenhum check neste projeto. Escreva o comando que prova esta fatia.</span>'}
        <input class="sx-field" data-do-enter="setcheck-text" data-id="${esc(c.id)}" data-keep data-fk="ck-${esc(c.id)}" aria-label="Comando que prova esta fatia" placeholder="Comando que prova esta fatia" maxlength="300"><button type="button" class="k-btn sm" data-do="setcheck-text" data-id="${esc(c.id)}">Salvar</button></div>`
    }
    return `<section class="tk-sec you" id="tk-sec-plan" aria-label="Plano do cérebro" tabindex="-1"><div class="hd">${face('brain', 'waiting', 30, false)}<h2>O plano, em ${plural(ps.length, 'fatia', 'fatias')}</h2><span class="k-chip">Só leitura, nada mudou ainda</span><span class="k-chip warm">esperando ${esc(age(v.since || t.updated))}</span></div>
      ${t.summary ? `<h3 class="tk-h">Em palavras simples</h3><p class="tk-lead">${esc(t.summary)}</p>` : ''}
      ${t.risks.length ? `<h3 class="tk-h">Riscos</h3><ul class="tk-risks">${t.risks.map((r) => `<li>${ic('warn', 14)}${esc(r)}</li>`).join('')}</ul>` : ''}
      ${t.assumptions.length ? `<h3 class="tk-h">Suposições</h3><ul class="tk-risks">${t.assumptions.map((r) => `<li>${ic('warn', 14)}${esc(r)}</li>`).join('')}</ul>` : ''}
      <h3 class="tk-h" id="tk-plan-h">Fatias, marque o que entra</h3>
      <ol class="tk-plan" aria-labelledby="tk-plan-h">${ps.map((c, i) => `<li class="tk-pl"><input type="checkbox" class="tk-ck" id="pl-${esc(c.id)}" data-do="tick-plan" data-id="${esc(c.id)}"${S.off.has(c.id) ? '' : ' checked'}><div class="b"><label for="pl-${esc(c.id)}" class="tt"><span class="n">${i + 1}</span>${esc(c.title)}</label>
        ${c.goal && c.goal.trim() !== c.title.trim() ? `<p class="why">${esc(cut(c.goal, 220))}</p>` : ''}
        <div class="pf">${c.check ? `<span class="pl">prova:</span><span class="pw">${esc(PASS_PT[passText(c.check.command)] ?? passText(c.check.command))}</span><code>${esc(c.check.command)}</code>` : `<span class="k-chip">Sem check ainda</span><span>O teste é você.</span><button type="button" class="k-btn sm" data-do="addcheck" data-id="${esc(c.id)}" data-fk="ac-${esc(c.id)}" aria-expanded="${S.addCheck === c.id}">Pôr um check</button>`}</div>
        ${S.addCheck === c.id ? chooser(c) : ''}</div></li>`).join('')}</ol></section>`
  }
  const brainStop = (): string | null => brainStopOf(store, T()?.sessionId ?? '')
  function shapingHTML(): string {
    const v = V()!
    const why = brainStop()
    stopped = why !== null
    if (why !== null) return `<section class="tk-sec" id="tk-sec-plan" aria-label="Plano"><div class="hd">${face('brain', 'idle', 30, false)}<h2>O cérebro parou sem plano</h2></div>${why ? `<p class="why err">${esc(cut(why, 300))}</p>` : ''}<p class="dim">${/authenticat|OAuth|log ?in/i.test(why) ? 'Seu login do Claude expirou. Rode claude num terminal, entre de novo e tente outra vez.' : 'Tente de novo, ou diga abaixo o que você quer.'}</p><div class="acts"><button type="button" class="k-btn pri" data-do="replan" data-fk="replan">Tentar de novo</button></div></section>`
    return `<section class="tk-sec" id="tk-sec-plan" aria-label="Plano"><div class="hd">${face('brain', 'working', 30, false)}<h2>O cérebro está escrevendo o plano</h2></div><p class="dim">${esc(v.now || 'Ele lê seu projeto. Nada muda ainda.')}</p></section>`
  }
  function planSumHTML(): string {
    const t = T()!
    const n = cardsOf().length
    return `<section class="tk-sec sum" id="tk-sec-plan" aria-label="Plano"><p class="tk-line"><b>Plano</b>${t.mode === 'quick' ? 'Rápido: uma fatia, sem plano.' : `${esc(plural(n, 'fatia'))} aprovada${n === 1 ? '' : 's'}.${t.summary ? ' ' + esc(cut(t.summary, 160)) : ''}`}</p></section>`
  }

  function permHTML(c: Card, a: AskDto): string {
    return `<div class="tk-perm" role="group" aria-label="Pedido de permissão"><p>${face(c.agent || 'builder', 'waiting', 22, false)}<span><b>${esc(c.agent ? c.agent[0].toUpperCase() + c.agent.slice(1) : 'Builder')} pede:</b> ${esc(a.title)}. Ele trabalha numa cópia própria do projeto, então seus arquivos ficam intactos.</span></p>
      ${a.detail ? `<details class="tk-fold"><summary>Ver o comando</summary><pre>${esc(a.detail)}</pre></details>` : ''}
      <div class="acts"><button type="button" class="k-btn sm pri" data-do="ask" data-ask="${esc(a.id)}" data-ans="allow" data-fk="pa-${esc(c.id)}">Permitir uma vez${kbd('y')}</button><button type="button" class="k-btn sm" data-do="ask" data-ask="${esc(a.id)}" data-ans="always">Sempre neste projeto${kbd('l')}</button><button type="button" class="k-btn sm ghost" data-do="ask" data-ask="${esc(a.id)}" data-ans="deny">Negar${kbd('n')}</button><span class="tk-hint" role="status" hidden></span></div></div>`
  }
  function peekHTML(c: Card): string {
    const files = c.files.length ? c.files.map((f) => `<button type="button" class="sx-link" data-do="open" data-file="${esc(f)}">${esc(f)}</button>`).join('') : '<span class="dim">Nenhum ainda</span>'
    const ev = evidenceOf(c).filter((e) => e.ok != null)
    return `<div class="tk-peek" role="region" aria-label="Espiar ${esc(c.title)}"><dl>
      <dt>Fazendo agora</dt><dd>${esc(c.now || 'Nada rodando')}</dd>
      <dt>Arquivos</dt><dd class="fl">${files}</dd>
      <dt>Notas</dt><dd>${c.notes.length ? c.notes.slice(-4).map((n) => `<p>${esc(n)}</p>`).join('') : '<span class="dim">Sem notas</span>'}</dd>
      <dt>Evidências</dt><dd>${ev.length ? ev.map((e) => `<p><code>${esc(e.command)}</code> ${e.ok ? 'passou' : 'falhou'}</p>`).join('') : '<span class="dim">Nenhum ainda</span>'}</dd>
      <dt>Histórico</dt><dd>${c.history.slice(-5).map((h) => `<p><span class="mono dim">${esc(clock(h.at))}</span> ${esc(h.note || h.status)}</p>`).join('')}</dd></dl></div>`
  }
  function stepHTML(c: Card, sv: StepView, n: number, tab: boolean): string {
    const ask = c.status === 'needs' ? askOf(c.id) : undefined
    const doing = c.status === 'doing'
    const isOpen = S.peek.has(c.id)
    return `<li class="tk-step" data-st="${c.status}" data-step="${esc(c.id)}" data-n="${n}" tabindex="${tab ? 0 : -1}" data-fk="step-${esc(c.id)}" role="group" aria-label="Fatia ${n}, ${esc(c.title)}, ${esc(ST_TEXT[c.status])}">
      <span class="ic" aria-hidden="true">${ic(ST_ICON[c.status], 14)}</span>
      <div class="bd"><div class="r1"><h3><span class="n">Fatia ${n}</span>${esc(c.title)}</h3>${doing ? `<span class="tk-tm">${timerHTML(sv.started)}</span>` : ''}<span class="k-cost">${esc(money(sv.cost))}</span></div>
        <div class="r2"><span class="k-chip ${ST_CHIP[c.status] ?? ''}">${esc(ST_TEXT[c.status])}</span>${checkChip(sv.check)}${sv.command ? `<code>${esc(sv.command)}</code>` : ''}${doing && c.agent ? `<span class="dim">${face(c.agent, 'working', 20, false)}${esc(c.agent)}</span>` : ''}</div>
        ${sv.now && !ask ? `<p class="now">${ic(/^(?:Rodando o check|Running check)/.test(sv.now) ? 'term' : 'pencil', 14)}${esc(sv.now)}</p>` : ''}
        ${restartNotice(sv)}
        ${c.reason && (c.status === 'failed' || c.status === 'blocked') ? `<p class="why err">${esc(c.reason)}</p>` : ''}
        ${ask ? permHTML(c, ask) : ''}
        <div class="acts">${c.status !== 'ready' && c.status !== 'inbox' ? `<button type="button" class="k-btn sm" data-do="peek" data-id="${esc(c.id)}" data-fk="pk-${esc(c.id)}" aria-expanded="${isOpen}">${ic('eye', 14)}Espiar${doing ? kbd('p') : ''}</button>` : ''}
          ${doing ? `<button type="button" class="k-btn sm ghost" data-do="stop" data-id="${esc(c.id)}" data-fk="st-${esc(c.id)}">${ic('stop', 14)}Parar${kbd('s')}</button><span class="dim">Parar encerra esta tentativa. Depois dá para tentar a fatia de novo.</span><span class="tk-hint" role="status" hidden></span>` : ''}
          ${c.status === 'failed' || c.status === 'blocked' ? `<button type="button" class="k-btn sm${noCommit(c) ? ' pri' : ''}" data-do="${noCommit(c) ? 'initgit' : 'retry'}" data-id="${esc(c.id)}" data-fk="rt-${esc(c.id)}">${noCommit(c) ? 'Fazer o primeiro commit e tentar de novo' : 'Tentar esta fatia de novo'}</button>` : ''}</div>
        ${isOpen ? peekHTML(c) : ''}</div></li>`
  }
  function stepsHTML(): string {
    const cs = cardsOf(); const v = V()!
    if (!cs.length) return ''
    const first = Math.max(0, cs.findIndex((c) => c.status === 'doing' || c.status === 'needs' || c.status === 'review' || c.status === 'failed'))
    return `<section class="tk-sec" id="tk-sec-steps" aria-label="Fatias"><div class="hd"><h2>Fatias</h2><span class="k-chip">${v.progress.done} de ${v.progress.total}</span><span class="dim">Só você mescla. Nada sai da cópia própria.</span></div>
      <ol class="tk-steps" data-rove="steps">${cs.map((c, i) => stepHTML(c, v.steps.find((s) => s.id === c.id) ?? ({ id: c.id, title: c.title, status: c.status, agent: c.agent, check: 'none', command: '', now: c.now, cost: c.costUsd, started: c.started, sendBacks: c.sendBacks.length, restarted: false, findings: 0 } as StepView), i + 1, i === first)).join('')}</ol></section>`
  }

  // ---- review ----
  const hostDiv = (key: string, sig: string, mount: (h: HTMLElement) => { destroy(): void }): string => { want.set(key, { sig, mount }); return `<div data-host="${esc(key)}"></div>` }
  // the proof runs already hold the last check run, so it is added only when they do not end with it
  function evidenceOf(c: Card): { command: string; output: string; ok: boolean | null }[] {
    const ev = c.evidence.map((e) => ({ command: e.command, output: e.output, ok: e.ok as boolean | null }))
    const k = c.check
    const last = ev[ev.length - 1]
    return k && !(last && last.command === k.command && last.output === k.output) ? [...ev, { command: k.command, output: k.output, ok: k.ok ?? null }] : ev
  }
  function filesOf(c: Card): StatRow[] {
    return parseStat(c.diff).map((r) => ({ ...r, file: r.file.startsWith('...') ? c.files.find((f) => f.endsWith(r.file.slice(3))) ?? r.file : r.file }))
  }
  function reviewHTML(): string {
    const t = T()!; const v = V()!
    const rev = reviewable()
    const cs = rev.length ? rev : cardsOf().filter((c) => c.status === 'done')
    const vd = v.verdict
    const total = cs.reduce((n, c) => n + c.findings.length, 0)
    const reading = !!store.snap?.reviewing.includes(id)
    const policy = store.snap?.reviewer ?? 'off'
    const skipped = cs.length > 0 && cs.every((c) => !reviewDue(policy, diffSize(c.diff, c.files.length), t.mode !== 'quick'))
    const reviewer = reading ? 'Lendo agora' : policy === 'off' && t.mode === 'quick' ? 'Desligado' : total ? `${plural(total, 'achado')}, ${vd?.open ?? 0} ${vd?.open === 1 ? 'aberto' : 'abertos'}` : skipped ? 'Pulou, sala pequena' : 'Leu, nada apontado'
    const files = new Set(cs.flatMap((c) => filesOf(c).map((x) => x.file))).size // a step's diff holds the steps before it, so a file counts once
    const block = (c: Card, i: number): string => {
      const canSend = c.status === 'review'
      const fs = ticksOf(c)
      const rows = filesOf(c)
      const add = rows.reduce((n, r) => n + r.add, 0)
      const del = rows.reduce((n, r) => n + r.del, 0)
      const max = Math.max(1, ...rows.map((r) => r.add + r.del))
      const ev = evidenceOf(c)
      return `<article class="tk-rv" data-rv="${esc(c.id)}" aria-label="Fatia ${index(c.id)}, ${esc(c.title)}">
        ${cs.length > 1 ? `<h3 class="tk-rt"><span class="n">Fatia ${index(c.id)}</span>${esc(c.title)}</h3>` : ''}
        <dl class="tk-rows"><dt>O que mudou</dt><dd>${md(c.changed || c.summary || 'O builder não explicou esta mudança.')}</dd>${c.why ? `<dt>Por quê</dt><dd>${md(c.why)}</dd>` : ''}${i === 0 && t.risks.length ? `<dt>Risco</dt><dd>${t.risks.map((x) => `<p>${esc(x)}</p>`).join('')}</dd>` : ''}</dl>
        ${c.check?.ok === false && canSend ? hostDiv(`ckf:${c.id}`, `${c.updated}:${c.check.at}:${c.sendBacks.length}`, (h) => mountCheckFailed(h, ctx, { task: id, step: c.id })) : ''}
        ${c.findings.length ? `<div class="tk-fnd"><h4>O revisor achou ${plural(c.findings.length, 'coisa')}</h4><p class="dim">Contexto novo, só leitura.${canSend ? ' Marque o que devolver.' : ''}</p><ul>${c.findings.map((f, k) => `<li class="fd${f.dismissed ? ' dis' : ''}">${canSend && !f.dismissed ? `<input type="checkbox" class="tk-ck" id="fd-${esc(c.id)}-${k}" data-do="tick" data-id="${esc(c.id)}" data-i="${k}"${fs.has(k) ? ' checked' : ''} aria-label="Devolver: ${esc(cut(f.summary, 60))}">` : '<span></span>'}<div class="b"><div class="r1"><span class="k-chip ${f.dismissed ? '' : SEV[f.severity]}">${f.dismissed ? 'Não é problema' : SEV_PT[f.severity]}</span>${f.file ? `<code>${esc(f.file)}${f.line ? `, linha ${f.line}` : ''}</code>` : ''}${f.file ? `<button type="button" class="sx-link" data-do="open" data-file="${esc(f.file)}" data-line="${f.line}">Ver${f.line ? ` linha ${f.line}` : ' arquivo'}</button>` : ''}${canSend ? `<button type="button" class="k-btn sm ghost sp" data-do="dismiss" data-id="${esc(c.id)}" data-i="${k}" data-on="${!f.dismissed}" data-fk="dm-${esc(c.id)}-${k}">${f.dismissed ? 'Recolocar' : 'Não é problema'}</button>` : ''}</div><p>${esc(f.summary)}</p></div></li>`).join('')}</ul></div>` : ''}
        ${rows.length ? `<details class="tk-fold"><summary><b>Diff</b>${plural(rows.length, 'arquivo')}${i > 0 ? ' até agora' : ''}<span class="mono add">+${add}</span><span class="mono del">-${del}</span></summary><ul class="tk-diff">${rows.map((r) => `<li><button type="button" class="sx-link mono" data-do="open" data-file="${esc(r.file)}">${esc(r.file)}</button><span class="bar" style="--a:${Math.round((r.add / max) * 100)}%;--d:${Math.round((r.del / max) * 100)}%"><i class="a"></i><i class="d"></i></span><span class="mono add">+${r.add}</span><span class="mono del">-${r.del}</span></li>`).join('')}</ul></details>` : ''}
        ${ev.length ? `<details class="tk-fold"><summary><b>Evidências</b>${ev.some((e) => e.ok === false) ? `${ev.filter((e) => e.ok === false).length === 1 ? '1 comando falhou' : `${ev.filter((e) => e.ok === false).length} comandos falharam`}` : ev.every((e) => e.ok) ? (ev.length === 1 ? `<code>${esc(cut(ev[0].command, 40))}</code> passou` : `os ${ev.length} comandos passaram`) : plural(ev.length, 'comando')}</summary><div class="tk-ev">${ev.map((e) => `<details><summary><code>${esc(e.command)}</code><span class="k-chip ${e.ok === false ? 'bad' : e.ok ? 'ok' : ''}">${e.ok === false ? 'Falhou' : e.ok ? 'Passou' : 'Não rodou'}</span></summary>${e.output ? `<pre>${esc(cut(e.output, 1500))}</pre>` : ''}</details>`).join('')}</div></details>` : ''}</article>`
    }
    return `<section class="tk-sec you" id="tk-sec-review" aria-label="Revisão" tabindex="-1"><div class="tk-vc${vd && !vd.open && !vd.noCheck && !vd.failed ? ' ok' : ''}" role="status"><h2>${ic(vd && !vd.open && !vd.noCheck && !vd.failed ? 'check' : 'warn', 20)}${esc(vd ? verdictText(vd) : 'Pronta pra revisar')}.</h2>
      <div class="strip"><span><b>Testes</b>${esc(`${v.checks.passed} de ${v.checks.steps} passaram`)}</span><span><b>Revisor</b>${esc(reviewer)}</span><span><b>Sem checar</b>${esc(vd?.noCheck ? plural(vd.noCheck, 'fatia') + ' sem check' : 'Nada')}</span>${files ? `<span><b>Diff</b>${esc(plural(files, 'arquivo'))}</span>` : ''}</div></div>
      ${cs.map(block).join('')}</section>`
  }

  // ---- send back panel ----
  // the ticked findings as bullets; for a failed check with nothing ticked, what failed
  const noteFor = (step: string): string => { const c = store.card(step); if (!c) return ''; const b = findingBullets(c.findings, ticksOf(c)); return b || (c.check?.ok === false ? failNote(c) : '') }
  function openSB(step?: string, note?: string): void {
    const rev = reviewable()
    if (!rev.length) return
    const hit = rev.find((c) => c.id === step) ?? rev.find((c) => ticksOf(c).size) ?? rev[0]
    S.sb = { step: hit.id, note: note ?? noteFor(hit.id), dirty: !!note, learnOn: true, learn: '', learnDirty: false, drafted: '', leaving: false }
    paint()
    q('[data-panel=sendback]')?.scrollIntoView({ block: 'nearest' })
    q<HTMLTextAreaElement>('[data-fk=sb-note]')?.focus()
    void draft()
  }
  function closeSB(force = true): void {
    const had = S.sb
    if (had && !force && had.dirty && !had.leaving) { had.leaving = true; ctx.say('Sua nota não foi enviada. Aperte Esc de novo para descartar.'); ctx.toast({ text: 'Sua nota não foi enviada. Aperte Esc de novo para descartar.' }); return }
    S.sb = null
    paint()
    if (had) q<HTMLElement>('[data-do=sendback]')?.focus()
  }
  let draftTimer = 0
  async function draft(): Promise<void> {
    const sb = S.sb
    if (!sb || !sb.note.trim() || sb.drafted === sb.note) return
    const asked = sb.note
    sb.drafted = asked
    const r = await ctx.act({ a: 'learnDraft', id: sb.step, note: asked }, { quiet: true })
    if (S.sb !== sb || !r.ok || sb.learnDirty || sb.drafted !== asked) return
    sb.learn = r.msg.trim()
    sb.learnOn = !!sb.learn
    if (!sb.learn) ctx.say('Nenhuma linha proposta para o CLAUDE.md.')
    paint()
  }
  function sendBackHTML(): string {
    const sb = S.sb
    if (!sb) return ''
    const rev = reviewable()
    const sv = V()!.steps.find((s) => s.id === sb.step)
    const n = index(sb.step)
    const picks = ticksOf(store.card(sb.step)!).size
    return `<section class="tk-sec sbp" data-panel="sendback" role="group" aria-labelledby="sb-h"><div class="hd"><h2 id="sb-h">Devolver ${esc(id)}</h2><span class="dim">${picks ? `${plural(picks, 'achado')} ${picks === 1 ? 'marcado' : 'marcados'}` : 'Nenhum achado marcado'}</span>
      ${rev.length > 1 ? `<span class="sp"></span>${groupHTML({ id: 'sb-step', label: 'Qual fatia', items: rev.map((c) => ({ value: c.id, label: `Fatia ${index(c.id)}` })), value: sb.step })}` : ''}</div>
      <textarea class="sx-field" rows="4" data-keep data-fk="sb-note" aria-label="O que deve mudar" placeholder="O que deve mudar?">${esc(sb.note)}</textarea>
      <div class="tk-reasons" role="group" aria-label="Adicione um motivo, ele escreve uma frase na sua nota"><span class="dim">Adicione um motivo:</span>${REASONS.map(([l, p], i) => `<button type="button" class="k-btn sm" data-do="reason" data-i="${i}" title="${esc(p)}">${l}</button>`).join('')}</div>
      <p class="dim">${sv && sv.sendBacks >= 1 ? `Segunda devolução da fatia ${n}: ela recomeça do zero, com um brief reescrito e os dois motivos.` : `Primeira vez da fatia ${n}: o builder continua de onde parou. Devolva a mesma fatia uma segunda vez e ela recomeça do zero, com um brief reescrito e os dois motivos.`}</p>
      <div class="tk-learn"><div class="r1">${switchHTML({ id: 'sb-learn', label: 'Adicionar uma linha ao CLAUDE.md', checked: sb.learnOn })}<label for="sb-learn-t"><b>Para isso não se repetir, adicionar ao CLAUDE.md?</b></label></div>
        <input id="sb-learn-t" class="sx-field mono" data-keep data-fk="sb-learn" value="${esc(sb.learn)}" placeholder="${sb.drafted ? 'Nenhuma linha proposta. O cérebro pode oferecer uma em Memória.' : 'Escrevendo uma linha a partir da sua nota'}" aria-label="A linha para o CLAUDE.md"${sb.learnOn ? '' : ' disabled'}>
        <small class="dim">Vai sob Learned in Urus. Dá para tirar em Memória.</small></div>
      <div class="acts"><button type="button" class="k-btn pri" data-do="sendback-go" data-fk="sb-go">Devolver a fatia ${n}${kbd('Ctrl', 'Enter')}</button><button type="button" class="k-btn ghost" data-do="sb-cancel">Cancelar${kbd('Esc')}</button></div></section>`
  }

  // ---- done, learned, parked ----
  function doneHTML(): string {
    const t = T()!; const v = V()!
    const cs = cardsOf()
    const rows = [...new Map(cs.flatMap((c) => filesOf(c)).map((r) => [r.file, r])).values()] // a step's diff holds the steps before it: each file once, as the last step left it
    const mins = t.accepted && t.created ? age(t.created, t.accepted) : ''
    return `<section class="tk-sec done" id="tk-sec-review" aria-label="Mesclada"><h2>${ic('check', 22)}${esc(t.id)} entrou na main.</h2><p class="tk-lead">${esc(t.summary || taskTitle(t, id))}</p>
      <div class="tk-facts">${checkChip(v.check, v.checks)}<span class="k-chip">${esc(plural(rows.length || cs.reduce((n, c) => n + c.files.length, 0), 'arquivo'))}, ${esc(plural(cs.length, 'fatia'))}</span><span class="k-chip">${mins ? esc(mins) + ', ' : ''}${esc(money(v.cost))}</span><span class="dim">Mesclada ${esc(clock(t.accepted))}</span></div>
      <div class="acts"><button type="button" class="k-btn pri" data-do="back" data-fk="done-back">Voltar ao andar${kbd('Esc')}</button></div></section>
      ${rows.length ? `<section class="tk-sec" aria-label="O que foi entregue"><h2>O que foi entregue</h2><ul class="tk-diff">${rows.map((r) => `<li><button type="button" class="sx-link mono" data-do="open" data-file="${esc(r.file)}">${esc(r.file)}</button><span class="bar" style="--a:${r.add ? 100 : 0}%;--d:${r.del ? 40 : 0}%"><i class="a"></i><i class="d"></i></span><span class="mono add">+${r.add}</span><span class="mono del">-${r.del}</span></li>`).join('')}</ul></section>` : ''}`
  }
  const learnedHTML = (): string => {
    const t = T()!
    if (!t.learned.length) return ''
    return `<section class="tk-sec learned" id="tk-sec-learned" aria-label="Aprendido nesta sala"><div class="hd"><h2>Aprendido nesta sala</h2><span class="k-chip ok">${esc(plural(t.learned.length, 'linha'))} no CLAUDE.md</span></div>${t.learned.map((l) => `<p class="tk-learned mono">${esc(l)}</p>`).join('')}<button type="button" class="sx-link" data-do="memory">Ver em Memória</button></section>`
  }

  // ---- the action bar ----
  function reviewState(): { label: string; pri: 'accept' | 'sendback'; canSend: boolean; all: boolean } {
    const v = V()!
    const rev = reviewable()
    const all = cardsOf().every((c) => c.status === 'review' || c.status === 'done')
    const canSend = rev.length > 0
    const sendPri = v.verdict?.primary === 'sendback' && canSend
    return { label: all ? (v.verdict?.primary === 'accept' || !v.verdict ? 'Aceitar e mesclar' : 'Aceitar mesmo assim') : `Aceitar ${rev.length > 1 ? 'fatias' : 'fatia'}${v.verdict?.primary === 'sendback' ? ' mesmo assim' : ''}`, pri: sendPri ? 'sendback' : 'accept', canSend, all }
  }
  function barHTML(): string {
    const k = kindOf()
    if (S.sb) return ''
    if (k === 'plan') {
      const ps = store.proposed(id)
      const picked = ps.filter((c) => !S.off.has(c.id))
      const miss = ps.filter((c) => !c.check)
      return `<div class="tk-bar-in"><button type="button" class="k-btn pri" data-do="approve" data-fk="approve"${picked.length ? '' : ' disabled'}>Aprovar ${esc(plural(picked.length, 'fatia', 'fatias'))}${kbd('a')}</button><button type="button" class="k-btn ghost" data-do="discard-plan" data-fk="discard-plan">Descartar plano${kbd('x')}</button>
        <span class="tk-sum">${esc(plural(ps.length, 'fatia', 'fatias'))}, uns ${esc(money(V()!.estimate))}${miss.length ? `, <b class="warnt">${miss.length} sem check</b>` : ''}</span>${miss.length ? `<button type="button" class="k-btn sm" data-do="addcheck-go" data-id="${esc(miss[0].id)}">Pôr o check que falta</button>` : ''}<span class="tk-hint" role="status" hidden></span></div>`
    }
    if (k === 'review') {
      const r = reviewState()
      const n = tickCount()
      const reading = !!store.snap?.reviewing.includes(id)
      return `<div class="tk-bar-in"><button type="button" class="k-btn${r.pri === 'accept' ? ' pri' : ''}" data-do="accept" data-fk="accept"${S.busy ? ' disabled' : ''}>${r.label}${kbd('a')}</button>${r.canSend ? `<button type="button" class="k-btn${r.pri === 'sendback' ? ' pri' : ''}" data-do="sendback" data-fk="sendback">${n ? `Devolver ${esc(plural(n, 'achado'))}` : 'Devolver com uma nota'}${kbd('s')}</button>` : ''}
        <span class="tk-sum">${reading && r.pri === 'accept' ? 'O revisor ainda está lendo, então podem chegar achados. ' : ''}${r.all ? 'Mescla na main num commit só.' : 'Aceita a fatia agora. A mesclagem vem depois da última fatia.'}</span><span class="tk-hint" role="status" hidden></span></div>`
    }
    return ''
  }

  // ---- painting ----
  function sectionsHTML(): string {
    const k = kindOf()
    want.clear()
    const out: string[] = [briefHTML()]
    if (k === 'ask') out.push(questionHTML())
    else if (k === 'plan') out.push(planHTML())
    else if (k === 'shaping') out.push(shapingHTML())
    else if (k === 'done') out.push(doneHTML(), learnedHTML())
    else {
      out.push(planSumHTML())
      if (k === 'parked') out.push(`<section class="tk-sec" aria-label="Guardada"><h2>${ic('pin', 18)}Guardada</h2><p class="dim">Nada roda nesta sala até você retomar.</p></section>`)
      out.push(stepsHTML())
      const t = T()!
      if (k === 'conflict') out.push(`<section class="tk-sec you" id="tk-sec-review" aria-label="Conflito de mesclagem" tabindex="-1">${hostDiv('conflict', `${t.updated}:${t.conflict}`, (h) => mountConflict(h, ctx, { task: id }))}</section>`)
      if (k === 'review') out.push(reviewHTML(), sendBackHTML())
      out.push(learnedHTML())
    }
    return out.join('')
  }
  function syncHosts(): void {
    for (const [key, e] of hosts) if (!want.has(key)) { e.h?.destroy(); hosts.delete(key) }
    el.querySelectorAll<HTMLElement>('[data-host]').forEach((ph) => {
      const key = ph.dataset.host!
      const w = want.get(key)
      if (!w) return
      let e = hosts.get(key)
      if (e && ph === e.el) { if (e.sig === w.sig) return }
      if (!e) { const d = document.createElement('div'); d.dataset.host = key; e = { el: d, sig: '', h: null }; hosts.set(key, e) }
      if (e.sig !== w.sig || !e.h) {
        e.h?.destroy()
        e.sig = w.sig
        try { e.h = w.mount(e.el) } catch (x) { e.h = null; e.el.textContent = x instanceof Error ? x.message : String(x) }
      }
      if (ph !== e.el) ph.replaceWith(e.el)
    })
  }
  function syncThread(): void {
    const t = T()
    const on = !!t && kindOf() !== 'done' && V()?.stage === 'shaping' && !!t.sessionId
    const wrap = q<HTMLElement>('.tk-brain')
    if (!wrap) return
    wrap.hidden = !on
    if (!on) { if (th) { th.destroy(); th = null; thFor = '' } return }
    if (!th) th = mountThread(q<HTMLElement>('.tk-th')!, ctx, { who: 'brain', composer: true, placeholder: 'Diga ao cérebro o que mudar no plano' })
    if (thFor !== t!.sessionId) { thFor = t!.sessionId; th.set(thFor) }
  }
  function paint(): void {
    const t = T(); const v = V()
    if (!t || !v) {
      built = false
      th?.destroy(); th = null; thFor = ''
      for (const e of hosts.values()) e.h?.destroy()
      hosts.clear()
      el.innerHTML = skeleton('task')
      return
    }
    if (S.sb && (kindOf() !== 'review' || !reviewable().some((c) => c.id === S.sb!.step))) S.sb = null
    let fresh = false
    if (!built) {
      built = true
      fresh = true
      el.innerHTML = `<div class="tk"><header class="tk-head"></header><div class="tk-grid"><nav class="tk-rail" aria-label="Etapas desta sala"></nav><div class="tk-main"><div class="tk-sections"></div><section class="tk-sec tk-brain" aria-label="Falar com o cérebro" hidden><div class="hd"><h2>Falar com o cérebro</h2></div><div class="tk-th"></div></section></div></div><div class="tk-bar" role="group" aria-label="Ações" hidden></div></div>`
    }
    const k = kindOf()
    const moved = S.kind !== k
    S.kind = k
    const inside = el.contains(document.activeElement) || document.activeElement === document.body
    renderKeep(q('.tk-head')!, headHTML())
    renderKeep(q('.tk-rail')!, railHTML())
    renderKeep(q('.tk-sections')!, sectionsHTML())
    syncHosts()
    if (S.sb) { // renderKeep keeps what is typed; the state is the truth when the panel changes it (ticks, step, a drafted line)
      const ta = q<HTMLTextAreaElement>('[data-fk=sb-note]'); if (ta && ta.value !== S.sb.note) ta.value = S.sb.note
      const li = q<HTMLInputElement>('[data-fk=sb-learn]'); if (li && li.value !== S.sb.learn) li.value = S.sb.learn
    }
    const bar = q('.tk-bar')!
    const html = barHTML()
    renderKeep(bar, html)
    bar.hidden = !html
    syncThread()
    tickTimers(el)
    if (moved && inside) focusStage()
    if (fresh) toSection(q('#tk-sec-review.you')) // a review sits under the finished steps: open on it
  }
  // Put a section at the top, clear of the sticky header. A last section shorter than the view could not reach the top (the section above stayed half under the header), so the column gets the missing room as bottom padding.
  function toSection(s: HTMLElement | null): void {
    if (!s) return
    const bar = q('.tk-bar')!
    const room = el.clientHeight - parseFloat(getComputedStyle(s).scrollMarginTop) - (bar.hidden ? 0 : bar.offsetHeight) - s.offsetHeight
    q('.tk-sections')!.style.paddingBottom = `${Math.max(0, Math.round(room))}px`
    s.scrollIntoView({ block: 'start' })
  }
  // Focus goes into the current stage (its section), never onto Approve or Accept: Enter on the row that opened this view must not decide anything.
  function focusStage(): void {
    const target = (S.step && q(`.tk-step[data-step="${CSS.escape(S.step)}"]`)) || q('.tk-sec.you') || q('.tk-step[tabindex="0"]') || q('[data-do=back]')
    target?.focus({ preventScroll: false })
  }

  // ---- doing things ----
  async function acceptAll(): Promise<void> {
    if (S.busy) return
    const rev = reviewable()
    const all = cardsOf().every((c) => c.status === 'review' || c.status === 'done')
    S.busy = true
    paint()
    try {
      for (const c of rev) { const r = await ctx.act({ a: 'accept', id: c.id }, { quiet: true }); if (!r.ok) return }
      if (!all) { ctx.toast({ text: `${plural(rev.length, 'fatia')} aceita${rev.length === 1 ? '' : 's'}. A mesclagem vem depois da última fatia.` }); return }
      await ctx.act({ a: 'acceptTask', task: id })
    } finally { S.busy = false; paint() }
  }
  async function sendBackGo(): Promise<void> {
    const sb = S.sb
    if (!sb) return
    const c = store.card(sb.step)
    const note = (q<HTMLTextAreaElement>('[data-fk=sb-note]')?.value ?? sb.note).trim()
    if (!c) return
    if (!note) { ctx.say('Escreva primeiro o que deve mudar.'); q<HTMLTextAreaElement>('[data-fk=sb-note]')?.focus(); return }
    const learn = q<HTMLInputElement>('[data-fk=sb-learn]')?.value.trim() ?? sb.learn.trim()
    const r = await ctx.act({ a: 'sendback', id: sb.step, note, learn: sb.learnOn ? learn || undefined : '' })
    if (!r.ok) return
    S.ticks.delete(sb.step); S.seeded.delete(sb.step) // the note already holds the ticked findings as bullets: main must not add them again
    S.sb = null
    paint()
  }
  async function answerNow(text: string): Promise<void> {
    if (!text.trim()) { ctx.say('Escreva uma resposta ou escolha uma.'); return }
    await ctx.act({ a: 'answer', task: id, text: text.trim() }, { quiet: true })
  }
  async function setCheck(cid: string, command: string): Promise<void> {
    const r = await ctx.act({ a: 'setcheck', id: cid, command: command.trim() })
    if (r.ok) { S.addCheck = ''; paint() }
  }
  const targetStep = (): string => {
    const a = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('.tk-step')?.dataset.step
    return a ?? cardsOf().find((c) => c.status === 'doing')?.id ?? ''
  }
  /** Arm a button: focus it, say what Enter or a second press does, and let go after 5 s, on Esc or when focus leaves. A merge and a discard always take two presses, by key or by mouse. */
  function disarm(): void { armed?.off(); armed = null }
  function arm(btn: HTMLElement | null, hint: string, label?: string): boolean {
    if (!btn) return false
    disarm()
    btn.focus()
    const h = btn.closest('.tk-bar-in, .tk-perm, .acts')?.querySelector<HTMLElement>('.tk-hint') ?? null
    const html = btn.innerHTML
    if (h) { h.textContent = hint; h.hidden = false }
    if (label) btn.textContent = label
    btn.dataset.armed = '1'
    ctx.say(hint)
    const timer = window.setTimeout(disarm, 5000)
    const off = (): void => { window.clearTimeout(timer); btn.removeEventListener('blur', disarm); if (h) h.hidden = true; delete btn.dataset.armed; if (label && btn.isConnected) btn.innerHTML = html }
    btn.addEventListener('blur', disarm, { once: true })
    armed = { btn, off }
    return true
  }
  const mergeLabel = (): string => (reviewState().all ? `Aperte de novo para mesclar ${id}` : 'Aperte de novo para aceitar')

  const onClick = (e: Event): void => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')
    if (!b || (b as HTMLButtonElement).disabled) return
    const d = b.dataset
    switch (d.do) {
      case 'back': ctx.go({ task: null }); break
      case 'park': void ctx.act({ a: 'park', task: id, on: V()?.stage !== 'parked' }); break
      case 'discard': confirmDiscard(ctx, id); break
      case 'go': { const s = q(`#tk-sec-${d.sec}`); if (s) toSection(s); else if (d.sec === 'brief') el.scrollTo({ top: 0 }); break }
      case 'answer': void answerNow(d.text ?? ''); break
      case 'start-now': void ctx.act({ a: 'startNow', task: id }, { quiet: true }); break
      case 'ask-more': void ctx.act({ a: 'askMore', task: id }, { quiet: true }); break
      case 'answer-text': void answerNow(q<HTMLInputElement>('[data-fk=other]')?.value ?? ''); break
      case 'addcheck': S.addCheck = S.addCheck === d.id ? '' : d.id!; paint(); q<HTMLElement>(`[data-fk="ck-${CSS.escape(d.id!)}"]`)?.focus(); break
      case 'addcheck-go': S.addCheck = d.id!; paint(); q<HTMLElement>(`[data-fk="ck-${CSS.escape(d.id!)}"]`)?.focus(); break
      case 'dismiss': void ctx.act({ a: 'dismissFinding', id: d.id!, i: Number(d.i), on: d.on === 'true' }, { quiet: true }); break
      case 'setcheck': void setCheck(d.id!, d.cmd ?? ''); break
      case 'setcheck-text': { const v = q<HTMLInputElement>(`[data-fk="ck-${CSS.escape(d.id!)}"]`)?.value ?? ''; if (v.trim()) void setCheck(d.id!, v); else ctx.say('Digite o comando que prova esta fatia.'); break }
      case 'approve': void ctx.act({ a: 'approvePlan', task: id, ids: store.proposed(id).filter((c) => !S.off.has(c.id)).map((c) => c.id) }); break
      case 'discard-plan': if (b.dataset.armed !== '1') arm(b, 'Aperte de novo para descartar o plano. O cérebro já gastou dinheiro nele.', 'Aperte de novo para descartar'); else { disarm(); void ctx.act({ a: 'discard', task: id }) } break
      case 'peek': if (S.peek.has(d.id!)) S.peek.delete(d.id!); else S.peek.add(d.id!); paint(); break
      case 'stop': void ctx.act({ a: 'stop', id: d.id! }); break
      case 'retry': void ctx.act({ a: 'retry', id: d.id! }); break
      case 'initgit': void ctx.act({ a: 'initGit' }).then(() => ctx.act({ a: 'retry', id: d.id! })); break
      case 'replan': void store.send(T()!.sessionId, 'Tente de novo: leia o código e escreva o plano.'); break
      case 'ask': void store.answer(d.ask!, d.ans as 'allow' | 'always' | 'deny'); break
      case 'open': ctx.openFile(d.file!, d.line && d.line !== '0' ? Number(d.line) : undefined); break
      case 'accept': if (b.dataset.armed !== '1') arm(b, `${reviewState().all ? 'Mesclar na main não dá para desfazer aqui.' : 'Aceita esta fatia agora.'} Aperte de novo para seguir, Esc cancela.`, mergeLabel()); else { disarm(); void acceptAll() } break
      case 'sendback': openSB(); break
      case 'sb-cancel': closeSB(); break
      case 'sendback-go': void sendBackGo(); break
      case 'reason': {
        const sb = S.sb; const ta = q<HTMLTextAreaElement>('[data-fk=sb-note]')
        if (!sb || !ta) break
        ta.value = `${ta.value.trimEnd()}${ta.value.trim() ? '\n' : ''}${REASONS[Number(d.i)][1]}`
        sb.note = ta.value; sb.dirty = true
        ta.focus()
        break
      }
      case 'memory': ctx.go({ tab: 'memory', task: null }); break
    }
  }
  const onChange = (e: Event): void => {
    const t = e.target as HTMLElement
    if (t.matches('[data-do=tick-plan]')) { const i = t.dataset.id!; if ((t as HTMLInputElement).checked) S.off.delete(i); else S.off.add(i); paint(); return }
    if (t.matches('[data-do=tick]')) {
      const c = store.card(t.dataset.id!)
      if (!c) return
      const set = ticksOf(c)
      const i = Number(t.dataset.i)
      if ((t as HTMLInputElement).checked) set.add(i); else set.delete(i)
      if (S.sb && S.sb.step === c.id && !S.sb.dirty) S.sb.note = noteFor(c.id)
      paint()
      return
    }
    if (t.id === 'sb-learn' && S.sb) { S.sb.learnOn = switchOn(t); S.sb.learnDirty = true; paint(); if (S.sb.learnOn) q<HTMLElement>('[data-fk=sb-learn]')?.focus(); return }
    if (t.id === 'sb-step' && S.sb) {
      S.sb.step = groupValue(t)
      if (!S.sb.dirty) S.sb.note = noteFor(S.sb.step)
      S.sb.drafted = ''
      paint()
      void draft()
      return
    }
    if (t.matches('[data-fk=sb-note]') && S.sb) { S.sb.note = (t as HTMLTextAreaElement).value; if (S.sb.learnOn && !S.sb.learnDirty) void draft() }
  }
  const onInput = (e: Event): void => {
    const t = e.target as HTMLInputElement
    if (!S.sb) return
    if (t.matches('[data-fk=sb-note]')) {
      S.sb.note = t.value; S.sb.dirty = true
      window.clearTimeout(draftTimer) // a pause in typing starts the line: it must not wait for the field to lose focus
      if (S.sb.learnOn && !S.sb.learnDirty) draftTimer = window.setTimeout(() => void draft(), 1500)
    } else if (t.matches('[data-fk=sb-learn]')) { S.sb.learn = t.value; S.sb.learnDirty = true }
  }
  const onKeydown = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && S.sb && t.closest('[data-panel=sendback]')) { e.preventDefault(); void sendBackGo(); return }
    if (e.key === 'Escape' && S.sb && t.closest('[data-panel=sendback]')) { e.preventDefault(); closeSB(false); return } // in the note Esc asks, then drops; it does not just leave the field
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && t.dataset.doEnter) { e.preventDefault(); t.closest<HTMLElement>('.tk-other, .tk-addck')?.querySelector<HTMLElement>(`[data-do=${t.dataset.doEnter}]`)?.click(); return }
    if (typing(t)) return
    if (t.closest('.tk-rail')) { rove(e, q('.tk-rail')!, '.tk-rn'); return }
    if (t.classList.contains('tk-step')) rove(e, q('.tk-steps')!, '.tk-step')
  }
  el.addEventListener('click', onClick)
  el.addEventListener('change', onChange)
  el.addEventListener('input', onInput)
  el.addEventListener('keydown', onKeydown)

  paint()

  return {
    update(why, tid) {
      if (why === 'thread') { th?.update(tid); if (kindOf() === 'shaping' && (brainStop() !== null) !== stopped) paint(); return }
      if (why === 'molds' || why === 'settings') return
      paint()
      const st = store.sel.step
      if (why === 'route' && st && st !== S.step) { S.step = st; q(`.tk-step[data-step="${CSS.escape(st)}"]`)?.scrollIntoView({ block: 'nearest' }) }
    },
    keys(e) {
      if (e.ctrlKey || e.altKey || e.metaKey) return false
      if (th?.asking && th.keys(e)) return true // the thread arms its buttons too: Enter answers
      const k = e.key
      const t = T(); const kind = kindOf()
      if (!t) return false
      const perm = cardsOf().map((c) => askOf(c.id)).find(Boolean)
      if (perm && (k === 'y' || k === 'l' || k === 'n')) {
        const ans = k === 'y' ? 'allow' : k === 'l' ? 'always' : 'deny'
        return arm(q(`[data-ask="${CSS.escape(perm.id)}"][data-ans="${ans}"]`), `Aperte Enter para ${ans === 'allow' ? 'permitir uma vez' : ans === 'always' ? 'permitir sempre neste projeto' : 'negar'}. Esc cancela.`)
      }
      if (k === 'w') { openWallDrawer(ctx); return true }
      if (kind === 'ask' && /^[1-9]$/.test(k)) { const b = q<HTMLElement>(`[data-fk=ans-${Number(k) - 1}]`); if (b) { b.click(); return true } return false }
      if (/^[1-9]$/.test(k)) { const s = q<HTMLElement>(`.tk-step[data-n="${k}"]`); if (s) { s.focus(); return true } return false }
      if (k === 'j' || k === 'k') {
        const items = [...el.querySelectorAll<HTMLElement>('.tk-step')]
        if (!items.length) return false
        const i = items.indexOf((document.activeElement as HTMLElement).closest<HTMLElement>('.tk-step') as HTMLElement)
        items[i < 0 ? 0 : Math.max(0, Math.min(items.length - 1, i + (k === 'j' ? 1 : -1)))].focus()
        return true
      }
      if (k === 'p') { const s = targetStep(); if (!s) return false; if (S.peek.has(s)) S.peek.delete(s); else S.peek.add(s); paint(); return true }
      if (kind === 'plan') {
        if (k === 'a') return arm(q('[data-do=approve]'), 'Aperte Enter para aprovar o plano. Esc cancela.')
        if (k === 'x') return arm(q('[data-do=discard-plan]'), 'Aperte de novo para descartar o plano. Esc cancela.', 'Aperte de novo para descartar')
      }
      if (kind === 'review') {
        if (k === 'a') return arm(q('[data-do=accept]'), `${reviewState().all ? 'Mesclar na main não dá para desfazer aqui.' : 'Aceita esta fatia agora.'} Aperte Enter para seguir, Esc cancela.`, mergeLabel())
        if (k === 's' || k === 'b') { if (!reviewState().canSend) return false; openSB(); return true }
      }
      if (k === 's') { const s = targetStep(); const c = s ? store.card(s) : undefined; if (c?.status === 'doing') return arm(q(`[data-do=stop][data-id="${CSS.escape(s)}"]`), 'Aperte Enter para parar esta fatia. Esc cancela.'); return false }
      return false
    },
    back() {
      if (armed) { const b = armed.btn; disarm(); b.blur(); return true }
      if (S.sb) { closeSB(false); return true }
      if (S.addCheck) { S.addCheck = ''; paint(); return true }
      if (S.peek.size) { S.peek.clear(); paint(); return true }
      return false
    },
    focus() { focusStage() },
    tick() { tickTimers(el) },
    destroy() {
      el.removeEventListener('click', onClick)
      el.removeEventListener('change', onChange)
      el.removeEventListener('input', onInput)
      el.removeEventListener('keydown', onKeydown)
      window.clearTimeout(draftTimer)
      disarm()
      th?.destroy(); th = null
      for (const e of hosts.values()) e.h?.destroy()
      hosts.clear()
      el.replaceChildren()
    },
  }
}
