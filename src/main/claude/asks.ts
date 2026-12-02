import { EventEmitter } from 'node:events'
import type { PermissionResult, PermissionUpdate } from '@anthropic-ai/claude-agent-sdk'
import type { AskDecision } from '../../shared/claude'

export interface Ask { id: string; slug: string; sessionId: string; cardId?: string; tool: string; title: string; detail: string; at: number }
interface Pending extends Ask { suggestions?: PermissionUpdate[]; input: Record<string, unknown>; resolve: (r: PermissionResult) => void }

// Per-project registry of permission asks waiting for the owner. In memory only: an ask dies with its process.
// Emits 'change' with the slug whenever the pending set of a project changes (the home strip listens from P3 on).
export class AskRegistry extends EventEmitter {
  private pending = new Map<string, Pending>()
  private n = 0

  add(a: Omit<Ask, 'id' | 'at'> & { suggestions?: PermissionUpdate[]; input: Record<string, unknown> }): { id: string; result: Promise<PermissionResult> } {
    const id = `ask${++this.n}`
    const result = new Promise<PermissionResult>((resolve) => {
      this.pending.set(id, { ...a, id, at: Date.now(), resolve })
    })
    this.emit('change', a.slug)
    return { id, result }
  }

  // false when the ask is gone (already answered, or its process ended)
  answer(slug: string, id: string, decision: AskDecision, message?: string): boolean {
    const p = this.pending.get(id)
    if (!p || p.slug !== slug) return false
    this.pending.delete(id)
    if (decision === 'deny') p.resolve({ behavior: 'deny', message: message?.trim() || 'The owner denied this request.' })
    else {
      // "always": the SDK's own suggestions are saved to .claude/settings.local.json of the project
      const always: PermissionUpdate[] = p.suggestions?.length ? p.suggestions : [{ type: 'addRules', rules: [{ toolName: p.tool }], behavior: 'allow', destination: 'localSettings' }]
      p.resolve(decision === 'always' ? { behavior: 'allow', updatedInput: p.input, updatedPermissions: always } : { behavior: 'allow', updatedInput: p.input })
    }
    this.emit('change', p.slug)
    return true
  }

  // every ask of a project (window closed) or of one session (process ended) is denied
  denyWhere(match: (a: Ask) => boolean, message: string): string[] {
    const gone: string[] = []
    for (const p of [...this.pending.values()]) {
      if (!match(p)) continue
      this.pending.delete(p.id)
      p.resolve({ behavior: 'deny', message })
      gone.push(p.id)
      this.emit('change', p.slug)
    }
    return gone
  }

  list(slug?: string): Ask[] {
    return [...this.pending.values()].filter((p) => !slug || p.slug === slug).map(({ id, slug: s, sessionId, cardId, tool, title, detail, at }) => ({ id, slug: s, sessionId, cardId, tool, title, detail, at }))
  }

  count(slug: string, sessionId?: string): number {
    return this.list(slug).filter((a) => !sessionId || a.sessionId === sessionId).length
  }
}
