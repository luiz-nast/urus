import type { UrusApi } from '../shared/api'
import { esc } from '../shared/markdown'
import { icon } from './icons'

const FOCUSABLE = 'button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]'

// Settings dialog (gear in the top bar): how Claude signs in, and the budgets. Urus never reads or stores a Claude login.
export async function openClaudeSettings(api: UrusApi, inProject: boolean, onSaved: () => void): Promise<void> {
  const cur = await api.claudeSettingsGet()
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
  document.body.append(scrim)
  scrim.querySelector<HTMLElement>('input[name=mode]:checked')?.focus()
}
