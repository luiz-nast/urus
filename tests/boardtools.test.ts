import { mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { BoardService } from '../src/main/board/service'
import { boardTools } from '../src/main/board/tools'
import { applyEvent, approve } from '../src/shared/board'
import { createTask } from '../src/shared/tasks'
import { checkMold, parseMold, writeMold } from '../src/shared/molds'
import { listMolds, saveMold } from '../src/main/molds'

const setup = () => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-bt-'))
  const svc = new BoardService(dir)
  return { dir, svc, t: boardTools(svc, { moldExists: (n) => n === 'builder' }) }
}
const text = (r: { content: { text: string }[] }) => r.content[0].text

describe('urus_board tool handlers', () => {
  test('card_create validates every field and lands in the Inbox as proposed', () => {
    const { svc, t } = setup()
    expect(t.card_create({ title: '', goal: 'x' }).isError).toBe(true)
    expect(t.card_create({ title: 'T', goal: 'g', acceptance: ['a', 5] }).isError).toBe(true)
    expect(t.card_create({ title: 'T', goal: 'g', agent: '../evil' }).isError).toBe(true)
    expect(t.card_create({ title: 'T', goal: 'g', model: 'gpt' }).isError).toBe(true)
    expect(t.card_create({ title: 'T', goal: 'g', dependsOn: ['C-9'] }).isError).toBe(true)
    expect(t.card_create('nope').isError).toBe(true)
    expect(svc.board.cards).toHaveLength(0)
    const r = t.card_create({ title: 'Make it', goal: 'g', acceptance: ['works'], agent: 'builder', model: 'sonnet' })
    expect(r.isError).toBeUndefined()
    expect(svc.board.cards[0]).toMatchObject({ id: 'C-1', status: 'inbox', proposed: true, agent: 'builder', createdBy: 'orchestrator' })
    expect(t.card_create({ title: 'Then', goal: 'g', dependsOn: ['C-1'] }).isError).toBeUndefined()
  })

  test('card_update takes a note and evidence only, never a status', () => {
    const { svc, t } = setup()
    t.card_create({ title: 'T', goal: 'g' })
    expect(t.card_update({ id: 'C-1' }).isError).toBe(true)
    expect(t.card_update({ id: 'C-9', note: 'x' }).isError).toBe(true)
    expect(t.card_update({ id: 'C-1', note: 'looks good', status: 'done' }).isError).toBeUndefined()
    expect(svc.board.cards[0]).toMatchObject({ status: 'inbox', notes: ['Brain: looks good'] })
    expect(t.card_update({ id: 'C-1', evidence: [{ command: '', output: '' }] }).isError).toBe(true)
  })

  test('card_request_review needs evidence and a Doing card', () => {
    const { svc, t } = setup()
    t.card_create({ title: 'T', goal: 'g' })
    const ev = [{ command: 'npm test', output: '2 passed' }]
    expect(t.card_request_review({ id: 'C-1', evidence: [] }).isError).toBe(true)
    expect(text(t.card_request_review({ id: 'C-1', evidence: ev }))).toMatch(/Only a card that is Doing/)
    svc.mutate((b) => { approve(b, ['C-1']); applyEvent(b, 'C-1', { t: 'start' }) })
    expect(t.card_request_review({ id: 'C-1', evidence: ev }).isError).toBeUndefined()
    expect(svc.board.cards[0].status).toBe('review')
    expect(svc.board.cards[0].evidence[0]).toMatchObject({ command: 'npm test', ok: true })
  })

  test('agent_propose checks the mold, refuses existing and duplicate names, caps proposals', () => {
    const { svc, t } = setup()
    const m = { name: 'reviewer', description: 'Reviews', model: 'haiku', tools: ['Read'], prompt: 'Review.' }
    expect(t.agent_propose({ ...m, name: 'Bad Name' }).isError).toBe(true)
    expect(t.agent_propose({ ...m, tools: ['Rm'] }).isError).toBe(true)
    expect(t.agent_propose({ ...m, name: 'builder' }).isError).toBe(true)
    expect(t.agent_propose(m).isError).toBeUndefined()
    expect(t.agent_propose(m).isError).toBe(true)
    expect(svc.board.molds.map((x) => x.name)).toEqual(['reviewer'])
  })

  test('board_list filters by status', () => {
    const { t } = setup()
    t.card_create({ title: 'T', goal: 'g' })
    expect(JSON.parse(text(t.board_list({ status: 'inbox' })))).toHaveLength(1)
    expect(JSON.parse(text(t.board_list({ status: 'done' })))).toHaveLength(0)
    expect(t.board_list({ status: 'x' }).isError).toBe(true)
  })

  test('a damaged board makes the tools return an error, not crash', () => {
    const { svc, t } = setup()
    svc.corrupt = 'broken'
    expect(text(t.card_create({ title: 'T', goal: 'g' }))).toMatch(/danificado/)
  })
})

