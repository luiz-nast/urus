// Git for task worktrees. execFile with an argument array, never a shell. One RepoGit per project; its calls are serialised.
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, rmdirSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { addChangelog } from '../../shared/vitrine'
import { worktreeIncludes } from '../../shared/worktree'

export interface GitResult { code: number; out: string; err: string }

// No hook ever runs from a git call of Urus: the dev edits the room copy without asking, so a hook it plants (husky .husky/post-commit,
// post-merge, post-checkout) would run at the slice commit or at Accept; --no-verify skips only some. An absolute folder that is never made.
const NO_HOOKS = join(tmpdir(), `urus-no-hooks-${randomUUID()}`)
export function git(cwd: string, args: string[], timeout = 120_000): Promise<GitResult> {
  return new Promise((res, rej) => {
    execFile('git', ['-c', `core.hooksPath=${NO_HOOKS}`, ...args], { cwd, windowsHide: true, timeout, maxBuffer: 16 << 20, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_EDITOR: 'true' } }, (e, out, err) => {
      const code = (e as { code?: unknown } | null)?.code
      if (e && typeof code !== 'number') return rej(new Error(`git ${args[0]} could not run: ${(e as Error).message}`))
      res({ code: typeof code === 'number' ? code : 0, out: String(out), err: String(err) })
    })
  })
}

async function must(cwd: string, args: string[]): Promise<string> {
  const r = await git(cwd, args)
  if (r.code) throw new Error(`git ${args[0]} failed: ${(r.err || r.out).trim().slice(-500)}`)
  return r.out.trim()
}

const real = (p: string) => { try { return realpathSync.native(p) } catch { return resolve(p) } }
const same = (a: string, b: string) => (process.platform === 'win32' ? real(a).toLowerCase() === real(b).toLowerCase() : real(a) === real(b))
const exclude = (names: string[]) => names.map((n) => `:(exclude)${n}`)

// what the first commit never takes when the project has no .gitignore of its own
const MIN_IGNORE = ['.env*', '*.pem', '*.key', 'node_modules', 'dist', 'build', '.venv', '__pycache__']
export const KEEP_DAYS = 7 // a discarded task keeps its branch this long
export type MergeResult = { kind: 'merged' } | { kind: 'conflict'; files: string[] }

export class RepoGit {
  private q: Promise<unknown> = Promise.resolve()
  // worktreeRoot: <projects-root>/.urus/worktrees/<slug>
  constructor(readonly dir: string, readonly worktreeRoot: string) {}

  private lock<T>(f: () => Promise<T>): Promise<T> {
    const p = this.q.then(f, f)
    this.q = p.catch(() => {})
    return p
  }

