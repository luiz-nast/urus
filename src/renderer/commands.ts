// One list of commands. It binds the keys (matchKey), fills the ? sheet (sheetGroups) and fills the Ctrl-K palette (paletteRows).
// Pure: no DOM here, so the filtering and the ranking are unit tested. view.ts builds the list and owns the actions.

export type View = 'home' | 'editor' | 'db'
export type Scope = 'all' | 'projects' | 'sessions' | 'editor' | 'db'
export interface Ctx { view: View; project: boolean; flags?: Record<string, boolean> }

export interface Cmd {
  id: string
  t: string
  /** what the sheet and the palette show, one chip per entry */
  k: string[]
  sc: Scope
  sec: 'Go to' | 'Do'
  /** key sequences the dispatcher listens for, e.g. 'g c' or 'Ctrl K'. Default: the chips joined. [] = the key is owned by something else (Vim, main, another view) */
  bind?: string[]
  /** no run = the key works natively; it is listed but never dispatched or offered in the palette */
  run?: (key: string) => void
  /** when it applies inside its scope; `need` finishes "Not available here, because ..." */
  av?: (c: Ctx) => boolean
  need?: string
  /** note on the sheet */
  w?: string
  /** false = keep it out of the palette */
  pal?: boolean
}

export const SCOPE_NAME: Record<Scope, string> = { all: 'everywhere', projects: 'Projects', sessions: 'a project (Sessions)', editor: 'the Editor', db: 'Databases' }

export const scopeOf = (c: Ctx): Scope => (c.view === 'home' ? (c.project ? 'sessions' : 'projects') : c.view)
export const inScope = (cmd: Cmd, c: Ctx): boolean => cmd.sc === 'all' || cmd.sc === scopeOf(c)
export const usable = (cmd: Cmd, c: Ctx): boolean => !!cmd.run && inScope(cmd, c) && (!cmd.av || cmd.av(c))
export const binds = (cmd: Cmd): string[] => cmd.bind ?? (cmd.k.length ? [cmd.k.join(' ')] : [])

/** null when it applies, otherwise the sentence the palette shows on a greyed row */
export function whyNot(cmd: Cmd, c: Ctx): string | null {
  if (!inScope(cmd, c)) return `Not available here, because it works in ${SCOPE_NAME[cmd.sc]}`
  if (cmd.av && !cmd.av(c)) return `Not available here, because ${cmd.need ?? 'it does not apply right now'}`
  return null
}

// ---- keys ----
export interface KeyLike { key: string; ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean; shiftKey?: boolean }
/** 'g', '?', 'Ctrl K', 'Alt H', 'F1', 'Ctrl Enter'; null for a bare modifier or a key we never bind */
export function keyName(e: KeyLike): string | null {
  const k = e.key
  if (k === 'Control' || k === 'Shift' || k === 'Alt' || k === 'Meta') return null
  // Shift counts only on a letter with Ctrl or Alt (Ctrl Shift N); on symbols it is how the key is typed (Ctrl + on a US board)
  const mods = (e.ctrlKey || e.metaKey ? 'Ctrl ' : '') + (e.altKey ? 'Alt ' : '') + ((e.ctrlKey || e.metaKey || e.altKey) && e.shiftKey && /^[a-z]$/i.test(k) ? 'Shift ' : '')
  if (k.length === 1) return mods ? mods + k.toUpperCase() : k === ' ' ? 'Space' : k
  return mods + k
}

export type Match = { kind: 'run'; cmd: Cmd } | { kind: 'pending' } | { kind: 'none' }
/** `pending` is the first key of a chord already pressed ('' when none). Only commands that apply here count. */
export function matchKey(cmds: readonly Cmd[], c: Ctx, pending: string, key: string): Match {
  const seq = pending ? `${pending} ${key}` : key
  const live = cmds.filter((x) => usable(x, c))
  const hit = live.find((x) => binds(x).includes(seq))
  if (hit) return { kind: 'run', cmd: hit }
  if (!pending && live.some((x) => binds(x).some((b) => b.startsWith(key + ' ')))) return { kind: 'pending' }
  return { kind: 'none' }
}

