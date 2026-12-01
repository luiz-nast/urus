import { describe, expect, it } from 'vitest'
import { pathsFromArgv } from '../src/main/launch'

describe('pathsFromArgv', () => {
  it('resolves relative paths against cwd (dev)', () => {
    expect(pathsFromArgv(['electron.exe', '.', 'a.txt'], false, 'C:\\p')).toEqual(['C:\\p\\a.txt'])
  })
  it('keeps absolute paths (packaged)', () => {
    expect(pathsFromArgv(['urus.exe', 'D:\\x.md'], true, 'C:\\p')).toEqual(['D:\\x.md'])
  })
  it('ignores flags', () => {
    expect(pathsFromArgv(['electron.exe', '.', '--inspect', 'a.txt'], false, 'C:\\p')).toEqual(['C:\\p\\a.txt'])
  })
  it('returns empty without paths', () => {
    expect(pathsFromArgv(['electron.exe', '.'], false, 'C:\\p')).toEqual([])
  })
})
