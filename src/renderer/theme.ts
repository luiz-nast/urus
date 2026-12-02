import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'
import type { Extension } from '@codemirror/state'

// Colours are CSS variables, so the dark/light switch needs no editor rebuild.
const style = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.definitionKeyword, t.moduleKeyword, t.modifier], color: 'var(--s-key)' },
  { tag: [t.string, t.special(t.string), t.regexp, t.inserted], color: 'var(--s-str)' },
  { tag: [t.number, t.bool, t.null, t.atom, t.literal], color: 'var(--s-num)' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--s-com)', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.className, t.typeName], color: 'var(--s-fn)' },
  { tag: [t.propertyName, t.attributeName, t.tagName], color: 'var(--s-prop)' },
  { tag: [t.heading, t.strong], color: 'var(--s-head)', fontWeight: '600' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.link, color: 'var(--s-prop)', textDecoration: 'underline' },
])

export const urusTheme: Extension = syntaxHighlighting(style)
