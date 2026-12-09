// Launch the REAL Urus (built output) with seeded demo data and drive it through puppeteer-core over CDP.
//   const app = await launch({ port: 9333, label: 'now' })   // build = true runs `npm run build` first
//   app.home / app.browser / app.root / app.projectsRoot / app.homeDir / app.duckFile
//   const page = await app.waitForProjectPage('atlas-api')   // after opening the project from Home
//   await app.close()                                        // kills the process tree, removes the temp root
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { seedHome, seedProjects } from './seed.mjs'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export const VIEWPORT = { width: 1440, height: 900, deviceScaleFactor: 1 }

export async function launch({ port = 9333, label = 'now', build = true } = {}) {
  if (build) execFileSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', 'npm run build'], { cwd: repo, stdio: 'inherit' })
  const root = mkdtempSync(join(tmpdir(), `urus-${label}-`))
  const projectsRoot = join(root, 'projects')
  const homeDir = join(root, 'home-workspace')
  const duckFile = join(root, 'demo.duckdb')
  mkdirSync(join(root, 'ud'), { recursive: true })
  seedProjects(projectsRoot)
  seedHome(homeDir, duckFile)

  const env = { ...process.env, URUS_PROJECTS_ROOT: projectsRoot, INIT_CWD: homeDir, URUS_OFFSCREEN: process.env.URUS_OFFSCREEN ?? '1' } // off screen unless URUS_OFFSCREEN=0
  delete env.ELECTRON_RENDERER_URL // must load the built files
  delete env.ELECTRON_RUN_AS_NODE
  const exe = join(repo, 'node_modules', 'electron', 'dist', 'electron.exe')
  const proc = spawn(exe, ['.', `--remote-debugging-port=${port}`, '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', `--user-data-dir=${join(root, 'ud')}`, join(homeDir, 'orders_report.ts')], { cwd: repo, env, stdio: 'ignore', windowsHide: true })
  const kill = () => { try { execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }) } catch { /* already gone */ } }

  let browser
  try {
    const url = `http://127.0.0.1:${port}`
    for (let i = 0; ; i++) {
      try { browser = await puppeteer.connect({ browserURL: url, defaultViewport: null }); break } catch (e) {
        if (i > 80 || proc.exitCode !== null) throw new Error(`Urus did not open its debug port ${port}: ${e.message}`)
        await sleep(250)
      }
    }
    const find = async (pred, timeout = 20000) => {
      const end = Date.now() + timeout
      while (Date.now() < end) {
        for (const p of await browser.pages()) if (pred(p.url())) return p
        await sleep(150)
      }
      return null
    }
    const home = await find((u) => u.includes('index.html') && !u.includes('project='))
    if (!home) throw new Error('Home window did not appear')
    await home.setViewport(VIEWPORT)
    await home.waitForSelector('#app .top', { timeout: 20000 })

    return {
      browser, home, root, projectsRoot, homeDir, duckFile, proc,
      async waitForProjectPage(slug) {
        const p = await find((u) => u.includes(`project=${slug}`))
        if (!p) throw new Error(`Project window ${slug} did not appear`)
        await p.setViewport(VIEWPORT)
        await p.waitForSelector('#app .top', { timeout: 20000 })
        return p
      },
      async close() {
        try { browser.disconnect() } catch { /* ignore */ }
        kill()
        await sleep(600)
        for (let i = 0; i < 5; i++) { try { rmSync(root, { recursive: true, force: true }); break } catch { await sleep(500) } }
      },
    }
  } catch (e) {
    kill()
    throw e
  }
}
