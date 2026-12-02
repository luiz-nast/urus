import { spawn, type IPty } from 'node-pty'

const clamp = (n: unknown, d: number) => (Number.isFinite(n) ? Math.min(500, Math.max(2, Math.floor(n as number))) : d)

// One shell per window. Started on demand, in the workspace root.
export class Terminal {
  private pty: IPty | null = null
  private shell = ''

  constructor(private send: (channel: string, ...args: unknown[]) => void) {}

  start(cwd: string, cols: unknown, rows: unknown): { ok: true; shell: string } | { ok: false; message: string } {
    const size = { cols: clamp(cols, 80), rows: clamp(rows, 24) }
    if (this.pty) { this.pty.resize(size.cols, size.rows); return { ok: true, shell: this.shell } }
    const env = { ...process.env } as Record<string, string>
    const attempts: [string, string[], string][] = [['powershell.exe', ['-NoLogo'], 'PowerShell'], ['cmd.exe', [], 'cmd']]
    let last = ''
    for (const [file, args, name] of attempts) {
      try {
        const p = spawn(file, args, { name: 'xterm-256color', cwd, env, useConpty: true, ...size })
        p.onData((d) => this.send('term-data', d))
        p.onExit(({ exitCode }) => {
          if (this.pty === p) this.pty = null
          this.send('term-exit', exitCode)
        })
        this.pty = p
        this.shell = name
        return { ok: true, shell: name }
      } catch (e) {
        last = e instanceof Error ? e.message : String(e)
      }
    }
    return { ok: false, message: last }
  }

  write(data: unknown): void { if (typeof data === 'string') this.pty?.write(data) }

  resize(cols: unknown, rows: unknown): void {
    try { this.pty?.resize(clamp(cols, 80), clamp(rows, 24)) } catch { /* pty already gone */ }
  }

  kill(): void {
    const p = this.pty
    this.pty = null
    try { p?.kill() } catch { /* already exited */ }
  }
}
