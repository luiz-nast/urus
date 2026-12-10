// The Sala ("a sala") as plain data: the "Pronto quando" board, the slices, the desks, the mural and the two lines "Agora:" and "E agora?".
// Pure, pt-BR text for the owner. No DOM. The renderer only draws it (src/renderer/sessions/room.ts).
import { cheapCard, type BoardSnap, type Card, type Task } from './board'
import { chefDev } from './ptbr'
import { agoraOf, lensName, nowOf, NAME, oneLine, pipsOf, readyText, seatsOf, type AndarRoom, type Pip, type Seat, type Who } from './andar'
import { isNight, labelOf } from './sessions'
import { money } from './format'

export type Speaker = string // Who, 'you' or a lens (its mold name)
export interface Msg { at: number; from: Speaker; to: Speaker | 'all'; text: string; hl: boolean }
export interface RoomSlice { n: number; title: string; st: Pip; tag: string }
export interface RoomView {
  id: string; title: string; branch: string; label: string; room: AndarRoom['room']
  sub: string // "fatia 2 de 3"
  lines: { text: string; st: Pip }[] // "Pronto quando": one line per slice until the real lines come with the plan
  pips: Pip[]; ready: string
  seats: Seat[]; slices: RoomSlice[]
  tv: { file: string; cap: string; at: number } | null // the last photo of the room and its caption; null before the first photo
  previewAsk: string // the command the brain wrote to start the app, waiting for the owner's yes; '' when there is none or the project already has one
  shooting: boolean // the photo of this room is being taken right now
  mural: Msg[] // newest first
  balloon: Msg | null // the newest message between two seated agents
  now: string; next: string
  retry: boolean // the brain stopped without a plan: the room offers "Tentar de novo"
  ro: '' | 'done' | 'parked' // a room that is over (merged) or shelved is only read; parked offers "Retomar"
  running: boolean // a dev works right now: the header menu offers "Parar"
  swap: '' | 'talk' | 'now' // the route can change: a Faço já room turns into a chat (c), a chat starts the work with what the chef has (f)
}

const TAG: Record<Pip, string> = { ok: 'feita', run: 'agora', todo: 'depois', bad: 'travou' }
// the brain has no slices yet: the room shows what comes
const FUTURE: [string, Pip][] = [['Ler o código', 'run'], ['Plano em fatias', 'todo'], ['Primeira fatia', 'todo']]

/** What a history entry of a slice says to the room. English notes of the board are not shown: the status says it. */
export function msgOf(c: Pick<Card, 'title'>, e: { at: number; status: string; note: string; from?: Speaker; to?: Speaker }, n: number, chef: Speaker = 'brain'): Omit<Msg, 'hl'> | null {
  const m = (from: Speaker, to: Speaker | 'all', text: string): Omit<Msg, 'hl'> => ({ at: e.at, from, to, text })
  if (e.from && e.to) return m(e.from, e.to, chefDev(e.note)) // a real recado (an old one may still say cérebro or builder)
  switch (e.status) {
    case 'inbox': return /por você|by you/.test(e.note) ? m('you', chef === 'brain' ? 'brain' : 'builder', c.title) : m(chef, 'builder', `Fatia ${n}: ${c.title}.`)
    case 'ready': return m(chef, 'builder', `Fatia ${n} liberada: ${c.title}.`)
    case 'doing': return m('builder', chef, `Começo a fatia ${n}.`)
    case 'needs': return m('builder', 'you', chefDev(oneLine(e.note)) || `A fatia ${n} espera você.`)
    case 'review': return m('builder', chef, `Fatia ${n} pronta.`)
    case 'done': return m('urus', 'all', `Fatia ${n} aceita.`)
    case 'failed': case 'blocked': return m('builder', chef, chefDev(oneLine(e.note)) || `A fatia ${n} parou.`)
    default: return null
  }
}

export const speakerName = (s: Speaker | 'all'): string => (s === 'you' ? 'você' : s === 'all' ? 'todos' : s === 'urus' ? 'urus' : (NAME as Record<string, string>)[s] ?? lensName(s))

