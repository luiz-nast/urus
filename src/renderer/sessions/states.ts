// Small state components the other Sessions screens import: first run, check failed, merge conflict, discard confirm,
// restart notice, board error, skeletons and the empty filter. Pure markup helpers plus three mounts. Classes live in states.css.
import type { Card } from '../../shared/board'
import type { StepView } from '../../shared/sessions'
import { STAGE_LABEL, type Stage } from '../../shared/tasks'
import { openOverlay } from '../kit'
import type { Ctx, ScreenHandle } from './ctx'
import { esc, face, ic, kbd, money, plural, renderKeep, typing, waiting } from './parts'

// ---- helpers ----
/** No raw absolute path on screen: "C:\Users\me\app\.urus\board.json" reads "board.json". */
const plain = (s: string): string => s.replace(/(?:[A-Za-z]:[\\/]|\/)(?:[^\s\\/:"'<>|]+[\\/])+([^\s\\/:"'<>|]+)/g, '$1')
const clip = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + '…' : s)
/** the most telling line of a check's output: the last one that says what failed, else the last one */
const gist = (out: string): string => {
  const ls = out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  return clip(plain(ls.filter((l) => /fail|error|expected|cannot|✗|✕/i.test(l)).pop() ?? ls.pop() ?? ''), 140)
}
/** The note a send back of a failed check starts with: what failed and the most telling line of its output. */
export function failNote(c: Card): string {
  const runs = c.evidence.filter((x) => x.command === c.check?.command)
  const last = runs[runs.length - 1] ?? (c.check && c.check.ok === false ? { output: c.check.output } : undefined)
  return `O check "${plain(c.check?.command ?? '')}" ainda falha${last ? `: ${gist(last.output)}` : ''}. Corrija a causa e mantenha o check como está.`
}
const sk = (w: number, cls = ''): string => `<span class="k-skel w${w}${cls ? ' ' + cls : ''}"></span>`
const live = (label: string): string => `<span class="sr-only" role="status">${esc(label)}</span>`

/** Keys of a mounted panel. On the document in the capture phase so they work wherever focus is inside the Task view; a layer on top (dialog, drawer) keeps them. */
function bindKeys(el: HTMLElement, take: (e: KeyboardEvent) => boolean): () => void {
  const f = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.isComposing || !el.isConnected || el.offsetParent === null || el.closest('[inert]') || document.querySelector('.k-scrim')) return // inert: the intake sheet is open over this view
    if (take(e)) { e.preventDefault(); e.stopPropagation() }
  }
  document.addEventListener('keydown', f, true)
  return () => document.removeEventListener('keydown', f, true)
}
/** a plain single letter outside a text field */
const letter = (e: KeyboardEvent): string => (e.ctrlKey || e.altKey || e.metaKey || typing(e.target) ? '' : e.key)
const press = (el: HTMLElement, sel: string): boolean => { const b = el.querySelector<HTMLButtonElement>(sel); if (!b || b.disabled) return false; b.click(); return true }

