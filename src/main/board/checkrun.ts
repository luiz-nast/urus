// Runs a step's check command the way the owner would in a terminal. Urus runs it, not the worker.
import { spawn } from 'node:child_process'

export interface CheckRun { ok: boolean; output: string; timedOut: boolean }
export const CHECK_TIMEOUT_MS = 5 * 60_000
export const CHECK_OUTPUT_CAP = 6000 // chars kept: the end of the output, where failures say what broke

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
      if (p.pid !== undefined) {
        if (process.platform === 'win32') spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }).on('error', () => {})
        else { try { process.kill(-p.pid, 'SIGKILL') } catch { p.kill('SIGKILL') } } // the whole group, not just the sh wrapper
      }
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
