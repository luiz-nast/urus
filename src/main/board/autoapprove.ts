// "Começar já" opens the room: once the brain has delivered its plan and gone quiet, approve the proposed steps.
// Resolves with why it ended, so the caller can tell the owner when the room did not open on its own.
export type AutoApprove = { wait: () => Promise<void>; shaping: () => boolean; idle: () => Promise<boolean>; proposed: () => string[]; approve: (ids: string[]) => void; kick: () => Promise<void>; tries?: number
  /** False when a step's check is a command the owner has not seen (written by the brain): then the plan waits for the owner. */
  safe: (ids: string[]) => boolean }

export async function autoApprove(d: AutoApprove): Promise<'approved' | 'no-plan' | 'unsafe' | 'moved' | 'timeout' | 'failed'> {
  try {
    for (let i = 0; i < (d.tries ?? 600); i++) {
      await d.wait()
      if (!d.shaping()) return 'moved' // the owner answered, approved or parked it meanwhile
      if (!(await d.idle())) continue
      const ids = d.proposed()
      if (!ids.length) return 'no-plan'
      if (!d.safe(ids)) return 'unsafe'
      d.approve(ids); await d.kick(); return 'approved'
    }
    return 'timeout'
  } catch { return 'failed' }
}
