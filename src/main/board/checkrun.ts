// Runs a step's check command the way the owner would in a terminal. Urus runs it, not the worker.
import { spawn, type ChildProcess } from 'node:child_process'

export interface CheckRun { ok: boolean; output: string; timedOut: boolean }
export const CHECK_TIMEOUT_MS = 5 * 60_000
export const CHECK_OUTPUT_CAP = 6000 // chars kept: the end of the output, where failures say what broke

// shortcut: only the last summary is read, so `a && b` is judged on a alone; read every summary if chained checks matter.
// How many tests passed, read from the summary of vitest, jest or pytest. Null when the output has none: then nothing is judged.
export function passedCount(output: string): number | null {
  const text = output.replace(/\x1b\[[0-9;]*m/g, '')
  const last = (re: RegExp) => [...text.matchAll(re)].pop() // the summary is printed last: a test that logs its own "passed" line must not win
  const m = last(/^\s*Tests:?\s.*?(\d+) passed/gim) // vitest "Tests  1 failed | 481 passed (482)", jest "Tests: 1 failed, 5 passed, 6 total"
    ?? last(/^[=\s]*(?:\d+ \w+, )*(\d+) passed\b.* in [\d.]+s/gim) // pytest "== 5 passed in 0.12s =="
  return m ? Number(m[1]) : null
}

// The count of passed tests may never fall below the base of the room; it rises with it. A check that cannot be read is not judged.
export function judgeCount(run: CheckRun, base: number): { run: CheckRun; count: number | null } {
  const count = passedCount(run.output)
  if (!run.ok || count === null || count >= base) return { run, count }
  return { run: { ...run, ok: false, output: `${run.output}\n[Urus: ${count} tests passed, the room had ${base}. Tests may not disappear. Put back the ones you removed. If removing them is the job, the owner can change the check.]`.trim() }, count }
}

// Stops a process and everything it started.
export function killTree(p: ChildProcess): void {
  if (p.pid === undefined) return
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }).on('error', () => {})
  else { try { process.kill(-p.pid, 'SIGKILL') } catch { p.kill('SIGKILL') } } // the whole group, not just the sh wrapper
}

export function runCheck(command: string, cwd: string, o: { timeoutMs?: number; cap?: number; signal?: AbortSignal } = {}): Promise<CheckRun> {
  const cap = o.cap ?? CHECK_OUTPUT_CAP
  return new Promise((res) => {
    let out = ''
    let timedOut = false
    let settled = false
    const done = (r: CheckRun) => { if (settled) return; settled = true; clearTimeout(timer); o.signal?.removeEventListener('abort', kill); res(r) }
    const add = (b: Buffer) => { out = (out + b.toString('utf8')).slice(-cap * 2) }
    // CI=1 keeps watch modes and prompts away
    const p = spawn(command, { cwd, shell: true, windowsHide: true, detached: process.platform !== 'win32', env: { ...process.env, CI: '1', NO_COLOR: '1', FORCE_COLOR: '0' } })
    const kill = () => {
      killTree(p)
      // a child that escaped the kill can hold the pipes open for ever: do not wait for 'close'
      setTimeout(() => finish(), 3000).unref?.()
    }
    const timer = setTimeout(() => { timedOut = true; kill() }, o.timeoutMs ?? CHECK_TIMEOUT_MS)
    timer.unref?.()
    if (o.signal?.aborted) kill(); else o.signal?.addEventListener('abort', kill, { once: true })
    p.stdout?.on('data', add)
    p.stderr?.on('data', add)
    p.on('error', (e) => done({ ok: false, output: `Could not run the check: ${e.message}`, timedOut: false }))
    const finish = (code: number | null = null) => {
      const text = out.trim().slice(-cap)
      done({ ok: code === 0 && !timedOut && !o.signal?.aborted, output: timedOut ? `${text}\n[The check ran out of time and was stopped.]`.trim() : text, timedOut })
    }
    p.on('close', (code) => finish(code))
  })
}
