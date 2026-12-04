import { sheetGroups, type Cmd, type Ctx, GROUP_NAME, scopeOf } from './commands'
import { esc, groupHTML, groupValue, kbdHTML, openOverlay } from './kit'

type Show = 'here' | 'everywhere' | 'all'

// ? / F1 / :help / :keys. This view's keys first, then the global ones; a filter and a scope switch narrow it.
export function openHelp(cmds: readonly Cmd[], ctx: Ctx): void {
  let show: Show = 'here'
  const body = document.createElement('div')
  body.innerHTML = `<div class="hp-bar"><input class="hp-q" placeholder="Filter shortcuts" aria-label="Filter shortcuts" autocomplete="off" spellcheck="false" data-first>
    ${groupHTML({ id: 'hp-scope', label: 'Show', value: 'here', items: [{ value: 'here', label: 'Here' }, { value: 'everywhere', label: 'Everywhere' }, { value: 'all', label: 'All' }] })}</div>
    <div class="hp-gs" role="region" aria-label="Shortcuts" tabindex="0"></div>`
  const q = body.querySelector<HTMLInputElement>('.hp-q')!
  const gs = body.querySelector<HTMLElement>('.hp-gs')!
  const paint = (): void => {
    const groups = sheetGroups(cmds, ctx, show, q.value)
    gs.innerHTML = groups.map((g) => `<section><h3>${esc(GROUP_NAME[g.scope])}${g.here ? ' <span>(here)</span>' : ''}</h3>${g.rows.map((c) => `<div class="hp-r"><span>${esc(c.t)}${c.w ? ` <small>${esc(c.w)}</small>` : ''}</span><span class="hp-k">${kbdHTML(...c.k)}</span></div>`).join('')}</section>`).join('')
      || `<div class="hp-none">No shortcut matches "${esc(q.value)}"</div>`
  }
  q.addEventListener('input', paint)
  body.addEventListener('change', (e) => { const g = (e.target as HTMLElement).closest<HTMLElement>('#hp-scope'); if (g) { show = groupValue(g) as Show; paint() } })
  paint()
  const here = GROUP_NAME[scopeOf(ctx)]
  openOverlay({
    title: `Shortcuts, ${here}`, body, width: 860, initialFocus: '.hp-q',
    footer: `<span class="k-hint">In the editor, ${kbdHTML('?')} is search. Press ${kbdHTML('F1')} or type ${kbdHTML(':help')} there.</span><span class="k-hint" style="margin-left:auto">${kbdHTML('Ctrl K')} runs a command instead. ${kbdHTML('Esc')} closes.</span>`,
  })
}
