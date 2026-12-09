// Small state components the other Sessions screens import: first run, check failed, merge conflict, discard confirm,
// restart notice, board error, skeletons and the empty filter. Pure markup helpers plus three mounts. Classes live in states.css.
import type { Card } from '../../shared/board'
import type { ProblemKind } from '../../shared/route'
import { findingBullets } from '../../shared/taskparts'
import type { StepView } from '../../shared/sessions'
import { STAGE_LABEL, type Stage } from '../../shared/tasks'
import { openOverlay, switchHTML, switchOn } from '../kit'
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
export function bindKeys(el: HTMLElement, take: (e: KeyboardEvent) => boolean): () => void {
  const f = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.isComposing || !el.isConnected || el.offsetParent === null || el.closest('[inert]') || document.querySelector('.k-scrim')) return // inert: the intake sheet is open over this view
    if (take(e)) { e.preventDefault(); e.stopPropagation() }
  }
  document.addEventListener('keydown', f, true)
  return () => document.removeEventListener('keydown', f, true)
}
/** a plain single letter outside a text field */
export const letter = (e: KeyboardEvent): string => (e.ctrlKey || e.altKey || e.metaKey || typing(e.target) ? '' : e.key)
export const press = (el: HTMLElement, sel: string): boolean => { const b = el.querySelector<HTMLButtonElement>(sel); if (!b || b.disabled) return false; b.click(); return true }

// ---- first run ----
/** First run (no room yet): the Andar with one empty room and one main action, "Nova feature" (n). "Salvar o primeiro registro" takes the main place when the project has no commit. */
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
        ? row('ok', 'branch', 'Cópia própria do projeto, com git', 'Cada sala trabalha na própria pasta e branch.')
        : row('warn', 'branch', 'Esta pasta ainda não tem o primeiro registro', 'Salve um primeiro registro para as salas terem de onde partir. Arquivos do .gitignore ficam de fora.',
          `<button type="button" class="an-btn pr${busy === 'git' ? ' load' : ''}" data-act="git" data-fk="fr-git"${busy ? ' disabled' : ''}>${busy === 'git' ? 'Salvando o registro' : 'Salvar o primeiro registro'}</button>`),
      checks.length
        ? row(trusted ? 'ok' : 'warn', 'check', `Checks encontrados: ${checks.map((c) => plain(c.command)).join(', ')}`, trusted ? 'O Urus roda depois de cada fatia, para a fatia provar que funciona.' : 'Ficam desligados até você confiar neste projeto.',
          trusted ? '' : `<button type="button" class="an-btn" data-act="trust" data-fk="fr-trust">Confiar neste projeto</button>`)
        : row('warn', 'warn', 'Nenhum check encontrado', 'Sem check, o teste é você. Adicione um comando por sala ao planejar.'),
      set && (set.mode === 'login' || set.hasKey)
        ? row('ok', 'spark', set.mode === 'login' ? 'Usa seu login do Claude Code' : 'Usa sua chave de API', 'Os agentes cobram dessa conta. Um orçamento segura o gasto de cada sala.')
        : set ? row('warn', 'warn', 'Ainda sem chave de API', 'Adicione uma chave em Configurações ou use seu login do Claude Code.') : '',
    ].join('')
    const pips = '<i data-s="todo" aria-hidden="true"></i>'.repeat(3)
    return `<div class="an"><div class="an-floor" data-first role="group" aria-label="O andar">
      <div class="an-room fr-room" aria-label="Sala vazia. Agora: nenhuma sala ainda.">
        <div class="an-wall"><div class="an-plq"><span class="an-door" aria-hidden="true"></span><b>Primeira sala</b><span class="an-pill" data-k="empty">vazia</span></div></div>
        <div class="an-flr"><div class="an-seats"><div class="an-seat"><div class="an-dk"><span class="top"></span><span class="lap"></span><span class="leg l"></span><span class="leg r"></span></div><div class="an-nm"><b>Cérebro</b><span>mesa livre</span></div></div></div>
          <div class="an-foot"><div class="an-prg"><span class="an-pg">${pips}</span><span>Pronto quando: você disser o que quer</span></div><p class="an-now"><b>Agora:</b> nenhuma sala ainda.</p></div></div>
      </div>
      <aside class="an-panel fr-panel" aria-labelledby="fr-h"><h2 id="fr-h">Seu andar está vazio</h2>
        <ul class="sx-setup" aria-label="Preparação">${rows}</ul>
        <p class="an-eg"><b>E agora?</b> Descreva a feature que você quer. O cérebro faz até 3 perguntas, já com as respostas que ele marcaria, e o Começar abre a sala sozinho. Nada chega aos seus arquivos até você aceitar.</p>
        <div class="fr-go"><button type="button" class="an-btn${commits ? ' pr' : ''}" data-act="first" data-fk="fr-first">${ic('plus', 16)} Nova feature ${kbd('n')}</button></div>
      </aside></div></div>`
  }
  const paint = (): void => { renderKeep(el, html()) }
  const click = async (e: Event): Promise<void> => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
    if (!t || (t as HTMLButtonElement).disabled) return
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
    focus: () => (el.querySelector<HTMLElement>('.an-btn.pr') ?? el.querySelector<HTMLElement>('[data-act=first]'))?.focus(),
    destroy: () => { el.removeEventListener('click', click); delete el.dataset.sig; el.replaceChildren() },
  }
}

