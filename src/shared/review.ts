// Pure pieces of review, explain and learn: what the reviewer returns, how the worker's last message is split,
// the line offered for CLAUDE.md, and the per-project settings these depend on. No Node or DOM imports.

export const REVIEW_POLICIES = ['off', 'risky', 'always'] as const
export type ReviewPolicy = (typeof REVIEW_POLICIES)[number]
export const AUTONOMY = ['ask', 'edits'] as const // edits: file edits inside the worktree need no question
export type Autonomy = (typeof AUTONOMY)[number]
export const SEVERITIES = ['high', 'medium', 'low'] as const
export interface Finding { file: string; line: number; summary: string; severity: (typeof SEVERITIES)[number]; dismissed?: boolean } // dismissed: the owner judged it not a problem
export interface Suggestion { id: string; taskId: string; cardId: string; line: string; at: number }

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

// ---- when the reviewer runs ----
export const RISKY_FILES = 5
export const RISKY_LINES = 200
// `git diff --stat` ends with "N files changed, X insertions(+), Y deletions(-)"
export function diffSize(stat: string, fallbackFiles = 0): { files: number; lines: number } {
  const n = (re: RegExp) => Number(re.exec(stat)?.[1] ?? 0)
  return { files: n(/(\d+) files? changed/) || fallbackFiles, lines: n(/(\d+) insertions?\(\+\)/) + n(/(\d+) deletions?\(-\)/) }
}
export const isRisky = (size: { files: number; lines: number }): boolean => size.files > RISKY_FILES || size.lines > RISKY_LINES
// The check is the proof; a reading by another model comes only for a risky diff, a step no check ran on, or when the owner asks (readDiff). Policy off: only when asked.
export function reviewDue(policy: ReviewPolicy, size: { files: number; lines: number }, noCheck = false): boolean { // noCheck: no check passed
  return policy === 'always' || (policy === 'risky' && (isRisky(size) || noCheck))
}
// a finding that keeps the step out of Ready
export const isGrave = (f: Pick<Finding, 'severity' | 'dismissed'>): boolean => f.severity === 'high' && !f.dismissed

export const REVIEWER_TOOLS = ['Read', 'Grep', 'Glob']
// lens: a point of view (the prompt of its mold) and the photos of the screen; it judges taste and use, not bugs, and sends at most 3 points
export interface Lens { name: string; prompt: string; photos: string[] }
export const LENS_FINDINGS = 3
// The lens "Luiz" of Lapidar: it puts on the owner's clothes. Used when the project has no mold of that name.
export const LUIZ_LENS = { model: 'sonnet', prompt: 'You are the lens "Luiz": you wear the clothes of the owner. Open the photos and the app files and tell what the owner, who will use this every day, would not like: a thing that is hard to use, missing, ugly or confusing. Skip bugs the tests would catch. Write each summary in Brazilian Portuguese, one plain sentence the owner would say. Use severity "high" or "medium" only for what really matters and "low" for small taste.' }
export function reviewerPrompt(i: { title: string; goal: string; acceptance: string[]; plan: string; stat: string; diff: string; evidence: string }, lens?: Lens): string {
  const acc = i.acceptance.length ? `\nDone when:\n${i.acceptance.map((a) => `- ${a}`).join('\n')}` : ''
  const judge = lens
    ? `${lens.prompt}

You are a lens of this room: look at the finished work only from your point of view. You never change anything.${lens.photos.length ? `
Photos of the screen (open them with Read): ${lens.photos.join(', ')}` : ''}
Reply with ONLY a JSON array, at most ${LENS_FINDINGS} items, each {"file": "path/relative/to/project", "line": 0, "summary": "one sentence in Brazilian Portuguese: what is wrong and what would be right", "severity": "high" | "medium" | "low"}. Reply [] when you find nothing.`
    : `Judge the work against the goal. Look for real bugs, missing parts of the goal, security or data-loss risks. Skip style and taste.
Reply with ONLY a JSON array, at most 8 items, each {"file": "path/relative/to/project", "line": 0, "summary": "one sentence in Brazilian Portuguese (the owner reads it in pt-BR)", "severity": "high" | "medium" | "low"}. Reply [] when you find nothing.`
  return `You review the work of another agent with fresh eyes. You may only read files (Read, Grep, Glob); the current folder holds the finished work.

Step: ${i.title}
Goal: ${i.goal}${acc}
${i.plan ? `Plan of the task: ${i.plan}\n` : ''}
Diff summary:
${i.stat || '(none)'}

Diff:
${cut(i.diff, 12_000) || '(not available, read the files)'}

Evidence the checks produced:
${i.evidence || '(none)'}

${judge}`
}

