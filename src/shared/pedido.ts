// The room that waits for the owner before it opens, as plain data: the brain's open question (Task.ask) or the plan to approve.
// Pure, pt-BR text for the owner. No DOM. The renderer only draws it (src/renderer/sessions/pedido.ts).
import { ASK_CAP, type BoardSnap } from './board'
import { ROOM_LABEL } from './sessions'

export interface PedidoView {
  id: string; title: string; branch: string; label: string
  kind: 'ask' | 'plan'
  deep: boolean // the owner already asked for more questions: no cap, no "Me interroga"
  head: string // "Pergunta 2 de 3" or "O plano, em 4 fatias"
  ask: { text: string; options: { text: string; rec: boolean }[] } | null // "Outra coisa" is the screen's own, never one of the options
  plan: { n: number; id: string; title: string; command: string; fresh: boolean }[] // fresh: a check Urus did not detect in the project, so the brain wrote it
  summary: string; risks: string[]; assumptions: string[]
  now: string; next: string // "Agora:" and "E agora?"
}

const OTHER = /^\s*(outra coisa|something else|other)\s*\.?\s*$/i

export function buildPedido(s: Pick<BoardSnap, 'tasks' | 'cards' | 'views' | 'checks'>, id: string): PedidoView | null {
  const t = s.tasks.find((x) => x.id === id)
  const v = s.views[id]
  if (!t || !v || v.stage !== 'shaping') return null
  const props = s.cards.filter((c) => c.taskId === id && c.proposed && c.status === 'inbox')
  if (!props.length && !t.ask) return null
  const base = { id, title: t.title, branch: t.branch || `urus/${id}`, label: ROOM_LABEL.needs, deep: t.deep, summary: t.summary, risks: t.risks, assumptions: t.assumptions }
  if (props.length) {
    const seen = new Set(s.checks.map((d) => d.command))
    const plan = props.map((c, i) => ({ n: i + 1, id: c.id, title: c.title, command: c.check?.command ?? '', fresh: !!c.check && !seen.has(c.check.command) }))
    const fresh = plan.some((p) => p.fresh)
    return { ...base, kind: 'plan', head: `O plano, em ${plan.length} ${plan.length === 1 ? 'fatia' : 'fatias'}`, ask: null, plan,
      now: `O plano está pronto, em ${plan.length} ${plan.length === 1 ? 'fatia' : 'fatias'}. É só leitura: nada mudou nos seus arquivos.`,
      next: `Aprovar abre a sala: o builder começa a fatia 1 e o Urus roda a prova de cada fatia.${fresh ? ' Um comando novo roda no seu computador, então leia antes de aprovar.' : ''}` }
  }
  const a = t.ask!
  const own = a.options.filter((o) => !OTHER.test(o))
  const options = own.map((text, i) => ({ text, rec: i === (a.pick < own.length ? a.pick : 0) }))
  return { ...base, kind: 'ask', head: t.deep ? `Pergunta ${a.n}` : `Pergunta ${a.n} de ${ASK_CAP}`, ask: { text: a.text, options }, plan: [],
    now: `O cérebro fez a pergunta ${a.n}${t.deep ? '' : ` de ${ASK_CAP}`} e espera a sua resposta.`,
    next: 'Escolha uma resposta e confirme. Começar já aceita as marcadas e abre a sala; o resto vira suposição.' }
}
