# Vídeo do Mose (Reels, 45 s)

Vídeo vertical 1080×1920 feito no HyperFrames. Arquivo pronto: `renders/mose-reels-45s.mp4`.

## Como foi feito
- As telas são o próprio Mose: o HTML de `Mose/wwwroot` foi aberto num navegador com um "C# de mentira"
  mandando os estados (música, IA, água, temas) e gravado quadro a quadro (`ferramentas/rec.mjs`).
  Os clipes com transparência ficam em `assets/clips/*.webm`.
- Cenas em `compositions/`: abertura, toque, ia, bordas, mixer, temas, fim; `fundo.html` é a "tela" fixa.
- Dados de exemplo (inventados para a demo): música "Fim de tarde – Lua Clara", uso Claude 46% / Codex 18%,
  apps Spotify/Navegador/Chamada/Jogo com ícones genéricos.

## Pendências
- Sem som: a música grátis precisa de login no HyperFrames (HeyGen). Depois do login, dá para pôr trilha e efeitos.
- Para regravar um clipe: `node ferramentas/rec.mjs <pasta-saida> <nome-do-clipe>` (precisa do playwright-core e do Chromium do Playwright).
