// netrw `/` and `?`: case-insensitive substring over entry names, wrapping around the list.
// Returns the index of the next match after `from` (dir 1) or before it (dir -1); -1 when none.
// A lone match at `from` itself is found last, after the wrap (like Vim).
export function findMatch(names: readonly string[], pat: string, from: number, dir: 1 | -1): number {
  const n = names.length
  if (n === 0 || pat === '') return -1
  const p = pat.toLowerCase()
  for (let step = 1; step <= n; step++) {
    const i = (((from + dir * step) % n) + n) % n
    if (names[i].toLowerCase().includes(p)) return i
  }
  return -1
}