// ---- first run ----
/** First run (no task yet): what Urus does, the setup facts, and one first-task button. "Make the first commit" is the primary when the project has no commit. */
export function mountFirstRun(ctx: Ctx): ScreenHandle {
  const el = ctx.el
  let busy = ''
  const row = (ok: 'ok' | 'warn', icon: string, title: string, detail: string, action = ''): string =>
    `<li class="sx-setup-row" data-ok="${ok}"><span class="ico">${ic(icon, 16)}</span><div class="sx-grow"><b>${esc(title)}</b><span class="dim">${esc(detail)}</span></div>${action || (ok === 'ok' ? '<span class="k-chip ok">Pronto</span>' : '')}</li>`
  const html = (): string => {
    const s = ctx.store.snap
    const set = ctx.store.settings
    const commits = s?.commits !== false
    const trusted = s?.trusted !== false
    const checks = s?.checks ?? []
    const rows = [
      commits
        ? row('ok', 'branch', 'Cópia própria do projeto, com git', 'Cada sala trabalha na própria pasta e branch, então seus arquivos ficam como estão.')
        : row('warn', 'branch', 'Esta pasta ainda não tem o primeiro registro', 'Salve um primeiro registro da pasta para as salas terem de onde partir. Arquivos do .gitignore ficam de fora.',
          `<button type="button" class="k-btn pri${busy === 'git' ? ' load' : ''}" data-act="git" data-fk="fr-git"${busy ? ' disabled' : ''}>${busy === 'git' ? 'Salvando o registro' : 'Salvar o primeiro registro'}</button>`),
      checks.length
        ? row(trusted ? 'ok' : 'warn', 'check', `Checks encontrados: ${checks.map((c) => plain(c.command)).join(', ')}`, trusted ? 'O Urus roda depois de cada fatia, para a fatia provar que funciona.' : 'Ficam desligados até você confiar neste projeto.',
          trusted ? '' : `<button type="button" class="k-btn sm" data-act="trust" data-fk="fr-trust">Confiar neste projeto</button>`)
        : row('warn', 'warn', 'Nenhum check encontrado', 'Sem check, o teste é você. Adicione um comando por sala ao planejar.'),
      set && (set.mode === 'login' || set.hasKey)
        ? row('ok', 'spark', set.mode === 'login' ? 'Usa seu login do Claude Code' : 'Usa sua chave de API', 'Os agentes cobram dessa conta. Um orçamento segura o gasto de cada sala.')
        : set ? row('warn', 'warn', 'Ainda sem chave de API', 'Adicione uma chave em Configurações ou use seu login do Claude Code.') : '',
    ].join('')
    return `<section class="sx-first" aria-labelledby="fr-h">
      <div class="sx-card sx-first-main">
        <h2 id="fr-h">Descreva sua primeira tarefa</h2>
        <p class="mut">Descreva algo pequeno. O Urus trabalha numa cópia própria do projeto, confere o resultado e mostra o que mudou. Nada chega aos seus arquivos até você aceitar.</p>
        <div class="sx-modes" role="group" aria-label="Começar por um modo">
          <button type="button" class="sx-mode" data-mode="plan" data-fk="fr-plan"><b>Feature</b><span>O cérebro lê o código e mostra um plano para você aprovar.</span></button>
          <button type="button" class="sx-mode" data-mode="quick" data-fk="fr-quick"><b>Rápido</b><span>Uma fatia, sem plano. Bom para um ajuste de uma linha.</span></button>
        </div>
        <ul class="sx-setup" aria-label="Preparação">${rows}</ul>
        <div class="sx-row sx-first-go"><span class="dim sx-grow">Nada muda até você aprovar o plano.</span><button type="button" class="k-btn${commits ? ' pri' : ''}" data-act="first" data-fk="fr-first">${ic('plus', 16)}Descrever a primeira tarefa${kbd('n')}</button></div>
      </div>
      <aside class="sx-card sx-first-how" aria-labelledby="fr-how">
        <h3 id="fr-how">O que o Urus faz</h3>
        <ol>
          <li>${face('brain', 'idle', 32, false)}<div><b>O cérebro planeja</b><span class="dim">Lê seu código e escreve as fatias, cada uma com um check que prova.</span></div></li>
          <li>${face('builder', 'idle', 32, false)}<div><b>Os builders fazem</b><span class="dim">Cada fatia roda na própria pasta. Seus arquivos nunca são tocados.</span></div></li>
          <li>${face('reviewer', 'idle', 32, false)}<div><b>Um revisor lê</b><span class="dim">Você vê o que mudou e por quê, depois aceita ou devolve.</span></div></li>
        </ol>
        <p class="dim">Tudo que precisa de você aparece no Andar, em Precisa de você: planos, perguntas, revisões e problemas de mesclagem.</p>
      </aside>
    </section>`
  }
  const paint = (): void => { renderKeep(el, html()) }
  const click = async (e: Event): Promise<void> => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act],.sx-mode')
    if (!t || (t as HTMLButtonElement).disabled) return
    if (t.dataset.mode) { ctx.intake.open({ mode: t.dataset.mode as 'quick' | 'plan' }); return }
    if (t.dataset.act === 'first') ctx.intake.open()
    else if (t.dataset.act === 'git') {
      busy = 'git'; paint()
      await ctx.act({ a: 'initGit' })
      busy = ''; paint()
    } else if (t.dataset.act === 'trust') {
      const r = await ctx.store.api.projectTrust(ctx.store.slug)
      if (r.kind !== 'ok') { ctx.say(r.message); return }
      ctx.say('Projeto confiável. As novas salas carregam as configurações .claude e rodam os checks.')
      await ctx.store.refresh()
    }
  }
  el.addEventListener('click', click)
  delete el.dataset.sig
  paint()
  return {
    update: paint,
    focus: () => (el.querySelector<HTMLElement>('.k-btn.pri') ?? el.querySelector<HTMLElement>('[data-act=first]'))?.focus(),
    destroy: () => { el.removeEventListener('click', click); delete el.dataset.sig; el.replaceChildren() },
  }
}

