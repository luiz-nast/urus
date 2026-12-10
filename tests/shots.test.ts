import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { BoardService } from '../src/main/board/service'
import { boardTools } from '../src/main/board/tools'
import { findBrowser, shootPage, takeShots, touchesScreen } from '../src/main/board/shots'
import { applyEvent, emptyBoard, parseBoard, PREVIEW_URL } from '../src/shared/board'
import { approvePreview, createTask, setTaskFields } from '../src/shared/tasks'
import { buildRoom } from '../src/shared/room'
import { buildReview } from '../src/shared/pronto'
import { buildViews } from '../src/shared/sessions'

const HTML = '<!doctype html><title>x</title><body style="background:#264;color:#fff"><h1>Busca</h1>'
// a fixture "app": a node script that serves one page on the port it is given
const server = join(mkdtempSync(join(tmpdir(), 'urus-app-')), 'server.js')
writeFileSync(server, `require('http').createServer((q, s) => { s.setHeader('content-type', 'text/html'); s.end(${JSON.stringify(HTML)}) }).listen(Number(process.argv[2]))`)
const appCmd = (port: number) => `node "${server}" ${port}`
const freePort = () => new Promise<number>((res) => { const s = createServer(); s.listen(0, () => { const p = (s.address() as AddressInfo).port; s.close(() => res(p)) }) })

