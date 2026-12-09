// Build, seed one tiny trusted git project in a temp projects root, launch the REAL app (no URUS_DEMO), keep it alive until scripts/live3/STOP exists.
// Models: Haiku for everything, through Claude Code's own env overrides on the app process (the owner's Claude config is untouched).
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync, createWriteStream } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import puppeteer from 'puppeteer-core'
import { PORT, SLUG, STATE, git, sleep } from './lib.mjs'

const repo = resolve('.')
rmSync('scripts/live3/STOP', { force: true })
if (!process.env.LIVE3_LONGPATH) for (const f of ['results.jsonl', 'console.log', 'app.log']) rmSync(join('scripts/live3', f), { force: true })
if (!process.argv.includes('--no-build')) execFileSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', 'npm run build'], { cwd: repo, stdio: 'inherit' })

// LIVE3_LONGPATH=1: the temp root under the real long path (os.tmpdir() gives the 8.3 short form LUIZ~1.NAS on this machine)
const root = mkdtempSync(join(process.env.LIVE3_LONGPATH ? realpathSync.native(tmpdir()) : tmpdir(), 'urus-live3-'))
const projectsRoot = join(root, 'projects')
const homeDir = join(root, 'home-workspace')
const dir = join(projectsRoot, SLUG)
mkdirSync(join(root, 'ud'), { recursive: true })
mkdirSync(homeDir, { recursive: true })
const put = (rel, text) => { const f = join(dir, ...rel.split('/')); mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, text) }

put('package.json', JSON.stringify({ name: 'tiny-app', version: '1.0.0', private: true, type: 'commonjs', scripts: { test: 'node --test', typecheck: 'node scripts/typecheck.js' } }, null, 2) + '\n')
put('scripts/typecheck.js', "// tsc-free check: every file in src/ must parse\nconst { readdirSync, readFileSync } = require('node:fs')\nconst { join } = require('node:path')\nconst dir = join(__dirname, '..', 'src')\nfor (const f of readdirSync(dir)) new Function('module', 'exports', 'require', readFileSync(join(dir, f), 'utf8'))\nconsole.log('typecheck ok')\n")
put('scripts/flaky.js', "// fails the first time Urus runs it and passes after that (state kept outside the project)\nconst { existsSync, writeFileSync } = require('node:fs')\nconst { join } = require('node:path')\nconst { tmpdir } = require('node:os')\nconst mark = join(tmpdir(), 'urus-live3-flaky.mark')\nif (!existsSync(mark)) { writeFileSync(mark, '1'); console.error('flaky check: first run fails on purpose, run it again'); process.exit(1) }\nconsole.log('flaky check ok')\n")
put('src/math.js', "function add(a, b) { return a + b }\nfunction double(n) { return n * 2 }\nmodule.exports = { add, double }\n")
put('src/strings.js', "function shout(s) { return s.toUpperCase() + '!' }\nmodule.exports = { shout }\n")
put('src/index.js', "const { add } = require('./math')\nconst { shout } = require('./strings')\nconsole.log(shout('sum is ' + add(1, 2)))\n")
put('test/math.test.js', "const test = require('node:test')\nconst assert = require('node:assert')\nconst { add, double } = require('../src/math')\ntest('add', () => assert.strictEqual(add(1, 2), 3))\ntest('double', () => assert.strictEqual(double(4), 8))\n")
put('CLAUDE.md', "# Tiny app\n\nA tiny Node project used for the live acceptance run.\n\n## Rules\n- Plain CommonJS, no dependencies.\n- Every function in src/ has a test in test/.\n- Never run scripts/flaky.js yourself. Urus runs it as a check.\n- Keep answers short.\n")
put('.gitignore', '.urus/\nnode_modules/\n')
put('.urus/project.json', JSON.stringify({ name: 'Tiny app', created: Date.now(), cardBudgetUsd: 0.5, budgetUsd: 3, autonomy: 'edits', parallelTasks: 1 }, null, 2) + '\n')
git(dir, 'init', '-q', '-b', 'main')
git(dir, 'add', 'package.json', 'scripts', 'src', 'test', 'CLAUDE.md', '.gitignore')
git(dir, 'commit', '-q', '-m', 'Initial commit')

const env = { ...process.env, URUS_PROJECTS_ROOT: projectsRoot, INIT_CWD: homeDir, URUS_OFFSCREEN: process.env.URUS_OFFSCREEN ?? '1',
  // Haiku everywhere: the brain asks for the alias "opus", the helpers for "sonnet", workers use the default
  ANTHROPIC_MODEL: 'claude-haiku-4-5', ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-haiku-4-5', ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-haiku-4-5', ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-haiku-4-5' }
delete env.ELECTRON_RENDERER_URL; delete env.ELECTRON_RUN_AS_NODE; delete env.URUS_DEMO
const exe = join(repo, 'node_modules', 'electron', 'dist', 'electron.exe')
const log = createWriteStream('scripts/live3/app.log')
const proc = spawn(exe, ['.', `--remote-debugging-port=${PORT}`, '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', `--user-data-dir=${join(root, 'ud')}`], { cwd: repo, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
proc.stdout.pipe(log, { end: false }); proc.stderr.pipe(log, { end: false })
const kill = () => { try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }) } catch { /* gone */ } }
let browser
for (let i = 0; ; i++) {
  try { browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${PORT}`, defaultViewport: null }); break } catch (e) {
    if (i > 80 || proc.exitCode !== null) { kill(); throw new Error('no debug port: ' + e.message) }
    await sleep(250)
  }
}
writeFileSync(STATE, JSON.stringify({ root, projectsRoot, homeDir, pid: proc.pid, started: Date.now() }, null, 2))
browser.disconnect()
console.log('ready', root)
while (!existsSync('scripts/live3/STOP')) await sleep(500)
kill()
await sleep(800)
for (let i = 0; i < 5; i++) { try { rmSync(root, { recursive: true, force: true }); break } catch { await sleep(500) } }
console.log('closed')
