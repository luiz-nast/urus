import type { McpSettingsDto, UrusApi } from '../shared/api'
import { esc } from '../shared/markdown'
import { icon } from './icons'
import { openOverlay, showToast, switchHTML, switchOn } from './kit'

type Tab = 'claude' | 'budgets' | 'mcp'
const TABS: [Tab, string][] = [['claude', 'Claude'], ['budgets', 'Budgets'], ['mcp', 'Other apps']]

// Settings dialog (gear in the top bar): how Claude signs in, the budgets, and the MCP server. Urus never reads or stores a Claude login.
export async function openClaudeSettings(api: UrusApi, inProject: boolean, onSaved: () => void): Promise<void> {
  const [cur, mcp0] = await Promise.all([api.claudeSettingsGet(), api.mcpSettingsGet()])
  const num = (id: string, label: string, name: string, value: string, hint: string, ph = '') =>
    `<div class="ds-f"><label for="${id}">${label}</label><div class="ds-unit"><span aria-hidden="true">$</span><input class="ds-in" id="${id}" type="number" name="${name}" min="0.1" max="1000" step="0.1" value="${esc(value)}"${ph ? ` placeholder="${esc(ph)}"` : ''}></div><span class="k-hint">${hint}</span></div>`
  const card = (v: string, title: string, text: string) =>
    `<label class="ds-card"><input type="radio" name="mode" value="${v}"${cur.mode === v ? ' checked' : ''}><span><b>${title}</b><span class="k-hint">${text}</span></span></label>`
  const body = `<form class="ds" id="ds-form" novalidate>
    <div class="ds-tabs" role="tablist" aria-orientation="vertical" aria-label="Settings sections">${TABS.map(([t, l], i) => `<button type="button" role="tab" id="ds-t-${t}" aria-controls="ds-p-${t}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-tab="${t}">${l}</button>`).join('')}</div>
    <div class="ds-panes">
      <section class="ds-pane" id="ds-p-claude" role="tabpanel" aria-labelledby="ds-t-claude">
        <h3>How Claude signs in</h3>
        <div class="ds-cards" role="radiogroup" aria-label="Sign-in method">
          ${card('login', 'Claude Code login', 'Uses the account you signed in with in a terminal (run <span class="mono">claude</span>, then <span class="mono">/login</span>). Urus never reads or stores that login.')}
          ${card('key', 'API key', cur.encryption ? 'Stored encrypted on this computer and given only to Claude.' : 'This computer cannot encrypt secrets, so a key cannot be stored.')}
        </div>
        <div class="ds-f ds-key"><label for="ds-key">API key</label><input class="ds-in" id="ds-key" type="password" name="key" autocomplete="off" spellcheck="false" placeholder="${cur.hasKey ? 'A key is saved. Type to replace it.' : 'sk-ant-...'}"${cur.encryption ? '' : ' disabled'}><span class="k-hint">${cur.hasKey ? 'A key is saved.' : 'Starts with sk-ant-'}</span>
          ${cur.hasKey ? '<label class="ds-chk"><input type="checkbox" name="rmkey"> Remove the saved key</label>' : ''}</div>
      </section>
      <section class="ds-pane" id="ds-p-budgets" role="tabpanel" aria-labelledby="ds-t-budgets" hidden>
        <h3>Budgets</h3>
        ${num('ds-b1', 'Budget per chat', 'budget', String(cur.budgetDefault), 'A chat stops when it has spent this much. Default for every project.')}
        ${inProject ? num('ds-b2', 'Budget for this project', 'pbudget', String(cur.projectBudget ?? ''), 'Leave empty to use the default.', String(cur.budgetDefault)) : ''}
        ${inProject ? num('ds-b3', 'Budget per card', 'cbudget', String(cur.cardBudget ?? 2), 'A worker on one Kanban card stops when it has spent this much. Default 2.') : ''}
      </section>
      <section class="ds-pane" id="ds-p-mcp" role="tabpanel" aria-labelledby="ds-t-mcp" hidden>
        <h3>Other apps (MCP)</h3>
        <div class="ds-row">${switchHTML({ id: 'ds-mcpon', label: 'Let Claude Code and other MCP apps see what you edit in Urus', checked: false })}<span><b>Let Claude Code and other MCP apps see what you edit in Urus</b><span class="k-hint">Off by default. Only programs on this computer that have your token can connect.</span></span></div>
        <div class="ds-mcpbody" hidden>
          <div class="ds-f"><label for="ds-port">Port</label><input class="ds-in ds-port" id="ds-port" type="number" name="mcpport" min="1024" max="65535" step="1"></div>
          <div class="ds-f"><label for="ds-cmd">Paste this in a terminal to connect Claude Code</label><pre class="ds-code" id="ds-cmd" tabindex="0"></pre></div>
          <div class="ds-row ds-acts"><button class="k-btn sm" type="button" data-mcpcopy>${icon('check', 14)}<span>Copy</span></button><button class="k-btn sm" type="button" data-mcpnew>New token</button><span class="k-hint ds-last" role="status"></span></div>
        </div>
        <p class="ds-err mcperr" role="alert"></p>
      </section>
    </div></form>`
  const ov = openOverlay({
    title: 'Claude settings', body, width: 640, initialFocus: 'input[name=mode]:checked',
    footer: `<button class="k-btn" type="button" data-kclose>Cancel</button><button class="k-btn pri" type="submit" form="ds-form" data-first>${icon('check', 16)}Save</button>`,
  })
  const q = <T extends HTMLElement>(sel: string) => ov.box.querySelector<T>(sel)!
  const form = q<HTMLFormElement>('form')
  const err = document.createElement('p')
  err.className = 'ds-err'
  err.setAttribute('role', 'alert')
  q('.k-df').prepend(err)

  // tabs: roving tabindex, arrows move and select
  const tabs = [...ov.box.querySelectorAll<HTMLElement>('[role=tab]')]
  const pick = (t: HTMLElement, focus: boolean) => {
    for (const x of tabs) {
      const on = x === t
      x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1
      q<HTMLElement>(`#ds-p-${x.dataset.tab}`).hidden = !on
    }
    if (focus) t.focus()
  }
  for (const t of tabs) t.addEventListener('click', () => pick(t, false))
  q('.ds-tabs').addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement as HTMLElement)
    const k = (e as KeyboardEvent).key
    const to = k === 'ArrowDown' || k === 'ArrowRight' ? i + 1 : k === 'ArrowUp' || k === 'ArrowLeft' ? i - 1 : k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : -1
    if (i < 0 || to < 0) return
    e.preventDefault()
    pick(tabs[(to + tabs.length) % tabs.length], true)
  })

  // the key field only matters in API key mode
  const keyBox = q('.ds-key')
  const paintMode = () => { keyBox.hidden = form.querySelector<HTMLInputElement>('[name=mode]:checked')?.value !== 'key' }
  form.addEventListener('change', (e) => { if ((e.target as HTMLElement).matches('[name=mode]')) paintMode() })
  paintMode()

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(form)
    const n = (k: string) => { const v = String(f.get(k) ?? '').trim(); return v === '' ? null : Number(v) }
    const key = String(f.get('key') ?? '').trim()
    const r = await api.claudeSettingsSave({
      mode: f.get('mode') === 'key' ? 'key' : 'login',
      ...(f.get('rmkey') ? { apiKey: null } : key ? { apiKey: key } : {}),
      budgetDefault: n('budget') ?? cur.budgetDefault,
      ...(inProject ? { projectBudget: n('pbudget'), cardBudget: n('cbudget') } : {}),
    })
    if (r.kind === 'error') { err.textContent = r.message; return }
    ov.close()
    onSaved()
  })

  // the MCP section acts at once (it starts or stops a server), apart from the Save button
  const on = q('#ds-mcpon')
  const port = q<HTMLInputElement>('#ds-port')
  const paint = (d: McpSettingsDto) => {
    on.setAttribute('aria-checked', String(d.enabled))
    port.value = String(d.port)
    q('.ds-mcpbody').hidden = !d.enabled
    q('#ds-cmd').textContent = d.token ? `claude mcp add --transport http urus http://127.0.0.1:${d.port}/mcp --header "Authorization: Bearer ${d.token}"` : ''
    q('.ds-last').textContent = d.lastUsed ? `Last used by ${d.lastUsed.client} at ${new Date(d.lastUsed.at).toLocaleTimeString()}` : 'No app has used it yet.'
    q('.mcperr').textContent = d.error ?? (d.enabled && !d.running ? 'The server is not running.' : '')
  }
  const mcpCall = async (p: Promise<{ kind: 'ok'; value: McpSettingsDto } | { kind: 'error'; message: string }>) => {
    const r = await p
    if (r.kind === 'error') { q('.mcperr').textContent = r.message; return }
    paint(r.value)
  }
  paint(mcp0)
  on.addEventListener('click', () => void mcpCall(api.mcpSettingsSave({ enabled: !switchOn(on) })))
  port.addEventListener('change', () => void mcpCall(api.mcpSettingsSave({ port: Number(port.value) })))
  q('[data-mcpnew]').addEventListener('click', () => void mcpCall(api.mcpNewToken()))
  const copy = q('[data-mcpcopy]')
  let t = 0
  copy.addEventListener('click', () => {
    void api.writeClipboard(q('#ds-cmd').textContent ?? '')
    const s = copy.querySelector('span')!
    s.textContent = 'Copied'; showToast({ text: 'Command copied' })
    clearTimeout(t); t = window.setTimeout(() => { s.textContent = 'Copy' }, 1800)
  })
}
