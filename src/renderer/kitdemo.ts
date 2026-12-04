// Kit sheet: every house-kit piece on one dialog, for design review and screenshots.
// Loaded lazily and only when something dispatches `urus:kit` on window (the screenshot harness does).
import { AGENTS, av, capMotion, costPill, dotHTML, emptyHTML, groupHTML, kbdHTML, lamp, openOverlay, selectHTML, showToast, switchHTML, tip, type AvState } from './kit'
import { icon } from './icons'

const STATES: AvState[] = ['idle', 'starting', 'working', 'waiting', 'done', 'failed', 'off']
const sec = (title: string, inner: string, span = 4): string => `<section class="l2 kd-sec" style="grid-column:span ${span}"><h3>${title}</h3>${inner}</section>`
const cell = (inner: string): string => `<div class="kd-cell">${inner}</div>`

export function showKit(): void {
  const cast = `<div class="kd-cast">${STATES.map((s) => `<span>${s}</span>`).join('')}${AGENTS.map((a) => STATES.map((s) => av(a, s, 38)).join('')).join('')}</div>`
  const desk = `<div class="kd-desk">${av('builder', 'working', 44)}<div><b>builder</b> <span class="k-hint">2:14</span> ${costPill(0.31)} <span class="k-chip mono">C-3</span><div class="k-hint">Editing src/auth/session.ts</div></div></div>`
  const body = `<div class="kd-grid">
    ${sec('Avatar: four characters, seven states', cast + '<p class="k-hint" style="margin:0">Ring, lamp, face, motion and a label carry every state. Only two faces move at once.</p>', 8)}
    ${sec('Buttons, kbd chips', cell('<button class="k-btn pri">' + icon('check', 16) + 'Accept</button><button class="k-btn">Send back</button><button class="k-btn ghost">Not now</button><button class="k-btn ow">Add agent</button>') + cell('<button class="k-btn sm">Small</button><button class="k-btn sm warn">' + icon('stop', 14) + 'Stop</button>' + kbdHTML('Ctrl', 'K') + kbdHTML('Alt', 'H') + kbdHTML('y')) + '<p class="k-hint" style="margin:0">One gradient button per view. The next ask is an apricot outline, the rest are quiet.</p>')}
    ${sec('Select, segmented, chip radio, switch', cell(selectHTML({ id: 'kd-sel', label: 'Mode', value: 'plan', options: [{ value: 'plan', label: 'Plan first', hint: 'Shows a plan, waits for yes' }, { value: 'ask', label: 'Ask before changes' }, { value: 'auto', label: 'Auto', disabled: true, reason: 'this project is not trusted yet' }] })) + cell(groupHTML({ label: 'Model', value: 'sonnet', items: [{ value: 'haiku', label: 'Haiku' }, { value: 'sonnet', label: 'Sonnet' }, { value: 'opus', label: 'Opus' }] })) + cell(groupHTML({ label: 'Sign in', kind: 'chips', value: 'login', items: [{ value: 'login', label: 'Claude Code login' }, { value: 'key', label: 'API key' }] })) + cell(switchHTML({ label: 'Brain may use', checked: true }) + '<span class="muted">Brain may use</span>' + switchHTML({ label: 'Off', checked: false })))}
    ${sec('Desk tile, proof, cost', desk + cell('<span class="k-chip ok">' + icon('check', 12) + 'Tests passed</span><span class="k-chip">' + icon('x', 12) + 'No proof yet</span><span class="k-chip bad">' + icon('x', 12) + 'Tests failed</span>') + cell('<span class="k-chip need">2 for you</span><span class="k-chip rev">' + icon('check', 12) + '2 to review</span>' + costPill(0.31) + costPill(0.0004) + costPill(1234.5)) + cell(dotHTML('ready') + 'Ready ' + dotHTML('working') + 'Working ' + dotHTML('wait') + 'Needs you ' + dotHTML('failed') + 'Failed ' + dotHTML('off') + 'Off'))}
    ${sec('Tooltip, toast, empty state', cell(`<button class="k-btn" ${tip('Settings', 'Ctrl ,')} aria-label="Settings">${icon('gear', 16)}</button><button class="k-btn" id="kd-toast">Show toast</button><button class="k-btn" id="kd-undo">Toast with Undo</button>`) + emptyHTML({ title: 'Nothing queued', hint: 'Add a card with the plus.', agent: 'scout' }))}
    ${sec('Dialog and drawer', `<div class="kd-pair"><div class="k-dlg kd-static"><div class="k-dh"><h2>Delete shelf</h2></div><div class="k-db"><p class="muted" style="margin:0">The books move to Now.</p></div><div class="k-df"><button class="k-btn sm" tabindex="-1">Cancel</button><button class="k-btn pri sm" tabindex="-1">Delete</button></div></div><div class="k-drw kd-static"><div class="k-dh"><h2>Drawer</h2></div><div class="k-db"><p class="muted" style="margin:0">Slides in from the right.</p></div><div class="k-df"><button class="k-btn sm" tabindex="-1">Cancel</button><button class="k-btn pri sm" tabindex="-1">Save</button></div></div></div>` + cell('<button class="k-btn" id="kd-dlg">Open dialog</button><button class="k-btn" id="kd-drw">Open drawer</button>'), 8)}
    ${sec('Avatar sizes and lamp', cell([20, 28, 40, 56, 96].map((s) => av('builder', 'working', s)).join('') + `<span data-a="builder" data-s="working">${lamp(40)}</span><span data-a="builder" data-s="waiting">${lamp(40)}</span>`) + '<p class="k-hint" style="margin:0">20 inline, 28 list row, 44 strip, 92 floor, 120 empty chat.</p>')}
  </div>`
  const ov = openOverlay({ title: 'House kit', body, width: 1440 })
  ov.scrim.classList.add('page')
  ov.body.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest('button')?.id
    if (id === 'kd-toast') showToast({ lead: 'Accepted C-7.', text: 'Merged into main.', where: 'See it in Tasks, Done' })
    if (id === 'kd-undo') showToast({ lead: 'Moved C-5', text: 'to Ready.', undo: () => showToast({ text: 'Put back.' }) })
    if (id === 'kd-dlg') openOverlay({ title: 'Delete shelf', body: '<p class="muted" style="margin:0">The books move to Now.</p>', footer: '<button class="k-btn sm" data-kclose>Cancel</button><button class="k-btn pri sm" data-kclose>Delete</button>', width: 420 })
    if (id === 'kd-drw') openOverlay({ title: 'Drawer', kind: 'drawer', body: '<p class="muted" style="margin:0">Slides in from the right. Esc closes and returns focus.</p>', footer: '<button class="k-btn sm" data-kclose>Cancel</button><button class="k-btn pri sm" data-kclose>Save</button>', width: 460 })
  })
  capMotion(ov.box)
}
