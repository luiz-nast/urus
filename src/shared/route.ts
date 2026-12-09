// Which screen shows a room, and the problem card of the Sala. Pure, pt-BR text for the owner. No DOM.
// routeOf is total: every room lands on one of the five screens, never on a fallback. The old Task view has no route any more.
import type { AskDto, BoardSnap } from './board'
import { oneLine, type Who } from './andar'
import { buildPedido } from './pedido'
import { isReviewRoom } from './pronto'
import { polishing, checkFailed, TIMEOUT, type NeedKind } from './tasks'

export type Route = 'room' | 'pedido' | 'review' | 'lapidar' | 'mesa'
type Src = Pick<BoardSnap, 'tasks' | 'cards' | 'views' | 'checks'>

/** seat: a desk of the room is open (the Mesa); review: the owner asked to see the Review of a room that still has a problem. */
export function routeOf(s: Src, id: string, o: { seat?: boolean; review?: boolean } = {}): Route {
  const t = s.tasks.find((x) => x.id === id)
  const v = s.views[id]
  if (!t || !v) return 'room'
  if (polishing(t) && v.needs.every((n) => n.kind === 'review')) return 'lapidar' // Lapidar goes round: the rounds, not the Review (a need of the owner comes first)
  if (buildPedido(s, id)) return 'pedido' // the room waits for the owner before it opens: the chef's question or the plan
  if (isReviewRoom(s, id) || (o.review && s.cards.some((c) => c.taskId === id && c.status === 'review'))) return 'review'
  return o.seat ? 'mesa' : 'room'
}

// ---- the problem card ----
export type ProblemKind = 'check' | 'timeout' | 'error' | 'nocommit' | 'nested' | 'conflict' | 'finding' | 'permission' | 'stopped'
export interface Problem {
  kind: ProblemKind
  cardId: string; askId: string
  n: number // the slice, 1 based; 0 without one
  who: Who // whose face carries the title
  title: string; now: string; next: string // the heading, "Agora:" and "E agora?"
}

