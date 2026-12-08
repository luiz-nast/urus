# Diário da Fase B (Urus v2)

Branch `refactor/urus-v2`, um commit por passo, sem push. Plano: `2026-12-08-fatia-check-e-farm.md`.
Cada linha diz: data, passo, commit, testes, o que ficou de fora.

| Data | Passo | Commit | Testes | Ficou de fora |
|---|---|---|---|---|
| 2026-12-08 | Passo 1 (entrevista curta, antes do plano novo) | `6898b2b` | 482 passam, typecheck limpo | nada |
| 2026-12-08 | B0: branch, diário e documentos da Fase A | (este) | não mudou código | nada |
| 2026-12-08 | B1: quatro estados e quatro verbos (só regra, sem tela) | (este commit) | 487 passam, typecheck limpo | STAGE_LABEL em tasks.ts ficou como está, porque as telas atuais ainda usam. Nenhum dado real de "volta" ou "noite" existe ainda (vêm em B12 e B14), então workLabel só recebe esses valores por parâmetro. Decisão minha: parked vira "done" e mold vira Aprovar. |
| 2026-12-08 | B2: o Andar (troca o quadro kanban) | (este commit) | 492 passam, typecheck limpo | Teclas h j k l agora funcionam vindo de fora do andar. Pip e "Pronto quando" saem dos passos (fatias), pois as linhas de verdade vêm em B6. Lapidar, lente, plantão e fila da noite não aparecem ainda (B11, B12, B14); T-17 e T-23 saem como Trabalhando. A linha "já na Vitrine" é só texto até B10. Sala parked não aparece no andar. Pergunta e plano vêm antes da revisão no painel, então o Login ganha o botão damasco, como no desenho. mountTasks (lista e quadro) ficou sem uso em tasks.ts, para B15 limpar. |
