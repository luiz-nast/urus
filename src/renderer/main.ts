import './tokens.css'
import './kit.css'
import './shell.css'
import './editor.css'
import './db.css'
import './dialogs.css'
import './projects.css'
import './sessions.css'
import { installKit } from './kit'
import { App } from './app'
import { setupVim } from './vim'
import { View } from './view'
import { installMcpBridge } from './mcpbridge'

installKit()
// design review hook: the screenshot harness dispatches this to open the kit sheet
window.addEventListener('urus:kit', () => void import('./kitdemo').then((k) => k.showKit()))
const urus = window.urus
// everything is synchronous: main sends the initial paths on did-finish-load
// ?project=<slug> marks a project window; main decides what that slug means and resolves its folder
const slug = new URLSearchParams(location.search).get('project')
const view = new View(document.getElementById('app')!, slug)
const app = new App(urus, view)
view.bind(app)
setupVim(app, view, view)
// a file dropped outside the editor must not navigate the window
for (const ev of ['dragover', 'drop']) document.addEventListener(ev, (e) => e.preventDefault())
// reload with unsaved tabs: ask (main resolves it; authorized closes are let through there)
window.addEventListener('beforeunload', (e) => {
  if (app.store.dirtyTabs().length > 0) e.returnValue = false
})
urus.getWorkspace().then((w) => view.setWorkspace(w), () => {})
urus.onOpenPaths((paths) => { if (paths.length > 0) view.showEditor(); void app.openPaths(paths) })
if (slug) void urus.getProject().then((p) => { if (p) view.setProjectName(p.name) }, () => {})
urus.onCloseRequest(() => app.handleCloseRequest())
installMcpBridge(urus, app, view)
urus.onMcpStatus((s) => view.setMcp(s))
