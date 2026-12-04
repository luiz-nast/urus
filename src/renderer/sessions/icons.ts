// Icons the kit does not have yet (warn, back, merge, note, undo, list, loop, pin, branch, lock, book, eye, copy, flag).
// Same 24-unit stroke style as ../icons.ts; sicon() falls back to the kit for every other name.
import { icon } from '../icons'

const EXTRA: Record<string, string> = {
  warn: '<path d="M12 4 3 20h18Z"/><path d="M12 10v4M12 17h.01"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  branch: '<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 8v8M18 10c0 4-6 3-12 6"/>',
  merge: '<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="14" r="2"/><path d="M6 8v8M6 8c0 5 12 0 12 4"/>',
  rows: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  loop: '<path d="M17 4l3 3-3 3"/><path d="M4 11V9a2 2 0 0 1 2-2h14M7 20l-3-3 3-3"/><path d="M20 13v2a2 2 0 0 1-2 2H4"/>',
  pin: '<path d="M9 4h6l-1 6 3 3H7l3-3Z"/><path d="M12 13v7"/>',
  note: '<path d="M5 4h14v10l-5 6H5Z"/><path d="M14 20v-6h5M8 9h8"/>',
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3Z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  copy: '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M5 16V6a2 2 0 0 1 2-2h8"/>',
  flag: '<path d="M6 21V4M6 5h11l-2 4 2 4H6"/>',
  xmark: '<path d="m7 7 10 10M17 7 7 17"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  wall: '<path d="M4 5h16v14H4zM4 12h16M10 5v7M16 12v7"/>',
  term: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m7 10 3 2.5L7 15M12 15h5"/>',
}

export const sicon = (n: string, size?: number, cls = ''): string => (n in EXTRA ? `<svg class="i${cls ? ' ' + cls : ''}" aria-hidden="true"${size ? ` style="width:${size}px;height:${size}px"` : ''} viewBox="0 0 24 24">${EXTRA[n]}</svg>` : icon(n, size, cls))
