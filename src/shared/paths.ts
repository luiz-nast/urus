// Sem imports de Node: usado também pelo renderer.
export function pathKey(absPath: string): string {
  const k = absPath.replace(/\//g, '\\').toLowerCase()
  return /^[a-z]:\\$/.test(k) ? k : k.replace(/\\+$/, '')
}

export function joinPath(dir: string, name: string): string {
  return /[\\/]$/.test(dir) ? dir + name : `${dir}\\${name}`
}

// parent folder; a drive root is its own parent
export function parentDir(p: string): string {
  const t = p.replace(/[\\/]+$/, '')
  const i = Math.max(t.lastIndexOf('\\'), t.lastIndexOf('/'))
  if (i < 0) return p
  const par = t.slice(0, i)
  return /^[A-Za-z]:$/.test(par) ? par + '\\' : par || p
}
