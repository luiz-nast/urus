import type { Extension } from '@codemirror/state'
import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { markdown } from '@codemirror/lang-markdown'
import { python } from '@codemirror/lang-python'
import { sql } from '@codemirror/lang-sql'

const byExt: Record<string, () => Extension> = {
  js: () => javascript(), mjs: () => javascript(), cjs: () => javascript(),
  jsx: () => javascript({ jsx: true }),
  ts: () => javascript({ typescript: true }),
  tsx: () => javascript({ typescript: true, jsx: true }),
  json: () => json(),
  md: () => markdown(), markdown: () => markdown(),
  html: () => html(), htm: () => html(),
  css: () => css(), py: () => python(), sql: () => sql(),
}

export function languageFor(path: string | null): Extension | null {
  if (!path) return null
  const name = path.slice(Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/')) + 1)
  const dot = name.lastIndexOf('.')
  if (dot < 0) return null
  return byExt[name.slice(dot + 1).toLowerCase()]?.() ?? null
}
