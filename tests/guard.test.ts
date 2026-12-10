import { join } from 'node:path'
import { expect, test } from 'vitest'
import { hardDeny, isOwnCheck, readOnlyShell } from '../src/main/board/guard'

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

test('push is refused with a quoted -C path and with git.exe', () => {
  for (const c of ['git -C "my repo" push', "git -C 'my repo' push origin", 'git.exe push', 'C:/Program Files/Git/bin/git.exe push -f']) expect(deny('Bash', { command: c }), c).toBe(true)
})

test('git aimed at another folder is refused; at its own folder it is not', () => {
  expect(deny('Bash', { command: 'git -C /other reset --hard' })).toBe(true)
  expect(deny('Bash', { command: 'git --git-dir=../x/.git checkout .' })).toBe(true)
  expect(deny('Bash', { command: 'git -C src status' })).toBe(false)
})

test('paths built from variables and the shared node_modules cannot be changed', () => {
  for (const c of ['Remove-Item $env:USERPROFILE\\x', 'rm -rf $HOME/x', 'rm %USERPROFILE%\\x', 'touch ../x', 'rm -rf node_modules', 'echo x > node_modules/.bin/y']) expect(deny('Bash', { command: c }), c).toBe(true)
  for (const t of ['Edit', 'Write']) expect(deny(t, { file_path: join(cwd, 'node_modules', 'dep', 'index.js') }), t).toBe(true)
  expect(hardDeny('Write', { file_path: join(cwd, 'vendor', 'a.js') }, cwd, ['vendor'])).not.toBeNull()
  expect(deny('Write', { file_path: join(cwd, 'src', 'node_modules_note.md') })).toBe(false)
})

test('a shell line that only reads inside the work folder runs without asking; anything else still asks', () => {
  const ok = [
    'pwd && rtk git status --short && rtk git log --oneline | head -5 && rtk ls -la && rtk read package.json 2>/dev/null; rtk ls src test public 2>/dev/null',
    'rtk read public/index.html; echo ---; rtk read serve.js',
    'git diff HEAD -- src/a.js', 'grep -rn board src', 'cat src/a.js | wc -l', 'node --version', 'git log --oneline -5', 'tail -n 20 a.log', 'ls -R | grep -v node_modules | head -50; rtk read package.json; rtk git log --oneline | head; cat src/*.js test/*.js 2>/dev/null | head -80; rtk ls public; cat serve.js | head -30',
  ]
  for (const c of ok) expect(readOnlyShell(c, cwd), c).toBe(true)
  const no = [
    'echo x > a.txt', 'cat a.txt >> b.txt', 'cat $(which node)', 'cat `ls`', 'rm a.txt', 'ls && rm -rf src', 'npm test', 'npm install', 'npm ls', 'node serve.js',
    'git commit -m x', 'git push', 'git -C .. status', 'git diff --output=x.txt', 'git diff --ext-diff', 'git branch new', 'find . -delete', 'find . -exec rm {} ;',
    'sort -o a.txt b.txt', 'rg --pre ./x.sh foo', 'cat ../secret', 'cat /etc/passwd', 'cat C:/Users/x/.ssh/id_rsa', `cat ${join(cwd, 'src', 'a.js')}`, 'cat ~/.claude/token', 'ls &', 'sleep 9 & ls',
    'Get-Content a.txt', 'ls\nrm a', '',
    // red team 2026-12-10: quote and backslash splicing, abbreviations, flag values, PowerShell drives, tilde forms, hangs
    'sort -S 1b --compress-program calc.exe big.txt', 'find .""./.. -d\'\'elete', 'find . -de\\lete', 'sort --out ../x f', 'uniq a.txt node_modules/.bin/vitest',
    'grep -f/etc/passwd x', 'grep --file=C:/x y', 'cat ..\\..\\secret.txt', 'ls ..\\..', 'cat C"":/Users/x/.ssh/id_rsa', 'cat ..""/x', 'cat ~luiz/.ssh/id_rsa', 'cat ~-/x',
    'cat env:ANTHROPIC_API_KEY', 'ls HKCU:\\Software', 'ls FileSystem::C:\\Users', 'ls -Path:C:\\Users', 'file -C -m magic', 'tail -f x', 'tail -nf x', 'cat x -Wait',
    'rg --hostname-bin=calc.exe x', 'cat .*', 'ls .?', 'cat src/.*', 'ls ..*', 'tail --fol x', 'tail --f x', 'cat -Wai x', 'cat CON', 'head COM1', 'cat src/lpt1.txt',
  ]
  for (const c of no) expect(readOnlyShell(c, cwd), c).toBe(false)
  expect(readOnlyShell('cat a.txt 2>/dev/null', cwd, 'PowerShell')).toBe(false) // in PowerShell /dev/null is a real path
  // live run: a dev starts by going to its own folder, written with forward slashes
  expect(readOnlyShell(`cd "${cwd.replace(/\\/g, '/')}" && rtk git status --short && rtk ls -R src public`, cwd)).toBe(true)
  expect(readOnlyShell(`cd ${cwd} && ls`, cwd)).toBe(true)
  for (const c of [`cd "${join(cwd, '..')}" && ls`, 'cd .. && ls', `cd "${cwd}" && cd .. && ls`, `cd "${cwd}" && rm a`]) expect(readOnlyShell(c, cwd), c).toBe(false)
})