describe('molds', () => {
  test('frontmatter round trip keeps unknown lines and quotes risky descriptions', () => {
    const src = '---\nname: reviewer\ndescription: "Use when: a diff needs review"\nmodel: haiku\ntools: Read, Grep\ncolor: blue\n---\nBe brief.\n'
    const m = parseMold(src, 'x')!
    expect(m).toMatchObject({ name: 'reviewer', description: 'Use when: a diff needs review', model: 'haiku', tools: ['Read', 'Grep'], extra: ['color: blue'], prompt: 'Be brief.' })
    const back = writeMold(m)
    expect(parseMold(back, 'x')).toEqual(m)
    expect(back).toContain('description: "Use when: a diff needs review"')
  })

  test('parses list tools, CRLF files, and files without frontmatter', () => {
    expect(parseMold('---\r\nname: a\r\ndescription: d\r\ntools:\r\n  - Read\r\n  - Edit\r\n---\r\nBody', 'a')!.tools).toEqual(['Read', 'Edit'])
    expect(parseMold('just text', 'a')).toBeNull()
    expect(parseMold('---\ndescription: d\n---\nB', 'fallback')!.name).toBe('fallback')
  })

  test('name validation blocks path tricks and bad values', () => {
    const base = { description: 'd', model: 'sonnet', tools: ['Read'], prompt: 'p' }
    for (const name of ['', 'A', '../x', 'a/b', 'a.b', '1a', 'a'.repeat(49), 'con ', undefined]) expect(checkMold({ ...base, name }).ok).toBe(false)
    expect(checkMold({ ...base, name: 'ux-reviewer' }).ok).toBe(true)
    expect(checkMold({ ...base, name: 'ok', model: 'gpt' }).ok).toBe(false)
    expect(checkMold({ ...base, name: 'ok', prompt: '' }).ok).toBe(false)
  })

  test('saveMold writes .claude/agents/<name>.md, refuses to replace on create, keeps extras on edit; listMolds merges user and project', () => {
    const dir = mkdtempSync(join(tmpdir(), 'urus-mold-'))
    const home = mkdtempSync(join(tmpdir(), 'urus-home-'))
    const input = { name: 'builder', description: 'Builds things', model: 'sonnet', tools: ['Read', 'Edit'], prompt: 'Build.' }
    expect(saveMold(dir, input, true)).toEqual({ ok: true, name: 'builder' })
    expect(readFileSync(join(dir, '.claude', 'agents', 'builder.md'), 'utf8')).toBe('---\nname: builder\ndescription: Builds things\nmodel: sonnet\ntools: Read, Edit\n---\nBuild.\n')
    expect(saveMold(dir, input, true)).toMatchObject({ ok: false })
    expect(saveMold(dir, { ...input, name: '../../evil' }, true)).toMatchObject({ ok: false })
    expect(existsSync(join(dir, 'evil.md'))).toBe(false)
    expect(saveMold(dir, { ...input, description: 'Builds more' }, false)).toMatchObject({ ok: true })
    saveMold(home, { ...input, name: 'user-one' }, true) // user molds live in <home>/.claude/agents
    saveMold(home, { ...input, name: 'builder', description: 'User version' }, true)
    const list = listMolds(dir, home, ['user-one'])
    expect(list.map((m) => [m.name, m.scope, m.on, m.description])).toEqual([['builder', 'project', true, 'Builds more'], ['user-one', 'user', false, 'Builds things']])
  })
})