describe('the photos of a room', () => {
  test('only a page on this machine can be photographed; only screen files count as a screen', () => {
    expect(PREVIEW_URL.test('http://localhost:5173/')).toBe(true)
    expect(PREVIEW_URL.test('http://127.0.0.1:3000/a?b=1')).toBe(true)
    expect(PREVIEW_URL.test('https://evil.example/')).toBe(false)
    expect(PREVIEW_URL.test('http://localhost.evil.example/')).toBe(false)
    expect(touchesScreen(['src/a.ts', 'src/app.css'])).toBe(true)
    expect(touchesScreen(['src/a.ts', 'README.md'])).toBe(false)
    expect(touchesScreen(['src/foo_css', 'src/xvue'])).toBe(false)
  })

  test('a port that is already busy is never photographed', async () => {
    const port = await freePort()
    const busy = createServer((q, r) => r.end('owner app'))
    await new Promise<void>((res) => busy.listen(port, res))
    try {
      const file = join(mkdtempSync(join(tmpdir(), 'urus-busy-')), 'a.png')
      let shot = false
      expect(await shootPage({ command: appCmd(port), url: `http://localhost:${port}/`, cwd: tmpdir(), file, capture: async () => { shot = true } })).toBe(false)
      expect(shot).toBe(false)
    } finally { busy.close() }
  })

  test('the brain writes the preview but it waits for the owner; the same command stays approved', () => {
    const dir = mkdtempSync(join(tmpdir(), 'urus-pv-'))
    const svc = new BoardService(dir)
    const t = svc.mutate((b) => createTask(b, { title: 'x', brief: 'b', mode: 'plan' }))
    const tools = boardTools(svc, { moldExists: () => false, taskFor: () => t.id })
    expect(tools.task_update({ preview: { command: 'npm run dev', url: 'https://evil.example/' } }).isError).toBe(true)
    expect(tools.task_update({ preview: { command: '', url: 'http://localhost:5173' } }).isError).toBe(true)
    expect(tools.task_update({ preview: { command: 'npm run dev', url: 'http://localhost:5173' } }).isError).toBeUndefined()
    expect(svc.board.tasks[0].preview).toEqual({ command: 'npm run dev', url: 'http://localhost:5173', ok: false })
    svc.mutate((b) => { approvePreview(b, t.id, 'npm run dev') })
    expect(() => svc.mutate((b) => { approvePreview(b, t.id, 'rm -rf x') })).toThrow()
    svc.mutate((b) => { setTaskFields(b, t.id, { preview: { command: 'npm run dev', url: 'http://localhost:5173' } }) })
    expect(svc.board.tasks[0].preview?.ok).toBe(true)
    svc.mutate((b) => { setTaskFields(b, t.id, { preview: { command: 'rm -rf x', url: 'http://localhost:5173' } }) })
    expect(svc.board.tasks[0].preview?.ok).toBe(false)
  })

  test('the TV shows the last photo, a file name from a shared board cannot leave the folder, and the room asks for the yes', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Busca', brief: 'b', mode: 'quick', check: 'npm test' })
    t.preview = { command: 'npm run dev', url: 'http://localhost:5173', ok: false }
    const snap = () => { const v = buildViews(b, [], { worktreeReady: () => true }); return { tasks: b.tasks, cards: b.cards, views: v.views, needs: v.needs, reviewing: [] as string[] } }
    expect(buildRoom(snap(), t.id)).toMatchObject({ tv: null, previewAsk: 'npm run dev' })
    const c = b.cards.find((x) => x.taskId === t.id)!
    applyEvent(b, c.id, { t: 'shots', shots: { before: 'before.png', after: `${c.id}-after.png`, at: 1 } })
    t.preview.ok = true
    expect(buildRoom(snap(), t.id)).toMatchObject({ tv: { file: `${c.id}-after.png`, cap: 'Última foto, da fatia 1' }, previewAsk: '' })
    const raw = JSON.parse(JSON.stringify(b))
    raw.cards[0].shots = { before: '../x.png', after: '../../secret.png', at: 1 }
    const back = parseBoard(JSON.stringify(raw))
    expect(back.ok && back.board.cards[0].shots).toBeNull()
  })

  test('A9: no ask when the project already has a preview, "Tirando a foto…" while shooting, the TV reads the Vitrine after the merge', () => {
    const b = emptyBoard()
    const t = createTask(b, { title: 'Busca', brief: 'b', mode: 'quick', check: 'npm test' })
    t.preview = { command: 'npm run dev', url: 'http://localhost:5173', ok: false }
    const snap = (extra: { shooting?: string[]; hasPreview?: boolean } = {}) => { const v = buildViews(b, [], { worktreeReady: () => true }); return { tasks: b.tasks, cards: b.cards, views: v.views, needs: v.needs, reviewing: [] as string[], ...extra } }
    expect(buildRoom(snap(), t.id)).toMatchObject({ previewAsk: 'npm run dev', shooting: false })
    expect(buildRoom(snap({ hasPreview: true }), t.id)).toMatchObject({ previewAsk: '' })
    expect(buildReview(snap({ hasPreview: true }), t.id)).toMatchObject({ previewAsk: '', canShoot: true, shooting: false })
    expect(buildReview(snap(), t.id)).toMatchObject({ previewAsk: 'npm run dev', canShoot: false })
    expect(buildRoom(snap({ shooting: [t.id] }), t.id)!.shooting).toBe(true)
    expect(buildReview(snap({ shooting: ['T-99'] }), t.id)!.shooting).toBe(false)
    t.state = 'merged'
    t.showcase = { line: 'x', area: 'Geral', at: 5, lines: [], before: `${t.id}-before.png`, after: `${t.id}-after.png` }
    expect(buildRoom(snap(), t.id)!.tv).toEqual({ file: `${t.id}-after.png`, cap: 'Última foto, guardada na Vitrine', at: 5 })
  })

  test('a slice without a working app gives no photo and nothing hangs', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'urus-shot-'))
    const ok = await shootPage({ command: 'node -e "process.exit(1)"', url: 'http://localhost:9/', cwd: dir, file: join(dir, 'x.png'), startMs: 5000 })
    expect(ok).toBe(false)
    expect(await shootPage({ command: 'x', url: 'https://evil.example/', cwd: dir, file: join(dir, 'y.png') })).toBe(false)
  })

  test.skipIf(!findBrowser())('Urus starts the app, takes "antes" on the base and "depois" in the worktree, and keeps the photos out of git', async () => {
    const base = mkdtempSync(join(tmpdir(), 'urus-base-'))
    const wt = mkdtempSync(join(tmpdir(), 'urus-wt-'))
    const port = await freePort()
    const s = await takeShots({ preview: { command: appCmd(port), url: `http://localhost:${port}/` }, base, worktree: wt, card: 'C-1', startMs: 30_000 })
    expect(s).toMatchObject({ before: 'before.png', after: 'C-1-after.png' })
    for (const f of ['before.png', 'C-1-after.png']) expect(readFileSync(join(wt, '.urus', 'shots', f)).subarray(1, 4).toString()).toBe('PNG')
    expect(readFileSync(join(wt, '.urus', 'shots', '.gitignore'), 'utf8')).toBe('*\n')
    // the second slice of the room does not photograph the base again
    const again = await takeShots({ preview: { command: appCmd(port), url: `http://localhost:${port}/` }, base: join(base, 'gone'), worktree: wt, card: 'C-2', startMs: 30_000 })
    expect(again).toMatchObject({ before: 'before.png', after: 'C-2-after.png' })
    expect(existsSync(join(base, '.urus'))).toBe(false)
  }, 120_000)
})
