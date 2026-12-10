import { describe, expect, test } from 'vitest'
import { addCard, emptyBoard, parseBoard, type Board } from '../src/shared/board'
import { applyTriage, parseTriage, routeLine, timesLine, toConversation, triageOf, triagePrompt } from '../src/shared/triagem'
import { agoraOf, seatsOf } from '../src/shared/andar'
import { createTask, shortTitle, stepsOf } from '../src/shared/tasks'

const ja = '{"rota":"ja","titulo":"Trocar o texto","motivo":"é só trocar um texto.","pronto":"pronto quando o botão diz Salvar"}'

describe('the triage answer', () => {
  test('a good answer is read, with fences and talk around it; extra fields are ignored', () => {
    expect(parseTriage('Claro!\n```json\n' + ja.replace('}', ',"arquivos":["a.ts"],"x":1}') + '\n```')).toEqual({ route: 'ja', title: 'Trocar o texto', reason: 'é só trocar um texto', ready: 'pronto quando o botão diz Salvar' })
    expect(parseTriage('{"rota":"conversar","titulo":"Login","motivo":"tem uma escolha sua"}')).toMatchObject({ route: 'conversar', ready: '' })
  })
  test('junk is null: no object, bad JSON, an unknown rota', () => {
    for (const raw of ['', 'sem json', '{"rota":', '{"rota":"talvez"}', '{"rota":1}', '{}']) expect(parseTriage(raw)).toBeNull()
  })
  test('a failed, late or cancelled triage (null) and junk both say conversar, with the short title of the text', () => {
    const text = 'Quero um login com convite. E depois ver o resto'
    expect(triageOf(null, text)).toMatchObject({ route: 'conversar', title: shortTitle(text), ready: '' })
    expect(triageOf('lixo', text)).toMatchObject({ route: 'conversar', title: shortTitle(text) })
  })
  test('"faço já" with no concrete "pronto" becomes conversar; with it, it stays', () => {
    expect(triageOf('{"rota":"ja","titulo":"T","motivo":"pequeno","pronto":"  "}', 'x')).toMatchObject({ route: 'conversar', title: 'T' })
    expect(triageOf(ja, 'x')).toMatchObject({ route: 'ja', ready: 'pronto quando o botão diz Salvar' })
  })
  test('the title is cut to 60 characters and falls back to the short title when empty', () => {
    const long = JSON.stringify({ rota: 'conversar', titulo: 'a'.repeat(100), motivo: 'm' })
    expect(parseTriage(long)!.title.length).toBeLessThanOrEqual(60)
    expect(triageOf('{"rota":"conversar","titulo":"","motivo":"m"}', 'Arruma o rodapé do site')).toMatchObject({ title: 'Arruma o rodapé do site' })
  })
  test('the prompt carries the request and asks for nothing the model could run', () => {
    expect(triagePrompt('troca o texto')).toContain('troca o texto')
    expect(routeLine({ route: 'ja', reason: 'é só trocar um texto' })).toBe('Faço já: é só trocar um texto.')
    expect(routeLine({ route: 'conversar', reason: 'tem uma escolha sua (quem pode entrar)' })).toBe('Vamos conversar: tem uma escolha sua (quem pode entrar).')
  })
  test('the times line', () => {
    expect(timesLine({ total: 7200, triage: 2100, copy: 1400 })).toBe('Do Enter ao dev: 7,2 s (triagem 2,1 s, cópia 1,4 s).')
    expect(timesLine({ total: 3000, triage: 0, copy: null })).toBe('Do Enter ao dev: 3,0 s (triagem 0,0 s).')
  })
})

const counter = (b: Board) => createTask(b, { title: 'Ideia', brief: 'troca o texto', mode: 'interview' })

describe('the route applied to the room that was made before the answer', () => {
  test('ja turns the chat into a quick room with one ready slice and its check', () => {
    const b = emptyBoard()
    const t = counter(b)
    expect(t).toMatchObject({ mode: 'interview', state: 'shaping', deep: true })
    applyTriage(b, t.id, triageOf(ja, 'x'), { check: 'npm test' }, 5)
    expect(t).toMatchObject({ mode: 'quick', state: 'open', deep: false, title: 'Trocar o texto', triage: { route: 'ja', reason: 'é só trocar um texto', ready: 'pronto quando o botão diz Salvar' } })
    expect(stepsOf(b, t)).toMatchObject([{ status: 'ready', check: { command: 'npm test' }, goal: 'troca o texto', acceptance: ['O botão diz Salvar'] }])
  })
  test('conversar keeps the chat and only names the room', () => {
    const b = emptyBoard()
    const t = counter(b)
    applyTriage(b, t.id, { route: 'conversar', title: 'Login', reason: 'é grande', ready: '' })
    expect(t).toMatchObject({ mode: 'interview', state: 'shaping', title: 'Login', triage: { route: 'conversar' } })
    expect(stepsOf(b, t)).toEqual([])
  })
  test('a room that already went another way is refused, and the triage survives a save', () => {
    const b = emptyBoard()
    const t = counter(b)
    applyTriage(b, t.id, triageOf(ja, 'x'))
    expect(() => applyTriage(b, t.id, triageOf(ja, 'x'))).toThrow('outro caminho')
    const r = parseBoard(JSON.stringify(b))
    if (!r.ok) throw new Error(r.message)
    expect(r.board.tasks[0].triage).toMatchObject({ route: 'ja' })
    expect(parseBoard(JSON.stringify({ v: 2, cards: [], tasks: [{ id: 'T-1', title: 't', triage: { route: 'x' } }] }))).toMatchObject({ ok: true })
  })
})

