import type { McpSettingsDto, UrusApi } from '../shared/api'
import { esc } from '../shared/markdown'
import { icon } from './icons'

const FOCUSABLE = 'button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]'

// Settings dialog (gear in the top bar): how Claude signs in, and the budgets. Urus never reads or stores a Claude login.
export async function openClaudeSettings(api: UrusApi, inProject: boolean, onSaved: () => void): Promise<void> {
  const [cur, mcp0] = await Promise.all([api.claudeSettingsGet(), api.mcpSettingsGet()])
  const back = document.activeElement as HTMLElement | null
  const scrim = document.createElement('div')
  scrim.className = 'hm-scrim'
  scrim.innerHTML = `<form class="hm-modal" role="dialog" aria-modal="true" aria-label="Claude settings">
    <h2>Claude settings</h2>
    <fieldset class="hm-opts" style="border:0;padding:0;margin:0"><legend class="hm-f" style="margin-bottom:6px">How Claude signs in</legend>
      <label class="hm-opt"><input type="radio" name="mode" value="login"${cur.mode === 'login' ? ' checked' : ''}><span><b>Claude Code login (personal use)</b><span>Uses the account you signed in with in a terminal (run <span class="mono">claude</span>, then <span class="mono">/login</span>). Urus never reads or stores that login.</span></span></label>
      <label class="hm-opt"><input type="radio" name="mode" value="key"${cur.mode === 'key' ? ' checked' : ''}><span><b>API key</b><span>${cur.encryption ? 'Stored encrypted on this computer and given only to Claude.' : 'This computer cannot encrypt secrets, so a key cannot be stored.'}${cur.hasKey ? ' A key is saved.' : ''}</span></span></label>
    </fieldset>
    <label class="hm-f">API key<input class="pin" type="password" name="key" autocomplete="off" spellcheck="false" placeholder="${cur.hasKey ? 'A key is saved. Type to replace it.' : 'sk-ant-...'}"${cur.encryption ? '' : ' disabled'}></label>
    ${cur.hasKey ? '<label class="hm-f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="rmkey"> Remove the saved key</label>' : ''}
    <label class="hm-f">Budget per chat, in dollars<span class="hint2">A chat stops when it has spent this much. Default for every project.</span><input class="pin" type="number" name="budget" min="0.1" max="1000" step="0.1" value="${cur.budgetDefault}"></label>
    ${inProject ? `<label class="hm-f">Budget for this project<span class="hint2">Leave empty to use the default.</span><input class="pin" type="number" name="pbudget" min="0.1" max="1000" step="0.1" value="${cur.projectBudget ?? ''}" placeholder="${esc(String(cur.budgetDefault))}"></label>` : ''}
    ${inProject ? `<label class="hm-f">Budget per card, in dollars<span class="hint2">A worker on one Kanban card stops when it has spent this much. Default 2.</span><input class="pin" type="number" name="cbudget" min="0.1" max="1000" step="0.1" value="${cur.cardBudget ?? 2}"></label>` : ''}
    <fieldset class="hm-opts mcp" style="border:0;padding:12px 0 0;margin:0;border-top:1px solid var(--line-2)"><legend class="hm-f" style="margin:0;padding:0 8px 0 0">Other apps (MCP)</legend>
      <label class="hm-opt"><input type="checkbox" name="mcpon"><span><b>Let Claude Code and other MCP apps see what you edit in Urus</b><span>Off by default. Only programs on this computer that have your token can connect.</span></span></label>
      <div class="mcpbody" hidden>
        <label class="hm-f">Port<input class="pin" type="number" name="mcpport" min="1024" max="65535" step="1"></label>
        <div class="hm-f">Paste this in a terminal to connect Claude Code<span class="hint2 mono mcpcmd" style="user-select:all;overflow-wrap:anywhere"></span></div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="pbtn sm" type="button" data-mcpcopy>${icon('check', 14)}Copy command</button><button class="pbtn sm" type="button" data-mcpnew>New token</button><span class="hint2 mcplast" role="status"></span></div>
      </div>
      <p class="hm-err mcperr" role="alert"></p>
    </fieldset>
    <p class="hm-err" role="alert"></p>
    <div class="hm-acts"><span class="pgrow"></span><button class="pbtn" type="button" data-close>Cancel</button><button class="pbtn pri" type="submit" data-first>${icon('check', 16)}Save</button></div></form>`
  const close = () => { scrim.remove(); document.removeEventListener('keydown', keys, true); if (back?.isConnected) back.focus() }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return }
    if (e.key !== 'Tab') return
    const f = [...scrim.querySelectorAll<HTMLElement>(FOCUSABLE)]
    if (!f.length) return
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
  }
  document.addEventListener('keydown', keys, true)
  scrim.addEventListener('mousedown', (e) => { if (e.target === scrim) close() })
  scrim.querySelector('[data-close]')!.addEventListener('click', close)
  const form = scrim.querySelector('form')!
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = new FormData(form)
    const num = (k: string) => { const v = String(f.get(k) ?? '').trim(); return v === '' ? null : Number(v) }
    const key = String(f.get('key') ?? '').trim()
    const r = await api.claudeSettingsSave({
      mode: f.get('mode') === 'key' ? 'key' : 'login',
      ...(f.get('rmkey') ? { apiKey: null } : key ? { apiKey: key } : {}),
      budgetDefault: num('budget') ?? cur.budgetDefault,
      ...(inProject ? { projectBudget: num('pbudget'), cardBudget: num('cbudget') } : {}),
    })
    if (r.kind === 'error') { scrim.querySelector('.hm-err')!.textContent = r.message; return }
    close()
    onSaved()
  })
  // the MCP section acts at once (it starts or stops a server), apart from the Save button
  const q = <T extends HTMLElement>(sel: string) => scrim.querySelector<T>(sel)!
  const on = q<HTMLInputElement>('[name=mcpon]')
  const port = q<HTMLInputElement>('[name=mcpport]')
  const paint = (d: McpSettingsDto) => {
    on.checked = d.enabled
    port.value = String(d.port)
    q('.mcpbody').hidden = !d.enabled
    q('.mcpcmd').textContent = d.token ? `claude mcp add --transport http urus http://127.0.0.1:${d.port}/mcp --header "Authorization: Bearer ${d.token}"` : ''
    q('.mcplast').textContent = d.lastUsed ? `Last used by ${d.lastUsed.client} at ${new Date(d.lastUsed.at).toLocaleTimeString()}` : 'No app has used it yet.'
    q('.mcperr').textContent = d.error ?? (d.enabled && !d.running ? 'The server is not running.' : '')
  }
  const mcpCall = async (p: Promise<{ kind: 'ok'; value: McpSettingsDto } | { kind: 'error'; message: string }>) => {
    const r = await p
    if (r.kind === 'error') { q('.mcperr').textContent = r.message; on.checked = mcp0.enabled && on.checked; return }
    paint(r.value)
  }
  paint(mcp0)
  on.addEventListener('change', () => void mcpCall(api.mcpSettingsSave({ enabled: on.checked })))
  port.addEventListener('change', () => void mcpCall(api.mcpSettingsSave({ port: Number(port.value) })))
  q('[data-mcpnew]').addEventListener('click', () => void mcpCall(api.mcpNewToken()))
  q('[data-mcpcopy]').addEventListener('click', () => { void api.writeClipboard(q('.mcpcmd').textContent ?? '') })
  document.body.append(scrim)
  scrim.querySelector<HTMLElement>('input[name=mode]:checked')?.focus()
}
