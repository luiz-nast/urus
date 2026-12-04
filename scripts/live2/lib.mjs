import puppeteer from 'puppeteer-core'
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export async function conn() {
  const b = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9334', defaultViewport: null })
  const pages = await b.pages()
  const home = pages.find((p) => p.url().includes('index.html') && !p.url().includes('project='))
  const proj = pages.find((p) => p.url().includes('project=atlas-api'))
  return { b, home, proj, pages }
}
export async function click(page, sel, text) {
  const h = await page.waitForFunction((s, t) => {
    const el = [...document.querySelectorAll(s)].find((e) => e.offsetParent !== null && (!t || e.textContent.trim().includes(t)))
    if (!el) return null
    el.scrollIntoView({ block: 'nearest' }); return el
  }, { timeout: 8000 }, sel, text)
  const box = await h.asElement().boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}
export const shot = async (page, n) => { await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 }); await page.screenshot({ path: `.shots/live2/${n}.png` }); console.log('shot', n) }
export const txt = (page, sel) => page.evaluate((s) => document.querySelector(s)?.innerText ?? null, sel)
