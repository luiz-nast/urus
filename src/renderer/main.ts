import './styles.css'
import { App } from './app'
import { setupVim } from './vim'
import { View } from './view'

const urus = window.urus
// everything is synchronous: main sends the initial paths on did-finish-load
const view = new View(document.getElementById('app')!)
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
urus.onOpenPaths((paths) => { void app.openPaths(paths) })
urus.onCloseRequest(() => app.handleCloseRequest())
