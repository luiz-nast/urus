// Streamable HTTP MCP server on 127.0.0.1, stateless: a fresh McpServer and transport per request.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { timingSafeEqual } from 'node:crypto'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { z } from 'zod'
import { mcpTools, type McpDeps } from './tools'

export const MAX_BODY = 1 << 20

export interface AuthInput { method?: string; url?: string; host?: string; origin?: string; authorization?: string }
export type AuthResult = { ok: true } | { ok: false; status: number; message: string }

const same = (a: string, b: string): boolean => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

// Every trust check for a request, in one pure function. An empty token never authorizes anything.
export function authorize(r: AuthInput, port: number, token: string): AuthResult {
  const no = (status: number, message: string): AuthResult => ({ ok: false, status, message })
  if (r.origin !== undefined) return no(403, 'Requests from a browser are refused')
  if (r.host !== `127.0.0.1:${port}` && r.host !== `localhost:${port}`) return no(403, 'Wrong Host header')
  const m = /^Bearer (.+)$/.exec(r.authorization ?? '')
  if (!token || !m || !same(m[1], token)) return no(401, 'Missing or wrong token')
  if (r.url?.split('?')[0] !== '/mcp') return no(404, 'Not found')
  if (r.method !== 'POST') return no(405, 'Use POST')
  return { ok: true }
}

const reply = (res: ServerResponse, status: number, message: string) => {
  if (res.headersSent) return
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message }, id: null }))
}

// the whole body, capped; null when it is too large
function readBody(req: IncomingMessage): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = []
    let n = 0
    req.on('data', (c: Buffer) => {
      n += c.length
      if (n <= MAX_BODY) parts.push(c); else resolve(null) // the caller answers 413 and then drops the connection
    })
    req.on('end', () => resolve(Buffer.concat(parts)))
    req.on('error', reject)
  })
}

const text = (r: unknown) => r as { content: { type: 'text'; text: string }[]; isError?: boolean }

// zod shapes are what the client sees; tools.ts checks every field again
function build(d: McpDeps): McpServer {
  const t = mcpTools(d)
  const s = new McpServer({ name: 'urus', version: '1.0.0' })
  const ro = { readOnlyHint: true }
  s.registerTool('context', { description: 'What the owner is looking at in Urus right now: window, project, view, active file with cursor, selected text and open tabs.', annotations: ro }, async () => text(await t.context()))
  s.registerTool('read_buffer', { description: 'The text of a file that is open in Urus, with unsaved edits. Fails for a file that is not open.', inputSchema: { path: z.string().describe('Absolute path') }, annotations: ro }, async (i) => text(await t.read_buffer(i)))
  s.registerTool('open_file', { description: 'Open a file in Urus and move the cursor. Shows it to the owner.', inputSchema: { path: z.string().describe('Absolute path'), line: z.number().int().optional(), col: z.number().int().optional() } }, async (i) => text(await t.open_file(i)))
  s.registerTool('projects', { description: 'Every Urus project with its folder and how many cards need the owner, are running, or wait for review.', annotations: ro }, async () => text(await t.projects()))
  s.registerTool('board', { description: 'The Kanban cards of one project.', inputSchema: { project: z.string().describe('Project slug from the projects tool') }, annotations: ro }, async (i) => text(await t.board(i)))
  s.registerTool('card_propose', { description: 'Propose a card for a project. It lands in the Inbox; the owner approves it in Urus and nothing runs before that.', inputSchema: { project: z.string(), title: z.string().describe('Up to 120 characters'), goal: z.string(), acceptance: z.array(z.string()).optional() } }, async (i) => text(await t.card_propose(i)))
  return s
}

export type McpStatus = { running: boolean; port: number; error: string | null }

export class McpController {
  private http: Server | null = null
  private port = 0
  private token = ''
  private gen = 0
  error: string | null = null

  constructor(private deps: (client: string) => McpDeps, private onUse: (client: string) => void) {}

  get running(): boolean { return this.http?.listening === true }

  // (re)start on this port with this token; resolves when listening or failed (the reason is in `error`)
  async start(port: number, token: string): Promise<void> {
    const gen = ++this.gen
    await this.close()
    if (gen !== this.gen) return // stop() or a newer start() came in while the old server closed
    this.port = port
    this.token = token
    this.error = null
    const http = createServer((req, res) => { void this.handle(req, res) })
    this.http = http
    await new Promise<void>((resolve) => {
      http.once('error', (e: NodeJS.ErrnoException) => { this.error = e.code === 'EADDRINUSE' ? `Port ${port} is already in use` : e.message; if (this.http === http) this.http = null; resolve() })
      http.once('close', () => resolve()) // stop() during listen: 'listening' never fires
      http.listen(port, '127.0.0.1', () => resolve())
    })
  }

  async stop(): Promise<void> {
    this.gen++
    await this.close()
  }

  private async close(): Promise<void> {
    const h = this.http
    this.http = null
    this.error = null
    if (!h) return
    h.closeAllConnections()
    await new Promise<void>((resolve) => h.close(() => resolve()))
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const a = authorize({ method: req.method, url: req.url, host: req.headers.host, origin: req.headers.origin, authorization: req.headers.authorization }, this.port, this.token)
    if (!a.ok) return reply(res, a.status, a.message)
    try {
      const raw = await readBody(req)
      if (raw === null) { res.once('finish', () => req.destroy()); return reply(res, 413, 'Body too large') }
      let body: unknown
      try { body = JSON.parse(raw.toString('utf8')) } catch { return reply(res, 400, 'Invalid JSON') }
      const ua = String(req.headers['user-agent'] ?? '').split(/[\s(]/)[0].slice(0, 60)
      const client = ua || 'An MCP client'
      this.onUse(client)
      const server = build(this.deps(client))
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
      res.on('close', () => { void transport.close(); void server.close() })
      await server.connect(transport)
      await transport.handleRequest(req, res, body)
    } catch (e) {
      reply(res, 500, e instanceof Error ? e.message : 'Server error')
    }
  }
}
