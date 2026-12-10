// Hard denies for a card's worker: whatever the autonomy setting, these never run and never ask.
import { realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve, win32 } from 'node:path'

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
const ALIAS = 'Use the plain file name: a short name (NAME~1) or a stream (name:x) can reach files this worker may not change.'
const GIT_DIR = 'This worker may not change git files (.git): git runs commands named there.'
// .git of the work folder: a file there can point git at a config that runs a program on the next git status
const inGit = (cwd: string, p: string): boolean => relative(resolve(cwd), resolve(cwd, p)).split(/[\\/]/)[0].toLowerCase() === '.git'
const SHARED = 'That folder is shared with your real project; this worker may not change it.'

// null: allowed to go on (the usual permission rules still apply); a string: the reason it is refused.
// `shared`: folders that are junctions to the real project (node_modules); writing through one would reach the owner's checkout.
// shortcut: the shell check is a text scan for path-like words, not a parser; a determined script can hide a path. The worktree is a copy, push is the line that matters.
export function hardDeny(tool: string, input: Record<string, unknown>, cwd: string, shared: string[] = ['node_modules']): string | null {
  // a shared entry may be nested (packages/a/node_modules): it matches as a whole-segment prefix of the path
  const isShared = (p: string) => { const segs = relative(resolve(cwd), resolve(cwd, p)).toLowerCase().split(/[\\/]/); return shared.some((n) => { const ns = n.toLowerCase().split(/[\\/]/).filter(Boolean); return ns.length > 0 && ns.every((s, i) => s === segs[i]) }) }
  if (EDIT_TOOLS.has(tool)) {
    for (const k of ['file_path', 'notebook_path']) {
      const p = input[k]
      if (typeof p !== 'string') continue
      if (outside(cwd, p)) return OUTSIDE
      if (/~\d/.test(p) || p.replace(/^[A-Za-z]:/, '').includes(':')) return ALIAS // GIT~1 and .git::$DATA are .git to Windows
      if (inGit(cwd, p)) return GIT_DIR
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

// An edit the dev may make without asking: a plain file inside the work folder, after symlinks and junctions are followed,
// and not a file the CLI loads as settings (.claude/*, .mcp.json, .vscode/*): a rule or hook planted there would run shell with no gate on the next worker.
// Anything else asks the owner.
export function plainEdit(cwd: string, input: Record<string, unknown>): boolean {
  const real = (p: string): string => {
    let rest = ''
    for (let cur = resolve(p); ; cur = dirname(cur)) {
      try { return join(realpathSync.native(cur), rest) } catch { /* not there yet: look at its parent */ }
      if (dirname(cur) === cur) return resolve(p)
      rest = join(basename(cur), rest)
    }
  }
  const root = real(cwd)
  let any = false
  for (const k of ['file_path', 'notebook_path']) {
    const p = input[k]
    if (p === undefined) continue
    if (typeof p !== 'string') return false
    any = true
    const rel = relative(root, real(resolve(cwd, p)))
    if (rel.startsWith('..') || isAbsolute(rel)) return false
    const segs = rel.split(/[\\/]/).map((s) => s.replace(/[. ]+$/, '').toLowerCase()) // Windows ignores trailing dots and spaces
    if (segs.some((s) => s === '.claude' || s === '.vscode') || segs[segs.length - 1] === '.mcp.json') return false
  }
  return any
}

// A shell line that only reads (ls, cat, git status, rtk read...) inside the work folder: a worker runs it without asking the owner.
// shortcut: a strict allowlist on words, not a shell parser (red-teamed 2026-12-10). Anything it does not know asks the owner, as before:
// quotes and backslashes (they splice words: -d""elete), ':' (drives, env:, provider paths), '~', globs, any flag with a value or a path,
// and every command that can write or run a program through a flag (sort, uniq, find, file, rg, npm) is left out.
const RO_PLAIN = new Set(['pwd', 'ls', 'dir', 'cat', 'head', 'tail', 'wc', 'echo', 'grep'])
const RO_GIT = new Set(['status', 'log', 'diff', 'show', 'ls-files', 'rev-parse'])
const RO_FLAG = /^(?:-[A-Za-z0-9]+|--[a-z][a-z-]*|--)$/ // no =value, no :value, no path glued to the flag
const RO_DENY_FLAG = /^(?:--ext-diff|--textconv|--output|--follow|-wai|-wait)$/i
const DEVICE = /^(?:con|prn|aux|nul|com\d|lpt\d|conin\$?|conout\$?)$/i // Windows device names: reading one can block forever
export function readOnlyShell(cmd: string, cwd: string, shell: 'Bash' | 'PowerShell' = 'Bash'): boolean {
  let line = cmd.replace(/\s2>&1(?=\s|$|[;&|])/g, ' ')
  const cd = /^\s*cd\s+(?:"([^"]+)"|(\S+))\s*&&/.exec(line) // a worker often starts with `cd "<its own folder>" &&`: only its own folder is let through
  if (cd) {
    const to = resolve(cwd, cd[1] ?? cd[2])
    if (process.platform === 'win32' ? to.toLowerCase() !== resolve(cwd).toLowerCase() : to !== resolve(cwd)) return false
    line = line.slice(cd[0].length)
  }
  if (shell === 'Bash') line = line.replace(/\s2>\s*\/dev\/null(?=\s|$|[;&|])/g, ' ') // in PowerShell that path is a real file
  if (!line.trim() || line.length > 2000 || /[`$<>(){}\r\n"'\\:~[\]%^!#@,=]/.test(line)) return false
  const segs = line.split(/&&|\|\||;|\|/)
  if (segs.some((s) => /&/.test(s))) return false // a lone & runs in the background
  return segs.every((seg) => {
    let w = seg.trim().split(/\s+/).filter(Boolean)
    if (w[0] === 'rtk') w = w[1] === 'read' ? ['cat', ...w.slice(2)] : w.slice(1)
    const [head, ...rest] = w
    if (!head) return false
    const syntax = head === 'node' && rest.length === 2 && ['--check', '-c'].includes(rest[0]) && !rest[1].startsWith('-') // parses the file, never runs it: the file is checked like any path
    if (syntax) rest.shift()
    if (head === 'git') {
      if (!RO_GIT.has(rest.shift() ?? '')) return false
    } else if ((head === 'node' && !syntax) || head === 'npm') {
      return rest.length === 1 && ['-v', '--version'].includes(rest[0])
    } else if (!syntax && !RO_PLAIN.has(head)) return false
    if (head === 'echo') return true // prints its words; the characters that could do more were refused above
    if (head === 'tail' && rest.some((a) => /^-[A-Za-z0-9]*[fF]|^--f/.test(a))) return false // tail -f (or --fol, getopt takes any prefix) never ends
    return rest.every((a) => {
      if (a.startsWith('-')) return RO_FLAG.test(a) && !RO_DENY_FLAG.test(a)
      if (DEVICE.test(a.split(/[\\/]/).pop()?.split('.')[0] ?? '')) return false
      if (/[*?]/.test(a) && (head === 'echo' || /(?:^|[\\/])\.[*?]/.test(a))) return false // a glob stays inside the folder it names; .* or .? could match ..
      return !a.startsWith('/') && !/(?:^|[\\/])\.\.(?:[\\/]|$)/.test(a) && !outside(cwd, a)
    })
  })
}

// The dev runs the slice's own check (the command Urus runs after it anyway), maybe with its output cut: npm test 2>&1 | tail -15
// Given the work folder, the check may be followed by a line that only reads: npm test; node --check public/app.js
export function isOwnCheck(cmd: string, check: string, cwd = '', shell: 'Bash' | 'PowerShell' = 'Bash'): boolean {
  const c = check.trim()
  if (!c) return false
  const bare = cmd.trim().replace(/^rtk\s+/, '').replace(/\s*\|\s*(?:tail|head)(?:\s+-n)?\s+-?\d+\s*$/, '').replace(/\s+2>&1\s*$/, '').trim() // rtk only shortens the output
  if (bare === c) return true
  const rest = cwd && bare.startsWith(c) ? /^\s*(?:;|&&)\s*(\S[\s\S]*)$/.exec(bare.slice(c.length).replace(/^\s*2>&1/, '').replace(/^\s*\|\s*(?:tail|head)(?:\s+-n)?\s+-?\d+/, '')) : null
  return !!rest && readOnlyShell(rest[1], cwd, shell)
}

// Reading the owner's skills and plugin cache never asks: text the agent is meant to load. plugins/data (tokens) and plugins/marketplaces (.git/config) are not roots.
// Strict on purpose: anything odd (.., .git, NAME~1, streams, quotes, globs, links out of the root, a path that is not there) falls back to asking.
const SKILL_TOOLS = new Set(['Read', 'Grep', 'Glob'])
const real = (p: string): string | null => { try { return realpathSync.native(p) } catch { return null } }
const inRoot = (root: string, p: string): boolean => { const r = win32.relative(root, p); return !r.startsWith('..') && !win32.isAbsolute(r) }
const oddPath = (p: string): boolean => p !== p.trim() || /["'`*?[\]{}]|~\d|^~/.test(p) || p.replace(/^[A-Za-z]:/, '').includes(':') || p.split(/[\\/]/).some((s) => s === '..' || s.toLowerCase() === '.git')
export function ownerSkillRead(tool: string, input: Record<string, unknown>, home: string = homedir()): boolean {
  if (!SKILL_TOOLS.has(tool)) return false
  const roots = [join(home, '.claude', 'plugins', 'cache'), join(home, '.claude', 'skills')].map(real).filter((r): r is string => r !== null)
  const key = tool === 'Read' ? 'file_path' : 'path' // Grep and Glob need an explicit folder
  const p = input[key]
  if (typeof p !== 'string' || !win32.isAbsolute(p) || /^[\\/]{2}/.test(p) || oddPath(p)) return false // UNC: realpath would open an SMB connection
  const rp = real(p)
  if (!rp || !roots.some((r) => inRoot(r, rp))) return false
  // a Glob pattern or Grep glob is relative to that folder: no way out, no braces, no home
  const g = tool === 'Glob' ? input.pattern : tool === 'Grep' ? input.glob : undefined
  if (tool === 'Glob' && typeof g !== 'string') return false
  if (tool === 'Grep' && g !== undefined && !(typeof g === 'string' && /^(?:\*\*\/)?\*\.[A-Za-z0-9]+$/.test(g))) return false // rg appends the user glob after its own !.git, so a wide glob ('*', '.*', 'a,*') would re-include .git: only one *.ext
  if (g !== undefined && (typeof g !== 'string' || win32.isAbsolute(g) || /^[A-Za-z]:|~/.test(g) || g.split(/[\\/]/).some((s) => /^\.g/i.test(s)) || oddPath(g.replace(/[*?[\]]/g, 'x')))) return false
  return true
}
