import { win32 } from 'node:path'

// Packaged: argv = [exe, ...args]. Dev: argv = [electron, appPath, ...args].
export function pathsFromArgv(argv: string[], isPackaged: boolean, cwd: string): string[] {
  return argv
    .slice(isPackaged ? 1 : 2)
    .filter((a) => a && !a.startsWith('-'))
    .map((a) => win32.resolve(cwd, a))
}