describe('"Na verdade, vamos conversar"', () => {
  const room = () => {
    const b = emptyBoard()
    const t = counter(b)
    applyTriage(b, t.id, triageOf(ja, 'x'), { check: 'npm test' })
    t.branch = `urus/${t.id}`
    t.worktree = `C:/w/${t.id}`
    const done = addCard(b, { title: 'Feita', goal: 'g', taskId: t.id }, 'human'); done.status = 'done'
    const rev = addCard(b, { title: 'Pronta', goal: 'g', taskId: t.id }, 'human'); rev.status = 'review'
    const doing = stepsOf(b, t)[0]; doing.status = 'doing'; doing.now = 'Dev: escrevendo'; doing.started = 9
    return { b, t, doing, done, rev }
  }
  test('the unfinished slice is dropped, the room becomes a deep chat, worktree and branch stay', () => {
    const { b, t, doing, done, rev } = room()
    const r = toConversation(b, t.id, 'diff --git a/a.ts b/a.ts\n+novo', 50)
    expect(r.sent).toEqual([doing.id])
    expect(b.cards.some((c) => c.id === doing.id)).toBe(false) // the chef's plan replaces it: kept, approving would build the request twice
    expect([done.status, rev.status]).toEqual(['done', 'review'])
    expect(t).toMatchObject({ mode: 'interview', state: 'shaping', deep: true, ask: null, branch: `urus/${t.id}`, worktree: `C:/w/${t.id}`, triage: { route: 'conversar' } })
  })
  test('the chef reads the request, the partial diff and the "pronto" line', () => {
    const { b, t } = room()
    const { opening } = toConversation(b, t.id, 'diff --git a/a.ts b/a.ts\n+novo')
    expect(opening).toContain('troca o texto')
    expect(opening).toContain('task_ask')
    expect(opening).toContain('+novo')
    expect(opening).toContain('pronto quando o botão diz Salvar')
  })
  test('with no change yet the chef is told so; only an open quick room converts', () => {
    const { b, t } = room()
    expect(toConversation(b, t.id, '').opening).toContain('had not changed any file')
    expect(() => toConversation(b, t.id, '')).toThrow('Faço já')
  })
})

describe('the Agora line of a room made at the balcão', () => {
  const view = (o: object) => ({ needs: [], stage: 'shaping', steps: [], running: false, now: '', ...o }) as never
  test('before the triage answers the chef is reading', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Trocar o texto', brief: 'x', mode: 'interview' })
    expect(agoraOf(t, view({}))).toBe('O chef está lendo o pedido…')
    expect(seatsOf(t, view({}), [], false)[0].line).toBe('lendo o pedido')
  })
  test('after it, the route and the reason come first', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Quem entra', brief: 'x', mode: 'interview' })
    applyTriage(b, t.id, { route: 'conversar', title: 'Quem entra', reason: 'tem uma escolha sua (quem pode entrar)', ready: '' })
    expect(agoraOf(t, view({}))).toBe('Vamos conversar: tem uma escolha sua (quem pode entrar). O chef lê o código e monta o plano.')
  })
  test('a Faço já room that waits shows the queue line', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Texto', brief: 'x', mode: 'interview' })
    applyTriage(b, t.id, { route: 'ja', title: 'Texto', reason: 'é só trocar um texto', ready: 'pronto quando o botão diz Salvar' })
    expect(agoraOf(t, view({ stage: 'ready', steps: [{ status: 'ready', now: 'Na fila: começa quando Login terminar.' }] }))).toBe('Faço já: é só trocar um texto. Na fila: começa quando Login terminar.')
  })
})

describe('shortTitle', () => {
  test('stops at the first strong punctuation', () => {
    expect(shortTitle('Busca por ingrediente: uma caixa de texto no topo da página filtra a lista e…')).toBe('Busca por ingrediente')
    expect(shortTitle('Troca o botão. Depois ajusta a cor')).toBe('Troca o botão')
    expect(shortTitle('Modo escuro - igual ao do Windows')).toBe('Modo escuro')
  })
  test('without punctuation it keeps about 6 whole words and marks the cut', () => {
    expect(shortTitle('adicionar um filtro de tempo de preparo nas receitas')).toBe('adicionar um filtro de tempo de…')
    expect(shortTitle('Modo escuro')).toBe('Modo escuro')
  })
  test('never cuts a word, keeps dots inside words, uses the first line', () => {
    expect(shortTitle('Atualizar para v2.0 hoje')).toBe('Atualizar para v2.0 hoje')
    expect(shortTitle('\n  Primeira linha\nsegunda')).toBe('Primeira linha')
    expect(shortTitle('a'.repeat(100)).length).toBeLessThanOrEqual(60)
    expect(shortTitle('')).toBe('')
  })
})
