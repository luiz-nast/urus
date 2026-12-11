import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, Notification, safeStorage, shell, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { execFile } from 'node:child_process'
import { join, win32 } from 'node:path'
import { launchCwd, pathsFromArgv } from './launch'
import { existsSync, statSync } from 'node:fs'
import { readPreview, readTextFile, writeTextFile } from './fileio'
import { listDir, listFiles } from './files'
import { Terminal } from './pty'
import type { WriteRequest } from '../shared/api'
import { ConnectionStore } from './db/store'
import { DuckSession, type Attachable } from './db/duck'
import type { ConnectionInput } from '../shared/db'
import { ProjectStore, projectDir, type CreateDeps } from './projects/store'
import { searchContent } from './projects/search'
import { WindowRegistry } from './windows'
import { validSlug, type CreateInput, type LayoutOp } from '../shared/projects'
import { ClaudeSettings } from './claude/settings'
import { SessionManager } from './claude/manager'
import { settingSourcesFor } from './claude/trust'
import { readAsking, readAutonomy, readBudget, readCardBudget, readMoldsOff, readParallel, readPreviewCommand, readReviewer, SessionMetaStore, writeAutonomy, writeBudget, writeCardBudget, writeMoldsOff, writeAsking, writeParallel, writeReviewer } from './claude/meta'
import { BoardService, boardFile } from './board/service'
import { NO_COMMIT, ProjectRunner } from './board/runner'
import { RepoGit } from './board/git'
import { TaskLifecycle } from './board/lifecycle'
import { BoardHelpers } from './board/helpers'
import { autoApprove } from './board/autoapprove'
import { Polisher } from './board/polish'
import { runCheck } from './board/checkrun'
import { SHOT_DIR, takeShots, touchesScreen } from './board/shots'
import { BOARD_ALLOWED, buildBoardServer } from './board/mcp'
import { BRAIN_PROMPT, boardTools } from './board/tools'
import { listMolds, saveMold } from './molds'
import { readCheckFiles } from './board/checks'
import { detectChecks, defaultCheck } from '../shared/checks'
import { ACCEPT_GRACE_MS, answerAsk, approvePlan, approvePreview, askMore, createTask, findTask, freshNeeds, needKey, needNotice, parkTask, polishing, redoTask, setCheck, shortTitle, setSession, startNow, taskOfSession } from '../shared/tasks'
import { brainOpening, findingLines, midnight } from '../shared/sessions'
import { ASKING, applyTriage, timesLine, toConversation, triageOf, type Asking } from '../shared/triagem'
import { buildSnap } from './board/snap'
import { readPlanUsage } from './claude/usage'
import { demoOn, readDemo } from './board/demo'
import { askingPlan, autonomyFor, SPEND } from '../shared/chef'
import { AUTONOMY, REVIEW_POLICIES, type Autonomy, type ReviewPolicy } from '../shared/review'
import { SHOWCASE_DIR } from '../shared/vitrine'
import { approve, find as findCard, POLISH_CARDS, SHOT_FILE, nextCard, buildStrip, discardPlan, needsCount, parseBoard, retry, sendBack, TASK_MODES, type TaskMode, type AskDto, type Board, type BoardAct, type BoardSnap } from '../shared/board'
import { MAX_PARALLEL } from '../shared/worktree'
import { validMoldName } from '../shared/molds'
import { readFileSync } from 'node:fs'
import { MODELS, EFFORTS, type AskDecision, type ClaudeSettingsInput } from '../shared/claude'
import { McpSettings, validPort } from './mcp/settings'
import { McpController } from './mcp/server'
import type { ProjectRow, Target } from './mcp/tools'
import type { McpSettingsDto, McpStatusDto } from '../shared/api'

const FONT_KEYS: Record<string, 'in' | 'out' | 'reset'> = { '+': 'in', '=': 'in', '-': 'out', _: 'out', '0': 'reset' }
const OFFSCREEN = process.env.URUS_OFFSCREEN === '1' // screenshot and live test runs: the owner keeps using the computer
const rawCwd = process.env.INIT_CWD ?? process.cwd()
const paths = pathsFromArgv(process.argv, app.isPackaged, rawCwd)
const cwd = launchCwd(app.isPackaged, paths.length > 0, rawCwd, app.getPath('home'))
// URUS_PROJECTS_ROOT is for tests and manual checks only: it points the projects root away from ~/urus-projects.
const projectsRoot = process.env.URUS_PROJECTS_ROOT && win32.isAbsolute(process.env.URUS_PROJECTS_ROOT)
  ? process.env.URUS_PROJECTS_ROOT
  : join(app.getPath('home'), 'urus-projects')

// Everything a window owns: its workspace root, its shell, its close flow. Keyed by webContents.id.
interface WinState {
  win: BrowserWindow
  project: { slug: string; name: string } | null
  workspace: string
  term: Terminal
  closeAllowed: boolean
  title: string
  answerTimer: NodeJS.Timeout | null
  search: { cancelled: boolean } | null
}

