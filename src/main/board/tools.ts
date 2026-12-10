// Handlers of the urus_board MCP tools. The brain proposes; Urus checks every field here and owns the transitions.
import { addCard, applyEvent, find, LENS_MAX, PREVIEW_URL, SEAT_NAMES, STATUSES, type Board, type Evidence, type Status } from '../../shared/board'
import { setAsk, setTaskFields, TITLE_MAX } from '../../shared/tasks'
import { checkMold, validMoldName } from '../../shared/molds'
import { MODELS } from '../../shared/claude'
import type { BoardService } from './service'

export type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean }
const ok = (text: string): ToolResult => ({ content: [{ type: 'text', text }] })
const bad = (text: string): ToolResult => ({ content: [{ type: 'text', text }], isError: true })

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const text = (v: unknown, min: number, max: number): string | null => (typeof v === 'string' && v.trim().length >= min && v.trim().length <= max ? v.trim() : null)
export const MAX_CARDS = 200

function evidenceList(v: unknown, min: number): Evidence[] | string {
  if (!Array.isArray(v) || v.length < min || v.length > 5) return min ? 'evidence needs 1 to 5 entries: { command, output }' : 'evidence has at most 5 entries'
  const out: Evidence[] = []
  for (const e of v) {
    if (!isObj(e)) return 'each evidence entry is { command, output }'
    const command = text(e.command, 1, 300)
    const output = typeof e.output === 'string' ? e.output.slice(0, 800) : null
    if (command === null || output === null) return 'each evidence entry needs a command (up to 300 characters) and an output (text, up to 800)'
    out.push({ command, output, ok: e.ok !== false, at: Date.now() })
  }
  return out
}

