// Handlers of the `urus` MCP tools. They only see McpDeps, so tests run them with fakes.
// Every input is checked here, whatever the zod shape in server.ts said: this is the trust boundary.
import { win32 } from 'node:path'
import { pathKey } from '../../shared/paths'
import { validSlug } from '../../shared/projects'
import { boardTools, type ToolResult } from '../board/tools'
import type { BoardService } from '../board/service'

export interface Target { id: number; slug: string | null; name: string; root: string }
export interface ProjectRow { slug: string; name: string; shelf: string; folder: string; open: boolean; needs: number; working: number; review: number }
export type BridgeOp = 'context' | 'buffer' | 'open'

export interface McpDeps {
  windows(): Target[] // every open window, the most recently focused first
  homeWindow(): Target // the home window; opened again when it was closed
  focus(t: Target): void
  ask(t: Target, op: BridgeOp, args: unknown): Promise<unknown> // rejects with "Urus did not answer"
  projects(): ProjectRow[]
  board(slug: string): BoardService | null // null when there is no such project
  moldExists(slug: string, name: string): boolean
  client: string
}

export const MAX_SELECTION = 20_000
const ok = (v: unknown): ToolResult => ({ content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v, null, 1) }] })
const bad = (text: string): ToolResult => ({ content: [{ type: 'text', text }], isError: true })
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

const within = (root: string, path: string): boolean => {
  const r = pathKey(root)
  const p = pathKey(path)
  return p === r || p.startsWith(r.endsWith('\\') ? r : r + '\\')
}
const winPath = (v: unknown): string | null => (typeof v === 'string' && v.length <= 1000 && /^[a-zA-Z]:[\\/]/.test(v) && !v.includes('\0') ? win32.normalize(v) : null)
const posInt = (v: unknown): number | undefined | null => (v === undefined ? undefined : typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 10_000_000 ? v : null)

export function mcpTools(d: McpDeps) {
  const run = async (f: () => Promise<ToolResult> | ToolResult): Promise<ToolResult> => { try { return await f() } catch (e) { return bad(e instanceof Error ? e.message : String(e)) } }

  return {
    context: (): Promise<ToolResult> => run(async () => {
      const t = d.windows()[0]
      if (!t) return bad('No Urus window is open')
      const r = await d.ask(t, 'context', {})
      const c = isObj(r) ? { ...r } : {}
      const sel = c.selection
      if (isObj(sel) && typeof sel.text === 'string') c.selection = { ...sel, text: sel.text.slice(0, MAX_SELECTION) }
      return ok({ window: t.slug ? 'project' : 'home', project: t.slug ? { slug: t.slug, name: t.name, root: t.root } : null, workspace: t.root, ...c })
    }),

    read_buffer: (i: unknown): Promise<ToolResult> => run(async () => {
      const path = isObj(i) ? winPath(i.path) : null
      if (path === null) return bad('path must be an absolute Windows path')
      for (const t of d.windows()) {
        const r = await d.ask(t, 'buffer', { path })
        if (isObj(r) && r.open === true && typeof r.text === 'string') return ok({ path, text: r.text, dirty: r.dirty === true })
      }
      return bad('Not open in Urus. Read it from disk.')
    }),

    open_file: (i: unknown): Promise<ToolResult> => run(async () => {
      if (!isObj(i)) return bad('Send an object')
      const path = winPath(i.path)
      if (path === null) return bad('path must be an absolute Windows path')
      const line = posInt(i.line)
      const col = posInt(i.col)
      if (line === null || col === null) return bad('line and col are whole numbers from 1')
      // the window of the open project whose folder holds the file (the deepest one). Anything else would let a token holder read any file on disk.
      const t = d.windows().filter((t) => t.slug && within(t.root, path)).sort((a, b) => b.root.length - a.root.length)[0]
      if (!t) return bad('That file is not inside an open Urus project')
      d.focus(t)
      const r = await d.ask(t, 'open', { path, line, col, client: d.client })
      if (!isObj(r) || r.opened !== true) return bad(isObj(r) && typeof r.message === 'string' ? r.message : 'Urus could not open that file')
      return ok(`Opened ${path}${line ? ` at line ${line}` : ''} in ${t.slug ? `the ${t.name} window` : 'the home window'}.`)
    }),

    projects: (): Promise<ToolResult> => run(() => ok(d.projects())),

    board: (i: unknown): Promise<ToolResult> => run(() => {
      const slug = isObj(i) ? i.project : undefined
      if (!validSlug(slug)) return bad('project must be a project slug from the projects tool')
      const svc = d.board(slug)
      if (!svc) return bad(`No project called ${slug}`)
      if (svc.corrupt) return bad(`The board of ${slug} is damaged: ${svc.corrupt}`)
      return ok(svc.board.cards.map((c) => ({ id: c.id, title: c.title, status: c.status, agent: c.agent, cost: c.costUsd, note: c.now || c.reason || c.notes[c.notes.length - 1] || '' })))
    }),

    // Goes through card_create, so every field is checked once, in one place. Nothing runs until the owner approves it.
    card_propose: (i: unknown): Promise<ToolResult> => run(() => {
      if (!isObj(i)) return bad('Send an object')
      if (!validSlug(i.project)) return bad('project must be a project slug from the projects tool')
      const svc = d.board(i.project)
      if (!svc) return bad(`No project called ${i.project}`)
      const slug = i.project
      return boardTools(svc, { moldExists: (n) => d.moldExists(slug, n) }).card_create({ title: i.title, goal: i.goal, acceptance: i.acceptance })
    }),
  }
}
export type McpTools = ReturnType<typeof mcpTools>