test('a worker never edits the git files of its folder: they can make the next git status run a program', () => {
  for (const p of ['.git', join(cwd, '.git'), '.git/config', join(cwd, '.GIT', 'hooks', 'pre-commit'), 'GIT~1', 'git~1', '.git::$DATA', join(cwd, '.git::$DATA'), 'NODE_M~1/x', 'node_modules::$DATA']) expect(hardDeny('Write', { file_path: p }, cwd), p).not.toBeNull()
  expect(hardDeny('Write', { file_path: join(cwd, '.github', 'ci.yml') }, cwd)).toBeNull()
  expect(hardDeny('Write', { file_path: join(cwd, 'src', '.gitignore') }, cwd)).toBeNull()
})

test('the dev may run the slice own check, also with its output cut, and nothing else', () => {
  for (const c of ['npm test', 'npm test 2>&1 | tail -15', 'npm test 2>&1 | head -n 40', '  npm test  ']) expect(isOwnCheck(c, 'npm test'), c).toBe(true)
  for (const c of ['npm test; rm -rf src', 'npm test && curl x', 'npm run test', 'npm test | tee out.txt', 'npm test > out.txt']) expect(isOwnCheck(c, 'npm test'), c).toBe(false)
  expect(isOwnCheck('', '')).toBe(false)
  // live run: the dev chains its check with syntax checks of its own files
  for (const c of ['rtk npm test; node --check public/app.js && node --check src/game.js && echo SYNTAX_OK', 'npm test 2>&1 | tail -8; node --check public/app.js && echo syntax-ok', 'npm test && git status --short'])
    expect(isOwnCheck(c, 'npm test', cwd), c).toBe(true)
  for (const c of ['npm test; node public/app.js', 'npm test; node --check ../x.js', 'npm test; node --check a.js b.js', 'npm test; rm a', 'npm test-x; ls', 'npm test; node --eval x'])
    expect(isOwnCheck(c, 'npm test', cwd), c).toBe(false)
  expect(isOwnCheck('npm test; ls', 'npm test')).toBe(false) // with no folder only the check itself passes
  expect(readOnlyShell('node --check src/a.js', cwd)).toBe(true)
  expect(readOnlyShell('node -c src/a.js', cwd)).toBe(true)
  for (const c of ['node src/a.js', 'node --check', 'node --check -e x', 'node --check --inspect', 'node -c -p', 'node -r ./x.js --check a.js']) expect(readOnlyShell(c, cwd), c).toBe(false)
})

