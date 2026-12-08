# Prompt: pesquisa de metodologia a partir de vídeos de referência

Leia este arquivo inteiro e execute. Responda e escreva tudo em português.

## Contexto

O Urus (este repositório) tem um módulo Sessions: um kanban de desenvolvimento com IA, com cérebro, builder e reviewer, uma git worktree por tarefa e um check por passo. Já existe uma primeira pesquisa sobre como desenvolver com agentes:

- `docs/research/2026-12-08-metodo-e-farm-de-agentes.md` (relatório)
- `docs/research/2026-12-08-notas/` (notas com as fontes)
- `docs/superpowers/plans/2026-12-08-fatia-check-e-farm.md` (plano que saiu dela)

A conclusão até agora é o método **"fatia + check"**:

- Se o diff cabe numa frase, não tem plano.
- No máximo 3 perguntas no começo, cada uma já com resposta padrão, e um botão "Começar já".
- A primeira tarefa é uma fatia fina que roda de ponta a ponta.
- "Pronto" é o check verde.
- Uma Vitrine com screenshots mostra o que foi feito.

O Luiz (dono) ainda não está convencido de que essa é a melhor metodologia. Ele quer ir mais fundo e ouvir **quem é referência de verdade** em desenvolvimento com IA.

## Tarefa

1. **Escolha pelo menos 10 vídeos do YouTube** de gente do nível do Andrej Karpathy, falando de como desenvolvem software com IA ou agentes. Dê preferência a vídeos de 2025 e 2026. Use a busca para achar e confirmar cada vídeo; não invente link. Os nomes abaixo são ponto de partida, e você pode trocar ou somar:
   - Andrej Karpathy (ex.: palestra "Software is changing (again)" no YC AI Startup School 2025, "How I use LLMs", vibe coding)
   - Boris Cherny e o time do Claude Code (Anthropic), sobre como eles mesmos usam o Claude Code
   - Simon Willison
   - Kent Beck (augmented coding, TDD com IA)
   - Dex Horthy / HumanLayer (context engineering, 12-factor agents)
   - Sean Grove (OpenAI, "The New Code", specs)
   - Geoffrey Huntley (loop Ralph)
   - Matt Pocock (tracer bullets)
   - Mitchell Hashimoto, Armin Ronacher, Martin Fowler / Birgitta Böckeler
2. **Pegue a transcrição de cada vídeo.** O jeito mais simples é o `yt-dlp`, que baixa só a legenda automática:
   ```
   yt-dlp --skip-download --write-auto-subs --sub-langs "en.*,pt.*" --sub-format vtt -o ".research/transcricoes/%(uploader)s - %(title)s.%(ext)s" <URL>
   ```
   Se o `yt-dlp` não estiver instalado, instale com `pip install yt-dlp` ou `winget install yt-dlp`. Guarde as transcrições em `.research/transcricoes/` e ponha `.research/` no `.gitignore`. Elas são material de estudo e **não vão para o git**. Se não der para pegar a transcrição de algum vídeo, diga qual foi e troque por outro.
3. **Extraia o método de cada pessoa**, respondendo sempre às mesmas perguntas, para dar pra comparar:
   - Quanto planeja antes de codar? Usa spec, plano ou entrevista?
   - Como quebra o trabalho e de que tamanho é cada pedaço?
   - Como verifica o que a IA fez (testes, olho, screenshot, review)?
   - Usa vários agentes em paralelo? Como organiza?
   - Como controla contexto e custo?
   - O que essa pessoa diz que NÃO funciona?
   Resuma com tuas palavras. Cite trechos curtos (menos de 15 palavras) só quando a frase exata importar, e sempre com o link do vídeo e o minuto.
4. **Compare** os métodos entre si e com o "fatia + check" do relatório anterior:
   - Onde todos concordam?
   - Onde discordam?
   - O que falta no "fatia + check"?
   - O que nele está errado ou sobrando?
5. **Se coloque no lugar do Luiz** e recomende UM método para o Urus. O Luiz quer execução rápida, tem pouca paciência pra processo, quer solução simples, quer ver os agentes trabalhando em pixel, quer ver o produto de forma visual e quer entender as funcionalidades. Se a recomendação mudar alguma coisa no plano `2026-12-08-fatia-check-e-farm.md`, diga exatamente o quê.

## Entregáveis

- `docs/research/2026-12-XX-metodologias-dos-videos.md` (troque XX pelo dia de hoje), com:
  - uma tabela comparando os 10+ vídeos (pessoa, vídeo com link, data, resumo do método nas 6 perguntas);
  - a comparação com o "fatia + check";
  - a recomendação final.
- Se a recomendação mudar o plano, edite o próprio `docs/superpowers/plans/2026-12-08-fatia-check-e-farm.md` (não crie outro) e marque no topo o que mudou e por quê.
- Não mexa em código do app nesta tarefa. Não dê push.

## Jeito do Luiz

- No chat, resposta curta e direta, em português, falando como um amigo que manja do assunto. O detalhe vai pro arquivo.
- Dê a tua opinião e UMA recomendação. Se estiver dividido de verdade, diga qual escolheria.
- Não faça enquete. Se precisar perguntar, uma pergunta por vez, em texto.
- No fim, mostre em 5 linhas o que mudou em relação ao relatório anterior.
