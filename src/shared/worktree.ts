// Pure rules for task worktrees. No Node imports.
export const taskBranch = (taskId: string): string => `urus/${taskId}`

// project.json "parallelTasks": how many tasks may run at once
export const MAX_PARALLEL = 3
export const clampParallel = (v: unknown): number => (typeof v === 'number' && Number.isInteger(v) ? Math.min(MAX_PARALLEL, Math.max(1, v)) : 1)

// .worktreeinclude: one folder or file per line (relative, "/" separated, # comments). No file or no valid line: node_modules.
// Anything that could leave the project or name a pattern is dropped.
export function worktreeIncludes(text: string | null): string[] {
  const out: string[] = []
  for (const raw of (text ?? '').split(/\r?\n/)) {
    const l = raw.trim().replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+$/, '')
    if (!l || l.startsWith('#') || l.startsWith('/') || /^[a-zA-Z]:/.test(l) || /[*?[\]:\0]/.test(l)) continue
    const parts = l.split('/')
    if (parts.some((p) => p === '..' || p === '.' || p === '' || p.toLowerCase() === '.git')) continue
    if (!out.includes(l)) out.push(l)
    if (out.length >= 20) break
  }
  return out.length ? out : ['node_modules']
}
