export interface Statement { from: number; to: number; text: string } // [from, to) includes the closing ';'

// Splits on ';' outside '...', "...", -- line comments and /* block */ comments.
// shortcut: no $$ dollar-quoted bodies, no nested block comments; upgrade if function bodies show up.
export function splitStatements(sql: string): Statement[] {
  const out: Statement[] = []
  let start = 0, i = 0
  const push = (end: number) => {
    const text = sql.slice(start, end)
    if (stripComments(text).trim() !== '') out.push({ from: start + (text.length - text.trimStart().length), to: end, text: text.trim() })
    start = end
  }
  while (i < sql.length) {
    const c = sql[i], n = sql[i + 1]
    if (c === "'" || c === '"') {
      i++
      while (i < sql.length && sql[i] !== c) i++ // a doubled quote ('') just closes and reopens
      i++
    } else if (c === '-' && n === '-') {
      while (i < sql.length && sql[i] !== '\n') i++
    } else if (c === '/' && n === '*') {
      const e = sql.indexOf('*/', i + 2)
      i = e < 0 ? sql.length : e + 2
    } else if (c === ';') { i++; push(i) } else i++
  }
  push(sql.length)
  return out
}

function stripComments(s: string): string {
  return s.replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?(\*\/|$)/g, ' ').replace(/;/g, ' ')
}

// The statement the cursor is in (just after its ';' counts); between statements the one before, else the next.
export function statementAt(sql: string, pos: number): string {
  const all = splitStatements(sql)
  if (all.length === 0) return ''
  const hit = all.find((s) => pos >= s.from && pos <= s.to) ?? [...all].reverse().find((s) => s.to <= pos) ?? all[0]
  return hit.text
}