function nextOf(room: AndarRoom, shaping: boolean, quick: boolean, ask = false): string {
  if (room.room !== 'working') return room.you ? 'A sala espera por você.' : 'A sala segue sozinha.'
  const cur = room.pips.indexOf('run')
  const who = room.seats.some((s) => s.agent === 'reviewer') ? 'a leitura lê' : 'a sala segue'
  const tail = ask ? 'Só o botão da foto espera o seu sim, e a sala segue sem ele.' : 'Você não precisa fazer nada.'
  if (shaping) return `Quando o chef terminar o plano, o dev começa a fatia 1. ${tail}`
  if (cur >= 0) return `Quando o check ${quick ? 'passar' : `da fatia ${cur + 1} passar`}, ${who}. ${tail}`
  return `A sala segue sozinha. ${tail}`
}

const cut = (s: string, n: number): string => (s.length > n ? s.slice(0, n - 1) + '…' : s)

/** The command the brain wrote for the photos, when the owner still has to say yes: never when project.json already has one. */
export const previewAskOf = (t: Pick<Task, 'preview'>, hasPreview: boolean): string => (t.preview && !t.preview.ok && !hasPreview ? t.preview.command : '')
export type PhotoSrc = Partial<Pick<BoardSnap, 'shooting' | 'hasPreview'>>
export function buildRoom(s: Pick<BoardSnap, 'tasks' | 'cards' | 'views' | 'reviewing'> & PhotoSrc, id: string): RoomView | null {
  const t = s.tasks.find((x) => x.id === id)
  const v = s.views[id]
  if (!t || !v) return null
  const pips = pipsOf(v)
  const night = v.room === 'working' && isNight(s.cards, t)
  const seats = seatsOf(t, v, pips, s.reviewing.includes(id), night)
  const cur = pips.indexOf('run')
  const shaping = v.stage === 'shaping'
  const mine = v.steps.map((st) => s.cards.find((c) => c.id === st.id)).filter((c): c is Card => !!c)
  const mural = mine
    .flatMap((c, i) => c.history.filter((e) => e.from || !['inbox', 'ready', 'doing'].includes(e.status) || /por você|by you/.test(e.note) || !c.history.some((h) => h.from === 'brain')).map((e, k) => ({ m: msgOf(c, e, i + 1, t.mode === 'quick' ? 'urus' : 'brain'), at: e.at, k: i * 1000 + k })))
    .filter((x): x is { m: Omit<Msg, 'hl'>; at: number; k: number } => !!x.m)
    .sort((a, b) => b.at - a.at || b.k - a.k)
    .slice(0, 4)
    .map((x, i) => ({ ...x.m, hl: i === 0 }))
  if (!mural.length && t.brief) mural.push({ at: t.created, from: 'you', to: 'brain', text: oneLine(t.brief), hl: true }) // still planning: the brief is the first thing said
  // the brain's own words to you: its open question and what it assumed (task level: the question is born before any slice)
  const said = [...(t.ask ? [{ at: t.updated, text: t.ask.text }] : []), ...(t.assumptions.length ? [{ at: Math.max(t.created + 1, Math.min(t.updated, ...mine.flatMap((c) => c.history.map((e) => e.at))) - 1), text: cut(`Assumi: ${t.assumptions.map((a) => oneLine(a)).join(' ')}`, 260) }] : [])] // never before the brief
  for (const x of said.filter((x, i, a) => a.findIndex((y) => y.text === x.text) === i && !mural.some((m) => m.from === 'brain' && m.to === 'you' && m.text === x.text))) mural.push({ at: x.at, from: 'brain', to: 'you', text: x.text, hl: false })
  mural.sort((a, b) => b.at - a.at) // stable sort keeps the slice-note order (the k tie-break) on equal times: do not replace with an unstable sort
  mural.splice(4)
  mural.forEach((m, i) => { m.hl = i === 0 })

  const stop = v.needs.find((n) => n.kind === 'stopped')
  const seated = new Set<string>(seats.map((x) => x.agent))
  const shot = mine.map((c, i) => ({ c, i })).reverse().find((x) => x.c.shots)
  const room: AndarRoom = { id, title: t.title, branch: t.branch || `urus/${id}`, room: v.room, label: labelOf(t, v.room, night), seats, pips, ready: readyText(pips), now: agoraOf(t, v), you: v.room === 'needs' || v.room === 'ready', queue: [] }
  return {
    id, title: t.title, branch: room.branch, label: v.stage === 'parked' ? 'Estacionada' : room.label, room: v.room,
    sub: cur >= 0 && pips.length > 1 ? `fatia ${cur + 1} de ${pips.length}` : stop ? 'parou' : shaping ? 'planejando' : '',
    lines: v.steps.map((st, i) => ({ text: st.title, st: pips[i] })), pips, ready: room.ready,
    seats,
    slices: v.steps.length ? v.steps.map((st, i) => ({ n: i + 1, title: st.title, st: pips[i], tag: TAG[pips[i]] })) : FUTURE.map(([title, s0], i) => { const st = stop ? 'todo' : s0; return { n: i + 1, title, st, tag: TAG[st] } }),
    // after the merge the work folder is gone: the photo lives in the Vitrine (lifecycle.showcaseOf) under another name
    tv: t.state === 'merged' && t.showcase?.after ? { file: t.showcase.after, cap: 'Última foto, guardada na Vitrine', at: t.showcase.at } : shot?.c.shots ? { file: shot.c.shots.after, cap: `Última foto, da fatia ${shot.i + 1}`, at: shot.c.shots.at } : null,
    previewAsk: previewAskOf(t, !!s.hasPreview), shooting: !!s.shooting?.includes(id),
    mural, balloon: mural.find((m) => m.from !== m.to && seated.has(m.from) && seated.has(m.to)) ?? null,
    now: v.stage === 'done' ? 'Esta sala já entrou na main. Aqui é só leitura.' : v.stage === 'parked' ? 'Sala estacionada: nada roda até você retomar.' : room.now, next: v.stage === 'done' ? 'Nada a fazer. A sala fica na Vitrine e na Memória.' : v.stage === 'parked' ? 'Retomar põe as fatias de volta na fila.' : stop ? (stop.detail.includes('continua sozinha') ? 'A sala volta sozinha na hora marcada, ou aperte Tentar de novo.' : 'Aperte Tentar de novo: o chef volta a escrever o plano.') : nextOf(room, shaping, t.mode === 'quick', !!previewAskOf(t, !!s.hasPreview)),
    retry: !!stop,
    ro: v.stage === 'done' ? 'done' : v.stage === 'parked' ? 'parked' : '', running: v.running,
    swap: t.mode === 'quick' && t.state === 'open' && (v.stage === 'ready' || v.stage === 'running' || v.stage === 'needs') ? 'talk' : t.mode === 'interview' && v.stage === 'shaping' && !!t.sessionId ? 'now' : '',
  }
}

