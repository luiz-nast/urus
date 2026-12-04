// Hard denies for a card's worker: whatever the autonomy setting, these never run and never ask.
import { isAbsolute, relative, resolve } from 'node:path'

const outside = (cwd: string, p: string): boolean => {
  const rel = relative(resolve(cwd), resolve(cwd, p.replace(/^~(?=[\\/]|$)/, '/~')))
  return rel.startsWith('..') || isAbsolute(rel)
}

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])
const SHELLS = new Set(['Bash', 'PowerShell'])
const ARG = String.raw`(?:"[^"]*"|'[^']*'|\S+)`
// `git push`, also with options before the verb (git -C dir push, git -C "my dir" push, git.exe push)
const PUSH = new RegExp(String.raw`\bgit(?:\.exe)?(?:\s+(?:-[A-Za-z]\s+${ARG}|--\S+))*\s+push\b`, 'i')
// git aimed at another repository: git -C <dir>, --git-dir, --work-tree
const ELSEWHERE = new RegExp(String.raw`\bgit(?:\.exe)?(?:\s+\S+)*?\s+(?:-C|--git-dir|--work-tree)(?:=|\s+)(${ARG})`, 'i')
// commands that change or remove files
const MUTATES = /\b(?:rm|rmdir|rd|del|erase|mv|move|cp|copy|xcopy|robocopy|ren|rename|tee|touch|mkdir|chmod|truncate|ln|mklink|Remove-Item|Move-Item|Copy-Item|Set-Content|Out-File|New-Item)\b|>/i
// a path built from a variable ($env:X, $HOME/x, %X%) cannot be checked here
const FROM_VAR = /^(?:\$env:|\$\{?[A-Za-z_]\w*\}?[\\/]|%\w+%)/

const OUTSIDE = 'This worker may only change files inside its own work folder.'
const SHARED = 'That folder is shared with your real project; this worker may not change it.'

// null: allowed to go on (the usual permission rules still apply); a string: the reason it is refused.
// `shared`: folders that are junctions to the real project (node_modules); writing through one would reach the owner's checkout.
// shortcut: the shell check is a text scan for path-like words, not a parser; a determined script can hide a path. The worktree is a copy, push is the line that matters.
export function hardDeny(tool: string, input: Record<string, unknown>, cwd: string, shared: string[] = ['node_modules']): string | null {
  const isShared = (p: string) => { const first = relative(resolve(cwd), resolve(cwd, p)).split(/[\\/]/)[0].toLowerCase(); return shared.some((n) => n.toLowerCase() === first) }
  if (EDIT_TOOLS.has(tool)) {
    for (const k of ['file_path', 'notebook_path']) {
      const p = input[k]
      if (typeof p !== 'string') continue
      if (outside(cwd, p)) return OUTSIDE
      if (isShared(p)) return SHARED
    }
    return null
  }
  if (!SHELLS.has(tool) || typeof input.command !== 'string') return null
  const cmd = input.command
  if (PUSH.test(cmd)) return 'Workers never push. The owner pushes after accepting.'
  const el = ELSEWHERE.exec(cmd)
  if (el && outside(cwd, el[1].replace(/^["']|["']$/g, ''))) return 'This worker may only use git inside its own work folder.'
  if (MUTATES.test(cmd)) {
    for (const raw of cmd.split(/\s+/)) {
      const w = raw.replace(/^["'`(]+|["'`);,]+$/g, '').replace(/^[0-9]?>+/, '')
      if (!w || w === '/dev/null' || /^nul$/i.test(w)) continue
      if (FROM_VAR.test(w)) return OUTSIDE
      const pathLike = /^(?:[a-zA-Z]:[\\/]|\\\\|~(?:[\\/]|$))/.test(w) || /^\/[^/\s]{2,}/.test(w) || /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(w)
      if (pathLike && outside(cwd, w)) return OUTSIDE
      if (!pathLike && isShared(w.replace(/^\.[\\/]/, ''))) return SHARED
    }
  }
  return null
}