// ---- check failed ----
/** The panel of a step whose check failed after its tries: what the check is, each try, the builder's own words, and what to do. Mounted by the Task view inside its Review section. */
/** Send back lives in the Task view's action bar (one panel, one key), so this panel only offers what the bar does not: retry, stop, edit the check. */
export function mountCheckFailed(el: HTMLElement, ctx: Ctx, p: { task: string; step: string }): { destroy(): void } {
  let mode: '' | 'edit' = ''
  let busy = false
  const card = (): Card | undefined => ctx.store.card(p.step)
  const tries = (c: Card): { ok: boolean; output: string }[] => {
    const runs = c.evidence.filter((x) => x.command === c.check?.command)
    return runs.length ? runs : c.check && c.check.ok === false ? [{ ok: false, output: c.check.output }] : []
  }
  const html = (): string => {
    const c = card()
    if (!c) return ''
    const cmd = c.check?.command ?? ''
    const runs = tries(c)
    const failedCheck = c.check?.ok === false && c.status === 'review'
    const hold = c.status === 'failed'
    const working = c.status === 'doing'
    const last = runs[runs.length - 1]
    const rid = `cf-${esc(c.id)}`
    const cause = failedCheck
      ? `O check <code>${esc(plain(cmd))}</code> ainda falha${runs.length ? ` após ${plural(runs.length, 'tentativa')}` : ''}. O builder parou. Nada foi mesclado e seus arquivos estão intactos.`
      : hold ? `O builder parou: ${esc(plain(c.reason || 'falhou'))}. Nada foi mesclado e seus arquivos estão intactos.`
      : working ? 'O builder está trabalhando nesta fatia de novo.' : 'Esta fatia não tem mais check falho.'
    const said = c.changed || c.summary.replace(/#+\s*/g, '')
    const note = said ? `<div class="cf-say">${face(c.agent, 'failed', 24, false)}<div><b>${esc(c.agent || 'builder')} diz, sem prova</b><p>${esc(plain(said))}</p></div></div>` : ''
    const acts: string[] = []
    if (hold) acts.push(`<div class="cf-act"><button type="button" class="k-btn${mode === '' ? ' pri' : ''}${busy ? ' load' : ''}" data-act="retry" data-fk="cf-retry"${busy ? ' disabled' : ''}>Tentar de novo${kbd('r')}</button><span class="dim">O builder recomeça esta fatia do início.</span></div>`)
    if (working) acts.push(`<div class="cf-act"><button type="button" class="k-btn ghost" data-act="stop" data-fk="cf-stop">Parar${kbd('s')}</button><span class="dim">Para o builder. Depois você pode devolver ou tentar de novo.</span></div>`)
    if (cmd && (failedCheck || hold)) acts.push(`<div class="cf-act"><button type="button" class="k-btn" data-act="edit" data-fk="cf-edit" aria-expanded="${mode === 'edit'}">Editar o check${kbd('e')}</button><span class="dim">Se o erro é do teste, mude o que conta como passar.</span></div>`)
    const form = mode === 'edit'
        ? `<form class="cf-form" data-form="edit"><label for="${rid}-cmd">O comando que precisa passar</label><input id="${rid}-cmd" class="sx-field mono" maxlength="300" value="${esc(cmd)}" data-keep data-fk="cf-cmd" autocomplete="off" spellcheck="false"><span class="dim">O Urus roda na cópia própria da sala depois que o builder parar. Até 300 caracteres.</span><div class="sx-row"><button type="submit" class="k-btn pri${busy ? ' load' : ''}"${busy ? ' disabled' : ''}>Salvar o check${kbd('Enter')}</button><button type="button" class="k-btn ghost" data-act="cancel">Cancelar${kbd('Esc')}</button></div></form>`
      : ''
    return `<section class="sx-fail" data-state="check-failed" aria-labelledby="${rid}-h">
      <header class="sx-row wrap">${face(c.agent, 'failed', 28, false)}<h3 id="${rid}-h">${esc(c.title)}: o check falhou</h3>${failedCheck ? `<span class="k-chip bad">Parou após ${plural(runs.length || 2, 'tentativa')}</span>` : ''}<span class="k-chip warm">${esc(waiting(c.updated))}</span></header>
      <p class="cf-cause">${cause}</p>
      ${runs.length ? `<ol class="cf-tries" aria-label="Tentativas">${runs.map((r, i) => `<li><b>Tentativa ${i + 1}</b><span class="sx-grow">${esc(gist(r.output) || (r.ok ? 'Passou.' : 'Sem saída.'))}</span><span class="k-chip ${r.ok ? 'ok' : 'bad'}">${r.ok ? 'Passou' : 'Falhou'}</span></li>`).join('')}</ol>` : ''}
      ${note}
      ${last?.output ? `<details class="cf-out"><summary>Ver a saída que falhou</summary><pre class="mono">${esc(plain(last.output))}</pre></details>` : ''}
      <div class="cf-acts">${acts.join('')}</div>
      ${form}
    </section>`
  }
  const paint = (): void => { renderKeep(el, html()) }
  const open = (m: '' | 'edit'): void => { mode = m; paint(); el.querySelector<HTMLElement>(m ? '[data-fk=cf-cmd]' : '[data-fk=cf-edit]')?.focus() }
  const send = async (): Promise<void> => {
    const c = card()
    const form = el.querySelector<HTMLFormElement>('form')
    if (!c || !form || busy) return
    const field = form.querySelector<HTMLInputElement | HTMLTextAreaElement>('[data-keep]')!
    const v = field.value.trim()
    if (!v) { ctx.say('Digite o comando que precisa passar.'); field.focus(); return }
    busy = true; paint()
    const r = await ctx.act({ a: 'setcheck', id: c.id, command: v })
    busy = false
    if (r.ok) mode = ''
    paint()
    if (!r.ok) el.querySelector<HTMLElement>('[data-keep]')?.focus()
  }
  const click = async (e: Event): Promise<void> => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
    const c = card()
    if (!t || !c || (t as HTMLButtonElement).disabled) return
    const a = t.dataset.act
    if (a === 'edit') open(mode === 'edit' ? '' : 'edit')
    else if (a === 'cancel') open('')
    else if (a === 'retry') { busy = true; paint(); await ctx.act({ a: 'retry', id: c.id }); busy = false; paint() }
    else if (a === 'stop') await ctx.act({ a: 'stop', id: c.id })
  }
  const submit = (e: Event): void => { e.preventDefault(); void send() }
  const offKeys = bindKeys(el, (e) => {
    if (e.key === 'Escape' && mode && el.contains(document.activeElement)) { open(''); return true }
    const k = letter(e)
    if (!k) return false
    return k === 'e' ? press(el, '[data-act=edit]') : k === 'r' ? press(el, '[data-act=retry]') : k === 's' ? press(el, '[data-act=stop]') : false
  })
  const off = ctx.store.on((why) => { if (why === 'board') paint() })
  el.addEventListener('click', click)
  el.addEventListener('submit', submit)
  delete el.dataset.sig
  paint()
  return { destroy: () => { off(); offKeys(); el.removeEventListener('click', click); el.removeEventListener('submit', submit); delete el.dataset.sig; el.replaceChildren() } }
}

