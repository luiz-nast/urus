// The photos of a room: Urus starts the project's app, opens its page in a browser, saves a PNG and stops the app.
// The command is a shell command, so the caller runs this only for a preview the owner approved (or project.json wrote).
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PREVIEW_URL, type Shots } from '../../shared/board'
import { killTree } from './checkrun'

export const SHOT_DIR = join('.urus', 'shots')
export const START_TIMEOUT_MS = 60_000
const VIEW = { width: 1280, height: 800 }

// A slice that changed a page or a style has a screen to photograph.
export const touchesScreen = (files: string[]): boolean => files.some((f) => /\.(html?|css|scss|less|tsx|jsx|vue|svelte)$/i.test(f))

export type Capture = (url: string, file: string) => Promise<void>

// shortcut: only installed Chrome or Edge is looked for (or URUS_BROWSER); bundle a browser if photos must work on a bare machine.
export function findBrowser(): string | null {
  const home = process.env.LOCALAPPDATA ?? ''
  const c = [process.env.URUS_BROWSER ?? '',
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', join(home, 'Google/Chrome/Application/chrome.exe'),
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge']
  return c.find((p) => p && existsSync(p)) ?? null
}

export const capturePage: Capture = async (url, file) => {
  const exe = findBrowser()
  if (!exe) throw new Error('Nenhum Chrome ou Edge para tirar a foto')
  const pptr = await import('puppeteer-core')
  const browser = await pptr.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--hide-scrollbars'] })
  try {
    const page = await browser.newPage()
    await page.setViewport(VIEW)
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30_000 })
    await page.screenshot({ path: file, type: 'png' })
  } finally { await browser.close().catch(() => {}) }
}

async function waitFor(url: string, alive: () => boolean, ms: number, signal?: AbortSignal): Promise<boolean> {
  const end = Date.now() + ms
  while (Date.now() < end && alive() && !signal?.aborted) {
    try { await fetch(url, { signal: AbortSignal.timeout(2000) }); return true } catch { await new Promise((r) => setTimeout(r, 400)) }
  }
  return false
}

const answers = (url: string): Promise<boolean> => fetch(url, { signal: AbortSignal.timeout(1500) }).then(() => true, () => false)

// The next photo uses the same port: wait until the app we stopped no longer answers.
async function released(url: string): Promise<void> {
  for (let i = 0; i < 25; i++) {
    try { await fetch(url, { signal: AbortSignal.timeout(1000) }) } catch { return }
    await new Promise((r) => setTimeout(r, 200))
  }
}

/** Start the app in `cwd`, photograph `url` into `file`, stop the app. False when anything on the way failed: no photo is not an error. */
export async function shootPage(o: { command: string; url: string; cwd: string; file: string; capture?: Capture; startMs?: number; signal?: AbortSignal }): Promise<boolean> {
  if (!PREVIEW_URL.test(o.url)) return false
  // something already answers there (the owner's own dev server): a photo would be of that app, not ours
  if (await answers(o.url)) return false
  const p = spawn(o.command, { cwd: o.cwd, shell: true, windowsHide: true, stdio: 'ignore', detached: process.platform !== 'win32', env: { ...process.env, CI: '1', BROWSER: 'none' } })
  let exited = false
  p.on('exit', () => { exited = true })
  p.on('error', () => { exited = true })
  try {
    if (!(await waitFor(o.url, () => !exited, o.startMs ?? START_TIMEOUT_MS, o.signal))) return false
    await (o.capture ?? capturePage)(o.url, o.file)
    return existsSync(o.file)
  } catch { return false } finally { killTree(p); await released(o.url) }
}

/** The photos of a slice that is green: "depois" in the worktree, and once per room "antes" on the base. Null when there is no "depois". */
export async function takeShots(o: { preview: { command: string; url: string }; base: string; worktree: string; card: string; capture?: Capture; startMs?: number; signal?: AbortSignal }): Promise<Shots | null> {
  const out = join(o.worktree, SHOT_DIR)
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, '.gitignore'), '*\n') // the photos stay out of the commits
  const one = (cwd: string, name: string) => shootPage({ ...o.preview, cwd, file: join(out, name), capture: o.capture, startMs: o.startMs, signal: o.signal }).then((ok) => (ok ? name : ''))
  // shortcut: a base that would not start is tried again by every slice; keep a marker if that ever costs too much
  const before = existsSync(join(out, 'before.png')) ? 'before.png' : o.base === o.worktree ? '' : await one(o.base, 'before.png')
  const after = await one(o.worktree, `${o.card}-after.png`)
  return after ? { before, after, at: Date.now() } : null
}