export function boardTools(svc: BoardService, o: { moldExists(name: string): boolean; isRunning?(id: string): boolean; taskFor?(): string | undefined }) {
  const guard = (f: () => ToolResult): ToolResult => { try { return f() } catch (e) { return bad(e instanceof Error ? e.message : String(e)) } }
  return {
    board_list: (i: unknown): ToolResult => guard(() => {
      const f = isObj(i) ? i.status : undefined
      if (f !== undefined && !STATUSES.includes(f as Status)) return bad(`status is one of ${STATUSES.join(', ')}`)
      const cards = svc.board.cards.filter((c) => f === undefined || c.status === f)
      return ok(JSON.stringify(cards.map((c) => ({ id: c.id, title: c.title, status: c.status, agent: c.agent, costUsd: c.costUsd, dependsOn: c.dependsOn, plan: c.proposed })), null, 1))
    }),

    card_create: (i: unknown): ToolResult => guard(() => {
      if (!isObj(i)) return bad('Send an object')
      const title = text(i.title, 1, 120)
      const goal = text(i.goal, 1, 2000)
      if (title === null) return bad('title is required (up to 120 characters)')
      if (goal === null) return bad('goal is required (up to 2000 characters)')
      const acceptance = i.acceptance === undefined ? [] : i.acceptance
      if (!Array.isArray(acceptance) || acceptance.length > 10 || acceptance.some((a) => text(a, 1, 300) === null)) return bad('acceptance is a list of up to 10 checks, each up to 300 characters')
      const agent = i.agent === undefined || i.agent === '' ? '' : i.agent
      if (agent !== '' && !validMoldName(agent)) return bad('agent must be the name of a mold (lowercase letters, digits, hyphens)')
      const model = i.model === undefined ? '' : i.model
      if (model !== '' && !MODELS.includes(model as never)) return bad(`model is one of ${MODELS.join(', ')}`)
      if (i.cheap !== undefined && typeof i.cheap !== 'boolean') return bad('cheap is true or false')
      const dep = i.dependsOn === undefined ? [] : i.dependsOn
      if (!Array.isArray(dep) || dep.length > 10 || dep.some((d) => typeof d !== 'string' || !svc.board.cards.some((c) => c.id === d))) return bad('dependsOn lists ids of existing cards')
      const check = i.check === undefined ? '' : text(i.check, 1, 300)
      if (check === null) return bad('check is one command, up to 300 characters, that passes when the step is done')
      if (i.cheap === true && !check) return bad('cheap needs a check: the ladder climbs only when the check fails')
      const taskId = o.taskFor?.()
      const task = taskId ? svc.board.tasks.find((t) => t.id === taskId) : undefined
      if (taskId && (!task || task.state === 'merged' || task.state === 'parked')) return bad(`${taskId} is closed. Cards cannot be added to it.`)
      // another room's work is not in this room's copy until it is merged (live run: a plan built "on top of" C-1, still unmerged in T-1)
      const foreign = taskId ? (dep as string[]).filter((d) => svc.board.cards.find((c) => c.id === d)?.taskId !== taskId) : []
      if (foreign.length) return bad(`dependsOn lists cards of ${taskId} only. ${foreign.join(', ')} belong to another room, and its work is not in this room's folder until the owner merges it. Plan without it.`)
      if (svc.board.cards.length >= MAX_CARDS) return bad(`The board holds at most ${MAX_CARDS} cards`)
      const c = svc.mutate((b) => addCard(b, { title, goal, acceptance: (acceptance as string[]).map((a) => a.trim()), agent: agent as string, model: model as string, cheap: i.cheap === true, dependsOn: dep as string[], taskId, check }, 'orchestrator'))
      return ok(`Created ${c.id} in the Inbox as part of a plan. The owner approves the plan before anything runs.`)
    }),

    // summary, risks and assumptions of the task this chat works on; nothing else about the task is the brain's to change
    task_update: (i: unknown): ToolResult => guard(() => {
      const id = o.taskFor?.()
      if (!id) return bad('This chat is not working on a task')
      if (!isObj(i)) return bad('Send an object')
      const title = i.title === undefined ? undefined : text(i.title, 1, TITLE_MAX)
      if (title === null) return bad(`title is a short name of up to 5 words, at most ${TITLE_MAX} characters`)
      const summary = i.summary === undefined ? undefined : text(i.summary, 1, 1000)
      if (summary === null) return bad('summary is up to 1000 characters')
      const risks = i.risks
      const assumptions = i.assumptions
      if (risks !== undefined && (!Array.isArray(risks) || risks.length > 8 || risks.some((r) => text(r, 1, 300) === null))) return bad('risks is a list of up to 8 lines, each up to 300 characters')
      if (assumptions !== undefined && (!Array.isArray(assumptions) || assumptions.length > 8 || assumptions.some((r) => text(r, 1, 300) === null))) return bad('assumptions is a list of up to 8 lines, each up to 300 characters')
      const lenses = i.lenses
      if (lenses !== undefined) {
        if (!Array.isArray(lenses) || lenses.length > LENS_MAX) return bad(`lenses is a list of at most ${LENS_MAX} agent names`)
        const taken = lenses.find((l) => SEAT_NAMES.includes(l as string)) // those names are the team's own desks
        if (taken !== undefined) return bad(`lenses: ${String(taken)} is a seat of the team, not a lens. Pick another agent.`)
        const missing = lenses.find((l) => typeof l !== 'string' || !o.moldExists(l))
        if (missing !== undefined) return bad(`lenses: there is no agent called ${String(missing)}. Pick from the agents that exist.`)
      }
      let preview: { command: string; url: string } | undefined
      if (i.preview !== undefined) {
        const p = i.preview
        const command = isObj(p) ? text(p.command, 1, 300) : null
        if (!isObj(p) || command === null || typeof p.url !== 'string' || !PREVIEW_URL.test(p.url)) return bad('preview is { command, url }: the command that starts the app (up to 300 characters) and the http://localhost page to photograph')
        preview = { command, url: p.url }
      }
      if (title === undefined && summary === undefined && risks === undefined && assumptions === undefined && preview === undefined && lenses === undefined) return bad('Send a title, summary, risks, assumptions, a preview, lenses, or any of them')
      svc.mutate((b) => { setTaskFields(b, id, { title, summary, risks: risks as string[] | undefined, assumptions: assumptions as string[] | undefined, preview, lenses: lenses as string[] | undefined }) })
      return ok(`Updated ${id}`)
    }),

    // one question of the interview, shown to the owner as chips; the answer comes back as the next message
    task_ask: (i: unknown): ToolResult => guard(() => {
      const id = o.taskFor?.()
      if (!id) return bad('This chat is not working on a task')
      if (!isObj(i)) return bad('Send an object')
      const question = text(i.question, 1, 300)
      const options = i.options
      if (question === null) return bad('question is required (up to 300 characters)')
      if (!Array.isArray(options) || options.length < 2 || options.length > 4 || options.some((x) => text(x, 1, 80) === null)) return bad('options is a list of 2 to 4 short answers, each up to 80 characters')
      const pick = i.recommended
      if (!Number.isInteger(pick) || (pick as number) < 0 || (pick as number) >= options.length) return bad('recommended is the 0-based index of the answer you would pick, inside options')
      svc.mutate((b) => { setAsk(b, id, { text: question, options: options as string[], pick: pick as number }) })
      return ok('The owner sees your question. Stop here and wait: the answer arrives as the next message.')
    }),

    // note and evidence only: status never changes through this tool
    card_update: (i: unknown): ToolResult => guard(() => {
      if (!isObj(i) || typeof i.id !== 'string') return bad('id is required')
      const note = i.note === undefined ? null : text(i.note, 1, 500)
      if (i.note !== undefined && note === null) return bad('note is up to 500 characters')
      let ev: Evidence[] = []
      if (i.evidence !== undefined) { const r = evidenceList(i.evidence, 0); if (typeof r === 'string') return bad(r); ev = r }
      if (note === null && ev.length === 0) return bad('Send a note, evidence, or both')
      svc.mutate((b) => {
        const c = find(b, i.id as string)
        if (note) c.notes.push(`Brain: ${note}`)
        c.evidence = [...c.evidence, ...ev].slice(-5)
        c.updated = Date.now()
      })
      return ok(`Updated ${i.id}`)
    }),

    // a card leaves Doing only with evidence
    card_request_review: (i: unknown): ToolResult => guard(() => {
      if (!isObj(i) || typeof i.id !== 'string') return bad('id is required')
      const ev = evidenceList(i.evidence, 1)
      if (typeof ev === 'string') return bad(ev)
      if (o.isRunning?.(i.id)) return bad(`${i.id} is being worked on right now. Urus moves it to Review when the worker finishes.`)
      const summary = typeof i.summary === 'string' ? i.summary.slice(0, 2000) : ''
      svc.mutate((b: Board) => {
        const c = find(b, i.id as string)
        if (c.status !== 'doing') throw new Error(`${c.id} is ${c.status}. Only a card that is Doing can go to Review.`)
        applyEvent(b, c.id, { t: 'review', evidence: ev, summary })
      })
      return ok(`${i.id} is in Review with ${ev.length} piece${ev.length === 1 ? '' : 's'} of evidence. The owner accepts it or sends it back.`)
    }),

    // permission_policy "always_ask" is set on the server config, so the owner sees this call before it runs
    agent_propose: (i: unknown): ToolResult => guard(() => {
      if (!isObj(i)) return bad('Send an object')
      const r = checkMold({ name: i.name, description: i.description, model: i.model, tools: i.tools, prompt: i.prompt })
      if (!r.ok) return bad(r.message)
      if (o.moldExists(r.mold.name)) return bad(`There is already an agent called ${r.mold.name}. Pick another name.`)
      if (svc.board.molds.some((m) => m.name === r.mold.name)) return bad(`${r.mold.name} is already proposed`)
      if (svc.board.molds.length >= 5) return bad('Five proposals already wait for the owner')
      svc.mutate((b) => { b.molds.push({ name: r.mold.name, description: r.mold.description, tools: r.mold.tools, model: r.mold.model, prompt: r.mold.prompt, at: Date.now() }) })
      return ok(`Proposed ${r.mold.name}. It is written to .claude/agents only after the owner approves it.`)
    }),
  }
}
export type BoardTools = ReturnType<typeof boardTools>