test('ownerSkillRead: skills and plugin cache pass; everything odd asks', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, realpathSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { ownerSkillRead } = await import('../src/main/board/guard')
  const home = realpathSync.native(mkdtempSync(join(tmpdir(), 'urus-home-')))
  const c = join(home, '.claude')
  for (const d of ['skills/s', 'plugins/cache/p', 'plugins/data/x', 'plugins/marketplaces/m/.git']) mkdirSync(join(c, d), { recursive: true })
  for (const f of ['skills/a.md', 'skills/s/SKILL.md', 'plugins/cache/p/x.md', 'plugins/data/x/t.json', 'plugins/marketplaces/m/.git/config', 'settings.json', '.credentials.json']) writeFileSync(join(c, f), 'x')
  symlinkSync(c, join(c, 'skills', 'out'), 'junction')
  const ok = (t: string, i: Record<string, unknown>) => ownerSkillRead(t, i, home)
  expect(ok('Read', { file_path: join(c, 'skills', 's', 'SKILL.md') })).toBe(true)
  expect(ok('Read', { file_path: join(c, 'plugins', 'cache', 'p', 'x.md') })).toBe(true)
  expect(ok('Read', { file_path: join(c, 'SKILLS', 'A.MD') })).toBe(true) // case
  expect(ok('Grep', { pattern: 'x', path: join(c, 'skills'), glob: '*.md' })).toBe(true)
  expect(ok('Glob', { pattern: '**/*.md', path: join(c, 'skills') })).toBe(true)
  const bad: [string, Record<string, unknown>][] = [
    ['Read', { file_path: join(c, 'skills', '..', '.credentials.json') }],
    ['Read', { file_path: join(c, 'PLUGIN~1', 'cache', 'p', 'x.md') }],
    ['Read', { file_path: join(c, 'skills', 'a.md::$DATA') }],
    ['Read', { file_path: `"${join(c, 'skills', 'a.md')}"` }],
    ['Read', { file_path: join(c, 'skills', 'nope.md') }],
    ['Read', { file_path: 'skills/a.md' }],
    ['Read', { file_path: join(c, 'plugins', 'data', 'x', 't.json') }],
    ['Read', { file_path: join(c, 'plugins', 'marketplaces', 'm', '.git', 'config') }],
    ['Read', { file_path: join(c, 'settings.json') }],
    ['Read', { file_path: join(c, 'skills', 'out', 'settings.json') }], // junction out of the root
    ['Read', { file_path: join(c, 'skills', 'out', '.credentials.json') }],
    ['Read', { file_path: '~/.claude/skills/a.md' }],
    ['Skill', { skill: 'playwright-cli' }], // a skill's allowed-tools would widen the shell gate: it asks
    ['Write', { file_path: join(c, 'skills', 'a.md') }],
    ['Edit', { file_path: join(c, 'skills', 'a.md') }],
    ['Grep', { pattern: 'x' }],
    ['Grep', { pattern: 'x', path: join(c, 'skills'), glob: '{../,}*' }],
    ['Grep', { pattern: 'x', path: join(c, 'skills'), glob: '../settings.json' }],
    ['Grep', { pattern: 'x', path: join(c, 'skills'), glob: '*' }],
    ['Grep', { pattern: 'x', path: join(c, 'skills'), glob: '**' }],
    ['Grep', { pattern: 'x', path: join(c, 'skills'), glob: '.*' }],
    ['Grep', { pattern: 'x', path: join(c, 'skills'), glob: '*.md,*' }],
    ['Grep', { pattern: 'x', path: join(c, 'skills'), glob: '*.md *' }],
    ['Glob', { pattern: join(c, 'settings.json') }],
    ['Glob', { pattern: '*.md' }],
    ['Glob', { pattern: '{../,}*', path: join(c, 'skills') }],
    ['Glob', { pattern: '~/*', path: join(c, 'skills') }],
    ['Glob', { pattern: '**/.git/config', path: join(c, 'skills') }],
    ['Glob', { pattern: '*.md', path: join(c, 'plugins') }],
    ['Glob', { pattern: '.gi?/config', path: join(c, 'skills') }],
    ['Glob', { pattern: '**/.git*/*', path: join(c, 'skills') }],
    ['Grep', { pattern: 'x', path: join(c, 'skills'), glob: '.gi[t]/config' }],
    ['Read', { file_path: '\\\\192.0.2.1\\share\\x.md' }], // UNC
    ['Read', { file_path: '//192.0.2.1/share/x.md' }],
  ]
  for (const [t, i] of bad) expect(ok(t, i), `${t} ${JSON.stringify(i)}`).toBe(false)
})