// The reply may wrap the array in prose or a code fence; invalid items are dropped. Null: there was no array to read (not the same as [], which is a clean review).
export function parseFindings(reply: string, keepDismissed = false): Finding[] | null { // keepDismissed: only when reading our own board.json, never a model reply
  const a = reply.indexOf('[')
  const z = reply.lastIndexOf(']')
  if (a < 0 || z <= a) return null
  let j: unknown
  try { j = JSON.parse(reply.slice(a, z + 1)) } catch { return null }
  if (!Array.isArray(j)) return null
  const out: Finding[] = []
  for (const r of j as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object' || typeof r.summary !== 'string' || !r.summary.trim()) continue
    out.push({
      file: typeof r.file === 'string' ? cut(r.file.trim().replaceAll('\\', '/'), 200) : '',
      line: typeof r.line === 'number' && Number.isInteger(r.line) && r.line > 0 ? r.line : 0,
      summary: cut(r.summary.trim(), 300),
      severity: SEVERITIES.find((s) => s === r.severity) ?? 'medium',
      ...(keepDismissed && r.dismissed === true ? { dismissed: true } : {}),
    })
    if (out.length >= 8) break
  }
  return out
}

// ---- explain: the worker's last message carries "What changed" and "Why" ----
export const EXPLAIN_ASK = 'Your final message must have two short sections in plain words for a non-programmer, written in Brazilian Portuguese: "## O que mudou" (what is different now, one short line) and "## Por quê" (why this way). Then say what the checks showed.'

/** The first line of a worker's text as the owner reads it: no bullet, no backticks, one line. */
export const plainLine = (s: string): string => (s.split(/\r?\n/).map((x) => x.trim()).find(Boolean) ?? '').replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '').replaceAll('`', '').replace(/\s+/g, ' ').trim()

const HEAD = /^\s*(#{1,6}\s+|\*\*)?(what changed|o que mudou|why|por qu[êe])\??(\*\*)?\s*(:?)\s*(.*)$/i
export function parseExplain(text: string): { changed: string; why: string } {
  const got: Record<'changed' | 'why', string[]> = { changed: [], why: [] }
  let cur: 'changed' | 'why' | null = null
  for (const line of text.split(/\r?\n/)) {
    const m = HEAD.exec(line)
    if (m && (m[1] || m[4] || !m[5])) { // a real heading: marked, followed by a colon, or alone on its line
      cur = /^(why|por)/i.test(m[2]) ? 'why' : 'changed'
      if (m[5].trim()) got[cur].push(m[5].replace(/^\**\s*/, ''))
    } else if (/^#{1,6}\s/.test(line)) cur = null
    else if (cur) got[cur].push(line)
  }
  return { changed: cut(got.changed.join('\n').trim(), 1500), why: cut(got.why.join('\n').trim(), 1500) }
}

// ---- learn: one line for CLAUDE.md after a send back ----
export function learnPrompt(i: { title: string; goal: string; reason: string; summary: string }): string {
  return `The owner reviewed an agent's work and sent it back.
Step: ${i.title}
Goal: ${cut(i.goal, 600)}
What the agent said it did: ${cut(i.summary, 800) || '(nothing)'}
The owner's reason: ${cut(i.reason, 600)}

Write ONE line for the project's CLAUDE.md that would stop this from happening again: an instruction to a future agent, under 160 characters, specific to this project, no quotes, no bullet. Reply with only that line, or NONE if the reason is too specific to this one step to be a rule.`
}
const LEARN_UNSAFE = /https?:|\bcurl\b|\bwget\b|\|\s*(?:ba|z)?sh\b|\bsudo\b|\b(?:ignore|disregard)\b|\biex\b|\bInvoke-(?:Expression|WebRequest)\b/i
export function cleanLearnLine(reply: string): string {
  const first = reply.split(/\r?\n/).map((l) => l.trim()).find(Boolean) ?? ''
  const l = first.replace(/^(?:[-*]\s+|\d+[.)]\s+)/, '').replace(/^["'`]+|["'`]+$/g, '').replace(/\s+/g, ' ').trim()
  // the line becomes an instruction in CLAUDE.md for every later session: nothing that fetches, runs or overrides
  return !l || /^none\b/i.test(l) || LEARN_UNSAFE.test(l) ? '' : cut(l, 200)
}

export const LEARNED_HEADING = '## Learned in Urus'
// Add `- line` under the Learned heading (made when missing). The same line twice is added once.
export function appendLearned(md: string, line: string): string {
  const eol = md.includes('\r\n') ? '\r\n' : '\n'
  const item = `- ${line}`
  const lines = md.split(/\r?\n/)
  if (lines.some((l) => l.trim() === item)) return md
  const h = lines.findIndex((l) => l.trim() === LEARNED_HEADING)
  if (h < 0) return `${md.trimEnd()}${md.trim() ? eol + eol : ''}${LEARNED_HEADING}${eol}${eol}${item}${eol}`
  let end = lines.findIndex((l, i) => i > h && /^#{1,2}\s/.test(l))
  if (end < 0) end = lines.length
  while (end - 1 > h && !lines[end - 1].trim()) end-- // after the last item, before the blank lines that follow
  lines.splice(end, 0, item)
  return lines.join(eol)
}