test('the real SDK builds the urus_board server: five tools, agent_propose always asks', async () => {
  const sdk = await import('@anthropic-ai/claude-agent-sdk')
  const { z } = await import('zod')
  const { buildBoardServer } = await import('../src/main/board/mcp')
  const { svc, t } = setup()
  const s = buildBoardServer(sdk, z, t)
  expect(s).toMatchObject({ type: 'sdk', name: 'urus_board', tools: [{ name: 'agent_propose', permission_policy: 'always_ask' }] })
  expect(s.instance).toBeTruthy()
  expect(svc.board.cards).toHaveLength(0)
})

test('card_request_review refuses a card a worker is running right now', () => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-bt-'))
  const svc = new BoardService(dir)
  const t = boardTools(svc, { moldExists: () => false, isRunning: (id) => id === 'C-1' })
  t.card_create({ title: 'T', goal: 'g' })
  svc.mutate((b) => { approve(b, ['C-1']); applyEvent(b, 'C-1', { t: 'start' }) })
  const r = t.card_request_review({ id: 'C-1', evidence: [{ command: 'npm test', output: '42 passed' }] })
  expect(r.isError).toBe(true)
  expect(svc.board.cards[0].status).toBe('doing')
})

test('task_update takes at most 2 lenses, and only agents that exist', () => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-lens-'))
  const svc = new BoardService(dir)
  const task = svc.mutate((b) => createTask(b, { title: 'x', brief: 'b', mode: 'plan' }))
  const t = boardTools(svc, { moldExists: (n) => ['design', 'ux', 'luiz', 'reviewer'].includes(n), taskFor: () => task.id })
  expect(t.task_update({ lenses: ['design', 'ux', 'luiz'] }).isError).toBe(true)
  expect(t.task_update({ lenses: ['reviewer'] }).isError).toBe(true) // a mold named like a seat of the team
  expect(t.task_update({ lenses: ['design', 'nobody'] }).isError).toBe(true)
  expect(t.task_update({ lenses: 'design' }).isError).toBe(true)
  expect(svc.board.tasks[0].lenses).toEqual([])
  expect(t.task_update({ lenses: ['design', 'luiz'] }).isError).toBeUndefined()
  expect(svc.board.tasks[0].lenses).toEqual(['design', 'luiz'])
})

test('task_update retitles the room, short and validated', () => {
  const dir = mkdtempSync(join(tmpdir(), 'urus-title-'))
  const svc = new BoardService(dir)
  const task = svc.mutate((b) => createTask(b, { title: 'x', brief: 'b', mode: 'plan' }))
  const t = boardTools(svc, { moldExists: () => true, taskFor: () => task.id })
  expect(t.task_update({ title: 'x'.repeat(61) }).isError).toBe(true)
  expect(t.task_update({ title: '  ' }).isError).toBe(true)
  expect(svc.board.tasks[0].title).toBe('x')
  expect(t.task_update({ title: 'Busca por ingrediente' }).isError).toBeUndefined()
  expect(svc.board.tasks[0].title).toBe('Busca por ingrediente')
})

test('a slice depends only on slices of its own room: another room is not in its folder until merged (live run 2026-12-10)', () => {
  const svc = new BoardService(mkdtempSync(join(tmpdir(), 'urus-deps-')))
  const other = svc.mutate((b) => createTask(b, { title: 'jogo base', brief: 'b', mode: 'plan' }))
  const mine = svc.mutate((b) => createTask(b, { title: 'contra o computador', brief: 'b', mode: 'plan' }))
  boardTools(svc, { moldExists: () => true, taskFor: () => other.id }).card_create({ title: 'Base', goal: 'g' })
  const base = svc.board.cards.find((c) => c.taskId === other.id)!.id
  const t = boardTools(svc, { moldExists: () => true, taskFor: () => mine.id })
  const r = t.card_create({ title: 'IA', goal: 'g', dependsOn: [base] })
  expect(r.isError).toBe(true)
  expect(JSON.stringify(r)).toContain('another room')
  expect(t.card_create({ title: 'IA', goal: 'g' }).isError).toBeUndefined()
  const ia = svc.board.cards.find((c) => c.taskId === mine.id)!.id
  expect(t.card_create({ title: 'Tela', goal: 'g', dependsOn: [ia] }).isError).toBeUndefined()
})
