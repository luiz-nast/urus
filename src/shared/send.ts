// Pure helpers for Ctrl-J (send to terminal) and the clipboard Y / P keys.

// blank, or only a comment: # // -- REM
const SKIP = /^\s*(?:$|#|\/\/|--|rem(?:\s|$))/i

export function linesToSend(text: string): { send: string[]; skipped: number } {
  const send: string[] = []
  let skipped = 0
  for (const raw of text.split(/\r?\n/)) {
    if (SKIP.test(raw)) skipped++
    else send.push(raw)
  }
  return { send, skipped }
}

// ConPTY treats \r as Enter
export const payload = (lines: string[]): string => lines.map((l) => l + '\r').join('')

export function sentMessage(n: number, skipped: number): string {
  const base = `Sent ${n} ${n === 1 ? 'line' : 'lines'}`
  return skipped > 0 ? `${base}, skipped ${skipped} blank or comment` : base
}

// Text ending in a newline is linewise (goes above the current line); Windows CRLF is normalised.
export function pastePlan(clip: string): { linewise: boolean; text: string } | null {
  const text = clip.replace(/\r\n?/g, '\n')
  return text === '' ? null : { linewise: text.endsWith('\n'), text }
}
