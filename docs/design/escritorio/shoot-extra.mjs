// Extra flow shots for vencedor: node docs/design/escritorio/shoot-extra.mjs docs/design/escritorio/vencedor
import { join, resolve } from 'node:path'
import { existsSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer-core'
const root = resolve(process.argv[2])
const pw = join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')
const chrome = readdirSync(pw).filter((d) => /^chromium-\d+$/.test(d)).sort().map((d) => join(pw, d, 'chrome-win64', 'chrome.exe')).reverse().find(existsSync)
const b = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] })
const url = (s, t) => `${pathToFileURL(join(root, 'index.html')).href}#s=${s}&t=${t}`
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (const t of ['dark', 'light']) {
  const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 })
  p.on('pageerror', (e) => console.log('ERR', e)); p.on('console', (m) => m.type() === 'error' && console.log('ERR', m.text()))
  const shot = async (n) => { await wait(500); await p.evaluate(() => document.querySelectorAll('.toast').forEach((x) => x.remove())); await p.screenshot({ path: join(root, 'shots', `${n}-${t}.png`) }) }
  await p.goto(url('entrada-rapido', t)); await shot('entrada-rapido')
  await p.goto(url('review', t)); await wait(400); await p.evaluate(() => document.querySelector('[data-accept]').click()); await shot('vitrine-aceito')
  await p.evaluate(() => { location.hash = `#s=andar&t=${document.documentElement.dataset.theme}` }); await shot('andar-aceito')
  await p.goto(url('entrada', t)); await wait(400); await p.evaluate(() => (document.querySelector('[data-ent=feature]').click(),document.querySelector('[data-start]').click())); await shot('sala-login')
  await p.evaluate(() => { location.hash = `#s=andar&t=${document.documentElement.dataset.theme}` }); await shot('andar-login')
  await p.goto(url('review', t)); await wait(300); await p.evaluate(() => document.querySelector('[data-redo]').click()); await shot('review-refazer')
  await p.goto(url('review', t)); await wait(300); await p.evaluate(() => { ST.redo = false; render(); document.querySelector('[data-disc]').click() }); await shot('review-descartar')
  await p.goto(url('sala', t)); await wait(300); await p.keyboard.press('Tab'); await p.evaluate(() => document.querySelector('.sdesks button').focus()); await shot('sala-foco')
  await p.close()
}
await b.close()
