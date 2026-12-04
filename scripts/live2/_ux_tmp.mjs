import { launch } from '../lib/urus-app.mjs'
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms))
const app = await launch({ port: 9347, label:'ux', build:false })
const p = app.home
const out=(k,v)=>console.log(k, JSON.stringify(v))
const act=()=>p.evaluate(()=>{const a=document.activeElement;return a?`${a.tagName}.${a.className}#${a.id}|${(a.textContent||'').slice(0,20)}`:null})
const dlg=()=>p.evaluate(()=>[...document.querySelectorAll('dialog[open],[role=dialog],.palette,.help')].map(e=>e.className+':'+(e.offsetParent!==null)))
const status=()=>p.evaluate(()=>document.querySelector('.status, #status, footer')?.innerText)
try{
 await sleep(1500)
 out('home status', await status())
 out('selects', await p.evaluate(()=>document.querySelectorAll('select').length))
 out('filled primaries home', await p.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&/primary|solid|accent/.test(b.className)).map(b=>b.className+':'+b.innerText.trim().slice(0,15))))
 await p.keyboard.press('?'); await sleep(400)
 out('? on home dialogs', await dlg()); out('active', await act())
 out('help text', await p.evaluate(()=>document.body.innerText.slice(0,0)))
 await p.keyboard.press('Escape'); await sleep(300)
 out('after esc active', await act()); out('dialogs', await dlg())
 await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control'); await sleep(400)
 out('palette', await act())
 await p.keyboard.press('Escape'); await sleep(300); out('after esc palette', await act())
 await p.keyboard.press('n'); await sleep(400); out('n key', await dlg()); out('active n', await act())
 await p.keyboard.press('Escape'); await sleep(300); out('after esc newproj', await act())
 await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); out('tab2', await act())
 // views
 for (const name of ['Databases','Editor']) {
  await p.evaluate((n)=>[...document.querySelectorAll('.top button, .top [role=tab]')].find(b=>b.innerText.trim()===n)?.click(), name); await sleep(700)
  out(name+' status', await status())
  await p.keyboard.press('?'); await sleep(300); out(name+' ? ', await p.evaluate(()=>document.querySelector('.toast,[role=status]')?.innerText))
  await p.keyboard.press('F1'); await sleep(300); out(name+' F1', await dlg()); await p.keyboard.press('Escape'); await sleep(200); out(name+' esc active', await act())
 }
 out('cmdline', await p.evaluate(()=>[...document.querySelectorAll('*')].filter(e=>/Press : for commands/.test(e.textContent)&&e.children.length===0).map(e=>e.className)))
 await p.evaluate(()=>[...document.querySelectorAll('.top button')].find(b=>b.innerText.trim()==='Databases')?.click()); await sleep(600)
 out('dbgrid focus ring', await p.evaluate(()=>{const c=document.querySelector('.db-grid, [role=grid]');return c?c.tabIndex:'none'}))
 out('esc focus db', await act())
}catch(e){console.log('ERR',e.message)}
await app.close()
