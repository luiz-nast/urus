// Live acceptance run for the new Sessions (the office): build, seed one small trusted web project, launch the REAL app, keep it alive until scripts/live4/STOP exists.
// Real models by default (the owner's own claude login). LIVE4_CHEAP=1 maps every model alias to Haiku for quick flow checks.
import { execFileSync, spawn } from 'node:child_process'
import { createWriteStream, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import puppeteer from 'puppeteer-core'
import { PORT, SLUG, STATE, git, sleep } from './lib.mjs'

const repo = resolve('.')
rmSync('scripts/live4/STOP', { force: true })
for (const f of ['results.jsonl', 'console.log', 'app.log']) rmSync(join('scripts/live4', f), { force: true })
if (!process.argv.includes('--no-build')) execFileSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', 'npm run build'], { cwd: repo, stdio: 'inherit' })

const REUSE = process.env.LIVE4_REUSE // LIVE4_REUSE=<root of an earlier run>: start the app again on the same projects (a new build, the same rooms)
const root = REUSE || mkdtempSync(join(realpathSync.native(tmpdir()), 'urus-live4-'))
const projectsRoot = join(root, 'projects')
const homeDir = join(root, 'home-workspace')
const dir = join(projectsRoot, SLUG)
mkdirSync(join(root, 'ud'), { recursive: true })
mkdirSync(homeDir, { recursive: true })
const put = REUSE ? () => {} : (rel, text) => { const f = join(dir, ...rel.split('/')); mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, text) }

