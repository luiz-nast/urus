// Which commands prove a step: read from the project's own files. Pure: the caller reads the files and passes their text.
export const CHECK_KINDS = ['test', 'typecheck', 'lint', 'build'] as const
export type CheckKind = (typeof CHECK_KINDS)[number]
export interface DetectedCheck { kind: CheckKind; command: string; from: string }

// file name -> contents; lock files may be empty, they only say which package manager the project uses
export const CHECK_FILES = ['package.json', 'pyproject.toml', 'pytest.ini', 'Cargo.toml', 'go.mod', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb'] as const

const NPM_SCRIPTS: Record<CheckKind, string[]> = { test: ['test'], typecheck: ['typecheck', 'type-check', 'tsc'], lint: ['lint'], build: ['build'] }
const NO_TEST = /no test specified/i

function node(files: Record<string, string>): DetectedCheck[] {
  let scripts: Record<string, unknown> = {}
  try { const j = JSON.parse(files['package.json']) as { scripts?: Record<string, unknown> }; if (j.scripts && typeof j.scripts === 'object') scripts = j.scripts } catch { return [] }
  const pm = 'pnpm-lock.yaml' in files ? 'pnpm' : 'yarn.lock' in files ? 'yarn' : 'bun.lock' in files || 'bun.lockb' in files ? 'bun' : 'npm'
  const out: DetectedCheck[] = []
  for (const kind of CHECK_KINDS) {
    const name = NPM_SCRIPTS[kind].find((n) => typeof scripts[n] === 'string' && !NO_TEST.test(scripts[n] as string))
    if (name) out.push({ kind, command: name === 'test' && pm !== 'bun' ? `${pm} test` : `${pm} run ${name}`, from: 'package.json' })
  }
  return out
}

export function detectChecks(files: Record<string, string>): DetectedCheck[] {
  const out: DetectedCheck[] = []
  if ('package.json' in files) out.push(...node(files))
  if ('pytest.ini' in files || /pytest/i.test(files['pyproject.toml'] ?? '')) out.push({ kind: 'test', command: 'pytest', from: 'pytest.ini' in files ? 'pytest.ini' : 'pyproject.toml' })
  if ('pyproject.toml' in files && /\[tool\.ruff/.test(files['pyproject.toml'])) out.push({ kind: 'lint', command: 'ruff check', from: 'pyproject.toml' })
  if ('Cargo.toml' in files) out.push({ kind: 'test', command: 'cargo test', from: 'Cargo.toml' }, { kind: 'typecheck', command: 'cargo check', from: 'Cargo.toml' }, { kind: 'lint', command: 'cargo clippy', from: 'Cargo.toml' }, { kind: 'build', command: 'cargo build', from: 'Cargo.toml' })
  if ('go.mod' in files) out.push({ kind: 'test', command: 'go test ./...', from: 'go.mod' }, { kind: 'lint', command: 'go vet ./...', from: 'go.mod' }, { kind: 'build', command: 'go build ./...', from: 'go.mod' })
  return out
}

// What a quick task or a step without its own check gets: the strongest proof the project offers.
export function defaultCheck(found: DetectedCheck[]): string {
  for (const k of ['test', 'typecheck', 'build', 'lint'] as const) { const f = found.find((d) => d.kind === k); if (f) return f.command }
  return ''
}