// ---- merge conflict ----
/** The merge-conflict panel: the files, how to fix them, and three ways out. There is no undo for a finished merge, so it says so. */
export function mountConflict(el: HTMLElement, ctx: Ctx, p: { task: string }): { destroy(): void } {
  let busy = ''
  let armed = false // finishing the merge cannot be undone: the first press arms it, the second finishes
  let timer = 0
  const disarm = (): void => { window.clearTimeout(timer); if (armed) { armed = false; paint() } }
  const html = (): string => {
    const t = ctx.store.task(p.task)
    if (!t || !t.conflict) return ''
    const files = t.conflictFiles
    const rid = `cx-${esc(t.id)}`
    const list = files.length
      ? `<ul class="cx-files" aria-label="Arquivos em conflito">${files.map((f) => `<li><span class="mono sx-grow">${esc(f)}</span><span class="dim">mudou nos dois lados</span><button type="button" class="k-btn sm" data-open="${esc(f)}">Abrir</button></li>`).join('')}</ul>`
      : `<p class="dim">O git não listou os arquivos. ${esc(plain(t.conflict))}</p>`
    return `<section class="sx-conf" data-state="conflict" aria-labelledby="${rid}-h">
      <header class="sx-row wrap">${ic('merge', 20)}<h3 id="${rid}-h">${esc(t.id)} ainda não mescla em ${esc(t.base || 'main')}</h3><span class="k-chip bad">Conflito de mesclagem</span><span class="k-chip warm">${esc(waiting(t.updated))}</span></header>
      <p class="cx-lead">${files.length ? `${plural(files.length, 'arquivo')} ${files.length === 1 ? 'mudou' : 'mudaram'} nos dois lados desde que a sala começou.` : 'Alguns arquivos mudaram nos dois lados desde que a sala começou.'} <b>Nada se perdeu.</b> O trabalho está seguro na própria branch${t.branch ? ` <span class="mono">${esc(t.branch)}</span>` : ''}.</p>
      ${list}
      <div class="cx-acts">
        <div class="cf-act"><button type="button" class="k-btn pri" data-act="open" data-fk="cx-open"${files.length ? '' : ' disabled'}>Abrir no editor${files.length ? kbd('o') : ''}</button><span class="dim">Com a mesclagem aberta, a pasta do seu projeto guarda o conflito (a única vez em que o Urus mexe nela). Em cada arquivo, deixe as linhas que quer onde estão os marcadores <span class="mono">&lt;&lt;&lt;&lt;&lt;&lt;&lt;</span> e <span class="mono">&gt;&gt;&gt;&gt;&gt;&gt;&gt;</span>, salve e faça o commit.</span></div>
        <div class="cf-act"><button type="button" class="k-btn${busy === 'merge' ? ' load' : ''}" data-act="merge" data-fk="cx-merge"${busy ? ' disabled' : ''}>${armed ? 'Aperte de novo para concluir a mesclagem' : 'Resolvi, concluir a mesclagem'}${armed ? '' : kbd('m')}</button><span class="dim" role="status">${armed ? 'O Urus confere o commit e fecha a sala. Isso não dá para desfazer aqui.' : 'O Urus confere o commit e fecha a sala. Uma mesclagem concluída não dá para desfazer aqui.'}</span></div>
        <div class="cf-act"><button type="button" class="k-btn ghost${busy === 'abort' ? ' load' : ''}" data-act="abort" data-fk="cx-abort"${busy ? ' disabled' : ''}>Cancelar a mesclagem${kbd('x')}</button><span class="dim">A pasta do projeto volta a como estava antes da mesclagem. A sala volta para Revisão.</span></div>
      </div>
    </section>`
  }
  const paint = (): void => { renderKeep(el, html()) }
  const open = (f?: string): void => { const t = ctx.store.task(p.task); const file = f ?? t?.conflictFiles[0]; if (file) ctx.openFile(file) }
  const abort = (): void => {
    const t = ctx.store.task(p.task)
    if (!t) return
    const ov = openOverlay({
      title: `Cancelar a mesclagem de ${t.id}?`, width: 440,
      body: `<div class="sx-dlg"><p>A pasta do projeto volta a como estava antes da mesclagem. A sala volta para Revisão. Nada em ${esc(t.base || 'main')} muda.</p><p class="dim">O trabalho fica em <span class="mono">${esc(t.branch || t.id)}</span>, então dá para mesclar de novo depois.</p></div>`,
      footer: '<button type="button" class="k-btn sm" data-kclose data-first>Manter a mesclagem aberta</button><button type="button" class="k-btn pri sm" data-confirm>Cancelar a mesclagem</button>',
    })
    ov.scrim.dataset.sx = ''
    ov.box.querySelector<HTMLButtonElement>('[data-confirm]')!.onclick = async () => {
      ov.close()
      busy = 'abort'; paint()
      await ctx.act({ a: 'abortMerge', task: t.id })
      busy = ''; paint()
    }
  }
  const click = async (e: Event): Promise<void> => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act],[data-open]')
    if (!t || (t as HTMLButtonElement).disabled) return
    if (t.dataset.open) return open(t.dataset.open)
    if (t.dataset.act === 'open') open()
    else if (t.dataset.act === 'abort') abort()
    else if (t.dataset.act === 'merge') {
      if (!armed) { armed = true; paint(); el.querySelector<HTMLElement>('[data-fk=cx-merge]')?.focus(); timer = window.setTimeout(disarm, 5000); return }
      window.clearTimeout(timer); armed = false
      busy = 'merge'; paint(); await ctx.act({ a: 'acceptTask', task: p.task }); busy = ''; paint()
    }
  }
  const offKeys = bindKeys(el, (e) => {
    const k = letter(e)
    return k === 'o' ? press(el, '[data-act=open]') : k === 'm' ? press(el, '[data-act=merge]') : k === 'x' ? press(el, '[data-act=abort]') : false
  })
  const off = ctx.store.on((why) => { if (why === 'board') paint() })
  el.addEventListener('click', click)
  delete el.dataset.sig
  paint()
  return { destroy: () => { window.clearTimeout(timer); off(); offKeys(); el.removeEventListener('click', click); delete el.dataset.sig; el.replaceChildren() } }
}