put('serve.js', `// static server for public/ and src/ on http://localhost:5177
const http = require('node:http'); const { readFile } = require('node:fs'); const { join, extname } = require('node:path')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' }
http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0])
  const rel = url === '/' ? 'public/index.html' : url.startsWith('/src/') ? url.slice(1) : 'public' + url
  if (rel.includes('..')) { res.writeHead(400); return res.end() }
  readFile(join(__dirname, rel), (err, body) => { if (err) { res.writeHead(404); return res.end('not found') } res.writeHead(200, { 'content-type': TYPES[extname(rel)] || 'application/octet-stream' }); res.end(body) })
}).listen(5177, '127.0.0.1', () => console.log('http://localhost:5177'))
`)
if (SLUG === 'jogo-da-velha') {
  // An empty web project: the rooms build a tic-tac-toe on it. One smoke test so npm test is green from the start.
  put('package.json', JSON.stringify({ name: 'jogo-da-velha', version: '1.0.0', private: true, type: 'commonjs', scripts: { test: 'node --test', start: 'node serve.js' } }, null, 2) + '\n')
  put('public/index.html', `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Jogo da velha</title><link rel="stylesheet" href="style.css"></head>
<body><main><h1>Jogo da velha</h1><p>Em breve.</p></main></body></html>
`)
  put('public/style.css', `body { font-family: system-ui, sans-serif; margin: 0; background: #faf7f2; color: #2b2622 }
main { max-width: 640px; margin: 40px auto; padding: 0 20px }
`)
  put('test/smoke.test.js', `const test = require('node:test')
const assert = require('node:assert')
const { existsSync } = require('node:fs')
const { join } = require('node:path')
test('the page exists', () => assert.ok(existsSync(join(__dirname, '..', 'public', 'index.html'))))
`)
} else {
// A tiny recipe box: pure logic in src/recipes.js (tested with node --test), a static page in public/ served by serve.js.
put('package.json', JSON.stringify({ name: 'receitas', version: '1.0.0', private: true, type: 'commonjs', scripts: { test: 'node --test', start: 'node serve.js' } }, null, 2) + '\n')
put('src/recipes.js', `// recipes data and pure helpers; works in node (module.exports) and in the browser (window.Recipes)
const RECIPES = [
  { name: 'Panqueca', minutes: 20, ingredients: ['farinha', 'leite', 'ovo'] },
  { name: 'Omelete', minutes: 10, ingredients: ['ovo', 'queijo', 'sal'] },
  { name: 'Arroz doce', minutes: 40, ingredients: ['arroz', 'leite', 'açúcar', 'canela'] },
  { name: 'Salada', minutes: 5, ingredients: ['alface', 'tomate', 'sal'] },
]
function byTime(list) { return [...list].sort((a, b) => a.minutes - b.minutes) }
const api = { RECIPES, byTime }
if (typeof module !== 'undefined') module.exports = api
else window.Recipes = api
`)
put('public/index.html', `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Receitas</title><link rel="stylesheet" href="style.css"></head>
<body><main><h1>Receitas</h1><ul id="list"></ul></main>
<script src="/src/recipes.js"></script><script src="app.js"></script></body></html>
`)
put('public/app.js', `const list = document.getElementById('list')
for (const r of Recipes.byTime(Recipes.RECIPES)) {
  const li = document.createElement('li')
  li.innerHTML = '<b>' + r.name + '</b> <span>' + r.minutes + ' min</span>'
  list.appendChild(li)
}
`)
put('public/style.css', `body { font-family: system-ui, sans-serif; margin: 0; background: #faf7f2; color: #2b2622 }
main { max-width: 640px; margin: 40px auto; padding: 0 20px }
h1 { font-size: 32px }
ul { list-style: none; padding: 0 }
li { background: #fff; border: 1px solid #e6dfd5; border-radius: 8px; padding: 12px 16px; margin: 8px 0; display: flex; justify-content: space-between }
`)
put('test/recipes.test.js', `const test = require('node:test')
const assert = require('node:assert')
const { RECIPES, byTime } = require('../src/recipes')
test('four recipes', () => assert.strictEqual(RECIPES.length, 4))
test('byTime puts the quickest first', () => assert.strictEqual(byTime(RECIPES)[0].name, 'Salada'))
test('byTime does not change the list', () => { byTime(RECIPES); assert.strictEqual(RECIPES[0].name, 'Panqueca') })
`)
}
put('CLAUDE.md', SLUG === 'jogo-da-velha' ? `# Jogo da velha

A web tic-tac-toe built by Urus rooms in the live acceptance run.

## Rules
- Plain CommonJS and plain browser JS, no dependencies, no build step.
- Game logic lives in src/ (works in node and in the browser) and has tests in test/ (node --test). The page is public/.
- Never start serve.js yourself: Urus starts it for the photos.
- Keep answers short.
` : `# Receitas

A tiny recipe box used for the live acceptance run of Urus.

## Rules
- Plain CommonJS and plain browser JS, no dependencies, no build step.
- Logic lives in src/recipes.js and has a test in test/. The page is public/.
- Never start serve.js yourself: Urus starts it for the photos.
- Keep answers short.
`)
put('.gitignore', '.urus/\nnode_modules/\n')
put('.urus/project.json', JSON.stringify({ name: SLUG === 'jogo-da-velha' ? 'Jogo da velha' : 'Receitas', created: Date.now(), cardBudgetUsd: 3, budgetUsd: 40, ...(process.env.LIVE4_AUTONOMY ? { autonomy: process.env.LIVE4_AUTONOMY } : {}), parallelTasks: 2, preview: { command: 'node serve.js', url: 'http://localhost:5177' } }, null, 2) + '\n')
if (!process.env.LIVE4_NOCOMMIT && !REUSE) { // LIVE4_NOCOMMIT=1: a brand-new folder with no git at all, as the owner's own projects start
  git(dir, 'init', '-q', '-b', 'main')
  git(dir, 'add', '-A')
  git(dir, 'commit', '-q', '-m', 'Initial commit')
}

const env = { ...process.env, URUS_PROJECTS_ROOT: projectsRoot, INIT_CWD: homeDir, URUS_OFFSCREEN: process.env.URUS_OFFSCREEN ?? '1' } // off screen unless URUS_OFFSCREEN=0
if (process.env.LIVE4_CHEAP) Object.assign(env, { ANTHROPIC_MODEL: 'claude-haiku-5-5', ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-haiku-5-5', ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-haiku-5-5', ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-haiku-5-5' })
delete env.ELECTRON_RENDERER_URL; delete env.ELECTRON_RUN_AS_NODE; delete env.URUS_DEMO
const exe = join(repo, 'node_modules', 'electron', 'dist', 'electron.exe')
const log = createWriteStream('scripts/live4/app.log')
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
writeFileSync(STATE, JSON.stringify({ slug: SLUG, root, projectsRoot, homeDir, pid: proc.pid, started: Date.now() }, null, 2))
browser.disconnect()
console.log('ready', root)
while (!existsSync('scripts/live4/STOP')) await sleep(500)
kill()
await sleep(800)
if (!process.env.LIVE4_KEEP) for (let i = 0; i < 5; i++) { try { rmSync(root, { recursive: true, force: true }); break } catch { await sleep(500) } }
console.log('closed')