// ---- palette ----
/** -1 = no match. Prefix beats word start beats substring beats letters in order. */
export function score(query: string, text: string): number {
  const q = query.trim().toLowerCase()
  if (!q) return 0
  const t = text.toLowerCase()
  if (t.startsWith(q)) return 100 - t.length * 0.01
  const words = t.split(/[\s/\\:._-]+/)
  if (words.some((w) => w.startsWith(q))) return 80 - t.length * 0.01
  const at = t.indexOf(q)
  if (at >= 0) return 60 - at * 0.1 - t.length * 0.01
  let i = 0
  let gaps = 0
  let last = -1
  for (const ch of q) {
    const j = t.indexOf(ch, i)
    if (j < 0) return -1
    if (last >= 0 && j > last + 1) gaps++
    last = j
    i = j + 1
  }
  return 30 - gaps * 2 - t.length * 0.01
}

export interface Row {
  sec: 'Go to' | 'Do' | 'Open'
  id: string
  label: string
  keys: string[]
  chip?: string
  /** set = greyed, cannot be run, and this is the reason */
  why: string | null
  run: () => void
  s: number
}
export interface Extra { id: string; label: string; sec: Row['sec']; chip?: string; run: () => void }

const ORDER: Row['sec'][] = ['Go to', 'Do', 'Open']
/**
 * Empty query: what applies here, a few per section. With a query: every match, applicable ones first by score, then
 * the ones that do not apply (greyed, with the reason).
 */
export function paletteRows(cmds: readonly Cmd[], extras: readonly Extra[], c: Ctx, query: string, label: (cmd: Cmd) => string = (x) => x.t): Row[] {
  const q = query.trim()
  const rows: Row[] = []
  for (const cmd of cmds) {
    if (!cmd.run || cmd.pal === false) continue
    const why = whyNot(cmd, c)
    rows.push({ sec: cmd.sec, id: cmd.id, label: label(cmd), keys: cmd.k, why, run: () => cmd.run!(''), s: score(q, label(cmd)) })
  }
  for (const x of extras) rows.push({ sec: x.sec, id: x.id, label: x.label, keys: [], chip: x.chip, why: null, run: x.run, s: score(q, x.label) })
  if (!q) {
    const cap: Record<Row['sec'], number> = { 'Go to': 5, Do: 6, Open: 4 }
    return ORDER.flatMap((sec) => rows.filter((r) => r.sec === sec && !r.why).slice(0, cap[sec]))
  }
  const hit = rows.filter((r) => r.s >= 0)
  const by = (a: Row, b: Row) => b.s - a.s
  return [...hit.filter((r) => !r.why).sort(by), ...hit.filter((r) => r.why).sort(by)]
}

// ---- ? sheet ----
export const GROUP_NAME: Record<Scope, string> = { all: 'Everywhere', projects: 'Projects', sessions: 'Sessions', editor: 'Editor', db: 'Databases' }
export interface Group { scope: Scope; name: string; here: boolean; rows: Cmd[] }
/** Context first. `show`: here = this view and everywhere; everywhere = only the global ones; all = every view. */
export function sheetGroups(cmds: readonly Cmd[], c: Ctx, show: 'here' | 'everywhere' | 'all', filter = ''): Group[] {
  const here = scopeOf(c)
  const f = filter.trim().toLowerCase()
  const order: Scope[] = [here, 'all', 'projects', 'sessions', 'editor', 'db'].filter((s, i, a) => a.indexOf(s) === i) as Scope[]
  const keep = (s: Scope) => (show === 'all' ? true : show === 'everywhere' ? s === 'all' : s === here || s === 'all')
  return order.filter(keep).map((scope) => ({
    scope, name: GROUP_NAME[scope], here: scope === here,
    rows: cmds.filter((x) => x.sc === scope && x.k.length && (!f || x.t.toLowerCase().includes(f) || x.k.join(' ').toLowerCase().includes(f))),
  })).filter((g) => g.rows.length)
}

// ---- the list itself ----
export interface Actions {
  go(v: View): void
  home(): void
  palette(): void
  help(): void
  settings(): void
  theme(): void
  picker(): void
  terminal(): void
  netrw(): void
  newTab(): void
  newProject(): void
}

