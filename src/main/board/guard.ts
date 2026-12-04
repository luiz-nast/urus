// Hard denies for a card's worker: whatever the autonomy setting, these never run and never ask.
import { isAbsolute, relative, resolve } from 'node:path'

const outside = (cwd: string, p: string): boolean => {
  const rel = relative(resolve(cwd), resolve(cwd, p.replace(/^~(?=[\\/]|$)/, '/~')))
  return rel.startsWith('..') || isAbsolute(rel)
}

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const SHELLS = new Set(['Bash', 'PowerShell'])
// `git push`, also with options before the verb (git -C dir push, git --no-pager push)
const PUSH = /\bgit\b(?:\s+(?:-[A-Za-z]\s+\S+|--\S+))*\s+push\b/i
// commands that change or remove files
const MUTATES = /\b(?:rm|rmdir|rd|del|erase|mv|move|cp|copy|xcopy|robocopy|ren|rename|tee|Remove-Item|Move-Item|Copy-Item|Set-Content|Out-File|New-Item)\b|>/i

// null: allowed to go on (the usual permission rules still apply); a string: the reason it is refused.
// shortcut: the shell check is a text scan for path-like words, not a parser; a determined script can hide a path. The worktree is a copy, push is the line that matters.
export function hardDeny(tool: string, input: Record<string, unknown>, cwd: string): string | null {
  if (EDIT_TOOLS.has(tool)) {
    for (const k of ['file_path', 'notebook_path']) {
      const p = input[k]
      if (typeof p === 'string' && outside(cwd, p)) return 'This worker may only change files inside its own work folder.'
    }
    return null
  }
  if (!SHELLS.has(tool) || typeof input.command !== 'string') return null
  const cmd = input.command
  if (PUSH.test(cmd)) return 'Workers never push. The owner pushes after accepting.'
  if (MUTATES.test(cmd)) {
    for (const raw of cmd.split(/\s+/)) {
      const w = raw.replace(/^["'`(]+|["'`);,]+$/g, '').replace(/^[0-9]?>+/, '')
      if (!w || w === '/dev/null' || /^nul$/i.test(w)) continue
      const pathLike = /^(?:[a-zA-Z]:[\\/]|\\\\|~(?:[\\/]|$))/.test(w) || /^\/[^/\s]{2,}/.test(w) || /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(w)
      if (pathLike && outside(cwd, w)) return 'This worker may only change files inside its own work folder.'
    }
  }
  return null
}
