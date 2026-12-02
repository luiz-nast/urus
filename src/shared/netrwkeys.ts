export type NetrwKey = { key: string; ctrl: boolean; meta: boolean; alt: boolean; inPanel: boolean }
export type NetrwAction =
  | 'down' | 'up' | 'enter' | 'parent' | 'search' | 'searchBack' | 'next' | 'prev' | 'terminal'
  | 'pass' // leave it to Vim (":", "gt", Ctrl-O, ...)
  | 'swallow' // read-only listing: no insert, visual or delete

// What a key does in the netrw tab. Ctrl-J is ours: the terminal toggle must not depend on Vim's state for the empty buffer.
export function netrwAction(k: NetrwKey): NetrwAction {
  if (k.inPanel || k.meta || k.alt) return 'pass'
  if (k.ctrl) return k.key === 'j' ? 'terminal' : 'pass'
  switch (k.key) {
    case 'j': case 'ArrowDown': return 'down'
    case 'k': case 'ArrowUp': return 'up'
    case 'Enter': return 'enter'
    case '-': return 'parent'
    case '/': return 'search'
    case '?': return 'searchBack'
    case 'n': return 'next'
    case 'N': return 'prev'
    case ':': case 'g': case 'G': case 't': case 'T': return 'pass'
  }
  return k.key.length > 1 ? 'pass' : 'swallow'
}
