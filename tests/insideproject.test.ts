import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import type { PermissionResult } from '@anthropic-ai/claude-agent-sdk'
import { insideProject } from '../src/main/board/runner'
import { BoardService } from '../src/main/board/service'
import { ProjectRunner } from '../src/main/board/runner'
import { addCard, approve } from '../src/shared/board'

const cwd = 'C:\\proj'

test('~ is the home folder, never a folder inside the project', () => {
  for (const input of [
    { file_path: '~/.claude/.credentials.json' },
    { file_path: '~\\.claude\\settings.json' },
    { file_path: '~' },
    { path: '~' },
    { path: '~/' },
    { pattern: '~/**' },
    { pattern: '~\\**' },
    { glob: '~/*.json', path: 'src' },
    { file_path: ' ~/.claude/.credentials.json' },
    { file_path: '\t~' },
    { file_path: ' C:\\Users\\x\\a' },
    { file_path: ' /c/Users/x' },
    { path: 'src ' },
    { pattern: ' ~/**' },
  ]) expect(insideProject(cwd, input), JSON.stringify(input)).toBe(false)
})

test('normal paths inside the project still pass', () => {
  for (const input of [
    { file_path: 'src/a.ts' },
    { file_path: join(cwd, 'src', 'a.ts') },
    { path: 'src', pattern: '**/*.ts' },
    { pattern: 'x' },
    { file_path: 'src/~backup.ts' },
    { file_path: '.\\~tmp\\a.ts' },
  ]) expect(insideProject(cwd, input), JSON.stringify(input)).toBe(true)
})

test('a check changed or removed while the worker runs no longer runs without asking', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-ip-'))
  const svc = new BoardService(dir)
  const asks: string[] = []
  const seen: string[] = []
  const sig = { signal: new AbortController().signal } as never
  const run = new ProjectRunner({
    slug: 's', dir, svc, base: () => ({}), budget: () => 2, moldNames: () => ['builder'], diffStat: async () => '',
    session: { get: () => undefined, set: () => {} },
    ask: (_id, tool) => { asks.push(tool); return Promise.resolve({ behavior: 'deny', message: 'no' } as PermissionResult) },
    canStart: () => true, retryMs: 5,
    query: ({ options }) => {
      const canUse = options.canUseTool as unknown as (t: string, i: Record<string, unknown>, c: never) => Promise<PermissionResult>
      const it = (async function* () {
        seen.push((await canUse('Bash', { command: 'npm test' }, sig)).behavior)
        svc.mutate((b) => { b.cards[0].check = null })
        seen.push((await canUse('Bash', { command: 'npm test' }, sig)).behavior)
        yield { type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0, result: 'ok' } as never
      })()
      return { [Symbol.asyncIterator]: () => it, interrupt: async () => {}, close: () => {}, setPermissionMode: async () => {}, setModel: async () => {} } as never
    },
  })
  svc.mutate((b) => { const c = addCard(b, { title: 't', goal: 't', check: 'npm test' }, 'orchestrator'); approve(b, [c.id]) })
  run.kick()
  for (let i = 0; i < 400 && run.busy; i++) await new Promise((r) => setTimeout(r, 5))
  expect(seen).toEqual(['allow', 'deny'])
  expect(asks).toEqual(['Bash'])
})
