// The Chef tab, as plain data: what each level of "Quanto gastar" and "Quanto me perguntar" means underneath, and the one-line summary.
// Pure, pt-BR text for the owner. No DOM, no Node.
import type { TaskMode, TriageRoute } from './board'
import type { Asking } from './triagem'
import type { Autonomy } from './review'

// ---- Quanto gastar por pedido: the budget of one slice (card) and of one room (a chat with the chef is capped by it too), in US$ ----
export const SPEND = [
  { id: 'pouco', label: 'Pouco', card: 1, room: 3 },
  { id: 'normal', label: 'Normal', card: 2, room: 5 }, // the defaults of the project
  { id: 'muito', label: 'Muito', card: 5, room: 15 },
] as const
export type SpendId = (typeof SPEND)[number]['id']

/** The level a saved pair matches, or 'custom' ("Personalizado"): a value saved by hand is never rounded to a level. */
export const spendOf = (card: number, room: number): SpendId | 'custom' => SPEND.find((s) => s.card === card && s.room === room)?.id ?? 'custom'
/** "US$ 2", "US$ 0,50" */
export const usd = (n: number): string => `US$ ${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')}`

// ---- Quanto me perguntar ----
export const ASKING_LEVELS: { id: Asking; label: string; hint: string; say: string }[] = [
  { id: 'essencial', label: 'Só o essencial', hint: 'Prefere começar já quando o pronto é claro. Quando precisa conversar, o chef recomenda e só te mostra o plano.', say: 'O chef só te chama no plano.' },
  { id: 'plano', label: 'Me mostra o plano', hint: 'O pedido pequeno e claro começa já. O resto vira conversa, e você vê o plano antes de qualquer fatia.', say: 'O pedido pequeno começa já; o resto passa pelo plano.' },
  { id: 'tudo', label: 'Me pergunta tudo', hint: 'Todo pedido vira conversa com o chef, até o pequeno. Nada começa sem você falar.', say: 'Agora o chef conversa com você em todo pedido.' },
]

export interface AskingPlan {
  skipTriage: boolean // the triage does not run: the room is a conversation
  mode: TaskMode // quick: a dev starts at once; interview: the chef talks first
  deep: boolean // the chef may ask questions; false: he recommends an answer for every open point and goes to the plan
  autoApprove: false // no level approves a plan, a new check or a command written by an agent alone: Pode fazer always waits for the owner
  autonomy: Autonomy | null // what the level sets for edits inside the room copy; null leaves the saved one
}

/** What one level does with the route the triage picked. "Me pergunta tudo" beats "faço já"; only a trusted project gets edits (the server refuses it anyway). */
export function askingPlan(level: Asking, route: TriageRoute, trusted: boolean): AskingPlan {
  const autonomy: Autonomy | null = level !== 'tudo' && trusted ? 'edits' : null
  if (level === 'tudo' || route === 'conversar') return { skipTriage: level === 'tudo', mode: 'interview', deep: level !== 'essencial', autoApprove: false, autonomy }
  return { skipTriage: false, mode: 'quick', deep: false, autoApprove: false, autonomy }
}

/** The autonomy a room copy really gets: whatever the owner saved (even Perguntar) wins; nothing saved (null) falls back to what the asking level gives; never in an untrusted project. */
export const autonomyFor = (saved: Autonomy | null, level: Asking, trusted: boolean): Autonomy => (!trusted ? 'ask' : saved ?? askingPlan(level, 'conversar', true).autonomy ?? 'ask')

const TAIL: Record<Asking, string> = { tudo: 'te pergunto tudo', plano: 'te mostro o plano antes', essencial: 'só te chamo no plano' }
/** "Hoje: até US$ 2 por pedido, 2 salas juntas, te mostro o plano antes." */
export function chefSummary(s: { card: number; parallel: number; asking: Asking }): string {
  return `Hoje: até ${usd(s.card)} por pedido, ${s.parallel === 1 ? '1 sala por vez' : `${s.parallel} salas juntas`}, ${TAIL[s.asking]}.`
}
