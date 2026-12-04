// Kit sheet: every house-kit piece on one dialog, for design review and screenshots.
// Loaded lazily and only when something dispatches `urus:kit` on window (the screenshot harness does).
import { AGENTS, av, capMotion, costPill, dotHTML, emptyHTML, groupHTML, kbdHTML, lamp, openOverlay, selectHTML, showToast, switchHTML, tip, type AvState } from './kit'
import { icon } from './icons'

const STATES: AvState[] = ['idle', 'starting', 'working', 'waiting', 'done', 'failed', 'off']
const sec = (title: string, inner: string, span = 1): string => `<section class="l2" style="grid-column:span ${span};padding:14px 16px;border-radius:var(--r-md);display:flex;flex-direction:column;gap:10px;min-width:0"><h3 style="margin:0;font-size:var(--t-md)">${title}</h3>${inner}</section>`
const cell = (inner: string): string => `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">${inner}</div>`

export function showKit(): void {
  const cast = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px 4px;justify-items:center;text-align:center;font-size:var(--t-xs);color:var(--text-3);align-items:end">${STATES.map((s) => `<span>${s}</span>`).join('')}${AGENTS.map((a) => STATES.map((s) => av(a, s, 38)).join('')).join('')}</div>`
  const body = `<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">
    ${sec('Avatar: four characters, seven states', cast + '<p class="k-hint" style="margin:0">Ring, lamp, face, motion and a label carry every state. Only two faces move at once.</p>', 2)}
    ${sec('Buttons and kbd', cell('<button class="k-btn pri">' + icon('check', 16) + 'Accept</button><button class="k-btn">Send back</button><button class="k-btn ghost">Not now</button><button class="k-btn ow">Add agent</button>') + cell('<button class="k-btn sm">Small</button><button class="k-btn sm warn">' + icon('stop', 14) + 'Stop</button>' + kbdHTML('Ctrl', 'K') + kbdHTML('Alt', 'H') + kbdHTML('y')))}
    ${sec('Select, segmented, chip radio, switch', cell(selectHTML({ id: 'kd-sel', label: 'Mode', value: 'plan', options: [{ value: 'plan', label: 'Plan first', hint: 'Shows a plan, waits for yes' }, { value: 'ask', label: 'Ask before changes' }, { value: 'auto', label: 'Auto', disabled: true, reason: 'this project is not trusted yet' }] })) + cell(groupHTML({ label: 'Model', value: 'sonnet', items: [{ value: 'haiku', label: 'Haiku' }, { value: 'sonnet', label: 'Sonnet' }, { value: 'opus', label: 'Opus' }] })) + cell(groupHTML({ label: 'Sign in', kind: 'chips', value: 'login', items: [{ value: 'login', label: 'Claude Code login' }, { value: 'key', label: 'API key' }] })) + cell(switchHTML({ label: 'Brain may use', checked: true }) + '<span class="muted">Brain may use</span>' + switchHTML({ label: 'Off', checked: false })))}
    ${sec('Tooltip with chord, toast', cell(`<button class="k-btn" ${tip('Settings', 'Ctrl ,')} aria-label="Settings">${icon('gear', 16)}</button><button class="k-btn" id="kd-toast">Show toast</button><button class="k-btn" id="kd-undo">Toast with Undo</button>`))}
    ${sec('Status dot, cost pill', cell(dotHTML('ready') + 'Ready ' + dotHTML('working') + 'Working ' + dotHTML('wait') + 'Needs you ' + dotHTML('failed') + 'Failed ' + dotHTML('off') + 'Off') + cell(costPill(0.84) + costPill(0.0004) + costPill(12.4) + costPill(1234.5)))}
    ${sec('Dialog and drawer', cell('<button class="k-btn" id="kd-dlg">Open dialog</button><button class="k-btn" id="kd-drw">Open drawer</button>'))}
    ${sec('Empty state', emptyHTML({ title: 'Nothing queued', hint: 'Add a card with the plus.', agent: 'scout' }))}
    ${sec('Avatar sizes and lamp', cell([20, 28, 40, 56, 96].map((s) => av('builder', 'working', s)).join('') + `<span data-a="builder" data-s="working">${lamp(40)}</span><span data-a="builder" data-s="waiting">${lamp(40)}</span>`))}
  </div>`
  const ov = openOverlay({ title: 'House kit', body, width: 1120 })
  ov.body.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest('button')?.id
    if (id === 'kd-toast') showToast({ lead: 'Accepted C-7.', text: 'Merged into main.', where: 'See it in Tasks, Done' })
    if (id === 'kd-undo') showToast({ lead: 'Moved C-5', text: 'to Ready.', undo: () => showToast({ text: 'Put back.' }) })
    if (id === 'kd-dlg') openOverlay({ title: 'Delete shelf', body: '<p class="muted" style="margin:0">The books move to Now.</p>', footer: '<button class="k-btn sm" data-kclose>Cancel</button><button class="k-btn pri sm" data-kclose>Delete</button>', width: 420 })
    if (id === 'kd-drw') openOverlay({ title: 'Drawer', kind: 'drawer', body: '<p class="muted" style="margin:0">Slides in from the right. Esc closes and returns focus.</p>', width: 460 })
  })
  capMotion(ov.box)
}
