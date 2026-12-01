import { describe, expect, it } from 'vitest'
import { languageFor } from '../src/renderer/languages'

describe('languageFor', () => {
  it.each(['a.js', 'a.mjs', 'a.cjs', 'a.jsx', 'a.ts', 'a.tsx', 'a.json', 'a.md', 'a.markdown', 'a.html', 'a.htm', 'a.css', 'a.py', 'a.sql', 'A.JSON', 'C:\dir.y\Z.TS'])(
    'supports %s', (p) => expect(languageFor(p)).not.toBeNull())
  it.each(['a.txt', 'Makefile', 'C:\dir.js\noext', null])('null for %s', (p) => expect(languageFor(p)).toBeNull())
})