export const BRAIN_PROMPT = [
  'You work inside Urus, which keeps a kanban board for this project. You are the chef: you talk with the owner and plan. The workers that run each card are the devs. When you write to the owner, write in Brazilian Portuguese and say "chef" and "dev".',
  'Plan with the urus_board tools:',
  '- board_list shows the cards. card_create adds one card to the Inbox as part of a plan (title, goal, acceptance checks, check = the one command that passes when the step is done, optionally agent = a mold name and model; cheap = true for a small slice with its files named in the goal and a check, which a cheap model tries first). Give every step a check when the project has one. task_update sets the title of the room (a short name of up to 5 words), the plain-language summary, the risks and the assumptions (open points you decided yourself) of the plan, and the preview ({command, url}: how to start the app and the local page that shows the screen; the owner approves the command before Urus runs it; skip the preview when the project already has one in .urus/project.json or the app needs no screen). Make every step a thin vertical slice that runs end to end, not a layer. Make small cards that one worker can finish alone, and create all cards of a plan before you stop.',
  '- task_update lenses (0 to 2 existing agent names, for example a design or UX agent for a task with a screen, or luiz) look read only, only when the owner asks in Lapidar, and send up to 3 findings as notes. They never write code. Pick none when the task has no screen and no taste in it.',
  '- The owner approves the plan, then Urus runs one worker per card. You do not start or move cards. card_update adds a note or evidence; card_request_review needs evidence (command and output).',
  '- When the owner wants an interview, task_ask asks one multiple-choice question (2 to 4 short options) with recommended = the answer you would pick; ask at most 3 questions, one at a time, the ones whose answer changes the plan most; for every other open point take your recommended answer and put it in task_update assumptions. If the owner says "Faz assim mesmo", write the plan now. After each question stop after each question and wait for the answer.',
  '- agent_propose proposes a new agent; the owner approves it before it exists. Use agents that already exist when they fit.',
].join('\n')
