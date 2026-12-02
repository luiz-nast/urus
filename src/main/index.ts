import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, safeStorage } from 'electron'
import { join, win32 } from 'node:path'
import { launchCwd, pathsFromArgv } from './launch'
import { statSync } from 'node:fs'
import { readPreview, readTextFile, writeTextFile } from './fileio'
import { listDir, listFiles } from './files'
import { Terminal } from './pty'
import type { WriteRequest } from '../shared/api'
import { ConnectionStore } from './db/store'
import { DuckSession, type Attachable } from './db/duck'
import type { ConnectionInput } from '../shared/db'

const FONT_KEYS: Record<string, 'in' | 'out' | 'reset'> = { '+': 'in', '=': 'in', '-': 'out', _: 'out', '0': 'reset' }
const rawCwd = process.env.INIT_CWD ?? process.cwd()
const paths = pathsFromArgv(process.argv, app.isPackaged, rawCwd)
const cwd = launchCwd(app.isPackaged, paths.length > 0, rawCwd, app.getPath('home'))

if (!app.requestSingleInstanceLock({ paths })) {
  app.quit()
} else {
  let win: BrowserWindow | null = null
  let closeAllowed = false

  app.on('second-instance', (_e, _argv, _wd, data) => {
    const p = (data as { paths?: string[] } | undefined)?.paths ?? []
    win?.webContents.send('open-paths', p)
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })

  ipcMain.handle('readFile', (_e, path: string) => readTextFile(path))
  ipcMain.handle('readPreview', (_e, path: unknown, maxBytes: unknown) => readPreview(path, maxBytes))
  ipcMain.handle('writeFile', (_e, req: WriteRequest) => writeTextFile(req))
  ipcMain.handle('resolvePath', (_e, input: string, baseDir: string | null) => win32.resolve(baseDir ?? cwd, input))
  // workspace: folder of the first file from argv, else the launch cwd
  let workspace = cwd
  if (paths[0]) {
    try { workspace = statSync(paths[0]).isDirectory() ? paths[0] : win32.dirname(paths[0]) } catch { workspace = win32.dirname(paths[0]) }
  }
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
  const duck = new DuckSession((m) => { if (win && !win.isDestroyed()) win.webContents.send('db-status', m) })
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
  ipcMain.handle('getWorkspace', () => workspace)
  ipcMain.handle('pickFolder', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openDirectory'], defaultPath: workspace })
    if (r.canceled || r.filePaths.length === 0) return null
    workspace = r.filePaths[0]
    return workspace
  })
  const term = new Terminal((ch, ...a) => { if (win && !win.isDestroyed()) win.webContents.send(ch, ...a) })
  ipcMain.handle('termStart', (_e, cols: unknown, rows: unknown) => term.start(workspace, cols, rows))
  ipcMain.on('termWrite', (_e, data: unknown) => term.write(data))
  ipcMain.on('termResize', (_e, cols: unknown, rows: unknown) => term.resize(cols, rows))
  app.on('before-quit', () => term.kill())
  ipcMain.handle('readClipboard', () => clipboard.readText())
  ipcMain.handle('writeClipboard', (_e, text: unknown) => { if (typeof text === 'string') clipboard.writeText(text) })
  ipcMain.handle('showOpenDialog', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openFile'] })
    return r.canceled || r.filePaths.length === 0 ? null : r.filePaths[0]
  })
  let answerTimer: NodeJS.Timeout | null = null
  const closeWindow = () => {
    if (answerTimer) clearTimeout(answerTimer)
    closeAllowed = true
    win?.close()
  }
  ipcMain.on('quit', closeWindow)
  ipcMain.on('confirmClose', (_e, names: string[]) => {
    if (answerTimer) clearTimeout(answerTimer)
    if (names.length === 0) return closeWindow()
    const choice = dialog.showMessageBoxSync(win!, {
      type: 'warning',
      buttons: ['Discard and close', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      message: 'Unsaved changes:\n' + names.join('\n')
    })
    if (choice === 0) closeWindow()
  })

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    win = new BrowserWindow({
      width: 1000,
      height: 700,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })
    const wc = win.webContents
    wc.setVisualZoomLevelLimits(1, 1)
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
      if (closeAllowed) return e.preventDefault()
      const choice = dialog.showMessageBoxSync(win!, {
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
      const choice = dialog.showMessageBoxSync(win!, {
        type: 'warning',
        buttons: ['Close', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        message: 'Urus is not responding. Close anyway?'
      })
      if (choice === 0) closeWindow()
    }
    win.on('close', (e) => {
      if (closeAllowed) return
      e.preventDefault()
      if (rendererStuck) return askStuck()
      wc.send('close-request')
      // a renderer that threw at startup never answers: do not trap the user
      if (answerTimer) clearTimeout(answerTimer)
      answerTimer = setTimeout(askStuck, 2000)
    })
    win.on('closed', () => { term.kill(); win = null })
    wc.once('did-finish-load', () => wc.send('open-paths', paths))
    if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
    else win.loadFile(join(__dirname, '../renderer/index.html'))
  })

  app.on('window-all-closed', () => app.quit())
}