const inProject = (c: Ctx) => c.project
/**
 * Keys owned by something else are listed with bind [] (Alt H is main's, - and : are Vim's) or with no run (the view handles them itself:
 * Projects and Sessions keys live in projects.ts and sessions.ts, Databases keys in dbview.ts). They still fill the sheet.
 */
export function buildCommands(a: Actions): Cmd[] {
  return [
    { id: 'go-home', t: 'Go Home', k: ['Alt', 'H'], bind: [], sc: 'all', sec: 'Go to', av: inProject, need: 'this is the home window', run: a.home },
    { id: 'go-projects', t: 'Go to Projects', k: [], sc: 'all', sec: 'Go to', av: (c) => !c.project && c.view !== 'home', need: 'you are already there', run: () => a.go('home') },
    { id: 'go-sessions', t: 'Go to Sessions', k: [], sc: 'all', sec: 'Go to', av: (c) => c.project && c.view !== 'home', need: 'it only exists in a project window, or you are already there', run: () => a.go('home') },
    { id: 'go-editor', t: 'Go to Editor', k: [], sc: 'all', sec: 'Go to', av: (c) => c.view !== 'editor', need: 'you are already there', run: () => a.go('editor') },
    { id: 'go-db', t: 'Go to Databases', k: [], sc: 'all', sec: 'Go to', av: (c) => c.view !== 'db', need: 'you are already there', run: () => a.go('db') },
    { id: 'palette', t: 'Command palette', k: ['Ctrl', 'K'], sc: 'all', sec: 'Do', run: a.palette },
    { id: 'help', t: 'Shortcuts', k: ['?'], sc: 'all', sec: 'Do', av: (c) => c.view === 'home', need: 'in the Editor and Databases a ? is typed, press F1 there', w: 'not in the editor', run: a.help },
    { id: 'help-f1', t: 'Shortcuts, from anywhere', k: ['F1'], sc: 'all', sec: 'Do', run: a.help },
    { id: 'settings', t: 'Open settings', k: [], sc: 'all', sec: 'Do', run: a.settings },
    { id: 'theme', t: 'Switch theme', k: [], sc: 'all', sec: 'Do', run: a.theme },
    { id: 'zoom', t: 'Zoom in, out, reset', k: ['Ctrl', '+ - 0'], sc: 'all', sec: 'Do', w: 'editor, SQL and terminal text' },
    { id: 'close', t: 'Close what is open', k: ['Esc'], sc: 'all', sec: 'Do' },
    { id: 'new-project', t: 'New project, in Home', k: ['Ctrl', 'Shift', 'N'], sc: 'all', sec: 'Do', run: a.newProject },
    // Projects (projects.ts)
    { id: 'p-new', t: 'New project', k: ['n'], sc: 'projects', sec: 'Do' },
    { id: 'p-find', t: 'Search projects', k: ['/'], sc: 'projects', sec: 'Do' },
    { id: 'p-open', t: 'Open the project', k: ['Enter'], sc: 'projects', sec: 'Do', w: 'on the focused one' },
    // Sessions (sessions.ts)
    { id: 's-chord', t: 'Go to Tasks, Studio, Memory, Ask', k: ['g', 't s m a'], sc: 'sessions', sec: 'Do' },
    { id: 's-new', t: 'Talk to the chef', k: ['n'], sc: 'sessions', sec: 'Do', w: 'the balcão at the bottom of the floor; Enter sends, Esc leaves' },
    { id: 's-rows', t: 'Move through rows, stages and notes', k: ['j', 'k'], sc: 'sessions', sec: 'Do', w: 'Tab moves between regions' },
    { id: 's-act', t: 'Act on the top Needs you note', k: ['a'], sc: 'sessions', sec: 'Do', w: 'on Tasks' },
    { id: 's-board', t: 'List or board', k: ['b'], sc: 'sessions', sec: 'Do', w: 'on Tasks' },
    { id: 's-filter', t: 'Filter the task list', k: ['/'], sc: 'sessions', sec: 'Do', w: 'on Tasks' },
    { id: 's-wall', t: 'Open the Needs you wall', k: ['w'], sc: 'sessions', sec: 'Do', w: 'inside a task' },
    { id: 's-review', t: 'Accept (arm, then Enter), send back', k: ['a', 'b'], sc: 'sessions', sec: 'Do', w: 'in a review' },
    { id: 's-plan', t: 'Approve the plan, or change it', k: ['Enter', 'a', 'm'], sc: 'sessions', sec: 'Do', w: 'when a plan waits' },
    { id: 's-pick', t: 'Answer the chef, or let it go on', k: ['1', '4', 'f'], sc: 'sessions', sec: 'Do', w: 'one key per option; f is Faz assim mesmo' },
    { id: 's-ask', t: 'Answer a waiting permission', k: ['y', 'n'], sc: 'sessions', sec: 'Do', w: 'y then Enter allows once' },
    { id: 's-write', t: 'Write a message', k: ['i'], sc: 'sessions', sec: 'Do', w: 'in Ask' },
    { id: 's-find', t: 'Search the project', k: ['Ctrl', 'O'], sc: 'sessions', sec: 'Do', bind: [], av: inProject, need: 'it only exists in a project window', run: a.picker },
    // Editor
    { id: 'e-tab', t: 'New tab', k: ['Ctrl', 'N'], sc: 'editor', sec: 'Do', w: 'inside the editor Vim takes it too', run: a.newTab },
    { id: 'e-pick', t: 'Go to file', k: ['Ctrl', 'O'], sc: 'editor', sec: 'Do', bind: [], run: a.picker },
    { id: 'e-term', t: 'Terminal: open, or switch focus', k: ['Ctrl', 'J'], sc: 'editor', sec: 'Do', bind: [], run: a.terminal },
    { id: 'e-netrw', t: 'Open the folder as a buffer (netrw)', k: ['-'], sc: 'editor', sec: 'Do', bind: [], run: a.netrw },
    { id: 'e-line', t: 'Command line', k: [':'], sc: 'editor', sec: 'Do' },
    { id: 'e-modes', t: 'Insert, visual, visual line', k: ['i', 'v', 'V'], sc: 'editor', sec: 'Do' },
    { id: 'e-send', t: 'Send the selected lines to the terminal', k: ['V', 'Ctrl J'], sc: 'editor', sec: 'Do', w: 'in Visual modes' },
    { id: 'e-yank', t: 'Yank to the clipboard', k: ['Shift Y'], sc: 'editor', sec: 'Do' },
    { id: 'e-paste', t: 'Paste from the clipboard', k: ['Shift P'], sc: 'editor', sec: 'Do' },
    { id: 'e-tabs', t: 'Next and previous tab', k: ['g t', 'g T'], sc: 'editor', sec: 'Do' },
    { id: 'e-leader', t: 'Key menus (which-key)', k: ['g', 'z'], sc: 'editor', sec: 'Do', w: 'pause after the key' },
    { id: 'e-help', t: 'Shortcuts', k: [':help', ':keys'], sc: 'editor', sec: 'Do', w: 'or F1' },
    // Databases (dbview.ts)
    { id: 'd-run', t: 'Run the query', k: ['Ctrl', 'Enter'], sc: 'db', sec: 'Do' },
    { id: 'd-hist', t: 'Previous or next query', k: ['Alt', 'Up / Down'], sc: 'db', sec: 'Do' },
    { id: 'd-sort', t: 'Sort by the next column', k: ['s'], sc: 'db', sec: 'Do', w: 'on the grid' },
  ]
}

/** After g or z in Normal mode and a pause: only what the Vim library really does. */
export const WHICH_KEYS: Record<string, { t: string; items: [string, string][] }> = {
  g: { t: 'g, go to', items: [['g g', 'Top of file'], ['g t', 'Next tab'], ['g T', 'Previous tab'], ['g v', 'Reselect the last selection'], ['g J', 'Join lines'], ['g u', 'Lowercase'], ['g U', 'Uppercase'], ['g e', 'End of previous word']] },
  z: { t: 'z, view', items: [['z z', 'Cursor to the middle'], ['z t', 'Cursor to the top'], ['z b', 'Cursor to the bottom'], ['z .', 'Middle, first character'], ['z Enter', 'Top, first character'], ['z -', 'Bottom, first character']] },
}
