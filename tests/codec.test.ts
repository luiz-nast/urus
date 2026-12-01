import { test, expect } from 'vitest'
import { decode, encode, NotUtf8Error } from '../src/shared/codec'
import { EditorState } from '@codemirror/state'

const b = (s: string) => new TextEncoder().encode(s)
test('LF puro', () => expect(decode(b('a\nb\n'))).toEqual({ text: 'a\nb\n', eol: '\n', bom: false, mixedEol: false }))
test('CRLF puro', () => expect(decode(b('a\r\nb\r\n'))).toEqual({ text: 'a\nb\n', eol: '\r\n', bom: false, mixedEol: false }))
test('misto usa o mais frequente', () => {
  const d = decode(b('a\r\nb\r\nc\n'))
  expect(d).toEqual({ text: 'a\nb\nc\n', eol: '\r\n', bom: false, mixedEol: true })
})
test('empate no misto fica com LF', () => expect(decode(b('a\r\nb\n')).eol).toBe('\n'))
test('BOM detectado e removido do texto', () => {
  const d = decode(new Uint8Array([0xef, 0xbb, 0xbf, ...b('x')]))
  expect(d.text).toBe('x'); expect(d.bom).toBe(true)
})
test('arquivo vazio', () => expect(decode(new Uint8Array())).toEqual({ text: '', eol: '\n', bom: false, mixedEol: false }))
test('bytes inválidos', () => expect(() => decode(new Uint8Array([0xff, 0xfe, 0x00]))).toThrow(NotUtf8Error))
test('round-trip CRLF com BOM', () => {
  const src = new Uint8Array([0xef, 0xbb, 0xbf, ...b('a\r\nb')])
  const d = decode(src)
  expect(encode(d.text, d.eol, d.bom)).toEqual(src)
})
test('encode converte \n para CRLF', () => expect(encode('a\nb', '\r\n', false)).toEqual(b('a\r\nb')))
test('dois BOMs seguidos sobrevivem ao round-trip', () => {
  const src = new Uint8Array([0xef, 0xbb, 0xbf, 0xef, 0xbb, 0xbf, ...b('x')])
  const d = decode(src)
  expect(encode(d.text, d.eol, d.bom)).toEqual(src)
})
test('CR solto vira \n e marca mixedEol', () => {
  expect(decode(b('a\rb'))).toEqual({ text: 'a\nb', eol: '\n', bom: false, mixedEol: true })
  expect(decode(b('a\r\nb\rc\r\n'))).toEqual({ text: 'a\nb\nc\n', eol: '\r\n', bom: false, mixedEol: true })
})
test.each([
  ['LF', b('a\nb\n')],
  ['CRLF+BOM', new Uint8Array([0xef, 0xbb, 0xbf, ...b('a\r\nb\r\n')])],
  ['misto', b('a\r\nb\r\nc\n')]
])('round-trip via CodeMirror: %s', (_n, src) => {
  const d = decode(src)
  const doc = EditorState.create({ doc: d.text }).doc.toString()
  expect(doc).toBe(d.text)
  const out = encode(doc, d.eol, d.bom)
  expect(decode(out).text).toBe(d.text)
  if (!d.mixedEol) expect(out).toEqual(src)
})