// ---- check failed ----
/** The panel of a step whose check failed after its tries: what the check is, each try, the builder's own words, and what to do. Mounted by the Task view inside its Review section. */
/** Send back lives in the Task view's action bar (one panel, one key), so this panel only offers what the bar does not: retry, stop, edit the check. */
export function mountCheckFailed(el: HTMLElement, ctx: Ctx, p: { task: string; step: string; kind?: ProblemKind; onSee?(): void; onReview?(): void }): { destroy(): void } {
  // p.kind set: the compact card of the Sala (retry t, recado r, ver o que falhou s, editar o check e); without it the long panel of the old Task view
  let mode: '' | 'edit' | 'note' = ''
  let armed = false // "Aceitar mesmo assim" juntar código vermelho: the first press arms, the second accepts
  let atimer = 0
  const N = { note: '', ticks: new Set<number>(), learnOn: true, learn: '', learnDirty: false, drafted: '' }
  let busy = false
  const card = (): Card | undefined => ctx.store.card(p.step)
  const tries = (c: Card): { ok: boolean; output: string }[] => {
    const runs = c.evidence.filter((x) => x.command === c.check?.command)
    return runs.length ? runs : c.check && c.check.ok === false ? [{ ok: false, output: c.check.output }] : []
  }
  const act = (a: string, label: string, key = '', cls = ''): string => `<button type="button" class="an-btn${cls}" data-act="${a}" data-fk="cf-${a}"${busy ? ' disabled' : ''}>${label}${key ? kbd(key) : ''}</button>`
  const compact = (c: Card): string => {
    const kind = p.kind!
    const cmd = c.check?.command ?? ''
    const rid = `cf-${esc(c.id)}`
    const acts: string[] = []
    if (kind === 'finding') acts.push(act('note', 'Mandar recado', 'r', ' pr'), act('review', 'Ver na Review'))
    else {
      acts.push(act('retry', busy ? 'Tentando' : 'Tentar de novo', 't', ' pr'))
      if (kind === 'check') acts.push(act('note', 'Mandar recado', 'r'), act('see', 'Ver o que falhou', 's'))
      if (cmd && kind !== 'nocommit') acts.push(act('edit', 'Editar o check', 'e'))
      acts.push(kind === 'check' ? act('accept', armed ? 'Aperte de novo para aceitar' : 'Aceitar mesmo assim', '', ' ghost') : act('discard', 'Descartar sala', '', ' ghost'))
    }
    const fs = c.findings.map((f, i) => ({ f, i })).filter((x) => !x.f.dismissed && (kind !== 'finding' || x.f.severity === 'high'))
    const list = kind === 'finding' ? `<ul class="cf-fnd" aria-label="Achados">${fs.map(({ f, i }) => `<li>${mode === 'note' ? `<input type="checkbox" class="cf-ck" data-tick="${i}"${N.ticks.has(i) ? ' checked' : ''} aria-label="Mandar: ${esc(clip(f.summary, 60))}">` : ''}<span class="sx-grow">${esc(clip(f.summary, 150))}${f.file ? ` <code>${esc(f.file)}${f.line ? `:${f.line}` : ''}</code>` : ''}</span><button type="button" class="an-btn sm" data-act="dismiss" data-i="${i}">Dispensar</button></li>`).join('')}</ul>` : ''
    const form = mode === 'edit'
      ? `<form class="cf-form" data-form="edit"><label for="${rid}-cmd">O comando que precisa passar</label><div class="cf-row"><input id="${rid}-cmd" class="sx-field mono" maxlength="300" value="${esc(cmd)}" data-keep data-fk="cf-cmd" autocomplete="off" spellcheck="false"><button type="submit" class="an-btn pr${busy ? ' load' : ''}"${busy ? ' disabled' : ''}>Salvar o check${kbd('Enter')}</button><button type="button" class="an-btn" data-act="cancel">Cancelar${kbd('Esc')}</button></div></form>`
      : mode === 'note'
      ? `<form class="cf-form" data-form="note"><label for="${rid}-note">O recado pro dev</label><textarea id="${rid}-note" class="sx-field" rows="3" data-keep data-fk="cf-note" maxlength="2000">${esc(N.note)}</textarea><div class="cf-learn">${switchHTML({ id: 'cf-learn', label: 'Anotar no CLAUDE.md', checked: N.learnOn })}<label for="cf-learn-t">Anotar no CLAUDE.md, para isso não se repetir</label><input id="cf-learn-t" class="sx-field mono" data-keep data-fk="cf-learn" value="${esc(N.learn)}" aria-label="A linha para o CLAUDE.md" placeholder="${N.drafted ? 'Nenhuma linha proposta' : 'Escrevendo uma linha a partir do recado'}"${N.learnOn ? '' : ' disabled'}></div><div class="cf-row"><button type="submit" class="an-btn pr${busy ? ' load' : ''}"${busy ? ' disabled' : ''}>Mandar o recado${kbd('Ctrl', 'Enter')}</button><button type="button" class="an-btn" data-act="cancel">Cancelar${kbd('Esc')}</button></div></form>`
      : ''
    return `<div class="cf-compact" data-state="${kind}">${list}<div class="cf-acts">${acts.join('')}</div>${form}</div>`
  }
  const html = (): string => {
    const c = card()
    if (!c) return ''
    if (p.kind) return compact(c)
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
  const open = (m: '' | 'edit' | 'note'): void => {
    mode = m
    if (m === 'note') { // the recado starts from what failed, or from the ticked findings; the line for CLAUDE.md is drafted from it
      const c = card()
      if (c) { N.ticks = new Set(c.findings.map((f, i) => (f.severity === 'high' && !f.dismissed ? i : -1)).filter((i) => i >= 0)); N.note = findingBullets(c.findings, N.ticks) || (c.check?.ok === false ? failNote(c) : ''); N.learn = ''; N.learnDirty = false; N.drafted = ''; N.learnOn = true }
    }
    paint()
    el.querySelector<HTMLElement>(m === 'note' ? '[data-fk=cf-note]' : m ? '[data-fk=cf-cmd]' : '[data-fk=cf-' + (p.kind ? 'retry' : 'edit') + ']')?.focus()
    if (m === 'note') void draft()
  }
  let draftT = 0
  const draft = async (): Promise<void> => {
    const c = card()
    const note = (el.querySelector<HTMLTextAreaElement>('[data-fk=cf-note]')?.value ?? N.note).trim()
    if (!c || !note || N.drafted === note || N.learnDirty) return
    N.drafted = note
    const r = await ctx.act({ a: 'learnDraft', id: c.id, note }, { quiet: true })
    if (mode !== 'note' || !r.ok || N.learnDirty || N.drafted !== note) return
    N.learn = r.msg.trim(); N.learnOn = !!N.learn
    paint()
  }
  const sendNote = async (): Promise<void> => {
    const c = card()
    if (!c || busy) return
    const note = (el.querySelector<HTMLTextAreaElement>('[data-fk=cf-note]')?.value ?? N.note).trim()
    if (!note) { ctx.say('Escreva primeiro o que o dev deve mudar.'); el.querySelector<HTMLElement>('[data-fk=cf-note]')?.focus(); return }
    const learn = el.querySelector<HTMLInputElement>('[data-fk=cf-learn]')?.value.trim() ?? N.learn.trim()
    busy = true; paint()
    const r = await ctx.act({ a: 'sendback', id: c.id, note, learn: N.learnOn ? learn || undefined : '' })
    busy = false
    if (r.ok) mode = ''
    paint()
  }
  const send = async (): Promise<void> => {
    const c = card()
    const form = el.querySelector<HTMLFormElement>('form')
    if (form?.dataset.form === 'note') return sendNote()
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
    else if (a === 'note') open(mode === 'note' ? '' : 'note')
    else if (a === 'cancel') open('')
    else if (a === 'see') p.onSee?.()
    else if (a === 'review') p.onReview?.()
    else if (a === 'discard') confirmDiscard(ctx, p.task)
    else if (a === 'dismiss') await ctx.act({ a: 'dismissFinding', id: c.id, i: Number(t.dataset.i), on: true }, { quiet: true })
    else if (a === 'accept') { // juntar código vermelho: arm first, accept on the second press
      if (!armed) { armed = true; paint(); el.querySelector<HTMLElement>('[data-fk=cf-accept]')?.focus(); atimer = window.setTimeout(() => { armed = false; paint() }, 5000); return }
      window.clearTimeout(atimer); armed = false
      busy = true; paint(); await ctx.act({ a: 'accept', id: c.id }); busy = false; paint()
    }
    else if (a === 'retry') {
      busy = true; paint()
      // a card in review cannot go back to ready: its retry is a recado that says what failed, the same note the old panel started from
      await ctx.act(c.status === 'review' ? { a: 'sendback', id: c.id, note: failNote(c), learn: '' } : { a: 'retry', id: c.id })
      busy = false; paint()
    }
    else if (a === 'stop') await ctx.act({ a: 'stop', id: c.id })
  }
  const submit = (e: Event): void => { e.preventDefault(); void send() }
  const offKeys = bindKeys(el, (e) => {
    if (e.key === 'Escape' && mode && el.contains(document.activeElement)) { open(''); return true }
    if (e.key === 'Escape' && armed) { armed = false; window.clearTimeout(atimer); paint(); return true }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && mode === 'note' && el.contains(document.activeElement)) { void sendNote(); return true }
    const k = letter(e)
    if (!k) return false
    if (p.kind) return k === 't' ? press(el, '[data-act=retry]') : k === 'e' ? press(el, '[data-act=edit]') : k === 'r' ? press(el, '[data-act=note]') : k === 's' ? press(el, '[data-act=see]') : false
    return k === 'e' ? press(el, '[data-act=edit]') : k === 'r' ? press(el, '[data-act=retry]') : k === 's' ? press(el, '[data-act=stop]') : false
  })
  const change = (e: Event): void => {
    const t = e.target as HTMLElement
    if (mode !== 'note') return
    if (t.matches('[data-tick]')) { const i = Number(t.dataset.tick); if ((t as HTMLInputElement).checked) N.ticks.add(i); else N.ticks.delete(i); const c = card(); if (c) { const ta = el.querySelector<HTMLTextAreaElement>('[data-fk=cf-note]'); const b = findingBullets(c.findings, N.ticks); if (ta && b) { ta.value = b; N.note = b } } }
    else if (t.id === 'cf-learn') { N.learnOn = switchOn(t); N.learnDirty = true; paint() }
  }
  const input = (e: Event): void => {
    const t = e.target as HTMLInputElement
    if (mode !== 'note') return
    if (t.matches('[data-fk=cf-note]')) { N.note = t.value; window.clearTimeout(draftT); if (N.learnOn && !N.learnDirty) draftT = window.setTimeout(() => void draft(), 1500) }
    else if (t.matches('[data-fk=cf-learn]')) { N.learn = t.value; N.learnDirty = true }
  }
  const off = ctx.store.on((why) => { if (why === 'board') paint() })
  el.addEventListener('click', click)
  el.addEventListener('submit', submit)
  el.addEventListener('change', change)
  el.addEventListener('input', input)
  delete el.dataset.sig
  paint()
  return { destroy: () => { window.clearTimeout(draftT); window.clearTimeout(atimer); off(); offKeys(); el.removeEventListener('click', click); el.removeEventListener('submit', submit); el.removeEventListener('change', change); el.removeEventListener('input', input); delete el.dataset.sig; el.replaceChildren() } }
}

