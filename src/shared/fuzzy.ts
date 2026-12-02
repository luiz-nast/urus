export interface Match { score: number; idx: number[] }

const SEP = /[\\/_\-. ]/

// Subsequence match: each query char takes the best valid spot (consecutive, else word start, else first),
// where "valid" means the rest of the query still fits after it.
export function fuzzyMatch(query: string, path: string): Match | null {
  const q = query.toLowerCase()
  const p = path.toLowerCase()
  const n = q.length
  if (n === 0) return { score: 0, idx: [] }
  const latest = new Array<number>(n)
  let from = p.length
  for (let k = n - 1; k >= 0; k--) {
    const j = p.lastIndexOf(q[k], from - 1)
    if (j < 0) return null
    latest[k] = j
    from = j
  }
  const base = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1
  const wordStart = (j: number) =>
    j === 0 || SEP.test(path[j - 1]) || (path[j - 1] !== path[j - 1].toUpperCase() && path[j] !== path[j].toLowerCase())
  const idx: number[] = []
  let score = 0
  let i = 0
  for (let k = 0; k < n; k++) {
    let pick = -1
    if (k > 0 && p[i] === q[k] && i <= latest[k]) pick = i // consecutive
    for (let j = p.indexOf(q[k], i); pick < 0 && j >= 0 && j <= latest[k]; j = p.indexOf(q[k], j + 1)) if (wordStart(j)) pick = j
    if (pick < 0) pick = p.indexOf(q[k], i)
    score += 1 + (k > 0 && pick === idx[k - 1] + 1 ? 4 : 0) + (wordStart(pick) ? 3 : 0) + (pick >= base ? 3 : 0) + (pick === base ? 4 : 0)
    idx.push(pick)
    i = pick + 1
  }
  // shorter names and paths win ties
  return { score: score - (path.length - base) * 0.1 - path.length * 0.02, idx }
}

export function rankFiles(query: string, paths: readonly string[], limit = 100): { path: string; idx: number[] }[] {
  const hits: { path: string; idx: number[]; score: number }[] = []
  for (const path of paths) {
    const m = fuzzyMatch(query, path)
    if (m) hits.push({ path, idx: m.idx, score: m.score })
  }
  if (query !== '') hits.sort((a, b) => b.score - a.score || a.path.length - b.path.length || (a.path < b.path ? -1 : 1))
  return hits.slice(0, limit).map(({ path, idx }) => ({ path, idx }))
}