if (!app.requestSingleInstanceLock({ paths })) {
  app.quit()
} else {
  const states = new Map<number, WinState>()
  if (OFFSCREEN) Notification.prototype.show = () => {} // test runs make no desktop toasts
  const registry = new WindowRegistry<BrowserWindow>()
  const projects = new ProjectStore(projectsRoot)
  const stateOf = (e: IpcMainEvent | IpcMainInvokeEvent) => states.get(e.sender.id)
  const focusWin = (w: BrowserWindow) => {
    if (OFFSCREEN) return // a test run never takes the owner's focus
    if (w.isMinimized()) w.restore()
    w.focus()
  }

  // The home window, or a fresh one when it was closed.
  const openHome = (): BrowserWindow => {
    const home = registry.home && !registry.home.isDestroyed() ? registry.home : createWindow(null, [])
    focusWin(home)
    return home
  }

  app.on('second-instance', (_e, _argv, _wd, data) => {
    const p = (data as { paths?: string[] } | undefined)?.paths ?? []
    // files from another launch always go to the home window
    const home = registry.home && !registry.home.isDestroyed() ? registry.home : createWindow(null, p)
    if (home === registry.home && p.length > 0) home.webContents.send('open-paths', p)
    focusWin(home)
  })

  ipcMain.handle('readFile', (_e, path: string) => readTextFile(path))
  ipcMain.handle('readPreview', (_e, path: unknown, maxBytes: unknown) => readPreview(path, maxBytes))
  ipcMain.handle('writeFile', (_e, req: WriteRequest) => writeTextFile(req))
  ipcMain.handle('resolvePath', (e, input: string, baseDir: string | null) => win32.resolve(baseDir ?? stateOf(e)?.workspace ?? cwd, input))
  ipcMain.handle('listDir', (_e, path: unknown) => listDir(path))
  ipcMain.handle('listFiles', (_e, root: unknown) => listFiles(root))
  // databases: passwords are decrypted here and never cross IPC
  let dbStore: ConnectionStore | null = null
  const store = () => (dbStore ??= new ConnectionStore(app.getPath('userData'), {
    encrypt: (s) => {
      if (!safeStorage.isEncryptionAvailable()) throw new Error('Password encryption is not available on this system')
      return safeStorage.encryptString(s)
    },
    decrypt: (b) => safeStorage.decryptString(b),
  }))
  const msg = (e: unknown) => (e instanceof Error ? e.message : String(e))
  ipcMain.handle('dbList', () => store().list())
  ipcMain.handle('dbSave', (_e, input: ConnectionInput) => {
    try { return { kind: 'ok', connection: store().save(input) } } catch (e) { return { kind: 'error', message: msg(e) } }
  })
  // one DuckDB session for the app; its status line goes to every window (it is transient)
  const duck = new DuckSession((m) => { for (const s of states.values()) if (!s.win.isDestroyed()) s.win.webContents.send('db-status', m) })
  const attachable = (id: unknown): Attachable | null => { const t = typeof id === 'string' ? store().target(id) : null; return t ? (t as Attachable) : null }
  ipcMain.handle('dbDelete', async (_e, id: unknown) => { if (typeof id === 'string') { store().remove(id); await duck.detach(id) } })
  ipcMain.handle('dbTest', async (_e, input: unknown) => {
    try {
      if (!input || typeof input !== 'object') throw new Error('Invalid connection')
      return await duck.test(store().targetFor(input as ConnectionInput))
    } catch (e) { return { kind: 'error', message: msg(e) } }
  })
  ipcMain.handle('dbSchema', async (_e, id: unknown) => {
    try { const t = attachable(id); return t ? await duck.schema(t) : { kind: 'error', message: 'Connection not found' } } catch (e) { return { kind: 'error', message: msg(e) } }
  })
  // id null: no connection picked, the session still queries files by path
  ipcMain.handle('dbQuery', async (_e, id: unknown, sql: unknown) => {
    try {
      if (typeof sql !== 'string') throw new Error('Invalid query')
      if (id === null) return await duck.query(null, sql)
      const t = attachable(id)
      return t ? await duck.query(t, sql) : { kind: 'error', message: 'Connection not found' }
    } catch (e) { return { kind: 'error', message: msg(e) } }
  })
  ipcMain.handle('getWorkspace', (e) => stateOf(e)?.workspace ?? cwd)
  ipcMain.handle('pickFolder', async (e) => {
    const s = stateOf(e)
    if (!s || s.project) return null // a project window stays in its project folder
    const r = await dialog.showOpenDialog(s.win, { properties: ['openDirectory'], defaultPath: s.workspace })
    if (r.canceled || r.filePaths.length === 0) return null
    s.workspace = r.filePaths[0]
    return s.workspace
  })
  ipcMain.handle('pickDirectory', async (e) => {
    const s = stateOf(e)
    if (!s) return null
    const r = await dialog.showOpenDialog(s.win, { properties: ['openDirectory'] })
    return r.canceled || r.filePaths.length === 0 ? null : r.filePaths[0]
  })
  ipcMain.handle('termStart', (e, cols: unknown, rows: unknown) => {
    const s = stateOf(e)
    return s ? s.term.start(s.workspace, cols, rows) : { ok: false, message: 'No window' }
  })
  ipcMain.on('termWrite', (e, data: unknown) => stateOf(e)?.term.write(data))
  ipcMain.on('termResize', (e, cols: unknown, rows: unknown) => stateOf(e)?.term.resize(cols, rows))
  app.on('before-quit', () => { for (const s of states.values()) s.term.kill(); claude.closeAll() })
  ipcMain.handle('readClipboard', () => clipboard.readText())
  ipcMain.handle('writeClipboard', (_e, text: unknown) => { if (typeof text === 'string') clipboard.writeText(text) })
  ipcMain.handle('showOpenDialog', async (e) => {
    const s = stateOf(e)
    const r = await dialog.showOpenDialog(s!.win, { properties: ['openFile'], defaultPath: s?.workspace })
    return r.canceled || r.filePaths.length === 0 ? null : r.filePaths[0]
  })

  // ---- projects: every slug is validated here and resolved only under the projects root ----
  const gitDeps = (parent: BrowserWindow | undefined): CreateDeps => ({
    git: (args, cwd2) => new Promise((resolve, reject) => {
      execFile('git', args, { cwd: cwd2, windowsHide: true, timeout: 10 * 60_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }, (err, _out, stderr) => {
        if (err) reject(Object.assign(err, { stderr })); else resolve()
      })
    }),
    confirmMove: async (source, dest) => {
      const opts = {
        type: 'question' as const,
        buttons: ['Move folder', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        message: 'Move this folder into your projects?',
        detail: `From:\n${source}\n\nTo:\n${dest}\n\nThe folder is moved, not copied. Programs that use the old path will no longer find it.`,
      }
      return (parent ? await dialog.showMessageBox(parent, opts) : await dialog.showMessageBox(opts)).response === 0
    },
  })
  ipcMain.handle('projectsState', () => projects.state())
  ipcMain.handle('projectsStrip', () => homeStrip())
  ipcMain.handle('layoutApply', (_e, op: unknown) => {
    if (!op || typeof op !== 'object' || typeof (op as LayoutOp).op !== 'string') return { kind: 'error', message: 'Invalid request' }
    try { return projects.apply(op as LayoutOp) } catch (e) { return { kind: 'error', message: msg(e) } }
  })
  ipcMain.handle('layoutRestore', (_e, layout: unknown) => projects.restore(layout))
  ipcMain.handle('projectCreate', async (e, input: unknown) => {
    if (!input || typeof input !== 'object') return { kind: 'error', message: 'Invalid request' }
    try {
      const r = await projects.create(input as CreateInput, gitDeps(stateOf(e)?.win))
      if (r.kind === 'ok') dropProject(r.slug) // a fresh folder never inherits a cached board or runner
      return r
    } catch (err) { return { kind: 'error', message: msg(err) } }
  })
  ipcMain.handle('projectDelete', async (_e, slug: unknown) => {
    if (!validSlug(slug)) return { kind: 'error', message: 'Invalid project name' }
    if (registry.projectSlugs().includes(slug)) return { kind: 'error', message: 'Close the window of this project first, then delete it.' }
    // an idle Claude process or the runner of this project keeps its folder open, and Windows then refuses to move it
    claude.closeProject(slug)
    dropProject(slug)
    return projects.deleteProject(slug, async (p) => {
      for (let i = 0; ; i++) {
        try { return await shell.trashItem(p) } catch (e) { if (i === 5) throw e; await new Promise((r) => setTimeout(r, 500)) } // the process needs a moment to let go
      }
    })
  })
  ipcMain.handle('projectOpen', (_e, slug: unknown) => {
    if (!validSlug(slug)) return false
    const info = projects.state().projects.find((p) => p.slug === slug)
    if (!info || !existsSync(projectDir(projectsRoot, slug))) return false
    projects.touchOpened(slug)
    registry.openProject(slug, () => createWindow({ slug, name: info.name }, []), focusWin)
    return true
  })
  ipcMain.handle('homeOpen', (_e, newProject: unknown) => {
    const h = openHome()
    if (newProject !== true) return
    const send = () => h.webContents.send('new-project') // a home window made just now hears it once its page has loaded
    if (h.webContents.isLoading()) h.webContents.once('did-finish-load', send); else send()
  })
  ipcMain.handle('getProject', (e) => {
    const s = stateOf(e)
    return s?.project ? { ...s.project, root: s.workspace } : null
  })
  ipcMain.handle('projectSearch', async (e, slug: unknown, query: unknown) => {
    const s = stateOf(e)
    if (!s?.project || !validSlug(slug) || s.project.slug !== slug) return { kind: 'error', message: 'Search is only available inside a project window' }
    if (s.search) s.search.cancelled = true // a newer query replaces the running one
    const tok = { cancelled: false }
    s.search = tok
    const r = await searchContent(projectDir(projectsRoot, slug), query, { cancelled: () => tok.cancelled })
    if (s.search === tok) s.search = null
    return r
  })

  // ---- Claude sessions: the SDK runs here in main; the renderer only sees view-models ----
  // The SDK is ESM-only and main is bundled as CJS: Rollup keeps this dynamic import() native, and the package stays external.
  type Sdk = typeof import('@anthropic-ai/claude-agent-sdk')
  const readingNow = new Set<string>() // rooms whose readDiff is under way
  let sdkMod: Sdk | null = null
  const loadSdk = async (): Promise<Sdk> => (sdkMod ??= await import('@anthropic-ai/claude-agent-sdk'))
  const claudeSettings = new ClaudeSettings(app.getPath('userData'), {
    available: () => safeStorage.isEncryptionAvailable(),
    encrypt: (s) => safeStorage.encryptString(s),
    decrypt: (b) => safeStorage.decryptString(b),
  })
  // claude.exe cannot run from inside app.asar: the packaged app points the SDK at the unpacked copy
  const claudeExe = app.isPackaged
    ? join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', '@anthropic-ai', 'claude-agent-sdk-win32-x64', 'claude.exe')
    : undefined
  const projectWin = (slug: string) => [...states.values()].find((s) => s.project?.slug === slug && !s.win.isDestroyed())
  // ---- Agents and Kanban: one board service and one sequential runner per project ----
  type Zod = typeof import('zod')
  let zodMod: Zod | null = null
  const boards = new Map<string, BoardService>()
  const runners = new Map<string, ProjectRunner>()
  const gits = new Map<string, RepoGit>()
  const lifes = new Map<string, TaskLifecycle>()
  const helpers = new Map<string, BoardHelpers>()
  const needSeen = new Map<string, Set<string>>() // Needs you keys already known per project, to notify only for new ones
  let workers = 0
  const home = app.getPath('home')
  const boardOf = (slug: string): BoardService => {
    let b = boards.get(slug)
    if (!b) {
      b = new BoardService(projectDir(projectsRoot, slug))
      b.on('change', () => pushBoard(slug))
      boards.set(slug, b)
    }
    return b
  }
  const dirOf = (slug: string) => projectDir(projectsRoot, slug)
  // the owner approves or turns down an agent the chef proposed: approved, it is saved in .claude/agents
  const moldDecide = (slug: string, name: unknown, decision: unknown): string => {
    if (!validMoldName(name)) throw new Error('Nome de agente inválido')
    const svc = boardOf(slug)
    const p = svc.board.molds.find((m) => m.name === name)
    if (!p) throw new Error('Essa proposta não existe mais')
    if (decision === 'approve') {
      const r = saveMold(dirOf(slug), p, true)
      if (!r.ok) throw new Error(r.message)
    } else if (decision !== 'reject') throw new Error('Pedido inválido')
    svc.mutate((b) => { b.molds = b.molds.filter((m) => m.name !== name) })
    return decision === 'approve' ? `${name} salvo em .claude/agents.` : `${name} recusado.`
  }
  // the check of a quick room: the one Urus detected itself, and only in a trusted project
  const autoCheck = (slug: string): string => (projects.isTrusted(slug) ? defaultCheck(detectChecks(readCheckFiles(dirOf(slug)))) : '')
  const gitOf = (slug: string): RepoGit => {
    let g = gits.get(slug)
    if (!g) { g = new RepoGit(dirOf(slug), win32.join(projectsRoot, '.urus', 'worktrees', slug)); gits.set(slug, g) }
    return g
  }
  const lifeOf = (slug: string): TaskLifecycle => {
    let l = lifes.get(slug)
    if (!l) { l = new TaskLifecycle(boardOf(slug), gitOf(slug), { cancel: (id) => helpersOf(slug).cancel(id), showcase: (id) => loadSdk().then(() => helpersOf(slug).showcase(id)).catch(() => null) }); lifes.set(slug, l); void gitOf(slug).sweepKept().catch(() => {}) } // branches kept by Descartar go after 7 days
    return l
  }
  const helpersOf = (slug: string): BoardHelpers => {
    let h = helpers.get(slug)
    if (!h) {
      const dir = dirOf(slug)
      h = new BoardHelpers({
        dir, svc: boardOf(slug),
        query: (p) => sdkMod!.query(p),
        base: () => ({ env: claudeSettings.env(process.env), settingSources: settingSourcesFor(projects.isTrusted(slug)), ...(claudeExe ? { pathToClaudeCodeExecutable: claudeExe } : {}) }),
        policy: () => readReviewer(dir),
        reviewerModel: () => moldList(slug).find((m) => (m.name === 'reviewer' || m.name === 'leitura') && m.on)?.model ?? '',
        lens: (name) => { const m = moldList(slug).find((x) => x.name === name && x.on); return m ? { prompt: m.prompt, model: m.model } : null },
        diffText: (cwd, base) => gitOf(slug).diffText(cwd, base),
        onWorkers: (n) => { workers += n },
      })
      helpers.set(slug, h)
    }
    return h
  }
  const polishers = new Map<string, Polisher>()
  const polishOf = (slug: string): Polisher => {
    let p = polishers.get(slug)
    if (!p) { p = new Polisher({ svc: boardOf(slug), look: (id) => loadSdk().then(() => helpersOf(slug).look(id)), kick: () => { void loadSdk().then(() => runnerOf(slug).kick()) }, budget: () => readCardBudget(dirOf(slug)) * POLISH_CARDS }); polishers.set(slug, p) }
    return p
  }
  // a repo that was cloned or adopted can plant project.json: its autonomy counts only once the owner trusts the project
  // nothing saved (readAutonomy null) falls back to what the owner's asking level gives: plano and essencial mean edits in the room copy
  const autonomyOf = (slug: string): Autonomy => autonomyFor(readAutonomy(dirOf(slug)), readAsking(dirOf(slug)), projects.isTrusted(slug))
  const moldList = (slug: string) => listMolds(dirOf(slug), home, readMoldsOff(dirOf(slug)))
  // rooms whose chef is mid-reply: their plan is not offered until it is whole
  const thinkingOf = (slug: string, b: Board): string[] => b.tasks.filter((t) => t.state === 'shaping' && t.sessionId && claude.replying(slug, t.sessionId)).map((t) => t.id)
  const asksOf = (slug: string): AskDto[] => claude.asks.list(slug).map((a) => ({ id: a.id, sessionId: a.sessionId, cardId: a.cardId ?? null, tool: a.tool, title: a.title, detail: a.detail, at: a.at }))
  const diffStat = (dir: string, files: string[]) => new Promise<string>((resolve) => {
    const run = (args: string[], done: (out: string) => void) => execFile('git', args, { cwd: dir, windowsHide: true, timeout: 15_000, maxBuffer: 1 << 20 }, (_e, out) => done(String(out ?? '').trim()))
    // an untracked new file has no diff yet: say so instead of showing nothing
    run(['diff', '--stat', '--', ...files], (d) => (d ? resolve(d) : run(['status', '--short', '--', ...files], (s) => resolve(s.split('\n').map((l) => l.replace(/^\?\? /, 'new file ')).join('\n')))))
  })
  // The photo of a green slice that touches a screen. The preview is a shell command: project.json (the owner's own file) or one the owner approved; never one the brain wrote alone.
  const shotQueue = new Map<string, Promise<unknown>>() // one app at a time per project: they share a port
  const shooting = new Map<string, number>() // `${slug}/${taskId}` -> photos of that room being taken or waiting their turn
  const shootCard = (slug: string, id: string): Promise<unknown> => {
    if (!projects.isTrusted(slug)) return Promise.resolve()
    const svc = boardOf(slug)
    const c = svc.board.cards.find((x) => x.id === id)
    const t = svc.board.tasks.find((x) => x.id === c?.taskId)
    const preview = readPreviewCommand(dirOf(slug)) ?? (t?.preview?.ok ? t.preview : null)
    if (!c || !t || !preview || !touchesScreen(c.files) || !t.worktree || !existsSync(gitOf(slug).worktreePath(t.id))) return Promise.resolve()
    const key = `${slug}/${t.id}`
    shooting.set(key, (shooting.get(key) ?? 0) + 1); pushBoard(slug) // the Review says "Tirando a foto…" from the moment the photo is queued
    const run = async () => {
      try {
        // the photo may have waited: the room can be gone or trust revoked since it was queued
        const now = readPreviewCommand(dirOf(slug)) ?? (t.preview?.ok ? t.preview : null)
        if (!now || !projects.isTrusted(slug) || !existsSync(gitOf(slug).worktreePath(t.id)) || svc.board.tasks.find((x) => x.id === t.id)?.state !== 'open') return
        const shots = await takeShots({ preview: now, base: dirOf(slug), worktree: gitOf(slug).worktreePath(t.id), card: c.id })
        if (shots) svc.event(c.id, { t: 'shots', shots })
      } finally {
        const left = (shooting.get(key) ?? 1) - 1
        if (left > 0) shooting.set(key, left); else shooting.delete(key)
        pushBoard(slug)
      }
    }
    const next = (shotQueue.get(slug) ?? Promise.resolve()).then(run, run).catch(() => {})
    shotQueue.set(slug, next)
    return next
  }
  const runnerOf = (slug: string): ProjectRunner => {
    let r = runners.get(slug)
    if (!r) {
      const dir = dirOf(slug)
      const meta = new SessionMetaStore(dir)
      r = new ProjectRunner({
        slug, dir, svc: boardOf(slug),
        query: (p) => sdkMod!.query(p),
        base: () => ({ env: claudeSettings.env(process.env), settingSources: settingSourcesFor(projects.isTrusted(slug)), ...(claudeExe ? { pathToClaudeCodeExecutable: claudeExe } : {}) }),
        ask: (cardId, tool, input, o) => claude.workerAsk(slug, cardId, tool, input, o),
        budget: () => readCardBudget(dir),
        moldNames: () => moldList(slug).map((m) => m.name),
        diffStat: (files) => diffStat(dir, files),
        git: gitOf(slug),
        // a check is the project's own code: it runs only once the owner trusts the project
        runCheck: (command, cwd, o) => (projects.isTrusted(slug) ? runCheck(command, cwd, o) : Promise.resolve({ ok: false, output: 'Confie neste projeto para o Urus rodar os checks.', timedOut: false })),
        parallel: () => readParallel(dir),
        autonomy: () => autonomyOf(slug),
        review: (id) => (readingNow.has(`${slug}:${boardOf(slug).board.cards.find((c) => c.id === id)?.taskId ?? ''}`) ? Promise.resolve(false) : helpersOf(slug).review(id)), // the owner's readDiff is already reading this room
        // the lenses no longer run by themselves: only Lapidar asks them
        shots: (id) => shootCard(slug, id).finally(() => polishOf(slug).settled(boardOf(slug).board.cards.find((c) => c.id === id)?.taskId ?? '')),
        settled: (id) => { void polishOf(slug).settled(boardOf(slug).board.cards.find((c) => c.id === id)?.taskId ?? '') },
        session: { get: (c) => meta.cardSession(c), set: (c, id) => meta.setCardSession(c, id) },
        canStart: () => claude.hasSlot(),
        onWorkers: (n) => { workers += n },
      })
      runners.set(slug, r)
      for (const t of boardOf(slug).board.tasks) if (polishing(t)) void polishOf(slug).settled(t.id) // a restart in the middle of Lapidar: pick the round up again
    }
    return r
  }
  // CLAUDE.md and the project files the checks are read from change rarely: read them at most every 2 s
  const statics = new Map<string, { at: number; files: Record<string, string>; md: string | null }>()
  const staticsOf = (slug: string) => {
    const c = statics.get(slug)
    if (c && Date.now() - c.at < 2000) return c
    let md: string | null = null
    try { md = readFileSync(join(dirOf(slug), 'CLAUDE.md'), 'utf8') } catch { /* none yet */ }
    const fresh = { at: Date.now(), files: readCheckFiles(dirOf(slug)), md }
    statics.set(slug, fresh)
    return fresh
  }
  const commits = new Map<string, boolean>() // does the project have a first commit; asked from git, not on every push
  const refreshCommits = async (slug: string): Promise<void> => {
    const v = await gitOf(slug).hasCommits().catch(() => false)
    if (commits.get(slug) !== v) { commits.set(slug, v); pushBoard(slug) }
  }
  const snapOf = (slug: string): BoardSnap => {
    const svc = boardOf(slug)
    const r = runners.get(slug)
    const dir = dirOf(slug)
    const st = staticsOf(slug)
    const demo = app.isPackaged ? null : readDemo(dir) // the demo overlay is a screenshot tool: never in a packaged build
    const stops: Record<string, string> = { ...demo?.stops }
    for (const t of svc.board.tasks) { const x = t.state === 'shaping' && t.sessionId ? claude.stopText(slug, t.sessionId) : null; if (x) stops[t.id] = x }
    return buildSnap({
      stops, thinking: thinkingOf(slug, svc.board), board: svc.board, corrupt: svc.corrupt, asks: asksOf(slug), running: r?.running ?? null, queued: r?.queued ?? svc.board.cards.filter((c) => c.status === 'ready').length,
      cardCap: readCardBudget(dir), roomCap: readBudget(dir) ?? claudeSettings.view().budgetDefault, asking: readAsking(dir), parallel: readParallel(dir), reviewer: readReviewer(dir), autonomy: autonomyOf(slug), trusted: projects.isTrusted(slug),
      commits: commits.get(slug) ?? true, reviewing: helpers.get(slug)?.reviewing() ?? [], shooting: svc.board.tasks.filter((t) => shooting.has(`${slug}/${t.id}`)).map((t) => t.id), hasPreview: !!readPreviewCommand(dir), worktreeReady: (id) => existsSync(gitOf(slug).worktreePath(id)),
      chatSpent: claude.spentSince(slug, midnight()), usage: readPlanUsage(), files: st.files, claudeMd: st.md, demo,
    })
  }
  // pushes are debounced: a worker's tool use can fire many changes a second
  const pushTimers = new Map<string, NodeJS.Timeout>()
  function pushBoard(slug: string): void {
    if (pushTimers.has(slug)) return
    const t = setTimeout(() => {
      pushTimers.delete(slug)
      const w = projectWin(slug)
      if (w) {
        const snap = snapOf(slug)
        w.win.webContents.send('board-update', snap)
        const n = needsCount({ ...boardOf(slug).board }, snap.asks, snap.thinking)
        w.title = `${w.project!.name}${n ? ` (${n})` : ''} — Urus`
        w.win.setTitle(w.title)
        // a new Needs you item reaches an owner who is looking elsewhere
        const items = snap.needs
        const seen = needSeen.get(slug)
        needSeen.set(slug, new Set(items.map(needKey)))
        const fresh = seen ? freshNeeds(seen, items) : []
        if (fresh.length && !w.win.isFocused() && Notification.isSupported()) {
          const n = new Notification(needNotice(w.project!.name, fresh))
          n.on('click', () => focusWin(w.win))
          n.show()
        }
      }
      if (registry.home && !registry.home.isDestroyed()) registry.home.webContents.send('strip-changed')
    }, 60)
    t.unref?.()
    pushTimers.set(slug, t)
  }
  // forget a slug's cached board, runner and push timer (its folder was deleted or is new)
  const dropProject = (slug: string): void => {
    boards.get(slug)?.removeAllListeners()
    boards.delete(slug)
    runners.get(slug)?.halt()
    runners.delete(slug)
    gits.delete(slug)
    lifes.delete(slug)
    helpers.delete(slug)
    needSeen.delete(slug)
    statics.delete(slug)
    commits.delete(slug)
    clearTimeout(pushTimers.get(slug))
    pushTimers.delete(slug)
  }
  // open projects use their live board; closed ones are read fresh from disk (a board that fails the check is skipped)
  const homeThinking = (slug: string): string[] => { const b = boardFor(slug); return b ? thinkingOf(slug, b) : [] }
  const boardFor = (slug: string): Board | null => {
    if (projectWin(slug)) { const s = boardOf(slug); return s.corrupt ? null : s.board }
    try { const r = parseBoard(readFileSync(boardFile(dirOf(slug)), 'utf8')); return r.ok ? r.board : null } catch { return null /* no board */ }
  }
  const homeStrip = () => buildStrip(projects.state().projects.map((p) => ({ slug: p.slug, name: p.name, board: boardFor(p.slug), asks: asksOf(p.slug), thinking: homeThinking(p.slug) })))
  // only the brain thread of a task plans: its card_create calls attach to that task. Ask and any other chat get no board tools.
  const boardServer = (slug: string, sessionId: string) => {
    if (!sdkMod || !zodMod) return undefined
    const svc = boardOf(slug)
    if (!taskOfSession(svc.board, sessionId)) return undefined
    return buildBoardServer(sdkMod, zodMod.z, boardTools(svc, { moldExists: (n) => moldList(slug).some((m) => m.name === n), isRunning: (id) => runners.get(slug)?.isRunning(id) ?? false, taskFor: () => taskOfSession(svc.board, sessionId)?.id }))
  }

  const claude = new SessionManager({
    ready: async () => { await loadSdk(); zodMod ??= await import('zod') },
    query: (p) => sdkMod!.query(p),
    sdk: {
      listSessions: async (o) => (await loadSdk()).listSessions(o),
      renameSession: async (id, t, o) => (await loadSdk()).renameSession(id, t, o),
      archiveSession: async (id, o) => (await loadSdk()).archiveSession(id, o),
      getSessionMessages: async (id, o) => (await loadSdk()).getSessionMessages(id, o),
    },
    dirOf: (slug) => projectDir(projectsRoot, slug),
    env: () => claudeSettings.env(process.env),
    exe: claudeExe,
    windowOpen: (slug) => projectWin(slug) !== undefined,
    push: (slug, ch, payload) => projectWin(slug)?.win.webContents.send(ch, payload),
    trusted: (slug) => projects.isTrusted(slug),
    onCost: (slug) => pushBoard(slug),
    budget: (slug) => readBudget(projectDir(projectsRoot, slug)) ?? claudeSettings.view().budgetDefault,
    board: { server: boardServer, allowed: BOARD_ALLOWED, disallowed: (slug) => moldList(slug).filter((m) => !m.on).map((m) => `Agent(${m.name})`), prompt: BRAIN_PROMPT },
    workers: () => workers,
  })
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  // Every Claude call carries the slug of the window's own project and a session id; anything else is refused here.
  const claudeIpc = <T>(ch: string, fn: (slug: string, id: string, ...a: unknown[]) => Promise<T> | T, needId = true) =>
    ipcMain.handle(ch, async (e, slug: unknown, id: unknown, ...a: unknown[]) => {
      const s = stateOf(e)
      if (!s?.project || !validSlug(slug) || s.project.slug !== slug) return { kind: 'error', message: 'As sessões só existem dentro da janela do projeto' }
      if (needId && (typeof id !== 'string' || !UUID.test(id))) return { kind: 'error', message: 'Sessão inválida' }
      try { return { kind: 'ok', value: await fn(slug, id as string, ...a) } } catch (err) { return { kind: 'error', message: msg(err) } }
    })
  claudeIpc('claudeList', (slug) => claude.list(slug), false)
  claudeIpc('claudeNew', (slug, _id, pick) => {
    const p = (pick && typeof pick === 'object' ? pick : {}) as { model?: unknown; effort?: unknown }
    return claude.create(slug, { model: MODELS.find((m) => m === p.model), effort: EFFORTS.find((x) => x === p.effort) })
  }, false)
  claudeIpc('claudeOpen', (slug, id) => claude.snap(slug, id))
  claudeIpc('claudeSend', (slug, id, text) => claude.send(slug, id, typeof text === 'string' ? text : ''))
  claudeIpc('claudeStop', (slug, id) => claude.stop(slug, id))
  claudeIpc('claudeSetMode', (slug, id, mode) => claude.setMode(slug, id, mode))
  claudeIpc('claudeSetModel', (slug, id, model, effort) => claude.setModel(slug, id, model, effort))
  claudeIpc('claudeRename', (slug, id, title) => claude.rename(slug, id, title))
  claudeIpc('claudeArchive', (slug, id, on) => claude.archive(slug, id, on === true))
  // here `id` is the ask id (ask1, ask2...), not a session id
  claudeIpc('claudeAnswer', (slug, askId, decision, message) => {
    if (!['allow', 'always', 'deny'].includes(decision as string)) throw new Error('Invalid answer')
    return claude.answer(slug, askId, decision as AskDecision, typeof message === 'string' ? message.slice(0, 500) : undefined)
  }, false)
  // settings: app-wide, plus this project's budget when asked from a project window
  ipcMain.handle('claudeSettingsGet', (e) => {
    const s = stateOf(e)
    return { ...claudeSettings.view(), trusted: s?.project ? projects.isTrusted(s.project.slug) : true, projectBudget: s?.project ? readBudget(projectDir(projectsRoot, s.project.slug)) : null, cardBudget: s?.project ? readCardBudget(projectDir(projectsRoot, s.project.slug)) : null }
  })
  ipcMain.handle('projectTrust', (e, slug: unknown) => {
    const s = stateOf(e)
    if (!s?.project || !validSlug(slug) || s.project.slug !== slug) return { kind: 'error', message: 'Trust can only be set from the project own window' }
    try { projects.setTrusted(slug); return { kind: 'ok', value: undefined } } catch (err) { return { kind: 'error', message: msg(err) } }
  })
  ipcMain.handle('claudeSettingsSave', (e, input: unknown) => {
    try {
      const i = (input && typeof input === 'object' ? input : {}) as ClaudeSettingsInput
      const s = stateOf(e)
      const pb = i.projectBudget
      const cb = i.cardBudget
      for (const v of [pb, cb]) if (s?.project && v !== undefined && v !== null && !(typeof v === 'number' && v >= 0.1 && v <= 1000)) throw new Error('The budget must be between 0.10 and 1000 dollars')
      claudeSettings.save(i)
      if (s?.project && pb !== undefined) writeBudget(projectDir(projectsRoot, s.project.slug), pb)
      if (s?.project && cb !== undefined) writeCardBudget(projectDir(projectsRoot, s.project.slug), cb)
      return { kind: 'ok', value: undefined }
    } catch (err) { return { kind: 'error', message: msg(err) } }
  })


  // ---- board, molds and the home strip: every call names this window's own project ----
  const boardIpc = <T>(ch: string, fn: (slug: string, ...a: unknown[]) => Promise<T> | T) =>
    ipcMain.handle(ch, async (e, slug: unknown, ...a: unknown[]) => {
      const s = stateOf(e)
      if (!s?.project || !validSlug(slug) || s.project.slug !== slug) return { kind: 'error', message: 'O quadro só existe dentro da janela do projeto' }
      try { return { kind: 'ok', value: await fn(slug, ...a) } } catch (err) { return { kind: 'error', message: msg(err) } }
    })
  const CARD_ID = /^C-\d+$/
  const cardId = (v: unknown): string => { if (typeof v !== 'string' || !CARD_ID.test(v)) throw new Error('Fatia inválida'); return v }
  const taskId = (v: unknown): string => { if (typeof v !== 'string' || !/^T-\d+$/.test(v)) throw new Error('Sala inválida'); return v }
  const suggestionId = (v: unknown): string => { if (typeof v !== 'string' || !/^S-\d+$/.test(v)) throw new Error('Sugestão inválida'); return v }
  // a photo of a room, read from its worktree; the file name must be one Urus wrote (see SHOT_FILE)
  boardIpc('shotGet', async (slug, task, file) => {
    if (typeof file !== 'string' || !SHOT_FILE.test(file)) return null
    const read = (p: string) => 'data:image/png;base64,' + readFileSync(p).toString('base64')
    try { return read(join(gitOf(slug).worktreePath(taskId(task)), SHOT_DIR, file)) } catch { /* the room is closed: its photos were kept for the Vitrine */ }
    try { return read(join(dirOf(slug), ...SHOWCASE_DIR.split('/'), file)) } catch { return null }
  })
  const resumed = new Set<string>() // projects whose approved slices were picked up again after the app started
  boardIpc('boardGet', async (slug) => {
    await refreshCommits(slug)
    if (!resumed.has(slug) && !demoOn()) { // a demo board is a picture: nothing starts. The owner said "Pode fazer" before the app closed: the room goes on by itself, as the stop note promises
      resumed.add(slug)
      if (boardOf(slug).board.cards.some((c) => c.status === 'ready')) void loadSdk().then(() => runnerOf(slug).kick())
    }
    return snapOf(slug)
  })
  boardIpc('boardAct', async (slug, act) => {
    const a = (act && typeof act === 'object' ? act : {}) as Partial<BoardAct> & Record<string, unknown>
    const svc = boardOf(slug)
    const run = runnerOf(slug)
    const kick = async () => { await loadSdk(); run.kick() }
    const openRoom = (id: string, sid: string): void => { // "Começar já": approve the plan when the brain delivers it; if that cannot happen, tell the owner
      void autoApprove({
        wait: () => new Promise((r) => setTimeout(r, 1000)),
        shaping: () => { const cur = svc.board.tasks.find((x) => x.id === id); return !!cur && cur.state === 'shaping' && !cur.ask },
        idle: async () => (await claude.snap(slug, sid)).badge === 'idle',
        proposed: () => svc.board.cards.filter((c) => c.taskId === id && c.proposed && c.status === 'inbox').map((c) => c.id),
        approve: (ids) => { svc.mutate((b) => approvePlan(b, id, ids)) },
        // a check is a shell command: only the ones Urus detected itself run without the owner seeing them
        safe: (ids) => {
          if (!projects.isTrusted(slug)) return false
          const known = new Set(detectChecks(readCheckFiles(dirOf(slug))).map((c) => c.command))
          return svc.board.cards.filter((c) => ids.includes(c.id)).every((c) => !c.check?.command.trim() || known.has(c.check.command.trim()))
        },
        kick
      }).then((r) => {
        if (r === 'approved' || r === 'moved' || !Notification.isSupported()) return
        const body = r === 'unsafe' ? `${id}: o plano tem um check novo. Abra a sala, confira e aprove.` : `${id}: a sala não abriu sozinha. Abra a sala e aprove o plano.`
        new Notification({ title: 'Urus', body }).show()
      })
    }
    // the chef's thread of a room: a new session that reads the opening, its questions come back through task_ask
    const chat = async (id: string, opening: string): Promise<void> => {
      const sid = claude.create(slug)
      svc.mutate((b) => { setSession(b, id, sid) })
      try { await claude.send(slug, sid, opening) } catch (e) { if (Notification.isSupported()) new Notification({ title: 'Urus', body: `${id}: o chef não começou: ${msg(e)}` }).show() }
    }
    // The counter: the triage and the worktree run side by side; the route is applied when the triage answers, the dev joins the worktree work.
    const counter = async (id: string, text: string, t0: number, skip = '', title = ''): Promise<void> => {
      try {
        const copy = run.worktree(id).then(() => Date.now() - t0, async () => {
          // the owner discarded the room while the copy was made: the folder and branch are left over, take them away
          if (!svc.board.tasks.some((x) => x.id === id)) { const g = gitOf(slug); await g.remove(g.worktreePath(id), `urus/${id}`, false).catch(() => {}) }
          return null // any other failure shows when the dev starts (the runner asks again)
        })
        const t1 = Date.now()
        const level = readAsking(dirOf(slug))
        const why = skip || (askingPlan(level, 'conversar', true).skipTriage ? 'você pediu para ser consultado sempre' : '') // asked about everything, or came from the Pergunte: no triage
        const raw = why ? null : await loadSdk().then(() => helpersOf(slug).triage(text, level === 'essencial'), () => null)
        const tri = why ? { ...triageOf(null, text), reason: why, ...(title ? { title } : {}) } : triageOf(raw, text)
        const triMs = Date.now() - t1
        const t = svc.mutate((b) => {
          const r = applyTriage(b, id, tri, { check: autoCheck(slug) })
          if (!skip && r.mode === 'interview') r.deep = askingPlan(level, tri.route, true).deep // "Só o essencial": the chef recommends and goes to the plan
          return r
        })
        if (t.mode === 'quick') {
          await kick()
          const took = await copy
          const c = svc.board.cards.find((x) => x.taskId === id)
          // shortcut: the line is written only if the card already left 'ready'; a quick room that waited in the queue is not measured, upgrade when the 10 s goal needs those cases
          if (c && c.status !== 'ready') svc.event(c.id, { t: 'say', from: 'urus', to: 'you', text: timesLine({ total: Date.now() - t0, triage: triMs, copy: took }) })
        } else await chat(id, brainOpening(t.deep ? t : { ...t, mode: 'plan' }))
      } catch { /* the owner discarded the room, or moved on, while the triage ran */ }
    }
    switch (a.a) {
      case 'approve': {
        const ids = Array.isArray(a.ids) ? a.ids.map(cardId) : []
        if (ids.length === 0) throw new Error('Escolha ao menos uma fatia')
        svc.mutate((b) => approve(b, ids))
        const next = nextCard(svc.board.cards)?.id ?? ids[0] // read before kick(): the runner takes it at once
        const busy = run.running !== null
        await kick()
        return `Plano aprovado. ${ids.length} ${ids.length === 1 ? 'fatia pronta' : 'fatias prontas'}, ${next} começa ${busy ? 'em seguida' : 'agora'}.`
      }
      case 'discard': { const n = svc.mutate((b) => discardPlan(b, a.task === undefined ? undefined : taskId(a.task))); return `Plano descartado. ${n} ${n === 1 ? 'fatia removida' : 'fatias removidas'}.` }
      case 'accept': { const id = cardId(a.id); await lifeOf(slug).acceptStep(id); return `${id} está pronta e commitada.` }
      case 'sendback': {
        const id = cardId(a.id)
        if (typeof a.note !== 'string') throw new Error('Diga ao agente o que mudar')
        if (a.learn !== undefined && typeof a.learn !== 'string') throw new Error('Pedido inválido')
        const picked = Array.isArray(a.findings) ? a.findings.filter((n): n is number => typeof n === 'number') : []
        const fixes = findingLines(findCard(svc.board, id).findings, picked)
        const note = ((a.note as string).trim() + (fixes ? `\n\nReviewer findings to fix:\n${fixes}` : '')).slice(0, 2000)
        const reason = (a.note as string).slice(0, 600)
        svc.mutate((b) => sendBack(b, id, note))
        await kick()
        // the line for CLAUDE.md: the owner's own (written now), none, or one the brain offers later in Memory
        if (typeof a.learn === 'string' && a.learn.trim()) {
          try { helpersOf(slug).learnNow(id, a.learn.trim().replace(/\s+/g, ' ')); statics.delete(slug) } catch { return `${id} voltou ao dev com sua nota, mas a linha do CLAUDE.md não foi salva.` } // the step already went back: do not report a failure
        } else if (a.learn === undefined) void loadSdk().then(() => helpersOf(slug).learn(id, reason)).catch(() => {})
        return `${id} voltou ao dev com sua nota.`
      }
      case 'learnDraft': {
        const id = cardId(a.id)
        if (typeof a.note !== 'string') throw new Error('Pedido inválido')
        await loadSdk()
        return helpersOf(slug).draftLine(id, (a.note as string).slice(0, 600))
      }
      case 'dismissFinding': {
        const id = cardId(a.id)
        if (!Number.isInteger(a.i) || typeof a.on !== 'boolean') throw new Error('Pedido inválido')
        const i = a.i as number
        const on = a.on
        svc.mutate((b) => { const f = findCard(b, id).findings[i]; if (!f) throw new Error('Esse achado não existe mais'); if (on) f.dismissed = true; else delete f.dismissed })
        return on ? 'Marcado como não-problema.' : 'De volta à lista.'
      }
      case 'retry': { const id = cardId(a.id); svc.mutate((b) => retry(b, id)); await kick(); return `${id} está pronta de novo e começa em seguida.` }
      case 'stop': { const id = cardId(a.id); if (!(await run.stop(id))) throw new Error(`${id} não está rodando`); return `Parando ${id}.` }
      case 'task': {
        if (!TASK_MODES.includes(a.mode as TaskMode) || typeof a.title !== 'string' || typeof a.brief !== 'string') throw new Error('Pedido inválido')
        if (a.check !== undefined && typeof a.check !== 'string') throw new Error('Pedido inválido')
        const mode = a.mode as TaskMode
        const given = a.check as string | undefined // given, even empty, is the owner's word; only a missing one falls back to the project's default
        const check = mode === 'quick' ? (given !== undefined ? given.trim().slice(0, 300) : autoCheck(slug)) : ''
        const t = svc.mutate((b) => createTask(b, { title: a.title!.slice(0, 120), brief: (a.brief as string).slice(0, 4000), mode, check }))
        if (mode === 'quick') { await kick(); return `${t.id} criada.` }
        // plan and interview: the task gets its own brain thread, whose card_create calls attach to it (see boardServer)
        const sid = claude.create(slug)
        svc.mutate((b) => { setSession(b, t.id, sid) })
        try { await claude.send(slug, sid, brainOpening(t)) } catch (e) { return `${t.id} criada, mas o chef não começou: ${msg(e)}` }
        if (mode === 'plan') openRoom(t.id, sid)
        return `${t.id} criada.`
      }
      case 'balcao': {
        if (typeof a.text !== 'string') throw new Error('Pedido inválido')
        const text = a.text.trim().slice(0, 4000)
        if (!text) throw new Error('Diga o que você quer feito')
        const t0 = Date.now()
        // the room exists before the triage answers, so the owner sees the idea came in
        const given = typeof a.title === 'string' ? a.title.trim().slice(0, 60) : ''
        const t = svc.mutate((b) => createTask(b, { title: given || shortTitle(text), brief: text, mode: 'interview' }))
        // the Urus demo (screenshots) has no model: the room is made and nothing else runs
        if (!(demoOn() && app.isPackaged === false)) void counter(t.id, text, t0, typeof a.talk === 'string' ? a.talk.slice(0, 120) : '', given)
        return `${t.id} criada.`
      }
      case 'talk': {
        const id = taskId(a.task)
        const t = findTask(svc.board, id)
        if (t.mode !== 'quick' || t.state !== 'open') throw new Error(`${id} não é uma sala Faço já aberta`)
        const doing = svc.board.cards.filter((c) => c.taskId === id && run.isRunning(c.id)).map((c) => c.id)
        await Promise.all(doing.map((c) => run.stop(c)))
        for (let i = 0; i < 60 && doing.some((c) => run.isRunning(c)); i++) await new Promise((r) => setTimeout(r, 100)) // the dev lets go of the folder before its diff is read
        const diff = t.worktree && t.base ? await gitOf(slug).diffText(t.worktree, t.base).catch(() => '') : ''
        const { opening } = svc.mutate((b) => toConversation(b, id, diff))
        await chat(id, opening)
        return `${id} virou conversa com o chef.`
      }
      case 'answer': {
        const id = taskId(a.task)
        if (typeof a.text !== 'string') throw new Error('Escreva uma resposta ou escolha uma')
        const t = findTask(svc.board, id)
        if (!t.ask || !t.sessionId) throw new Error(`${id} não pergunta nada agora`)
        const text = (a.text as string).trim().slice(0, 1000)
        if (!text) throw new Error('Escreva uma resposta ou escolha uma')
        await claude.send(slug, t.sessionId, text,{ interrupt: true }) // first: a refusal (the brain is still replying) leaves the question in place
        svc.mutate((b) => answerAsk(b, id, text))
        return 'Resposta enviada.'
      }
      case 'startNow': {
        const id = taskId(a.task)
        const t = findTask(svc.board, id)
        if (!t.sessionId || t.state !== 'shaping') throw new Error(`${id} não tem conversa com o chef agora`) // with a question open or while the chef still thinks
        await claude.send(slug, t.sessionId, 'Start now: stop asking. For every open point take the answer you recommended, list those with task_update assumptions, then write the plan.', { interrupt: true })
        svc.mutate((b) => startNow(b, id))
        const sid = t.sessionId
        openRoom(id, sid)
        return 'Começou.'
      }
      case 'askMore': { const id = taskId(a.task); svc.mutate((b) => askMore(b, id)); return 'O chef pode fazer mais perguntas.' }
      case 'approvePlan': {
        const ids = Array.isArray(a.ids) ? a.ids.map(cardId) : []
        const n = svc.mutate((b) => approvePlan(b, taskId(a.task), ids))
        await kick()
        return `Plano aprovado. ${n} ${n === 1 ? 'fatia pronta' : 'fatias prontas'}.`
      }
      case 'mold': return moldDecide(slug, a.name, a.decision)
      case 'setcheck': { const id = cardId(a.id); if (typeof a.command !== 'string') throw new Error('Pedido inválido'); svc.mutate((b) => setCheck(b, id, a.command as string)); return `Check de ${id} salvo.` }
      case 'previewOk': {
        const id = taskId(a.task); svc.mutate((b) => { approvePreview(b, id, typeof a.command === 'string' ? a.command : '') })
        const last = svc.board.cards.filter((c) => c.taskId === id && c.status === 'done' && touchesScreen(c.files)).pop() // a Review room: its slices are done, nothing will shoot them but this
        if (last && !last.shots) void shootCard(slug, last.id)
        return `${id}: o Urus pode subir o app pra tirar foto.`
      }
      case 'park': { const id = taskId(a.task); svc.mutate((b) => parkTask(b, id, a.on === true)); return a.on === true ? `${id} guardada.` : `${id} voltou.` }
      case 'acceptTask': {
        const id = taskId(a.task)
        const r = await lifeOf(slug).acceptTask(id)
        if (r.kind === 'conflict') return `${id} parou num conflito de mesclagem em ${r.files.join(', ') || 'alguns arquivos'}. Resolva no editor ou cancele a mesclagem.`
        return r.warning ?? `${id} mesclada.`
      }
      case 'acceptLater': {
        const id = taskId(a.task)
        lifeOf(slug).acceptLater(id, ACCEPT_GRACE_MS, (r) => { // the merge runs when the time is up; the board push shows the rest, a failure is told by notification
          const bad = r instanceof Error ? r.message : r.kind === 'merged' ? r.warning : ''
          if (bad && Notification.isSupported()) new Notification({ title: 'Urus', body: `${id}: ${bad}` }).show()
        })
        return `${id} entra na main em ${ACCEPT_GRACE_MS / 1000} s.`
      }
      case 'polish': { const id = taskId(a.task); await loadSdk(); polishOf(slug).start(id); return `${id}: lapidando. A sala volta a olhar o app.` }
      case 'polishStop': { const id = taskId(a.task); const n = boardOf(slug).board.tasks.find((t) => t.id === id)?.polish?.round ?? 0; polishOf(slug).stop(id); return `Parou na volta ${Math.max(1, n)}. O que já ficou pronto está te esperando.` }
      case 'acceptHold': { lifeOf(slug).hold(taskId(a.task), a.on === true); return '' }
      case 'acceptUndo': { const id = taskId(a.task); return lifeOf(slug).undoAccept(id) ? `Desfeito. ${id} continua esperando você.` : `${id} já entrou na main.` }
      case 'redo': {
        const id = taskId(a.task)
        if (typeof a.note !== 'string') throw new Error('Pedido inválido')
        lifeOf(slug).undoAccept(id) // a pending accept must not merge the old slices while the new one is worked
        svc.mutate((b) => { redoTask(b, id, a.note as string) })
        await kick()
        return `Virou uma fatia nova de ${id}. A sala voltou a trabalhar.`
      }
      case 'readDiff': {
        const id = taskId(a.task)
        const key = `${slug}:${id}`
        if (readingNow.has(key) || helpersOf(slug).reviewing().includes(id)) return 'A leitura já está lendo esta sala.'
        const ids = boardOf(slug).board.cards.filter((c) => c.taskId === id && c.status === 'review').map((c) => c.id)
        if (!ids.length) return 'Nada para ler: nenhuma fatia espera revisão.'
        readingNow.add(key) // marked before the first await: review() shows in reviewing() only after it reads the diff
        let ran: boolean[]
        try { await loadSdk(); ran = await Promise.all(ids.map((c) => helpersOf(slug).review(c, true))) } finally { readingNow.delete(key) }
        return ran.some(Boolean) ? `Li a diff de ${id}. Os achados estão na sala.` : 'Não consegui ler a diff agora. A nota fica na fatia.'
      }
      case 'abortMerge': { const id = taskId(a.task); await lifeOf(slug).abortMerge(id); return `A mesclagem de ${id} foi cancelada.` }
      case 'discardTask': {
        const id = taskId(a.task)
        lifeOf(slug).undoAccept(id) // the timer must not hit a removed task
        const sid = findTask(svc.board, id).sessionId
        await lifeOf(slug).discardTask(id, a.keep === true)
        if (sid) { await claude.stop(slug, sid).catch(() => {}); await claude.archive(slug, sid, true) } // its brain thread must not keep working, or show up in Ask
        return a.keep === true ? `${id} descartada. A branch fica guardada por 7 dias como urus/kept/${id}-<hora>.` : `${id} descartada.`
      }
      case 'initGit': { const r = await gitOf(slug).ensureCommit(a.here === true); if (r.nested) throw new Error(NO_COMMIT); await refreshCommits(slug); return r.made ? 'O projeto tem o primeiro commit.' : 'Nada a fazer: o projeto já tem commit.' }
      case 'parallel': {
        if (typeof a.n !== 'number' || !Number.isInteger(a.n) || a.n < 1 || a.n > MAX_PARALLEL) throw new Error(`Salas em paralelo: de 1 a ${MAX_PARALLEL}`)
        writeParallel(dirOf(slug), a.n)
        await kick() // more room: a waiting task can start now
        return `Até ${a.n} ${a.n === 1 ? 'sala roda' : 'salas rodam'} ao mesmo tempo.`
      }
      case 'settings': {
        if (a.reviewer !== undefined && !REVIEW_POLICIES.includes(a.reviewer as ReviewPolicy)) throw new Error('Política de leitura inválida')
        if (a.autonomy !== undefined && !AUTONOMY.includes(a.autonomy as Autonomy)) throw new Error('Autonomia inválida')
        if (a.parallel !== undefined && (typeof a.parallel !== 'number' || !Number.isInteger(a.parallel) || a.parallel < 1 || a.parallel > MAX_PARALLEL)) throw new Error(`Salas em paralelo: de 1 a ${MAX_PARALLEL}`)
        if (a.asking !== undefined && !ASKING.includes(a.asking as never)) throw new Error('Nível de pergunta inválido')
        if (a.asking !== undefined && !projects.isTrusted(slug)) throw new Error('Confie neste projeto antes de mudar o quanto o chef pergunta.')
        const spend = a.spend === undefined ? null : SPEND.find((s) => s.id === a.spend)
        if (a.spend !== undefined && !spend) throw new Error('Nível de gasto inválido')
        const dir = dirOf(slug)
        if (spend) { writeCardBudget(dir, spend.card); writeBudget(dir, spend.room) }
        if (a.asking !== undefined) {
          writeAsking(dir, a.asking as Asking)
          const au = askingPlan(a.asking as Asking, 'conversar', true).autonomy // the level may turn edits in the room copy on; it never turns them off
          if (au && a.autonomy === undefined && readAutonomy(dir) === null) writeAutonomy(dir, au) // an explicit Perguntar is never overwritten by a level change
        }
        if (a.reviewer !== undefined) writeReviewer(dir, a.reviewer as ReviewPolicy)
        if (a.autonomy !== undefined) writeAutonomy(dir, a.autonomy as Autonomy)
        if (a.parallel !== undefined) { writeParallel(dir, a.parallel); await kick() }
        pushBoard(slug)
        return a.autonomy !== undefined && !projects.isTrusted(slug) ? 'Salvo, mas a autonomia fica em Perguntar até você confiar neste projeto.' : 'Configurações salvas.'
      }
      case 'suggestAccept': { const line = helpersOf(slug).acceptSuggestion(suggestionId(a.id)); statics.delete(slug); return `Adicionado ao CLAUDE.md: ${line}` }
      case 'suggestDrop': { helpersOf(slug).dropSuggestion(suggestionId(a.id)); return 'Sugestão descartada.' }
      case 'run': { await kick(); return svc.board.cards.some((c) => c.status === 'ready') ? 'Rodando as fatias prontas, uma de cada vez.' : 'Nenhuma fatia está pronta.' }
      default: throw new Error('Pedido inválido')
    }
  })
  boardIpc('moldsList', (slug) => moldList(slug))
  boardIpc('moldSave', (slug, input, create) => {
    const i = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
    const r = saveMold(dirOf(slug), { name: i.name, description: i.description, model: i.model, tools: i.tools, prompt: i.prompt }, create === true)
    if (!r.ok) throw new Error(r.message)
    pushBoard(slug)
    return r.name
  })
  boardIpc('moldToggle', (slug, name, on) => {
    if (!validMoldName(name)) throw new Error('Nome de agente inválido')
    const dir = dirOf(slug)
    const off = new Set(readMoldsOff(dir))
    if (on === true) off.delete(name); else off.add(name)
    writeMoldsOff(dir, [...off])
  })
  boardIpc('moldProposal', (slug, name, decision) => moldDecide(slug, name, decision))
  // Allow once from the home strip: only for a permission ask that is still pending in a live session
  ipcMain.handle('stripAllow', (_e, slug: unknown, askId: unknown) => validSlug(slug) && typeof askId === 'string' && /^ask\d+$/.test(askId) && claude.answer(slug, askId, 'allow'))
  claude.asks.on('change', (slug: string) => pushBoard(slug))

  // ---- MCP server: other apps (Claude Code first) see what the owner edits. Off until turned on in Settings. ----
  const mcpSettings = new McpSettings(app.getPath('userData'), {
    available: () => safeStorage.isEncryptionAvailable(),
    encrypt: (x) => safeStorage.encryptString(x),
    decrypt: (b) => safeStorage.decryptString(b),
  })
  let mcpLast: { client: string; at: number } | null = null
  const focusOrder: number[] = [] // webContents ids, most recently focused first
  const touchFocus = (id: number) => { const i = focusOrder.indexOf(id); if (i >= 0) focusOrder.splice(i, 1); focusOrder.unshift(id) }
  const targetOf = (s: WinState): Target => ({ id: s.win.webContents.id, slug: s.project?.slug ?? null, name: s.project?.name ?? 'Urus', root: s.workspace })
  const mcpWindows = (): Target[] => {
    const live = [...states.values()].filter((s) => !s.win.isDestroyed())
    const rank = (s: WinState) => { const i = focusOrder.indexOf(s.win.webContents.id); return i < 0 ? focusOrder.length : i }
    return live.sort((a, b) => rank(a) - rank(b)).map(targetOf)
  }
  // main asks a window, the renderer answers with mcp-res; no answer in 3 s is an error for the tool
  let mcpSeq = 0
  const mcpPending = new Map<number, { wc: number; resolve: (v: unknown) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }>()
  const mcpAsk = (t: Target, op: string, args: unknown) => new Promise<unknown>((resolve, reject) => {
    const s = states.get(t.id)
    if (!s || s.win.isDestroyed()) return reject(new Error('Urus did not answer'))
    const id = ++mcpSeq
    const done = (fn: () => void) => { clearTimeout(timer); mcpPending.delete(id); fn() }
    const timer = setTimeout(() => done(() => reject(new Error('Urus did not answer'))), 3000)
    mcpPending.set(id, { wc: t.id, resolve: (v) => done(() => resolve(v)), reject: (e) => done(() => reject(e)), timer })
    const wc = s.win.webContents
    const send = () => { if (!wc.isDestroyed()) wc.send('mcp-req', { id, op, args }) }
    if (wc.isLoading()) wc.once('did-finish-load', send); else send()
  })
  ipcMain.on('mcp-res', (e, id: unknown, result: unknown) => {
    const p = typeof id === 'number' ? mcpPending.get(id) : undefined
    if (p && p.wc === e.sender.id && e.senderFrame === e.sender.mainFrame) p.resolve(result) // only the window that was asked can answer
  })
  const mcpProjects = (): ProjectRow[] => {
    const st = projects.state()
    const strip = homeStrip()
    return st.projects.map((p) => ({
      slug: p.slug, name: p.name, shelf: st.layout.shelves.find((x) => x.id === p.shelf)?.name ?? p.shelf, folder: dirOf(p.slug), open: projectWin(p.slug) !== undefined,
      needs: strip.needs.filter((r) => r.slug === p.slug).length, working: strip.working.filter((r) => r.slug === p.slug).length,
      review: boardFor(p.slug)?.cards.filter((c) => c.status === 'review').length ?? 0,
    }))
  }
  const mcpStatus = (): McpStatusDto => ({ running: mcp.running, client: mcpLast?.client ?? null, at: mcpLast?.at ?? null })
  const mcpBroadcast = () => { for (const s of states.values()) if (!s.win.isDestroyed()) s.win.webContents.send('mcp-status', mcpStatus()) }
  const mcp = new McpController((client) => ({
    windows: mcpWindows,
    homeWindow: () => targetOf(states.get(openHome().webContents.id)!),
    focus: (t) => { const s = states.get(t.id); if (s && !s.win.isDestroyed()) focusWin(s.win) },
    ask: mcpAsk,
    projects: mcpProjects,
    board: (slug) => (projects.state().projects.some((p) => p.slug === slug) && existsSync(dirOf(slug)) ? boardOf(slug) : null),
    moldExists: (slug, name) => moldList(slug).some((m) => m.name === name),
    client,
  }), (client) => { mcpLast = { client, at: Date.now() }; mcpBroadcast() })
  // one at a time: overlapping start/stop calls would leave a listening server nobody tracks
  let mcpChain: Promise<void> = Promise.resolve()
  const applyMcp = (): Promise<void> => {
    const run = mcpChain.then(async () => {
      if (mcpSettings.enabled && mcpSettings.token()) await mcp.start(mcpSettings.port, mcpSettings.token())
      else await mcp.stop()
      mcpBroadcast()
    })
    mcpChain = run.catch(() => {})
    return run
  }
  const mcpDto = (): McpSettingsDto => ({ enabled: mcpSettings.enabled, port: mcpSettings.port, token: mcpSettings.token(), running: mcp.running, error: mcp.error, lastUsed: mcpLast, encryption: safeStorage.isEncryptionAvailable() })
  const mcpIpc = (ch: string, fn: (input: Record<string, unknown>) => void) => ipcMain.handle(ch, async (_e, input: unknown) => {
    try {
      fn((input && typeof input === 'object' ? input : {}) as Record<string, unknown>)
      await applyMcp()
      return { kind: 'ok', value: mcpDto() }
    } catch (err) { return { kind: 'error', message: msg(err) } }
  })
  ipcMain.handle('mcpSettingsGet', () => mcpDto())
  mcpIpc('mcpSettingsSave', (i) => {
    if (i.port !== undefined && !validPort(i.port)) throw new Error('The port must be a whole number from 1024 to 65535')
    mcpSettings.save({ enabled: i.enabled, port: i.port })
  })
  mcpIpc('mcpNewToken', () => { mcpSettings.newToken() })
  app.on('browser-window-focus', (_e, w) => touchFocus(w.webContents.id))
  // Aceitar waits 18 s: a quit inside that time merges what is pending first (up to 15 s), then really quits. A crash loses nothing: the room stays "Pronto pra ver" and the owner accepts again.
  let flushed = false
  app.on('before-quit', (e) => {
    if (flushed || ![...lifes.values()].some((l) => l.pending)) return
    e.preventDefault(); flushed = true
    void Promise.race([Promise.all([...lifes.values()].map((l) => l.flush().catch(() => {}))), new Promise((r) => setTimeout(r, 15_000))]).finally(() => app.quit())
  })
  app.on('before-quit', () => { void mcp.stop() })

  const closeWindow = (s: WinState) => {
    if (s.answerTimer) clearTimeout(s.answerTimer)
    s.closeAllowed = true
    s.win.close()
  }
  ipcMain.on('quit', (e) => { const s = stateOf(e); if (s) closeWindow(s) })
  ipcMain.on('confirmClose', (e, names: string[]) => {
    const s = stateOf(e)
    if (!s) return
    if (s.answerTimer) clearTimeout(s.answerTimer)
    if (!Array.isArray(names) || names.length === 0) return closeWindow(s)
    const choice = dialog.showMessageBoxSync(s.win, {
      type: 'warning',
      buttons: ['Discard and close', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      message: 'Unsaved changes:\n' + names.map(String).join('\n')
    })
    if (choice === 0) closeWindow(s)
  })

  // The home window (project === null) or the window of one project.
  function createWindow(project: { slug: string; name: string } | null, openPaths: string[]): BrowserWindow {
    let workspace = cwd
    if (project) workspace = projectDir(projectsRoot, project.slug)
    else if (openPaths[0]) {
      try { workspace = statSync(openPaths[0]).isDirectory() ? openPaths[0] : win32.dirname(openPaths[0]) } catch { workspace = win32.dirname(openPaths[0]) }
    }
    const title = project ? `${project.name} — Urus` : 'Urus'
    const win = new BrowserWindow({
      width: 1000,
      height: 700,
      title,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      },
      ...(OFFSCREEN ? { x: -20000, y: -20000, show: false, skipTaskbar: true } : {}),
    })
    if (OFFSCREEN) win.showInactive() // painted like a normal window, but off screen and never activated
    const wc = win.webContents
    const id = wc.id // webContents.id is gone once the window is destroyed
    const s: WinState = {
      win, project, workspace, closeAllowed: false, title, answerTimer: null, search: null,
      term: new Terminal((ch, ...a) => { if (!win.isDestroyed()) wc.send(ch, ...a) }),
    }
    states.set(id, s)
    touchFocus(id)
    if (!project) registry.home = win // project windows are registered by projectOpen

    wc.on('page-title-updated', (e) => { e.preventDefault(); win.setTitle(s.title) }) // the title is ours: "<project> — Urus"
    wc.setVisualZoomLevelLimits(1, 1).catch(() => {}) // rejects when the frame is already gone
    wc.on('before-input-event', (e, i) => {
      if (i.type === 'keyDown' && i.key === 'F12' && !i.control && !i.alt && !i.shift && !i.meta) {
        wc.toggleDevTools()
        e.preventDefault()
      }
      // Alt-H: back to the home window (works while the terminal has focus too)
      if (i.type === 'keyDown' && i.alt && !i.control && !i.shift && !i.meta && i.key.toLowerCase() === 'h') {
        e.preventDefault()
        openHome()
      }
      // Ctrl-+ / Ctrl-- / Ctrl-0 change the editor and terminal font, never the page zoom
      const step = i.type === 'keyDown' && i.control && !i.alt && !i.meta ? FONT_KEYS[i.key] : undefined
      if (step) {
        e.preventDefault()
        wc.send('font-zoom', step)
      }
    })
    wc.on('will-navigate', (e) => e.preventDefault())
    wc.setWindowOpenHandler(() => ({ action: 'deny' }))
    wc.on('will-prevent-unload', (e) => {
      if (s.closeAllowed) return e.preventDefault()
      const choice = dialog.showMessageBoxSync(win, {
        type: 'warning',
        buttons: ['Discard and reload', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        message: 'Unsaved changes will be lost.'
      })
      if (choice === 0) e.preventDefault()
    })
    // Renderer cannot answer close-request when gone or hung: ask in main instead.
    let rendererStuck = false
    wc.on('render-process-gone', () => (rendererStuck = true))
    win.on('unresponsive', () => (rendererStuck = true))
    win.on('responsive', () => (rendererStuck = false))
    wc.on('did-finish-load', () => (rendererStuck = false))
    const askStuck = () => {
      const choice = dialog.showMessageBoxSync(win, {
        type: 'warning',
        buttons: ['Close', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        message: 'Urus is not responding. Close anyway?'
      })
      if (choice === 0) closeWindow(s)
    }
    win.on('close', (e) => {
      if (s.closeAllowed) return
      e.preventDefault()
      if (rendererStuck) return askStuck()
      wc.send('close-request')
      // a renderer that threw at startup never answers: do not trap the user
      if (s.answerTimer) clearTimeout(s.answerTimer)
      s.answerTimer = setTimeout(askStuck, 2000)
    })
    win.on('closed', () => {
      s.term.kill() // this window's shell only
      if (project) { claude.windowClosed(project.slug); runners.get(project.slug)?.halt() } // nobody is left to answer its permission asks
      if (s.search) s.search.cancelled = true
      states.delete(id)
      for (const p of mcpPending.values()) if (p.wc === id) p.reject(new Error('Urus did not answer'))
      const fi = focusOrder.indexOf(id); if (fi >= 0) focusOrder.splice(fi, 1)
      if (project) registry.forget(project.slug, win); else registry.clearHome(win)
    })
    wc.once('did-finish-load', () => { wc.send('open-paths', project ? [] : openPaths); wc.send('mcp-status', mcpStatus()); if (project) pushBoard(project.slug) })
    const query = project ? { project: project.slug } : undefined
    if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL + (project ? `?project=${project.slug}` : ''))
    else win.loadFile(join(__dirname, '../renderer/index.html'), query ? { query } : undefined)
    return win
  }

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    createWindow(null, paths)
    void applyMcp()
  })

  app.on('window-all-closed', () => app.quit())
}
