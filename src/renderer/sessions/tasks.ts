// "O que precisa de você" as a drawer (key w, the floor's wall button): one line per need, the button opens it.
// The old Tasks screen (headline, wall, stage list, board, filters, composer) went with the Andar (B2) and B15.
import type { NeedItem } from '../../shared/tasks'
import { openOverlay } from '../kit'
import type { Ctx } from './ctx'
import { needId, needLine, plural, verdictText } from './parts'
import { skeleton } from './states'
import type { SessionsStore } from './store'

const oneLine = (s: string, n = 140): string => { const l = s.split(/\r?\n/).map((x) => x.trim()).find(Boolean) ?? ''; return l.length > n ? l.slice(0, n - 1) + '…' : l }
const noCheckOf = (s: SessionsStore, id: string): number => s.view(id)?.steps.filter((x) => x.check === 'none').length ?? 0

/** One plain line about a need. */
function needText(s: SessionsStore, n: NeedItem): string {
  const t = n.taskId ? s.task(n.taskId) : undefined
  const v = n.taskId ? s.view(n.taskId) : undefined
  switch (n.kind) {
    case 'conflict': return t?.conflictFiles.length ? `Não dá pra juntar ainda: ${plural(t.conflictFiles.length, 'arquivo')} mudou em ${t.base || 'main'}` : oneLine(n.detail || n.title)
    case 'review': {
      const line = v?.verdict ? verdictText(v.verdict) : oneLine(n.title)
      const i = n.cardId && v ? v.steps.findIndex((x) => x.id === n.cardId) : -1
      return v && v.steps.length > 1 && i >= 0 ? `Fatia ${i + 1} de ${v.steps.length}: ${line}` : line // two steps in Review must not read as one note twice
    }
    case 'plan': { const k = noCheckOf(s, n.taskId); return `${plural(v?.steps.length ?? 0, 'fatia')}${k ? `, ${k} sem check` : ''}` }
    case 'question': return oneLine(t?.ask?.text || n.detail || n.title)
    default: return oneLine(n.title)
  }
}
const needTitle = (s: SessionsStore, n: NeedItem): string => (n.kind === 'review' || n.kind === 'plan' ? needText(s, n) : s.task(n.taskId)?.title ?? oneLine(n.title))

/** The main action of a need: where the owner goes to deal with it. */
function openNeed(ctx: Ctx, n: NeedItem): void {
  if (n.kind === 'mold') ctx.go({ tab: 'studio', task: null })
  else if (!n.taskId) ctx.go({ tab: 'ask', task: null })
  else if (n.kind === 'conflict' && ctx.store.task(n.taskId)?.conflictFiles[0]) ctx.openFile(ctx.store.task(n.taskId)!.conflictFiles[0])
  else ctx.go({ task: n.taskId, step: n.cardId })
}
const needOf = (ctx: Ctx, el: HTMLElement): NeedItem | undefined => { const k = el.closest<HTMLElement>('[data-need]')?.dataset.need; return ctx.store.snap?.needs.find((n) => needId(n) === k) }

/** Esc closes it and returns focus. One line per need; the button goes there. */
export function openWallDrawer(ctx: Ctx): void {
  const s = ctx.store
  const html = (): string => {
    const needs = s.snap?.needs ?? []
    if (!s.snap) return skeleton('wall')
    if (!needs.length) return '<div class="sx-calm"><p><b>Nada precisa de você.</b></p></div>'
    return `<p class="sx-tiny dim sx-dsub">${needs.length === 1 ? '1 coisa espera' : `${needs.length} coisas esperam`} por você. A mais travada primeiro, depois a mais antiga. Você fica onde estava.</p><div class="sx-dlist">${needs.map((n) => needLine(n, { title: needTitle(s, n) })).join('')}</div>`
  }
  let off = (): void => {}
  const ov = openOverlay({ title: 'O que precisa de você', kind: 'drawer', width: 520, body: html(), onClose: () => off() })
  ov.scrim.dataset.sx = ''
  off = s.on((why) => { if (why === 'board') ov.body.innerHTML = html() })
  ov.body.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-open]')
    const n = b && needOf(ctx, b)
    if (n) { ov.close(); openNeed(ctx, n) }
  })
}
