import { contextBridge, ipcRenderer } from 'electron'
import type { UrusApi } from '../shared/api'

const api: UrusApi = {
  dbList: () => ipcRenderer.invoke('dbList'),
  dbSave: (input) => ipcRenderer.invoke('dbSave', input),
  dbDelete: (id) => ipcRenderer.invoke('dbDelete', id),
  dbTest: (input) => ipcRenderer.invoke('dbTest', input),
  dbSchema: (id) => ipcRenderer.invoke('dbSchema', id),
  dbQuery: (id, sql) => ipcRenderer.invoke('dbQuery', id, sql),
  onDbStatus: (cb) => void ipcRenderer.on('db-status', (_e, m: string) => cb(m)),
  termStart: (cols, rows) => ipcRenderer.invoke('termStart', cols, rows),
  termWrite: (data) => ipcRenderer.send('termWrite', data),
  termResize: (cols, rows) => ipcRenderer.send('termResize', cols, rows),
  onTermData: (cb) => void ipcRenderer.on('term-data', (_e, d: string) => cb(d)),
  onTermExit: (cb) => void ipcRenderer.on('term-exit', (_e, code: number) => cb(code)),
  readClipboard: () => ipcRenderer.invoke('readClipboard'),
  writeClipboard: (text) => ipcRenderer.invoke('writeClipboard', text),
  listDir: (path) => ipcRenderer.invoke('listDir', path),
  listFiles: (root) => ipcRenderer.invoke('listFiles', root),
  getWorkspace: () => ipcRenderer.invoke('getWorkspace'),
  pickFolder: () => ipcRenderer.invoke('pickFolder'),
  readFile: (path) => ipcRenderer.invoke('readFile', path),
  readPreview: (path, maxBytes) => ipcRenderer.invoke('readPreview', path, maxBytes),
  writeFile: (req) => ipcRenderer.invoke('writeFile', req),
  resolvePath: (input, baseDir) => ipcRenderer.invoke('resolvePath', input, baseDir),
  showOpenDialog: () => ipcRenderer.invoke('showOpenDialog'),
  onOpenPaths: (cb) => void ipcRenderer.on('open-paths', (_e, paths: string[]) => cb(paths)),
  onFontZoom: (cb) => void ipcRenderer.on('font-zoom', (_e, step: 'in' | 'out' | 'reset') => cb(step)),
  onCloseRequest: (cb) => void ipcRenderer.on('close-request', () => cb()),
  confirmClose: (names) => ipcRenderer.send('confirmClose', names),
  quit: () => ipcRenderer.send('quit')
}

contextBridge.exposeInMainWorld('urus', api)