// ---- the Mesa: one desk of the room, close up ----
export interface MesaView {
  id: string; title: string; branch: string; agent: string; name: string; state: Seat['state']; line: string
  say: string // the speech balloon of the stage
  req: { text: string; st: Pip } | null // the first "Pronto quando" line, on the wall of the stage
  now: string; chips: { text: string; since?: number }[]; next: string
  to: string // "Entrega pra:"
  last: Msg | null // the last message that came from or went to this desk
  files: { path: string; add: number; del: number; note: string }[]
  log: { at: number; text: string }[] // oldest first; the brain thread adds its own lines in the renderer
  stat: string[] // the diff stat of the slice, as git printed it
  cardId: string // the slice this desk works on, '' without one
  canStop: boolean; canNote: boolean
  out: { command: string; output: string } | null // the dev's desk: what the failed check printed ("Ver o que falhou" opens the Mesa here)
}

const LOG: Record<string, string> = { inbox: 'recebeu a fatia', ready: 'fatia liberada', doing: 'começou a fatia', needs: 'espera você', review: 'terminou, pronta pra ler', done: 'fatia aceita', failed: 'o check falhou', blocked: 'parou' }
const TO: Record<Who, string> = { brain: 'o dev', builder: 'o Urus, que roda o check', reviewer: 'o dev, se achar algo, ou você', scout: 'o Urus, que junta na main' }
const IDLE: Record<Who, string> = { brain: 'Terminou o plano da sala', builder: 'Espera a vez', reviewer: 'Espera a fatia fechar', scout: 'Espera a vez' }
const SAY: Record<Who, string> = { brain: 'Lendo o código em silêncio.', builder: 'Espero a minha vez.', reviewer: 'Espero a fatia fechar.', scout: 'Espero a minha vez.' }

