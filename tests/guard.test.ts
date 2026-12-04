import { join } from 'node:path'
import { expect, test } from 'vitest'
import { hardDeny } from '../src/main/board/guard'

const cwd = join(process.cwd(), 'wt')
const deny = (tool: string, input: Record<string, unknown>) => hardDeny(tool, input, cwd) !== null

test('git push is refused however it is spelled; other git is not', () => {
  for (const c of ['git push', 'git push origin main', 'git -C other push', 'git --no-pager push -f', 'npm test && git push']) expect(deny('Bash', { command: c }), c).toBe(true)
  for (const c of ['git status', 'git commit -m "push the button"', 'git pull', 'npm run push-docs']) expect(deny('Bash', { command: c }), c).toBe(false)
})

test('file tools may only change files inside the folder', () => {
  expect(deny('Edit', { file_path: join(cwd, 'src', 'a.ts') })).toBe(false)
  expect(deny('Write', { file_path: join(cwd, '..', 'a.ts') })).toBe(true)
  expect(deny('NotebookEdit', { notebook_path: 'C:\\Windows\\x.ipynb' })).toBe(true)
  expect(deny('Read', { file_path: join(cwd, '..', 'a.ts') })).toBe(false) // reading is the usual ask, not a hard deny
})

test('shell commands that change or remove files outside the folder are refused; reads and inner paths are not', () => {
  for (const c of ['rm -rf ../other', 'del C:\\Users\\me\\x.txt', 'Remove-Item ~/docs -Recurse', 'cp a.txt /etc/hosts', 'echo hi > ..\\x.txt']) expect(deny('Bash', { command: c }), c).toBe(true)
  for (const c of ['rm -rf dist', 'del /q build\\x.txt', 'cat ../README.md', 'npm test > /dev/null 2>&1', 'cp a.txt src/b.txt']) expect(deny('Bash', { command: c }), c).toBe(false)
  expect(deny('Bash', { command: 'rm ' + join(cwd, 'x') })).toBe(false)
})
