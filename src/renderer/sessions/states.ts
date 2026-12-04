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
const sk = (w: number, cls = ''): string => `<span class="k-skel w${w}${cls ? ' ' + cls : ''}"></span>`
const live = (label: string): string => `<span class="sr-only" role="status">${esc(label)}</span>`

/** Keys of a mounted panel. On the document in the capture phase so they work wherever focus is inside the Task view; a layer on top (dialog, drawer) keeps them. */
function bindKeys(el: HTMLElement, take: (e: KeyboardEvent) => boolean): () => void {
  const f = (e: KeyboardEvent): void => {
    if (e.defaultPrevented || e.isComposing || !el.isConnected || el.offsetParent === null || document.querySelector('.k-scrim')) return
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
    `<li class="sx-setup-row" data-ok="${ok}"><span class="ico">${ic(icon, 16)}</span><div class="sx-grow"><b>${esc(title)}</b><span class="dim">${esc(detail)}</span></div>${action || (ok === 'ok' ? '<span class="k-chip ok">Ready</span>' : '')}</li>`
  const html = (): string => {
    const s = ctx.store.snap
    const set = ctx.store.settings
    const commits = s?.commits !== false
    const trusted = s?.trusted !== false
    const checks = s?.checks ?? []
    const rows = [
      commits
        ? row('ok', 'branch', 'Own copy of your project, with git', 'Each task works in its own folder and branch, so your files stay as they are.')
        : row('warn', 'branch', 'This project has no commit yet', 'A task needs one first snapshot to work from. Urus will ask when the first task starts. You can do it now.',
          `<button type="button" class="k-btn pri${busy === 'git' ? ' load' : ''}" data-act="git" data-fk="fr-git"${busy ? ' disabled' : ''}>${busy === 'git' ? 'Making the first commit' : 'Make the first commit'}</button>`),
      checks.length
        ? row(trusted ? 'ok' : 'warn', 'check', `Checks found: ${checks.map((c) => plain(c.command)).join(', ')}`, trusted ? 'Urus runs them after each step, so a step can prove it works.' : 'They stay off until you trust this project.',
          trusted ? '' : `<button type="button" class="k-btn sm" data-act="trust" data-fk="fr-trust">Trust this project</button>`)
        : row('warn', 'warn', 'No checks found', 'Without a check, you are the test suite. Add one command per task when you plan it.'),
      set && (set.mode === 'login' || set.hasKey)
        ? row('ok', 'spark', set.mode === 'login' ? 'Uses your Claude Code login' : 'Uses your API key', 'The agents bill to that account. A budget keeps each task in check.')
        : set ? row('warn', 'warn', 'No API key yet', 'Add a key in Settings, or switch to your Claude Code login.') : '',
    ].join('')
    return `<section class="sx-first" aria-labelledby="fr-h">
      <div class="sx-card sx-first-main">
        <h2 id="fr-h">Describe your first task</h2>
        <p class="mut">Describe something small. Urus works in its own copy of your project, checks the result, and shows you what changed. Nothing reaches your files until you accept it.</p>
        <div class="sx-modes" role="group" aria-label="Start in a mode">
          <button type="button" class="sx-mode" data-mode="quick" data-fk="fr-quick"><b>Quick</b><span>One step, no plan to approve. Good for a one-line fix.</span></button>
          <button type="button" class="sx-mode" data-mode="plan" data-fk="fr-plan"><b>Plan</b><span>The brain reads the code, then shows a plan to approve.</span></button>
          <button type="button" class="sx-mode" data-mode="interview" data-fk="fr-interview"><b>Interview</b><span>The brain asks a few questions, one at a time, then plans.</span></button>
        </div>
        <ul class="sx-setup" aria-label="Setup">${rows}</ul>
        <div class="sx-row sx-first-go"><span class="dim sx-grow">Nothing changes until you approve the plan.</span><button type="button" class="k-btn${commits ? ' pri' : ''}" data-act="first" data-fk="fr-first">${ic('plus', 16)}Describe your first task${kbd('n')}</button></div>
      </div>
      <aside class="sx-card sx-first-how" aria-labelledby="fr-how">
        <h3 id="fr-how">What Urus does</h3>
        <ol>
          <li>${face('brain', 'idle', 32, false)}<div><b>The brain plans</b><span class="dim">It reads your code and writes steps, each with a check that proves it.</span></div></li>
          <li>${face('builder', 'idle', 32, false)}<div><b>Builders do the work</b><span class="dim">Each step runs in its own folder. Your files are never touched.</span></div></li>
          <li>${face('reviewer', 'idle', 32, false)}<div><b>A reviewer reads it</b><span class="dim">You see what changed and why, then accept or send it back.</span></div></li>
        </ol>
        <p class="dim">Anything that needs you is pinned on the wall: plans to approve, questions, reviews, merge problems.</p>
      </aside>
    </section>`
  }
  const paint = (): void => { renderKeep(el, html()) }
  const click = async (e: Event): Promise<void> => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act],[data-mode]')
    if (!t || (t as HTMLButtonElement).disabled) return
    if (t.dataset.mode) { ctx.intake.open({ mode: t.dataset.mode as 'quick' | 'plan' | 'interview' }); return }
    if (t.dataset.act === 'first') ctx.intake.open()
    else if (t.dataset.act === 'git') {
      busy = 'git'; paint()
      await ctx.act({ a: 'initGit' })
      busy = ''; paint()
    } else if (t.dataset.act === 'trust') {
      const r = await ctx.store.api.projectTrust(ctx.store.slug)
      if (r.kind !== 'ok') { ctx.say(r.message); return }
      ctx.say('Project trusted. New tasks load its .claude settings and run its checks.')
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
export function mountCheckFailed(el: HTMLElement, ctx: Ctx, p: { task: string; step: string }): { destroy(): void } {
  let mode: '' | 'send' | 'edit' = ''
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
      ? `The check <code>${esc(plain(cmd))}</code> still fails${runs.length ? ` after ${plural(runs.length, 'try', 'tries')}` : ''}. The builder stopped. Nothing was merged and your own files are untouched.`
      : hold ? `The builder stopped: ${esc(plain(c.reason || 'it failed'))}. Nothing was merged and your own files are untouched.`
      : working ? 'The builder is working on this step again.' : 'This step no longer has a failed check.'
    const said = c.changed || c.summary.replace(/#+\s*/g, '')
    const note = said ? `<div class="cf-say">${face(c.agent, 'failed', 24, false)}<div><b>${esc(c.agent || 'builder')} says, not proven</b><p>${esc(plain(said))}</p></div></div>` : ''
    const fresh = c.sendBacks.length + 1 >= 2
    const acts: string[] = []
    if (failedCheck) {
      acts.push(`<div class="cf-act"><button type="button" class="k-btn" data-act="send" data-fk="cf-send" aria-expanded="${mode === 'send'}">Send back with a note${kbd('b')}</button><span class="dim">${fresh ? 'This is the second send back, so the builder starts this step fresh with both of your reasons.' : 'The builder tries this step again with your note.'}</span></div>`)
    }
    if (hold) acts.push(`<div class="cf-act"><button type="button" class="k-btn${mode === '' ? ' pri' : ''}${busy ? ' load' : ''}" data-act="retry" data-fk="cf-retry"${busy ? ' disabled' : ''}>Try again${kbd('r')}</button><span class="dim">The builder starts this step again from the beginning.</span></div>`)
    if (working) acts.push(`<div class="cf-act"><button type="button" class="k-btn ghost" data-act="stop" data-fk="cf-stop">Stop${kbd('s')}</button><span class="dim">Stops the builder. You can send it back or try again after.</span></div>`)
    if (cmd && (failedCheck || hold)) acts.push(`<div class="cf-act"><button type="button" class="k-btn" data-act="edit" data-fk="cf-edit" aria-expanded="${mode === 'edit'}">Edit the check${kbd('e')}</button><span class="dim">If the test is what is wrong, change what counts as passing.</span></div>`)
    const form = mode === 'send' && failedCheck
      ? `<form class="cf-form" data-form="send"><label for="${rid}-note">What should the builder change?</label><textarea id="${rid}-note" class="sx-field" rows="3" data-keep data-fk="cf-note">${esc(`The check "${plain(cmd)}" still fails${last ? `: ${gist(last.output)}` : ''}. Fix the cause and keep the check as it is.`)}</textarea><div class="sx-row"><button type="submit" class="k-btn pri${busy ? ' load' : ''}"${busy ? ' disabled' : ''}>Send back step${kbd('Ctrl', 'Enter')}</button><button type="button" class="k-btn ghost" data-act="cancel">Cancel${kbd('Esc')}</button></div></form>`
      : mode === 'edit'
        ? `<form class="cf-form" data-form="edit"><label for="${rid}-cmd">The command that must pass</label><input id="${rid}-cmd" class="sx-field mono" maxlength="300" value="${esc(cmd)}" data-keep data-fk="cf-cmd" autocomplete="off" spellcheck="false"><span class="dim">Urus runs it in the task's own copy after the builder stops. Up to 300 characters.</span><div class="sx-row"><button type="submit" class="k-btn pri${busy ? ' load' : ''}"${busy ? ' disabled' : ''}>Save the check${kbd('Enter')}</button><button type="button" class="k-btn ghost" data-act="cancel">Cancel${kbd('Esc')}</button></div></form>`
        : ''
    return `<section class="sx-fail" data-state="check-failed" aria-labelledby="${rid}-h">
      <header class="sx-row wrap">${face(c.agent, 'failed', 28, false)}<h3 id="${rid}-h">${esc(c.title)}: the check failed</h3>${failedCheck ? `<span class="k-chip bad">Stopped after ${plural(runs.length || 2, 'try', 'tries')}</span>` : ''}<span class="k-chip warm">${esc(waiting(c.updated))}</span></header>
      <p class="cf-cause">${cause}</p>
      ${runs.length ? `<ol class="cf-tries" aria-label="Tries">${runs.map((r, i) => `<li><b>Try ${i + 1}</b><span class="sx-grow">${esc(gist(r.output) || (r.ok ? 'Passed.' : 'No output.'))}</span><span class="k-chip ${r.ok ? 'ok' : 'bad'}">${r.ok ? 'Passed' : 'Failed'}</span></li>`).join('')}</ol>` : ''}
      ${note}
      ${last?.output ? `<details class="cf-out"><summary>Show the failing output</summary><pre class="mono">${esc(plain(last.output))}</pre></details>` : ''}
      <div class="cf-acts">${acts.join('')}</div>
      ${form}
    </section>`
  }
  const paint = (): void => { renderKeep(el, html()) }
  const open = (m: '' | 'send' | 'edit', fk: string): void => { mode = m; paint(); el.querySelector<HTMLElement>(m ? (m === 'send' ? '[data-fk=cf-note]' : '[data-fk=cf-cmd]') : `[data-fk=${fk}]`)?.focus() }
  const send = async (): Promise<void> => {
    const c = card()
    const form = el.querySelector<HTMLFormElement>('form')
    if (!c || !form || busy) return
    const field = form.querySelector<HTMLInputElement | HTMLTextAreaElement>('[data-keep]')!
    const v = field.value.trim()
    if (!v) { ctx.say(mode === 'send' ? 'Tell the builder what to change.' : 'Type the command that must pass.'); field.focus(); return }
    busy = true; paint()
    const r = mode === 'send' ? await ctx.act({ a: 'sendback', id: c.id, note: v, learn: '' }) : await ctx.act({ a: 'setcheck', id: c.id, command: v })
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
    if (a === 'send') open(mode === 'send' ? '' : 'send', 'cf-send')
    else if (a === 'edit') open(mode === 'edit' ? '' : 'edit', 'cf-edit')
    else if (a === 'cancel') open('', mode === 'send' ? 'cf-send' : 'cf-edit')
    else if (a === 'retry') { busy = true; paint(); await ctx.act({ a: 'retry', id: c.id }); busy = false; paint() }
    else if (a === 'stop') await ctx.act({ a: 'stop', id: c.id })
  }
  const submit = (e: Event): void => { e.preventDefault(); void send() }
  const offKeys = bindKeys(el, (e) => {
    if (e.key === 'Escape' && mode && el.contains(document.activeElement)) { open('', mode === 'send' ? 'cf-send' : 'cf-edit'); return true }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && mode === 'send' && el.contains(document.activeElement)) { void send(); return true }
    const k = letter(e)
    if (!k) return false
    return k === 'b' ? press(el, '[data-act=send]') : k === 'e' ? press(el, '[data-act=edit]') : k === 'r' ? press(el, '[data-act=retry]') : k === 's' ? press(el, '[data-act=stop]') : false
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
  const html = (): string => {
    const t = ctx.store.task(p.task)
    if (!t || !t.conflict) return ''
    const files = t.conflictFiles
    const rid = `cx-${esc(t.id)}`
    const list = files.length
      ? `<ul class="cx-files" aria-label="Files that conflict">${files.map((f) => `<li><span class="mono sx-grow">${esc(f)}</span><span class="dim">changed on both sides</span><button type="button" class="k-btn sm" data-open="${esc(f)}">Open</button></li>`).join('')}</ul>`
      : `<p class="dim">Git did not list the files. ${esc(plain(t.conflict))}</p>`
    return `<section class="sx-conf" data-state="conflict" aria-labelledby="${rid}-h">
      <header class="sx-row wrap">${ic('merge', 20)}<h3 id="${rid}-h">${esc(t.id)} cannot merge into ${esc(t.base || 'main')} yet</h3><span class="k-chip bad">Merge conflict</span><span class="k-chip warm">${esc(waiting(t.updated))}</span></header>
      <p class="cx-lead">${files.length ? `${plural(files.length, 'file')} changed on both sides since this task started.` : 'Some files changed on both sides since this task started.'} <b>Nothing was lost.</b> The work is safe on its own branch${t.branch ? ` <span class="mono">${esc(t.branch)}</span>` : ''}.</p>
      ${list}
      <div class="cx-acts">
        <div class="cf-act"><button type="button" class="k-btn pri" data-act="open" data-fk="cx-open"${files.length ? '' : ' disabled'}>Open in editor${files.length ? kbd('o') : ''}</button><span class="dim">The merge is open in your project folder. In each file, keep the lines you want where you see the markers <span class="mono">&lt;&lt;&lt;&lt;&lt;&lt;&lt;</span> and <span class="mono">&gt;&gt;&gt;&gt;&gt;&gt;&gt;</span>, save, and commit the result.</span></div>
        <div class="cf-act"><button type="button" class="k-btn${busy === 'merge' ? ' load' : ''}" data-act="merge" data-fk="cx-merge"${busy ? ' disabled' : ''}>I fixed it, finish the merge${kbd('m')}</button><span class="dim">Urus checks the commit and closes the task. A finished merge cannot be undone here.</span></div>
        <div class="cf-act"><button type="button" class="k-btn ghost${busy === 'abort' ? ' load' : ''}" data-act="abort" data-fk="cx-abort"${busy ? ' disabled' : ''}>Abort merge${kbd('x')}</button><span class="dim">Your project folder goes back to how it was before the merge. The task returns to Review.</span></div>
      </div>
    </section>`
  }
  const paint = (): void => { renderKeep(el, html()) }
  const open = (f?: string): void => { const t = ctx.store.task(p.task); const file = f ?? t?.conflictFiles[0]; if (file) ctx.openFile(file) }
  const abort = (): void => {
    const t = ctx.store.task(p.task)
    if (!t) return
    const ov = openOverlay({
      title: `Abort the merge of ${t.id}?`, width: 440,
      body: `<div class="sx-dlg"><p>Your project folder goes back to how it was before the merge started. The task goes back to Review. Nothing in ${esc(t.base || 'main')} changes.</p><p class="dim">The work stays on <span class="mono">${esc(t.branch || t.id)}</span>, so you can merge it again later.</p></div>`,
      footer: '<button type="button" class="k-btn sm" data-kclose data-first>Keep the merge open</button><button type="button" class="k-btn pri sm" data-confirm>Abort merge</button>',
    })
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
    else if (t.dataset.act === 'merge') { busy = 'merge'; paint(); await ctx.act({ a: 'acceptTask', task: p.task }); busy = ''; paint() }
  }
  const offKeys = bindKeys(el, (e) => {
    const k = letter(e)
    return k === 'o' ? press(el, '[data-act=open]') : k === 'm' ? press(el, '[data-act=merge]') : k === 'x' ? press(el, '[data-act=abort]') : false
  })
  const off = ctx.store.on((why) => { if (why === 'board') paint() })
  el.addEventListener('click', click)
  delete el.dataset.sig
  paint()
  return { destroy: () => { off(); offKeys(); el.removeEventListener('click', click); delete el.dataset.sig; el.replaceChildren() } }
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
    title: `Discard ${t.id}?`, width: 460,
    body: `<div class="sx-dlg"><p><b>${esc(t.title)}</b></p>
      <p>${running ? 'A step is still running. Stop it first, then discard.' : `This removes ${t.branch ? `the branch <span class="mono">${esc(t.branch)}</span> and ` : ''}its own copy of the project, with ${plural(steps, 'step')} and ${esc(money(cost))} of work. It cannot be undone.`}</p>
      <p class="dim">Your own files and ${esc(t.base || 'main')} are not touched: nothing from this task was merged.</p></div>`,
    footer: `<button type="button" class="k-btn sm" data-kclose data-first>Keep the task</button><button type="button" class="k-btn warn sm" data-confirm${running ? ' disabled' : ''}>Discard task</button>`,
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
    ? `<p class="sx-restart" role="note">${ic('loop', 16)}<span>Restarted fresh. After the second send back the builder began this step again with a rewritten brief that holds both of your reasons.</span></p>`
    : ''
}

/** board.json is damaged or main could not give the board. [data-retry] asks the shell to call store.refresh. */
export function boardError(message: string): string {
  return `<div class="sx-calm sx-boarderr" role="alert">${ic('warn', 28)}<h2>Urus could not read the tasks</h2><p><b>Your work is safe.</b> Tasks and their own copies of the project are not touched.</p><p class="dim">${esc(plain(message))}</p><button type="button" class="k-btn pri" data-retry>Try again</button></div>`
}

/** Placeholder shapes while the first snapshot loads. */
export function skeleton(kind: 'wall' | 'rows' | 'task'): string {
  const lbl = live('Loading')
  if (kind === 'wall') return `<div class="sx-skel" aria-hidden="true">${[0, 1, 2].map(() => `<div class="sx-card sk-note">${sk(30)}${sk(70, 'tall')}${sk(90)}<div class="sx-row">${sk(25, 'btn')}${sk(20, 'btn')}</div></div>`).join('')}</div>${lbl}`
  if (kind === 'rows') return `<div class="sx-skel" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(() => `<div class="sk-row"><span class="k-skel dot"></span><div class="sx-grow">${sk(60)}${sk(35, 'sub')}</div>${sk(10, 'pill')}${sk(6)}</div>`).join('')}</div>${lbl}`
  return `<div class="sx-skel sk-task" aria-hidden="true"><div class="sk-rail">${[0, 1, 2, 3, 4].map(() => `<div class="sx-row"><span class="k-skel dot"></span><div class="sx-grow">${sk(60)}${sk(40, 'sub')}</div></div>`).join('')}</div><div class="sk-main">${[0, 1, 2].map(() => `<div class="sx-card">${sk(35, 'tall')}${sk(90)}${sk(75)}</div>`).join('')}</div></div>${lbl}`
}

/** The list filter matches nothing. `chip` is a stage, "needs" or "all". */
export function emptyFilter(o: { query: string; chip: string }): string {
  const label = o.chip === 'needs' ? 'Needs you' : STAGE_LABEL[o.chip as Stage] ?? o.chip
  const text = o.query
    ? `<h3>Nothing matches “${esc(o.query)}”</h3><p>${o.chip && o.chip !== 'all' ? `Searched in ${esc(label)} only. ` : ''}Check the spelling, or clear the filter.</p>`
    : o.chip === 'needs' ? '<h3>Nothing needs you</h3><p>Everything is moving on its own.</p>'
      : `<h3>No tasks in ${esc(label)}</h3><p>Everything else is under All.</p>`
  return `<div class="sx-calm" role="status">${text}</div>`
}
