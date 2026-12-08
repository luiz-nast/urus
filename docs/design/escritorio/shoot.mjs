// Screenshots of a mockup: node docs/design/escritorio/shoot.mjs <team-dir> <screen,screen,...> [--size 1440x900]
// Opens <team-dir>/index.html#s=<screen>&t=<dark|light> in headless Chromium (the one Playwright installed) and writes
// <team-dir>/shots/<screen>-<theme>.png. Prints console errors per shot; exits 1 if any page threw.
import { mkdirSync, existsSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer-core'

const [dir, list, ...rest] = process.argv.slice(2)
if (!dir || !list) { console.error('usage: shoot.mjs <team-dir> <screen,screen> [--size 1440x900]'); process.exit(2) }
const size = (rest[rest.indexOf('--size') + 1] ?? '1440x900').split('x').map(Number)
const pw = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')
const chrome = readdirSync(pw).filter((d) => /^chromium-\d+$/.test(d)).sort().map((d) => join(pw, d, 'chrome-win64', 'chrome.exe')).reverse().find(existsSync)
if (!chrome) { console.error('No Playwright Chromium under', pw); process.exit(2) }
const root = resolve(dir)
mkdirSync(join(root, 'shots'), { recursive: true })
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] })
let failed = false
try {
  for (const s of list.split(',')) for (const t of ['dark', 'light']) {
    const p = await browser.newPage()
    await p.setViewport({ width: size[0], height: size[1] })
    const errs = []
    p.on('pageerror', (e) => { errs.push(String(e)); failed = true })
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()) })
    await p.goto(`${pathToFileURL(join(root, 'index.html')).href}#s=${s}&t=${t}`, { waitUntil: 'load' })
    await new Promise((r) => setTimeout(r, 700)) // let entry animations settle
    await p.screenshot({ path: join(root, 'shots', `${s}-${t}.png`) })
    console.log(`shot ${s}-${t}${errs.length ? `  ERRORS: ${errs.join(' | ')}` : ''}`)
    await p.close()
  }
} finally { await browser.close() }
process.exit(failed ? 1 : 0)
