import { expect, test } from 'vitest'
import { AskRegistry } from '../src/main/claude/asks'

const mk = (r: AskRegistry, slug = 'p', sessionId = 's1', tool = 'Bash') => r.add({ slug, sessionId, tool, title: 't', detail: 'echo hi', input: { command: 'echo hi' } })

test('allow once resolves allow without saving a rule', async () => {
  const r = new AskRegistry()
  const a = mk(r)
  expect(r.count('p')).toBe(1)
  expect(r.answer('p', a.id, 'allow')).toBe(true)
  expect(await a.result).toEqual({ behavior: 'allow', updatedInput: { command: 'echo hi' } })
  expect(r.count('p')).toBe(0)
})

test('always passes the SDK suggestions as updatedPermissions; without suggestions it saves the tool rule locally', async () => {
  const r = new AskRegistry()
  const sug = [{ type: 'addRules' as const, rules: [{ toolName: 'Bash', ruleContent: 'echo:*' }], behavior: 'allow' as const, destination: 'localSettings' as const }]
  const a = r.add({ slug: 'p', sessionId: 's', tool: 'Bash', title: '', detail: '', input: {}, suggestions: sug })
  r.answer('p', a.id, 'always')
  expect(await a.result).toMatchObject({ behavior: 'allow', updatedPermissions: sug })
  const b = mk(r)
  r.answer('p', b.id, 'always')
  expect(await b.result).toMatchObject({ updatedPermissions: [{ type: 'addRules', behavior: 'allow', destination: 'localSettings', rules: [{ toolName: 'Bash' }] }] })
})

test('deny carries the owner message, or a default', async () => {
  const r = new AskRegistry()
  const a = mk(r); r.answer('p', a.id, 'deny', ' not now ')
  expect(await a.result).toEqual({ behavior: 'deny', message: 'not now' })
  const b = mk(r); r.answer('p', b.id, 'deny')
  expect(await b.result).toMatchObject({ behavior: 'deny', message: 'The owner denied this request.' })
})

test('an answer from another project is refused; a second answer too', () => {
  const r = new AskRegistry()
  const a = mk(r, 'p')
  expect(r.answer('other', a.id, 'allow')).toBe(false)
  expect(r.answer('p', a.id, 'allow')).toBe(true)
  expect(r.answer('p', a.id, 'allow')).toBe(false)
})

test('closing the window denies every ask of the project with a message, and emits change', async () => {
  const r = new AskRegistry()
  const seen: string[] = []
  r.on('change', (s: string) => seen.push(s))
  const a = mk(r, 'p')
  mk(r, 'q')
  r.denyWhere((x) => x.slug === 'p', 'window closed')
  expect(await a.result).toEqual({ behavior: 'deny', message: 'window closed' })
  expect(r.list('q')).toHaveLength(1)
  expect(seen).toEqual(['p', 'q', 'p'])
})
