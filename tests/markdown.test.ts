import { expect, test } from 'vitest'
import { renderMarkdown } from '../src/shared/markdown'

test('html in the text is escaped, never injected', () => {
  const h = renderMarkdown('<img src=x onerror=alert(1)> & "q"')
  expect(h).not.toContain('<img')
  expect(h).toContain('&lt;img')
  expect(h).toContain('&amp;')
})

test('code fences keep their content verbatim and escaped', () => {
  const h = renderMarkdown('before\n```ts\nconst a = "<b>" * 2\n```\nafter')
  expect(h).toContain('<pre><code>const a = &quot;&lt;b&gt;&quot; * 2</code></pre>')
  expect(h).toContain('<p>before</p>')
  expect(h).toContain('<p>after</p>')
})

test('an unclosed fence (streaming) still renders as code', () => {
  expect(renderMarkdown('```\nline 1\nline 2')).toBe('<pre><code>line 1\nline 2</code></pre>')
})

test('inline code, bold, italic; markers inside code are left alone', () => {
  const h = renderMarkdown('use `a*b*c` and **bold** and *it*')
  expect(h).toContain('<code>a*b*c</code>')
  expect(h).toContain('<strong>bold</strong>')
  expect(h).toContain('<em>it</em>')
})

test('lists, ordered and bullet', () => {
  expect(renderMarkdown('- a\n- b')).toBe('<ul><li>a</li><li>b</li></ul>')
  expect(renderMarkdown('1. a\n2. b')).toBe('<ol><li>a</li><li>b</li></ol>')
})

test('links are shown as text with the url, never as anchors, and javascript: stays inert text', () => {
  const h = renderMarkdown('[docs](https://x.dev/a?b=1&c=2) and [bad](javascript:alert(1))')
  expect(h).not.toContain('<a')
  expect(h).not.toContain('href')
  expect(h).toContain('docs (<span class="url">https://x.dev/a?b=1&amp;c=2</span>)')
})
