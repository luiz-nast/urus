import { App } from './app'
import { setupVim } from './vim'
import { View } from './view'

const urus = window.urus
// everything is synchronous: main sends the initial paths on did-finish-load
const view = new View(document.getElementById('app')!)
const app = new App(urus, view)
view.bind(app)
setupVim(app)
urus.onOpenPaths((paths) => { void app.openPaths(paths) })
urus.onCloseRequest(() => app.handleCloseRequest())
