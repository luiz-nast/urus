import { conn, click, shot, sleep, txt } from './lib.mjs'
const c = await conn(); const p = c.proj
await p.setViewport({ width: 1440, height: 900 }); await c.home.setViewport({ width: 1440, height: 900 })
await click(p, 'button.btn.pri', 'Approve')
const toasts = new Set()
for (let i = 0; i < 12; i++) { const t = await p.evaluate(() => document.querySelector('#ss-toast')?.innerText ?? [...document.querySelectorAll('[class*=toast]')].map(e=>e.innerText).join('|')); if (t && !toasts.has(t)) { toasts.add(t); console.log('TOAST:', t); if (toasts.size===1) await shot(p, 'b-approve-toast') } await sleep(250) }
await click(p, '#st-kanban'); await sleep(800)
const state = () => p.evaluate(() => [...document.querySelectorAll('#ss-kanban .kc')].filter(k=>/C-1[34]$|C-1[34]\b/.test(k.dataset.id)).map((k) => k.dataset.id + '[' + (k.closest('[class*=col]')?.innerText.split('\n')[0]) + ']').join(' ') + ' | needsCount=' + (document.querySelector('[class*=col]:has(.kc) ')? '' : ''))
let last = ''
const t0 = Date.now()
for (let i = 0; i < 400; i++) {
  const s = await state()
  if (s !== last) { console.log(((Date.now()-t0)/1000).toFixed(0)+'s', s); last = s }
  const trayAsks = await p.evaluate(() => [...document.querySelectorAll('[data-ask]')].filter(b=>b.offsetParent).length)
  if (trayAsks) {
    const info = await p.evaluate(() => [...document.querySelectorAll('[data-ask]')].filter(b=>b.offsetParent).map(b => b.dataset.ask+'/'+b.dataset.ans))
    console.log('ASKS visible:', JSON.stringify(info))
    const homeRows = await c.home.evaluate(() => [...document.querySelectorAll('.hm-srow')].map(r => r.innerText.replace(/\n/g,' | ')))
    console.log('HOME ROWS:', JSON.stringify(homeRows))
    const cols = await p.evaluate(() => [...document.querySelectorAll('#ss-kanban > *')].map(col => col.innerText.split('\n').slice(0,2).join(' ')))
    console.log('COLS:', JSON.stringify(cols))
    await shot(p, 'c-ask-' + i); await shot(c.home, 'c-home-ask-' + i)
    console.log('ASK PANEL:', await p.evaluate(() => { const b=[...document.querySelectorAll('[data-ask]')].find(x=>x.offsetParent); let e=b; for(let k=0;k<4&&e.parentElement;k++) e=e.parentElement; return e.innerText.replace(/\n/g,' | ').slice(0,500)}))
    await p.evaluate(() => [...document.querySelectorAll('[data-ask]')].find(b=>b.offsetParent && b.dataset.ans==='once')?.click() ?? [...document.querySelectorAll('[data-ask]')].find(b=>b.offsetParent)?.click())
    await sleep(1500); continue
  }
  if (/C-13\[(Review|Done)\].*C-14\[(Review|Done)\]|C-14\[(Review|Done)\].*C-13\[(Review|Done)\]/.test(s)) break
  await sleep(1000)
}
await shot(p, 'd-end')
c.b.disconnect(); process.exit(0)
