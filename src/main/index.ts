import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, safeStorage, shell, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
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

const FONT_KEYS: Record<string, 'in' | 'out' | 'reset'> = { '+': 'in', '=': 'in', '-': 'out', _: 'out', '0': 'reset' }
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
  answerTimer: NodeJS.Timeout | null
  search: { cancelled: boolean } | null
}

if (!app.requestSingleInstanceLock({ paths })) {
  app.quit()
} else {
  const states = new Map<number, WinState>()
  const registry = new WindowRegistry<BrowserWindow>()
  const projects = new ProjectStore(projectsRoot)
  const stateOf = (e: IpcMainEvent | IpcMainInvokeEvent) => states.get(e.sender.id)
  const focusWin = (w: BrowserWindow) => {
    if (w.isMinimized()) w.restore()
    w.focus()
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
  app.on('before-quit', () => { for (const s of states.values()) s.term.kill() })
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
  ipcMain.handle('projectsStrip', () => projects.strip())
  ipcMain.handle('layoutApply', (_e, op: unknown) => {
    if (!op || typeof op !== 'object' || typeof (op as LayoutOp).op !== 'string') return { kind: 'error', message: 'Invalid request' }
    try { return projects.apply(op as LayoutOp) } catch (e) { return { kind: 'error', message: msg(e) } }
  })
  ipcMain.handle('layoutRestore', (_e, layout: unknown) => projects.restore(layout))
  ipcMain.handle('projectCreate', async (e, input: unknown) => {
    if (!input || typeof input !== 'object') return { kind: 'error', message: 'Invalid request' }
    try { return await projects.create(input as CreateInput, gitDeps(stateOf(e)?.win)) } catch (err) { return { kind: 'error', message: msg(err) } }
  })
  ipcMain.handle('projectDelete', async (_e, slug: unknown) => {
    if (!validSlug(slug)) return { kind: 'error', message: 'Invalid project name' }
    if (registry.projectSlugs().includes(slug)) return { kind: 'error', message: 'Close the window of this project first, then delete it.' }
    return projects.deleteProject(slug, (p) => shell.trashItem(p))
  })
  ipcMain.handle('projectOpen', (_e, slug: unknown) => {
    if (!validSlug(slug)) return false
    const info = projects.state().projects.find((p) => p.slug === slug)
    if (!info || !existsSync(projectDir(projectsRoot, slug))) return false
    projects.touchOpened(slug)
    registry.openProject(slug, () => createWindow({ slug, name: info.name }, []), focusWin)
    return true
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
      }
    })
    const wc = win.webContents
    const id = wc.id // webContents.id is gone once the window is destroyed
    const s: WinState = {
      win, project, workspace, closeAllowed: false, answerTimer: null, search: null,
      term: new Terminal((ch, ...a) => { if (!win.isDestroyed()) wc.send(ch, ...a) }),
    }
    states.set(id, s)
    if (!project) registry.home = win // project windows are registered by projectOpen

    wc.on('page-title-updated', (e) => { e.preventDefault(); win.setTitle(title) }) // the title is ours: "<project> — Urus"
    wc.setVisualZoomLevelLimits(1, 1).catch(() => {}) // rejects when the frame is already gone
    wc.on('before-input-event', (e, i) => {
      if (i.type === 'keyDown' && i.key === 'F12' && !i.control && !i.alt && !i.shift && !i.meta) {
        wc.toggleDevTools()
        e.preventDefault()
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
      if (s.search) s.search.cancelled = true
      states.delete(id)
      if (project) registry.forget(project.slug, win); else registry.clearHome(win)
    })
    wc.once('did-finish-load', () => wc.send('open-paths', project ? [] : openPaths))
    const query = project ? { project: project.slug } : undefined
    if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL + (project ? `?project=${project.slug}` : ''))
    else win.loadFile(join(__dirname, '../renderer/index.html'), query ? { query } : undefined)
    return win
  }

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    createWindow(null, paths)
  })

  app.on('window-all-closed', () => app.quit())
}