// ---- discard ----
/** Discard a task: a confirm dialog that names the cost and the branch and says the owner's files are untouched. Acts with { a: 'discardTask' } on confirm. */
export function confirmDiscard(ctx: Ctx, task: string): void {
  const t = ctx.store.task(task)
  const v = ctx.store.view(task)
  if (!t) return
  const running = !!v?.running
  const cost = v?.cost ?? 0
  const steps = v?.steps.length ?? 0
  const ov = openOverlay({
    title: `Descartar ${t.id}?`, width: 460,
    body: `<div class="sx-dlg"><p><b>${esc(t.title)}</b></p>
      <p>${running ? 'Uma fatia ainda está rodando. Pare primeiro, depois descarte.' : `Isso remove ${t.branch ? `a branch <span class="mono">${esc(t.branch)}</span> e ` : ''}a cópia própria do projeto, com ${plural(steps, 'fatia')} e ${esc(money(cost))} de trabalho. Não dá para desfazer.`}</p>
      <p class="dim">Seus arquivos e ${esc(t.base || 'main')} não são tocados: nada desta sala foi mesclado.</p></div>`,
    footer: `<button type="button" class="k-btn sm" data-kclose data-first>Manter a sala</button><button type="button" class="k-btn warn sm" data-confirm${running ? ' disabled' : ''}>Descartar a sala</button>`,
  })
  ov.box.querySelector<HTMLButtonElement>('[data-confirm]')!.onclick = async (e) => {
    const b = e.currentTarget as HTMLButtonElement
    b.disabled = true; b.classList.add('load')
    const r = await ctx.act({ a: 'discardTask', task })
    ov.close()
    if (r.ok) ctx.go({ task: null })
  }
}

