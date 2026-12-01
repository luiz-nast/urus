export type Eol = '\n' | '\r\n'
export interface Decoded { text: string; eol: Eol; bom: boolean; mixedEol: boolean }
export class NotUtf8Error extends Error {}

export function decode(bytes: Uint8Array): Decoded {
  const bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf
  let raw: string
  try {
    raw = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bom ? bytes.subarray(3) : bytes)
  } catch {
    throw new NotUtf8Error('not valid UTF-8')
  }
  const crlf = (raw.match(/\r\n/g) ?? []).length
  const lf = (raw.match(/\n/g) ?? []).length - crlf
  // lone CR: CodeMirror splits lines on it, so it must not survive in the text
  const cr = (raw.match(/\r(?!\n)/g) ?? []).length
  return {
    text: raw.replace(/\r\n?/g, '\n'),
    eol: crlf > lf ? '\r\n' : '\n',
    bom,
    mixedEol: [crlf, lf, cr].filter((n) => n > 0).length > 1 || (cr > 0 && crlf + lf === 0)
  }
}

export function encode(text: string, eol: Eol, bom: boolean): Uint8Array {
  const body = new TextEncoder().encode(eol === '\n' ? text : text.replace(/\n/g, eol))
  if (!bom) return body
  const out = new Uint8Array(body.length + 3)
  out.set([0xef, 0xbb, 0xbf])
  out.set(body, 3)
  return out
}
