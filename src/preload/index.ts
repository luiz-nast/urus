import { contextBridge, ipcRenderer } from 'electron'
import type { UrusApi } from '../shared/api'

const api: UrusApi = {
  listDir: (path) => ipcRenderer.invoke('listDir', path),
  listFiles: (root) => ipcRenderer.invoke('listFiles', root),
  getWorkspace: () => ipcRenderer.invoke('getWorkspace'),
  pickFolder: () => ipcRenderer.invoke('pickFolder'),
  readFile: (path) => ipcRenderer.invoke('readFile', path),
  writeFile: (req) => ipcRenderer.invoke('writeFile', req),
  resolvePath: (input, baseDir) => ipcRenderer.invoke('resolvePath', input, baseDir),
  showOpenDialog: () => ipcRenderer.invoke('showOpenDialog'),
  onOpenPaths: (cb) => void ipcRenderer.on('open-paths', (_e, paths: string[]) => cb(paths)),
  onCloseRequest: (cb) => void ipcRenderer.on('close-request', () => cb()),
  confirmClose: (names) => ipcRenderer.send('confirmClose', names),
  quit: () => ipcRenderer.send('quit')
}

contextBridge.exposeInMainWorld('urus', api)
