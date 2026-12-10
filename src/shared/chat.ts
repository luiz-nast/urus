// Chat view-model: a pure reducer from SDK messages (and a few Urus events) to what the Sessions chat shows.
// No Node or DOM imports; the SDK types are type-only.
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'

export type AskStatus = 'pending' | 'allowed' | 'always' | 'denied'
export type Item =
  | { k: 'user'; id: string; text: string }
  | { k: 'text'; id: string; text: string; streaming: boolean }
  | { k: 'tool'; id: string; name: string; summary: string; detail: string; status: 'running' | 'ok' | 'error'; out: string }
  | { k: 'ask'; id: string; tool: string; title: string; detail: string; status: AskStatus }
  | { k: 'result'; id: string; ok: boolean; cost: number; turns: number; ms: number; text: string }
  | { k: 'notice'; id: string; level: 'info' | 'error'; text: string }

export interface ChatState {
  items: Item[]
  running: boolean
  open: string | null // id of the text item that is still streaming
  cwd: string
  model: string
  keySource: string // apiKeySource of the init message; '' before it arrives
  account: string // subscription type when the SDK knows it
  mode: string
  cost: number // total_cost_usd of the latest result (it is cumulative, never summed)
  rate: string // '' unless the plan limit is near or reached
  limit: string // while a limit is reached: which one in pt-BR ("da semana"), else ''
  resetsAt: number // ms when the reached limit lifts, 0 when unknown
  stopping: boolean // Stop was pressed; the next result says so
  seq: number
}

export type ChatEvent =
  | { t: 'sdk'; m: SDKMessage }
  | { t: 'user'; text: string }
  | { t: 'ask'; id: string; tool: string; title: string; detail: string }
  | { t: 'askDone'; id: string; status: Exclude<AskStatus, 'pending'> }
  | { t: 'running'; on: boolean }
  | { t: 'notice'; level: 'info' | 'error'; text: string }
  | { t: 'account'; account: string }
  | { t: 'mode'; mode: string }
  | { t: 'stopping' }

export const emptyChat = (): ChatState => ({ items: [], running: false, open: null, cwd: '', model: '', keySource: '', account: '', mode: '', cost: 0, rate: '', limit: '', resetsAt: 0, stopping: false, seq: 0 })

export const SIGN_IN_HINT = 'Rode `claude` num terminal e entre de novo, ou ponha uma chave de API nos Ajustes.'
const AUTH_ERRORS = new Set(['authentication_failed', 'oauth_org_not_allowed', 'account_on_hold', 'verification_required', 'billing_error'])
// the words of a plan or model limit in an error text: the plantão climbs a rung at once
export const isQuota = (s: string): boolean => /rate.?limit|usage limit|hit your limit|limit reached|quota|\b429\b|credit balance/i.test(s)
// which limit the SDK named, in the words of the owner
export const limitName = (type?: string): string => (/seven_day/.test(type ?? '') ? 'da semana' : /five_hour/.test(type ?? '') ? 'das 5 horas' : 'do plano')
export const whenBack = (ms: number): string => new Date(ms).toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })
export const limitText = (limit: string, resetsAt: number): string => `Sua conta do Claude bateu no limite ${limit || 'do plano'}.${resetsAt ? ` Volta ${whenBack(resetsAt)}.` : ''}`
const LOGIN_PREFIX = 'O Claude não conseguiu entrar'
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const one = (s: unknown) => String(s ?? '').split('\n')[0]

function shortPath(p: unknown, cwd: string): string {
  const s = String(p ?? '')
  const rel = cwd && s.toLowerCase().startsWith(cwd.toLowerCase()) ? s.slice(cwd.length).replace(/^[\\/]+/, '') : s
  return rel.replace(/\\/g, '/')
}

export function toolSummary(name: string, input: Record<string, unknown>, cwd: string): string {
  switch (name) {
    case 'Read': return `Read ${shortPath(input.file_path, cwd)}`
    case 'Write': return `Wrote ${shortPath(input.file_path, cwd)}`
    case 'Edit': case 'MultiEdit': case 'NotebookEdit': return `Edited ${shortPath(input.file_path ?? input.notebook_path, cwd)}`
    case 'Bash': return `Ran ${cut(one(input.command), 80)}`
    case 'Glob': return `Searched files ${cut(one(input.pattern), 60)}`
    case 'Grep': return `Searched for ${cut(one(input.pattern), 60)}`
    case 'WebFetch': return `Fetched ${cut(one(input.url), 70)}`
    case 'WebSearch': return `Searched the web for ${cut(one(input.query), 60)}`
    case 'Agent': case 'Task': return `Agent: ${cut(one(input.description), 70)}`
    case 'ExitPlanMode': return 'Proposed a plan'
    case 'ToolSearch': return 'Looked up a tool'
    case 'mcp__urus_board__card_create': return `Added a step: ${cut(one(input.title), 70)}`
    case 'mcp__urus_board__task_update': return 'Wrote the plan summary'
    case 'mcp__urus_board__task_ask': return `Asked: ${cut(one(input.question), 70)}`
    case 'mcp__urus_board__board_list': return 'Looked at the board'
    case 'mcp__urus_board__card_update': case 'mcp__urus_board__card_request_review': return 'Updated a step'
    default: return name
  }
}