// ---- markup helpers ----
/** The notice on a step that restarted fresh after its second send back; '' when it did not. */
export function restartNotice(step: StepView): string {
  return step.restarted
    ? `<p class="sx-restart" role="note">${ic('loop', 16)}<span>Recomeçou do zero. Depois da segunda devolução, o builder retomou esta fatia com um brief reescrito que traz os dois motivos.</span></p>`
    : ''
}

/** board.json is damaged or main could not give the board. [data-retry] asks the shell to call store.refresh. */
export function boardError(message: string): string {
  return `<div class="sx-calm sx-boarderr" role="alert">${ic('warn', 28)}<h2>O Urus não conseguiu ler as salas</h2><p><b>Seu trabalho está seguro.</b> As salas e as cópias próprias do projeto não foram tocadas.</p><p class="dim">${esc(plain(message))}</p><button type="button" class="k-btn pri" data-retry>Tentar de novo</button></div>`
}

/** Placeholder shapes while the first snapshot loads. */
export function skeleton(kind: 'wall' | 'rows' | 'task'): string {
  const lbl = live('Carregando')
  if (kind === 'wall') return `<div class="sx-skel" aria-hidden="true">${[0, 1, 2].map(() => `<div class="sx-card sk-note">${sk(30)}${sk(70, 'tall')}${sk(90)}<div class="sx-row">${sk(25, 'btn')}${sk(20, 'btn')}</div></div>`).join('')}</div>${lbl}`
  if (kind === 'rows') return `<div class="sx-skel" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(() => `<div class="sk-row"><span class="k-skel dot"></span><div class="sx-grow">${sk(60)}${sk(35, 'sub')}</div>${sk(10, 'pill')}${sk(6)}</div>`).join('')}</div>${lbl}`
  return `<div class="sx-skel sk-task" aria-hidden="true"><div class="sk-rail">${[0, 1, 2, 3, 4].map(() => `<div class="sx-row"><span class="k-skel dot"></span><div class="sx-grow">${sk(60)}${sk(40, 'sub')}</div></div>`).join('')}</div><div class="sk-main">${[0, 1, 2].map(() => `<div class="sx-card">${sk(35, 'tall')}${sk(90)}${sk(75)}</div>`).join('')}</div></div>${lbl}`
}