const NEED_KINDS: NeedKind[] = ['failure', 'timeout', 'stopped', 'conflict', 'finding', 'permission']
const NO_COMMIT_OLD = /nenhum commit|no git commit yet/i
const NESTED = /dentro de outro reposit/i
const plain = (s: string): string => s.replace(/(?:[A-Za-z]:[\\/]|\/)(?:[^\s\\/:"'<>|]+[\\/])+([^\s\\/:"'<>|]+)/g, '$1')
const cut = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + '…' : s)

/** The line of a permission ask, in pt-BR: the SDK writes it in English. */
export function askPt(title: string, tool = ''): string {
  const t = title.trim()
  if (/^quer /i.test(t)) return t
  const m = /^(?:claude\s+)?wants to (run|use|edit|write|create|read|delete|fetch|search)\s*(.*)$/i.exec(t)
  const verb: Record<string, string> = { run: 'rodar', use: 'usar', edit: 'editar', write: 'escrever', create: 'criar', read: 'ler', delete: 'apagar', fetch: 'buscar', search: 'procurar' }
  if (m) { const rest = m[2].replace(/^an? /i, '').replace(/^command$/i, 'um comando').trim(); return `Quer ${verb[m[1].toLowerCase()]}${rest ? ' ' + rest : ''}` }
  return tool ? `Quer usar ${tool}` : t || 'Pede uma licença'
}

/** The problems of one room, the most urgent first (the board already ranks them); the slice the owner picked goes first. */
export function problemsOf(s: Pick<BoardSnap, 'tasks' | 'cards' | 'views' | 'asks'>, id: string, step = ''): Problem[] {
  const t = s.tasks.find((x) => x.id === id)
  const v = s.views[id]
  if (!t || !v) return []
  const out: Problem[] = []
  for (const nd of v.needs) {
    if (!NEED_KINDS.includes(nd.kind)) continue
    const c = nd.cardId ? s.cards.find((x) => x.id === nd.cardId) : undefined
    const n = c ? v.steps.findIndex((x) => x.id === c.id) + 1 : 0
    const sl = n ? `Fatia ${n}` : ''
    const at = { cardId: nd.cardId, askId: nd.askId, n }
    const reason = plain(c?.reason ?? nd.detail ?? '')
    if (nd.kind === 'conflict') {
      const k = t.conflictFiles.length
      out.push({ ...at, kind: 'conflict', who: 'reviewer', title: `${t.id} não mescla em ${t.base || 'main'}`, now: `${k ? `${k} ${k === 1 ? 'arquivo mudou' : 'arquivos mudaram'}` : 'Alguns arquivos mudaram'} nos dois lados. Nada se perdeu: o trabalho está seguro na branch.`, next: 'Resolva no editor e conclua a mesclagem, ou cancele e tente mais tarde.' })
    } else if (nd.kind === 'stopped') {
      out.push({ ...at, kind: 'stopped', who: 'brain', title: 'O chef parou sem plano', now: nd.detail || 'O chef parou antes de escrever o plano.', next: 'Tentar de novo: o chef volta a ler o código e escreve o plano.' })
    } else if (nd.kind === 'permission') {
      const a: AskDto | undefined = s.asks.find((x) => x.id === nd.askId) ?? s.asks.find((x) => x.cardId === nd.cardId)
      out.push({ ...at, askId: a?.id ?? '', kind: 'permission', who: 'builder', title: `${sl ? sl + ': ' : ''}o dev pede licença`, now: `${a ? askPt(a.title, a.tool) : 'Quer rodar um comando'}. Ele trabalha numa cópia própria, então seus arquivos ficam intactos.`, next: 'Aperte a tecla para armar o botão e Enter para responder. Esc cancela.' })
    } else if (nd.kind === 'finding') {
      const g = (c?.findings ?? []).filter((f) => f.severity === 'high' && !f.dismissed)
      out.push({ ...at, kind: 'finding', who: 'reviewer', title: `${sl ? sl + ': ' : ''}a leitura achou um problema grave`, now: `A leitura marcou ${g.length > 1 ? `${g.length} problemas graves` : 'um problema grave'} nesta fatia, abaixo. Nada foi mesclado.`, next: 'Mande um recado pro dev corrigir, ou dispense o achado se não é um problema.' })
    } else if (c && c.status === 'review' && checkFailed(c)) {
      const runs = c.evidence.filter((x) => x.command === c.check?.command).length
      out.push({ ...at, kind: 'check', who: 'builder', title: `${sl ? sl + ': ' : ''}o check falhou`, now: `O check "${plain(c.check?.command ?? '')}" ainda falha${runs ? ` depois de ${runs} ${runs === 1 ? 'tentativa' : 'tentativas'}` : ''}. O dev parou. Nada foi mesclado e seus arquivos estão intactos.`, next: 'Tentar de novo manda o dev recomeçar a fatia. Se o erro é do teste, edite o check.' })
    } else if (NESTED.test(reason)) {
      out.push({ ...at, kind: 'nested', who: 'builder', title: 'Esta pasta está dentro de outro repositório', now: 'O Urus não cria a cópia de trabalho aqui sem a sua licença, para não mexer no repositório de fora.', next: 'Criar repositório aqui faz o git init desta pasta e o primeiro commit. Ou abra a pasta do repositório de fora.' })
    } else if (NO_COMMIT_OLD.test(reason)) {
      out.push({ ...at, kind: 'nocommit', who: 'builder', title: `${sl ? sl + ': ' : ''}faltava o primeiro commit`, now: 'O projeto ainda não tinha commit, então a sala não teve de onde partir. Nada foi mesclado.', next: 'Tentar de novo: o Urus faz o primeiro commit sozinho e o dev começa a fatia.' })
    } else if (nd.kind === 'timeout' || reason === TIMEOUT) {
      out.push({ ...at, kind: 'timeout', who: 'builder', title: `${sl ? sl + ': ' : ''}passou do tempo limite`, now: 'O dev ficou 20 min sem deixar o check verde. Nada se perdeu.', next: 'Tentar de novo começa a fatia num processo novo. Se o problema é o check, edite o check.' })
    } else {
      out.push({ ...at, kind: 'error', who: 'builder', title: `${sl ? sl + ': ' : ''}o dev parou`, now: `${cut(reason || 'A fatia falhou', 220)}. Nada foi mesclado e seus arquivos estão intactos.`, next: 'Tentar de novo começa a fatia num processo novo. Se o problema é o check, edite o check.' })
    }
  }
  const first = step ? out.findIndex((p) => p.cardId === step) : -1
  if (first > 0) out.unshift(...out.splice(first, 1))
  return out
}