// What the ask shows under the title: the command, the file, or the plan.
export function askDetail(tool: string, input: Record<string, unknown>): string {
  if (tool === 'Bash' || tool === 'PowerShell') return String(input.command ?? '')
  if (tool === 'ExitPlanMode') return String(input.plan ?? '')
  if (typeof input.file_path === 'string') return input.file_path
  if (typeof input.pattern === 'string') return typeof input.path === 'string' ? `${input.pattern}  em ${input.path}` : input.pattern // Glob, Grep
  if (typeof input.path === 'string') return input.path // LS
  try { return cut(JSON.stringify(input), 400) } catch { return '' }
}

type Block = { type: string; [k: string]: unknown }
const blocksOf = (content: unknown): Block[] => (Array.isArray(content) ? (content as Block[]) : [])

function textOf(content: unknown): string {
  if (typeof content === 'string') return content
  return blocksOf(content).filter((b) => b.type === 'text').map((b) => String(b.text ?? '')).join('\n')
}

type Patch = (itemId: string, f: (it: Item) => Item) => void

export function reduce(prev: ChatState, e: ChatEvent): ChatState {
  const s: ChatState = { ...prev, items: prev.items.slice() }
  const id = (p: string) => `${p}${++s.seq}`
  const patch: Patch = (itemId, f) => {
    const i = s.items.findIndex((x) => x.id === itemId)
    if (i >= 0) s.items[i] = f(s.items[i])
  }
  switch (e.t) {
    case 'user': s.items.push({ k: 'user', id: id('u'), text: e.text }); s.running = true; break
    case 'running': s.running = e.on; if (!e.on) closeStream(s); break
    case 'notice': s.items.push({ k: 'notice', id: id('n'), level: e.level, text: e.text }); break
    case 'account': s.account = e.account; break
    case 'mode': s.mode = e.mode; break
    case 'stopping': s.stopping = true; break
    case 'ask': s.items.push({ k: 'ask', id: e.id, tool: e.tool, title: e.title, detail: e.detail, status: 'pending' }); break
    case 'askDone': patch(e.id, (it) => (it.k === 'ask' ? { ...it, status: e.status } : it)); break
    case 'sdk': return sdk(s, e.m, id, patch)
  }
  return s
}

function closeStream(s: ChatState): void {
  if (s.open === null) return
  const i = s.items.findIndex((x) => x.id === s.open)
  const it = s.items[i]
  if (it?.k === 'text') s.items[i] = { ...it, streaming: false }
  s.open = null
}

