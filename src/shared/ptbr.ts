// Texto antigo (salvo no board.json, ou vindo do processo principal) em pt-BR com chef e dev, na hora de mostrar. O arquivo salvo não é reescrito.
const EXACT: [RegExp, string][] = [
  [/^Claude is still replying\. Wait, or press Stop\.?$/, 'O chef ainda está respondendo. Espere ou aperte Parar.'],
  [/^Write a message first$/, 'Escreva uma mensagem primeiro.'],
  [/^Urus did not answer$/, 'O Urus não respondeu.'],
  [/^That permission mode is not available$/, 'Esse modo de permissão não está disponível.'],
  [/^Trust this project to let Urus run its checks\.?$/, 'Confie neste projeto para o Urus rodar os checks.'],
]

// Only phrases Urus itself wrote, matched at the start: what an agent wrote, a command or a path is never touched.
const OLD: [RegExp, string][] = [
  [/^Running check(:?)/, 'Rodando o check$1'],
  [/^Builder começou/, 'Dev começou'],
  [/^Proposta pelo cérebro/, 'Proposta pelo chef'],
  [/^O cérebro (?=propõe|pode|parou|não)/, 'O chef '],
  [/^O builder (?=terminou|parou|pega)/, 'O dev '],
  [/^O revisor (?=não rodou|achou)/, 'A leitura '],
  [/^Voltou ao builder com o revisor/, 'Voltou ao dev com a leitura'],
  [/^Voltou ao builder/, 'Voltou ao dev'],
  [/^Não deu para ler a resposta do revisor/, 'Não deu para ler a resposta da leitura'],
]

/** The line of a permission ask, in pt-BR: the SDK writes it in English. */
export function askPt(title: string, tool = ''): string {
  const t = title.trim()
  if (/^quer /i.test(t)) return t
  const m = /^(?:claude\s+)?wants to (run|use|edit|write|create|read|delete|fetch|search)\s*(.*)$/i.exec(t)
  const verb: Record<string, string> = { run: 'rodar', use: 'usar', edit: 'editar', write: 'escrever', create: 'criar', read: 'ler', delete: 'apagar', fetch: 'buscar', search: 'procurar' }
  if (m) { const rest = m[2].replace(/^an? /i, '').replace(/^command$/i, 'um comando').trim(); return `Quer ${verb[m[1].toLowerCase()]}${rest ? ' ' + rest : ''}` }
  const plain: Record<string, string> = { Bash: 'Quer rodar um comando', PowerShell: 'Quer rodar um comando', Edit: 'Quer editar um arquivo', MultiEdit: 'Quer editar um arquivo', Write: 'Quer escrever um arquivo', NotebookEdit: 'Quer editar um notebook', WebFetch: 'Quer abrir uma página', WebSearch: 'Quer buscar na web' }
  return plain[tool] ?? (tool ? `Quer usar ${tool}` : t || 'Pede uma licença')
}

/** The words of an old note or error: chef and dev, never cérebro, builder or revisor. */
export function chefDev(text: string): string {
  if (/^(?:claude\s+)?wants to /i.test(text.trim())) return askPt(text)
  for (const [re, pt] of EXACT) if (re.test(text.trim())) return pt
  for (const [re, pt] of OLD) if (re.test(text)) return text.replace(re, pt)
  return text
}