  worktreePath(taskId: string): string { return join(this.worktreeRoot, taskId) }
  // board.json is only a file in the repo: a path in it counts only when it sits under this project's worktree root
  private own(wt: string): string {
    const rel = relative(resolve(this.worktreeRoot), resolve(wt))
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) throw new Error('Essa pasta de trabalho não é uma que o Urus fez para este projeto.')
    return wt
  }

  // the include entries that are folders: shared with the real project through a junction, so a worker must not write into them
  linked(): string[] { return this.includes().filter((n) => { try { return statSync(join(this.dir, n)).isDirectory() } catch { return false } }) }

  // folders and files that every worktree shares with the project (never committed from a worktree)
  includes(): string[] {
    let text: string | null = null
    try { text = readFileSync(join(this.dir, '.worktreeinclude'), 'utf8') } catch { /* none: the default */ }
    return worktreeIncludes(text)
  }
  // a path that .gitignore already covers must not be named again, not even as an exclude: git add refuses it (a project whose .gitignore has .urus/)
  private async skip(cwd: string): Promise<string[]> {
    const all = ['.urus/sessions.json', ...this.includes()]
    const ignored = new Set((await git(cwd, ['check-ignore', '--', ...all])).out.split('\n').map((l) => l.trim().replace(/\/$/, '')))
    return exclude(all.filter((n) => !ignored.has(n.replace(/\/$/, ''))))
  }

  // Urus commits as itself only when the owner has no git identity
  private async ident(cwd: string): Promise<string[]> {
    const has = async (k: string) => (await git(cwd, ['config', k])).out.trim() !== ''
    return [...((await has('user.name')) ? [] : ['-c', 'user.name=Urus']), ...((await has('user.email')) ? [] : ['-c', 'user.email=urus@localhost'])]
  }

  async isRepo(): Promise<boolean> {
    const r = await git(this.dir, ['rev-parse', '--show-toplevel'])
    return r.code === 0 && same(r.out.trim(), this.dir)
  }
  async hasCommits(): Promise<boolean> { return (await this.isRepo()) && (await git(this.dir, ['rev-parse', '--verify', '-q', 'HEAD'])).code === 0 }

  // The project gets a git repository and a first commit when it has none. Never inside another repository (nested) and never over an existing commit (made false).
  // here: the owner said so on the card "Esta pasta está dentro de outro repositório": the folder gets a repository of its own.
  // files: how many files the commit holds; left: what stayed out (ignored).
  ensureCommit(here = false): Promise<{ made: boolean; nested: boolean; files: number; left: string[] }> {
    return this.lock(async () => {
      const out = { made: false, nested: false, files: 0, left: [] as string[] }
      const top = await git(this.dir, ['rev-parse', '--show-toplevel'])
      const nested = top.code === 0 && !same(top.out.trim(), this.dir)
      if (nested && !here) return { ...out, nested: true }
      if (!nested && (await git(this.dir, ['rev-parse', '--verify', '-q', 'HEAD'])).code === 0) return out // already has history, even when toplevel could not be read
      if (nested || top.code !== 0) await must(this.dir, ['init'])
      const ignore = join(this.dir, '.gitignore')
      if (!existsSync(ignore)) writeFileSync(ignore, MIN_IGNORE.join('\n') + '\n')
      const sk = await this.skip(this.dir)
      await must(this.dir, ['add', '-A', '--', '.', ...sk])
      await must(this.dir, [...(await this.ident(this.dir)), 'commit', '--allow-empty', '--no-verify', '-m', 'Initial commit'])
      const files = (await git(this.dir, ['ls-tree', '-r', '--name-only', 'HEAD'])).out.split('\n').filter(Boolean).length
      const ign = (await git(this.dir, ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory'])).out.split('\n').map((l) => l.trim().replace(/\/$/, '')).filter((l) => l && !l.startsWith('.urus'))
      // an include kept out by pathspec (not by .gitignore) is left out too
      const left = [...new Set([...ign, ...sk.map((s) => s.slice(':(exclude)'.length)).filter((n) => n !== '.urus/sessions.json' && existsSync(join(this.dir, n)))])]
      return { made: true, nested: false, files, left }
    })
  }

  // '' when HEAD is detached
  async branch(cwd = this.dir): Promise<string> { return (await git(cwd, ['symbolic-ref', '--short', '-q', 'HEAD'])).out.trim() }

  // reuse: the task already owns `branch` (its folder was lost). A branch that exists without that is somebody else's work: never attach to it.
  addWorktree(path: string, branch: string, reuse = false): Promise<void> {
    return this.lock(async () => {
      await git(this.dir, ['worktree', 'prune'])
      mkdirSync(dirname(path), { recursive: true })
      const have = (await git(this.dir, ['show-ref', '--verify', '-q', `refs/heads/${branch}`])).code === 0
      if (have && reuse) { // the board lost the folder's path (an old board read on Windows): git may still hold the folder on this very branch
        const list = (await git(this.dir, ['worktree', 'list', '--porcelain'])).out.split(/\r?\n\r?\n/)
        if (list.some((w) => w.split(/\r?\n/).some((l) => l.startsWith('worktree ') && same(l.slice(9), path)) && w.includes(`branch refs/heads/${branch}`))) { this.link(path); return }
      }
      if (have && !reuse) throw new Error(`A branch ${branch} já existe e guarda trabalho que não está neste quadro. Renomeie ou apague e tente de novo.`)
      await must(this.dir, have ? ['worktree', 'add', path, branch] : ['worktree', 'add', '-b', branch, path])
      this.link(path)
    })
  }

  // a folder is linked by junction (a file is copied); anything the worktree already has stays as it is
  private link(wt: string): void {
    for (const n of this.includes()) {
      const src = join(this.dir, n)
      const dst = join(wt, n)
      try {
        if (!existsSync(src) || existsSync(dst)) continue
        mkdirSync(dirname(dst), { recursive: true })
        if (statSync(src).isDirectory()) symlinkSync(src, dst, 'junction'); else copyFileSync(src, dst)
      } catch { /* a link that fails leaves the worktree without it; the worker will say so */ }
    }
  }
  // every link goes, whatever the include list says today (it may have changed since the worktree was made)
  private unlink(wt: string): void {
    let top: string[] = []
    try { top = readdirSync(wt) } catch { /* no folder */ }
    for (const n of new Set([...this.includes(), ...top])) {
      const dst = join(wt, n)
      try {
        if (!lstatSync(dst).isSymbolicLink()) continue
        try { unlinkSync(dst) } catch { rmdirSync(dst) } // a junction goes with rmdir; the folder it points to is never touched
      } catch { /* not there */ }
    }
  }

  // Commit what the step changed on the task branch. `files` limits it to those paths (another step of the task is still running).
  // False when there was nothing to commit. Hooks are skipped: these are working commits on a task branch.
  commit(wt: string, message: string, files?: string[]): Promise<boolean> {
    return this.lock(async () => {
      this.own(wt)
      if (files && !files.length) return false
      if (files) for (const f of files) await git(wt, ['add', '-A', '--', f]) // a path git refuses (ignored, gone, behind a link) must not block the accept
      else await must(wt, ['add', '-A', '--', '.', ...(await this.skip(wt))])
      if ((await git(wt, ['diff', '--cached', '--quiet'])).code === 0) return false
      await must(wt, [...(await this.ident(wt)), 'commit', '--no-verify', '-m', message])
      return true
    })
  }

  // what the task changed so far, committed or not, against the point where it left `base`
  diffStat(wt: string, base: string): Promise<string> {
    return this.lock(async () => {
      await git(wt, ['add', '-A', '-N', '--', '.', ...(await this.skip(wt))]) // new files show up too
      const mb = (await git(wt, ['merge-base', 'HEAD', base])).out.trim() || 'HEAD'
      return (await must(wt, ['diff', '--stat', mb])).trim()
    })
  }

  // the same changes as diffStat, as a patch (for the reviewer)
  diffText(wt: string, base: string): Promise<string> {
    return this.lock(async () => {
      await git(wt, ['add', '-A', '-N', '--', '.', ...(await this.skip(wt))])
      const mb = (await git(wt, ['merge-base', 'HEAD', base])).out.trim() || 'HEAD'
      return (await must(wt, ['diff', '--no-color', mb])).trim()
    })
  }

  isMerged(branch: string): Promise<boolean> {
    return this.lock(async () => (await git(this.dir, ['merge-base', '--is-ancestor', branch, 'HEAD'])).code === 0)
  }
  async mergeInProgress(): Promise<boolean> { return (await git(this.dir, ['rev-parse', '-q', '--verify', 'MERGE_HEAD'])).code === 0 }

  // merge --no-ff into the owner's checkout, which must be on `base`. A conflict leaves the merge open for the owner.
  // changelog: one line that goes into CHANGELOG.md inside the merge commit itself (never on the task branch, where two rooms would conflict on it)
  merge(branch: string, base: string, message: string, changelog = ''): Promise<MergeResult> {
    return this.lock(async () => {
      const cur = await this.branch()
      if (cur !== base) throw new Error(`Seu projeto está em ${cur ? `"${cur}"` : 'nenhuma branch'}, mas esta sala partiu de "${base}". Volte para "${base}" e aceite de novo.`)
      if (await this.mergeInProgress()) throw new Error('Já há uma mesclagem aberta no seu projeto. Conclua ou cancele primeiro e aceite de novo.')
      if ((await git(this.dir, ['status', '--porcelain', '--untracked-files=no', '--', '.', ':(exclude).urus'])).out.trim()) throw new Error('Faça commit ou stash das suas mudanças e aceite de novo.')
      const r = await git(this.dir, [...(await this.ident(this.dir)), 'merge', '--no-ff', '--no-verify', ...(changelog ? ['--no-commit'] : []), '-m', message, branch])
      if (r.code === 0) { if (changelog) await this.finishMerge(changelog); return { kind: 'merged' } }
      const files = (await git(this.dir, ['diff', '--name-only', '--diff-filter=U'])).out.split('\n').map((l) => l.trim()).filter(Boolean)
      if (files.length || (await this.mergeInProgress())) return { kind: 'conflict', files }
      throw new Error(`A mesclagem não começou: ${(r.err || r.out).trim().slice(-400)}`)
    })
  }
  // a merge that stopped before its commit (--no-commit): the CHANGELOG line joins it, then it is committed. A changelog that cannot be written leaves the merge as it is.
  private async finishMerge(line: string): Promise<void> {
    try {
      const file = join(this.dir, 'CHANGELOG.md')
      if (existsSync(file) && (await git(this.dir, ['ls-files', '--error-unmatch', 'CHANGELOG.md'])).code) throw new Error('not tracked') // a file the owner never committed is not ours to commit
      writeFileSync(file, addChangelog(existsSync(file) ? readFileSync(file, 'utf8') : '', line))
      await git(this.dir, ['add', '--', 'CHANGELOG.md'])
    } catch { /* the merge goes in without the line */ }
    if (await this.mergeInProgress()) await must(this.dir, [...(await this.ident(this.dir)), 'commit', '--no-verify', '--no-edit'])
  }
  // only the merge of this task's branch; an open merge that is something else belongs to the owner
  abortMerge(branch: string): Promise<void> {
    return this.lock(async () => {
      const head = (await git(this.dir, ['rev-parse', '-q', '--verify', 'MERGE_HEAD'])).out.trim()
      if (head && head === (await git(this.dir, ['rev-parse', '-q', '--verify', `refs/heads/${branch}`])).out.trim()) await must(this.dir, ['merge', '--abort'])
    })
  }

  // Remove a task's worktree and branch. Links are cut first so nothing is ever deleted through a junction.
  // keep: the branch is not deleted, it moves to urus/kept/<name>-<time> (a task id may come back, so the old name must be free) and sweepKept deletes it after KEEP_DAYS.
  remove(wt: string, branch: string, keep = false): Promise<void> {
    return this.lock(async () => {
      this.own(wt)
      this.unlink(wt)
      const r = await git(this.dir, ['worktree', 'remove', '--force', wt])
      if (r.code && existsSync(wt)) { try { rmSync(wt, { recursive: true, force: true }) } catch (e) { throw new Error(`Não deu para apagar a pasta de trabalho: ${(e as Error).message}`) } }
      await git(this.dir, ['worktree', 'prune'])
      if (keep) await git(this.dir, ['branch', '-m', branch, `urus/kept/${branch.split('/').pop()}-${Date.now()}`])
      else await git(this.dir, ['branch', '-D', branch]) // already gone is fine
    })
  }

  // delete the kept branches older than KEEP_DAYS
  sweepKept(now = Date.now()): Promise<void> {
    return this.lock(async () => {
      for (const ref of (await git(this.dir, ['for-each-ref', '--format=%(refname:short)', 'refs/heads/urus/kept/'])).out.split(/\r?\n/)) {
        const at = Number(/-(\d+)$/.exec(ref.trim())?.[1])
        if (at && now - at > KEEP_DAYS * 86_400_000) await git(this.dir, ['branch', '-D', ref.trim()])
      }
    })
  }
}