function sdk(s: ChatState, m: SDKMessage, id: (p: string) => string, patch: Patch): ChatState {
  const msg = m as unknown as { type: string; subtype?: string; parent_tool_use_id?: string | null; [k: string]: unknown }
  if (msg.parent_tool_use_id) return s // subagent traffic belongs to the Agents tab (P3)
  switch (msg.type) {
    case 'system':
      if (msg.subtype === 'init') {
        s.model = String(msg.model ?? '')
        s.keySource = String(msg.apiKeySource ?? '')
        s.mode = String(msg.permissionMode ?? s.mode)
        s.cwd = String(msg.cwd ?? s.cwd)
      }
      break
    case 'rate_limit_event': {
      const info = (msg.rate_limit_info ?? {}) as { status?: string; rateLimitType?: string; resetsAt?: number }
      const win = limitName(info.rateLimitType)
      const hit = info.status === 'rejected'
      s.rate = info.status === 'allowed_warning' ? `perto do limite ${win}` : hit ? `limite ${win} atingido` : ''
      s.limit = hit ? win : ''
      s.resetsAt = hit && typeof info.resetsAt === 'number' ? (info.resetsAt > 1e12 ? info.resetsAt : info.resetsAt * 1000) : 0
      break
    }
    case 'stream_event': {
      const ev = msg.event as { type?: string; content_block?: Block; delta?: Block }
      if (ev.type === 'content_block_start' && ev.content_block?.type === 'text') {
        closeStream(s)
        const nid = id('t')
        s.items.push({ k: 'text', id: nid, text: String(ev.content_block.text ?? ''), streaming: true })
        s.open = nid
      } else if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' && s.open) {
        const add = String(ev.delta.text ?? '')
        patch(s.open, (it) => (it.k === 'text' ? { ...it, text: it.text + add } : it))
      }
      break
    }
    case 'assistant': {
      const body = msg.message as { content?: unknown }
      const err = msg.error as string | undefined
      for (const b of blocksOf(body.content)) {
        if (b.type === 'text' && !err) {
          const text = String(b.text ?? '')
          if (s.open) { const o = s.open; patch(o, (it) => (it.k === 'text' ? { ...it, text, streaming: false } : it)); s.open = null }
          else s.items.push({ k: 'text', id: id('t'), text, streaming: false })
        } else if (b.type === 'tool_use') {
          const tid = String(b.id)
          const input = (b.input ?? {}) as Record<string, unknown>
          if (!s.items.some((x) => x.id === tid)) {
            s.items.push({ k: 'tool', id: tid, name: String(b.name), summary: toolSummary(String(b.name), input, s.cwd), detail: askDetail(String(b.name), input), status: 'running', out: '' })
          }
        }
      }
      if (err) {
        closeStream(s)
        s.items.push({ k: 'notice', id: id('n'), level: 'error', text: AUTH_ERRORS.has(err) ? `${LOGIN_PREFIX} (${err.replace(/_/g, ' ')}). ${SIGN_IN_HINT}` : err === 'rate_limit' ? `${limitText(s.limit, s.resetsAt)} Tente de novo depois, ou ponha uma chave de API nos Ajustes.` : `O Claude avisou: ${err.replace(/_/g, ' ')}.` })
      }
      break
    }
    case 'user':
      for (const b of blocksOf((msg.message as { content?: unknown }).content)) {
        if (b.type !== 'tool_result') continue
        const out = cut(textOf(b.content), 2000)
        const bad = b.is_error === true
        patch(String(b.tool_use_id), (it) => {
          if (it.k !== 'tool') return it
          let summary = it.summary
          if (it.name === 'Bash') summary += bad ? ` — ${/^Exit code (\d+)/.exec(out)?.[0].toLowerCase() ?? 'failed'}` : ' — exit 0'
          return { ...it, status: bad ? 'error' : 'ok', out, summary }
        })
      }
      break
    case 'result': {
      closeStream(s)
      s.running = false
      s.cost = Number(msg.total_cost_usd ?? s.cost)
      const ok = msg.subtype === 'success' && msg.is_error !== true
      const errors = Array.isArray(msg.errors) ? (msg.errors as string[]).join(' ') : ''
      const why: Record<string, string> = { error_max_budget_usd: 'O orçamento desta sessão acabou.', error_max_turns: 'Parou no limite de turnos.', error_during_execution: 'Parou por um erro.' }
      const text = ok ? '' : s.stopping ? 'Parado por você.' : `${why[String(msg.subtype)] ?? 'Parou.'}${errors ? ' ' + errors : ''}`
      s.items.push({ k: 'result', id: id('r'), ok, cost: s.cost, turns: Number(msg.num_turns ?? 0), ms: Number(msg.duration_ms ?? 0), text })
      s.stopping = false
      break
    }
  }
  return s
}

// A brain thread that is not replying, left nothing after the owner's last word but a failure or a plain reply: it stopped.
// text is what the owner reads in pt-BR; why picks the help (a limit waits for resetsAt, a login needs the terminal).
export interface Stop { why: 'limit' | 'login' | 'other'; text: string; resetsAt: number }
export function stopOf(s: Pick<ChatState, 'items' | 'running' | 'limit' | 'resetsAt'>): Stop | null {
  if (s.running || !s.items.some((it) => it.k !== 'user')) return null
  const from = s.items.map((x) => x.k).lastIndexOf('user')
  const after = s.items.slice(from + 1).reverse()
  const told = after.flatMap((x) => ((x.k === 'text' || x.k === 'notice' || (x.k === 'result' && !x.ok)) && x.text ? [x.text] : []))
  // only failures can name a cause: the brain's own text may just talk about login or rate limits
  const faults = after.flatMap((x) => ((x.k === 'notice' || (x.k === 'result' && !x.ok)) && x.text ? [x.text] : []))
  const quota = (x: string) => isQuota(x) || x.startsWith('Sua conta do Claude bateu')
  const login = (x: string) => x.startsWith(LOGIN_PREFIX) || /authenticat|OAuth|log ?in/i.test(x)
  const said = faults.find(quota) ?? faults.find(login) ?? told[0] ?? '' // the cause outranks the "Parou." result that follows it
  if (!faults.includes(said)) return { why: 'other', resetsAt: 0, text: said ? `O chef parou: ${cut(said, 200)}` : 'O chef parou sem escrever o plano.' }
  if (quota(said)) {
    const resetsAt = s.resetsAt
    return { why: 'limit', resetsAt, text: `${limitText(s.limit, resetsAt)} ${resetsAt ? 'A sala espera e continua sozinha quando der.' : 'Tente de novo depois.'}` }
  }
  if (login(said)) return { why: 'login', resetsAt: 0, text: 'Seu login do Claude expirou. Rode claude num terminal, entre de novo e tente outra vez.' }
  return { why: 'other', resetsAt: 0, text: said ? `O chef parou: ${cut(said, 200)}` : 'O chef parou sem escrever o plano.' }
}