// ---- merge conflict ----
/** The merge-conflict panel: the files, how to fix them, and three ways out. There is no undo for a finished merge, so it says so. */
export function mountConflict(el: HTMLElement, ctx: Ctx, p: { task: string; compact?: boolean }): { destroy(): void } {
  let busy = ''
  let armed = false // finishing the merge cannot be undone: the first press arms it, the second finishes
  let timer = 0
  const disarm = (): void => { window.clearTimeout(timer); if (armed) { armed = false; paint() } }
  const html = (): string => {
    const t = ctx.store.task(p.task)
    if (!t || !t.conflict) return ''
    const files = t.conflictFiles
    const rid = `cx-${esc(t.id)}`
    if (p.compact) { // the card of the Sala: the files as chips, the three ways out in one row; what each one does is in its title
      const chips = files.map((f) => `<button type="button" class="an-btn sm mono" data-open="${esc(f)}" title="Abrir no editor">${esc(f)}</button>`).join('')
      return `<div class="cf-compact" data-state="conflict">${chips ? `<div class="cf-files" aria-label="Arquivos em conflito">${chips}</div>` : ''}<div class="cf-acts">
        <button type="button" class="an-btn pr" data-act="open" data-fk="cx-open"${files.length ? '' : ' disabled'} title="Com a mesclagem aberta, a pasta do seu projeto guarda o conflito. Deixe as linhas que quer, salve e faça o commit.">Resolver o conflito${files.length ? kbd('o') : ''}</button>
        <button type="button" class="an-btn${busy === 'merge' ? ' load' : ''}" data-act="merge" data-fk="cx-merge"${busy ? ' disabled' : ''} title="O Urus confere o commit e fecha a sala. Não dá para desfazer aqui.">${armed ? 'Aperte de novo para concluir' : 'Resolvi, concluir a mesclagem'}${armed ? '' : kbd('m')}</button>
        <button type="button" class="an-btn ghost${busy === 'abort' ? ' load' : ''}" data-act="abort" data-fk="cx-abort"${busy ? ' disabled' : ''} title="A pasta do projeto volta a como estava. A sala volta a esperar o seu olhar.">Cancelar a mesclagem${kbd('x')}</button></div>${armed ? '<p class="cf-hint" role="status">O Urus confere o commit e fecha a sala. Isso não dá para desfazer aqui.</p>' : ''}</div>`
    }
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
