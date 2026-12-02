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

// Y in Visual-line: whole lines from the first to the last selected one (a selection ending at a line start excludes that line).
export function lineRange(doc: { lineAt(pos: number): { from: number; to: number } }, from: number, to: number): [number, number] {
  return [doc.lineAt(from).from, doc.lineAt(to > from && doc.lineAt(to).from === to ? to - 1 : to).to]
}

// Text ending in a newline is linewise (goes above the current line); Windows CRLF is normalised.
export function pastePlan(clip: string): { linewise: boolean; text: string } | null {
  const text = clip.replace(/\r\n?/g, '\n')
  return text === '' ? null : { linewise: text.endsWith('\n'), text }
}
