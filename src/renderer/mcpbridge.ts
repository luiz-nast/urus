import type { UrusApi } from '../shared/api'
import type { App } from './app'
import { toast } from './terminal'
import type { View } from './view'

// Answers main's questions for MCP clients. Main already checked who asks; this only reports what the window shows.
export function installMcpBridge(api: UrusApi, app: App, view: View): void {
  api.onMcpRequest(({ id, op, args }) => {
    void answer(op, (args && typeof args === 'object' ? args : {}) as Record<string, unknown>).then((r) => api.mcpReply(id, r), (e) => api.mcpReply(id, { message: e instanceof Error ? e.message : String(e) }))
  })

  async function answer(op: string, a: Record<string, unknown>): Promise<unknown> {
    const { store } = app
    if (op === 'context') {
      const act = store.active
      const s = view.mcpSnapshot()
      const file = act?.kind === 'file'
      return {
        view: s.view,
        active: file ? { path: act.path, line: s.line, col: s.col, mode: s.mode, dirty: act.dirty } : null,
        selection: file ? s.selection : null,
        tabs: store.tabs.filter((t) => t.kind === 'file').map((t) => ({ path: t.path, dirty: t.dirty })),
      }
    }
    const path = typeof a.path === 'string' ? a.path : ''
    if (op === 'buffer') {
      const t = store.findByPath(path)
      return t && t.kind === 'file' ? { open: true, text: view.getText(t.id), dirty: t.dirty } : { open: false }
    }
    if (op === 'open') {
      // an MCP client opens files that exist; a missing path would otherwise become a new empty buffer
      if (!store.findByPath(path)) { const r = await api.readFile(path); if (r.kind !== 'ok') return { opened: false, message: r.kind === 'missing' ? 'That file does not exist' : r.kind === 'directory' ? 'That is a folder' : 'That file is not valid UTF-8' } }
      await view.openAt(path, typeof a.line === 'number' ? a.line : undefined, typeof a.col === 'number' ? a.col : undefined)
      const t = store.findByPath(path)
      if (!t) return { opened: false, message: app.message || 'Urus could not open that file' }
      toast(typeof a.client === 'string' ? a.client : 'An MCP client', ` opened ${path.slice(path.lastIndexOf('\\') + 1)}`)
      return { opened: true }
    }
    return null
  }
}