/** "src/a.ts | 12 ++++---" lines of a git diff stat as file rows; the summary line is dropped. */
export function statFiles(stat: string): MesaView['files'] {
  const out: MesaView['files'] = []
  for (const l of stat.split(/\r?\n/)) {
    const m = /^\s*(\S.*?)\s+\|\s+(\d+)\s*([+-]*)/.exec(l)
    if (m) out.push({ path: m[1], add: (m[3].match(/\+/g) ?? []).length, del: (m[3].match(/-/g) ?? []).length, note: '' })
  }
  return out
}

/** step: the slice the owner opened the desk on ("Ver o que falhou"); the stuck dev's desk tells that slice's story. */
export function buildMesa(s: Pick<BoardSnap, 'tasks' | 'cards' | 'views' | 'reviewing'>, id: string, agent: string, step = ''): MesaView | null {
  const r = buildRoom(s, id)
  const t = s.tasks.find((x) => x.id === id)
  const v = s.views[id]
  const seat = r?.seats.find((x) => x.agent === agent)
  if (!r || !t || !v || !seat) return null
  const cards = v.steps.map((st) => s.cards.find((c) => c.id === st.id)) // same index as the pips: a missing card stays a hole
  const doing = cards.findIndex((c) => c?.status === 'doing') // a 'needs' slice also has a run pip: the one that works wins
  const worker = agent === 'builder' || agent === 'scout' // the plantão desk does the builder's job: same Mesa, same stop button
  const isBad = (n: { kind: string }): boolean => n.kind === 'failure' || n.kind === 'timeout'
  const badNeed = worker ? v.needs.find((n) => isBad(n) && n.cardId === step) ?? v.needs.find(isBad) : undefined // the slice the owner clicked, else the first one stuck
  const badAt = badNeed ? cards.findIndex((c) => c?.id === badNeed.cardId) : -1
  const cur = badAt >= 0 ? badAt : doing >= 0 ? doing : r.pips.indexOf('run')
  const card = (cur >= 0 ? cards[cur] : undefined) ?? [...cards].reverse().find((c) => c?.diff)
  const shaping = v.stage === 'shaping'
  const stopped = v.needs.some((n) => n.kind === 'stopped')
  const working = seat.state === 'working'
  const lens = !!seat.lens
  const why = badNeed?.kind === 'timeout' ? 'passou do tempo limite' : card?.status === 'failed' && card.check?.ok !== false ? 'a fatia falhou' : 'o check falhou'
  const now = badAt >= 0 ? `Travado na fatia ${badAt + 1}: ${why}` : lens ? (working ? 'Olhando a tela da fatia' : seat.state === 'done' ? 'Olhou a fatia e mandou o que viu' : `Esperando a tela da fatia ${cur >= 0 ? cur + 1 : 1}`)
    : agent === 'brain' ? (stopped ? 'Parou antes de escrever o plano' : shaping ? 'Lê o código e monta o plano da sala' : IDLE.brain)
    : worker ? (working ? nowOf(t, v) : seat.state === 'waiting' ? 'Espera a sua licença' : seat.state === 'done' ? seat.line[0].toUpperCase() + seat.line.slice(1) : shaping ? 'Espera o plano' : IDLE.builder)
    : working ? 'Lendo a diff da fatia' : seat.state === 'done' ? `Leu a diff: ${seat.line}` : IDLE.reviewer
  const climbed = !!card?.history.some((e) => (e.from === 'scout' || e.from === 'builder') && /sobe para o Sonnet/.test(e.note)) // the ladder said so in the history
  const model = agent === 'scout' ? (card ? (climbed ? 'Sonnet' : 'Haiku') : '') : agent === 'builder' && card?.model ? card.model[0].toUpperCase() + card.model.slice(1) : agent === 'builder' && card && cheapCard(card, t) ? (climbed ? 'Sonnet' : 'Haiku') : ''
  const chips: MesaView['chips'] = lens ? [{ text: 'lente, só olha' }, { text: seat.line }]
    : agent === 'brain' ? [{ text: stopped ? 'parou' : shaping ? 'planejando' : `planejou ${plural(r.lines.length, 'fatia')}` }]
    : agent === 'reviewer' ? [{ text: 'só lê o diff' }]
    : [{ text: agent === 'scout' ? 'Rápido' : cur >= 0 && r.pips.length > 1 ? `fatia ${cur + 1} de ${r.pips.length}` : seat.line }, ...(model ? [{ text: model }] : []), ...(working && v.running && card?.started ? [{ text: 'de trabalho', since: card.started }] : []), ...(card?.costUsd ? [{ text: money(card.costUsd) }] : [])]
  const last = r.mural.find((m) => m.from === agent || m.to === agent) ?? null
  const files = lens ? (card?.shots ? [{ path: `foto da fatia ${Math.max(cur, 0) + 1}`, add: 0, del: 0, note: 'vista' }] : []) : card && agent !== 'brain' ? statFiles(card.diff).map((f) => ({ ...f, note: working ? 'editando' : 'editado' })) : agent === 'brain' ? [{ path: 'plano da sala', add: 0, del: 0, note: r.lines.length ? plural(r.lines.length, 'fatia') : 'ainda não' }, { path: 'pronto quando', add: 0, del: 0, note: r.lines.length ? plural(r.lines.length, 'linha') : 'ainda não' }] : []
  const log = worker && card ? card.history.filter((e) => LOG[e.status] && (!e.from || (agent === 'builder' && e.from === 'builder' && !/sobe para o Sonnet/.test(e.note)))).map((e) => ({ at: e.at, text: LOG[e.status] })) : r.mural.filter((m) => m.from === agent).reverse().map((m) => ({ at: m.at, text: m.text }))
  const stuck = v.needs.some((n) => n.kind === 'permission')
  const bad = badAt >= 0 ? cards[badAt] : worker ? cards.find((c) => c && (c.check?.ok === false || c.status === 'failed')) : undefined
  return {
    id, title: r.title, branch: r.branch, agent, name: seat.name, state: seat.state, line: seat.line,
    say: last && last.from === agent ? last.text : working || seat.state === 'waiting' ? oneLine(now).replace(/[.!?]?$/, '.') : lens ? 'Espero a tela da fatia ficar de pé.' : SAY[agent as Who],
    req: r.lines[cur] ?? r.lines[0] ?? null, now, chips, next: lens ? `Quando a fatia ${cur >= 0 ? cur + 1 : 1} ficar de pé, a lente olha a tela e manda o achado pro chef. Ela só olha: não muda nada.` : badAt >= 0 ? `Volte à Sala: o cartão de baixo tem Tentar de novo. Nada foi mesclado e seus arquivos estão intactos.` : agent === 'builder' && stuck ? 'O dev espera a sua licença pra rodar um comando. Abra a sala dele pra ver qual.' : agentNext(agent as Who, r, shaping), to: lens ? 'o chef' : TO[agent as Who], last, files, log,
    stat: card && agent !== 'brain' && !lens ? card.diff.split(/\r?\n/).filter(Boolean) : [],
    cardId: worker && v.running ? card?.id ?? '' : '',
    canStop: (worker && v.running && !!card) || (agent === 'brain' && shaping && working && !!t.sessionId),
    out: bad ? { command: bad.check?.command ?? '', output: bad.check?.ok === false ? bad.check.output : bad.reason } : null,
    canNote: agent === 'brain' && shaping && !!t.sessionId, // the Mesa turns it off while the thread of the brain runs: the manager refuses a note then
  }
}

const plural = (n: number, one: string): string => `${n} ${n === 1 ? one : one + 's'}`
function agentNext(agent: Who, r: RoomView, shaping: boolean): string {
  const cur = r.pips.indexOf('run')
  if (agent === 'brain') return shaping ? 'Quando o chef terminar o plano, o dev começa a fatia 1. Você não precisa fazer nada.' : 'O plano já foi pro dev. O chef volta só se o dev tiver dúvida.'
  if (agent === 'builder') return shaping ? 'O dev espera o plano. Você não precisa fazer nada.' : cur >= 0 ? `Quando o check da fatia ${cur + 1} passar, o Urus confere a prova e a fatia segue. Você não precisa fazer nada.` : 'O dev segue sozinho. Você não precisa fazer nada.'
  if (agent === 'scout') return 'Se o check passar, o Urus junta. Se falhar, o plantão sobe pro Sonnet sozinho.'
  return cur >= 0 ? `Quando o check da fatia ${cur + 1} passar, o Urus confere a prova. A leitura só entra se a fatia for arriscada ou sem check.` : 'A leitura só entra se a fatia for arriscada ou ficar sem check.'
}
