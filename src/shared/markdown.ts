// A tiny Markdown renderer for chat text. Everything is HTML-escaped first, so no input can inject markup.
// Supported: fenced code, headings, bullet and numbered lists, paragraphs, `code`, **bold**, *italic*.
// Links are shown as plain text with the URL beside them; there is never an <a>.
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

function inline(raw: string): string {
  const codes: string[] = []
  // code spans first, so their content is not touched by the rules below
  let s = esc(raw).replace(/`([^`\n]+)`/g, (_m, c: string) => `\u0000${codes.push(c) - 1}\u0000`)
  s = s.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (_m, t: string, u: string) => `${t} (<span class="url">${u}</span>)`)
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*(?![*\w])/g, '$1<em>$2</em>')
  return s.replace(/\u0000(\d+)\u0000/g, (_m, i: string) => `<code>${codes[Number(i)]}</code>`)
}

export function renderMarkdown(src: string): string {
  const out: string[] = []
  const lines = src.replace(/\r\n?/g, '\n').split('\n')
  let i = 0
  let para: string[] = []
  const flush = () => { if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = [] }
  while (i < lines.length) {
    const l = lines[i]
    const fence = /^\s*```/.exec(l)
    if (fence) {
      flush()
      const code: string[] = []
      i++
      while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++])
      i++ // closing fence (an unclosed fence runs to the end, which is what streaming text needs)
      out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`)
      continue
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(l)
    if (h) { flush(); out.push(`<p class="h">${inline(h[2])}</p>`); i++; continue }
    const li = /^\s*([-*]|\d+[.)])\s+(.*)$/.exec(l)
    if (li) {
      flush()
      const ordered = /\d/.test(li[1])
      const items: string[] = []
      while (i < lines.length) {
        const m = /^\s*([-*]|\d+[.)])\s+(.*)$/.exec(lines[i])
        if (!m || /\d/.test(m[1]) !== ordered) break
        items.push(`<li>${inline(m[2])}</li>`)
        i++
      }
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`)
      continue
    }
    if (l.trim() === '') flush(); else para.push(l)
    i++
  }
  flush()
  return out.join('')
}
