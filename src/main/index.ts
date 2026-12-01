import { app, BrowserWindow, dialog, ipcMain, Menu } from 'electron'
import { join, win32 } from 'node:path'
import { pathsFromArgv } from './launch'
import { readTextFile, writeTextFile } from './fileio'
import type { WriteRequest } from '../shared/api'

const cwd = process.env.INIT_CWD ?? process.cwd()
const paths = pathsFromArgv(process.argv, app.isPackaged, cwd)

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
  ipcMain.handle('writeFile', (_e, req: WriteRequest) => writeTextFile(req))
  ipcMain.handle('resolvePath', (_e, input: string, baseDir: string | null) => win32.resolve(baseDir ?? cwd, input))
  ipcMain.handle('showOpenDialog', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openFile'] })
    return r.canceled || r.filePaths.length === 0 ? null : r.filePaths[0]
  })
  const closeWindow = () => {
    closeAllowed = true
    win?.close()
  }
  ipcMain.on('quit', closeWindow)
  ipcMain.on('confirmClose', (_e, names: string[]) => {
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
    wc.on('before-input-event', (e, i) => {
      if (i.type === 'keyDown' && i.key === 'F12' && !i.control && !i.alt && !i.shift && !i.meta) {
        wc.toggleDevTools()
        e.preventDefault()
      }
    })
    win.on('close', (e) => {
      if (closeAllowed) return
      e.preventDefault()
      wc.send('close-request')
    })
    win.on('closed', () => (win = null))
    wc.once('did-finish-load', () => wc.send('open-paths', paths))
    if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
    else win.loadFile(join(__dirname, '../renderer/index.html'))
  })

  app.on('window-all-closed', () => app.quit())
}
