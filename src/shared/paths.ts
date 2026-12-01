// Sem imports de Node: usado também pelo renderer.
export function pathKey(absPath: string): string {
  const k = absPath.replace(/\//g, '\\').toLowerCase()
  return /^[a-z]:\\$/.test(k) ? k : k.replace(/\\+$/, '')
}
