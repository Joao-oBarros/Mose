/* Mose — kit para criar um tema com qualquer IA (botão "Copiar kit para IA" na página Temas).
   As regras aqui servem para a IA acertar de primeira; quem garante as regras de verdade é o V.cleanTheme (shared.js),
   que confere tudo o que voltar antes de aparecer na prévia ou ser salvo. */
window.MOSE_THEME_KIT = {
  pt: `Você vai criar um TEMA para o Mose, um app de Windows com uma "ilha" no topo da tela (player de música, avisos, Pomodoro) e um mixer de volume.
Use as referências que eu mandar junto (imagens, wallpaper, time, marca, manual de marca, design system ou só uma ideia) e traduza o clima delas em cores.

COMO RESPONDER
Responda só com um bloco JSON, exatamente neste formato:

{
  "mose_tema": 1,
  "nome": "Nome curto do tema (até 40 letras)",
  "autor": "opcional",
  "descricao": "opcional, uma frase",
  "brilho": 0.4,
  "movimento": "mola",
  "animacao": { "tipo": "estrelas", "cor": "#8fcbff", "cor2": "#ffffff", "intensidade": 0.4, "velocidade": "media", "onde": "ambos" },
  "cores": {
    "fundo": "#101014",
    "fundo_mixer": "linear-gradient(180deg, #16161c, #0c0c10)",
    "borda": "rgba(255, 255, 255, 0.14)",
    "texto": "#f5f5f7",
    "texto_suave": "#9b9ba1",
    "destaque": "linear-gradient(135deg, #8fcbff, #3b8cff)",
    "texto_no_destaque": "#ffffff",
    "aneis": "#3b8cff",
    "trilho": "rgba(255, 255, 255, 0.12)",
    "barrinha": "#3b8cff",
    "brilho_cor": "#3b8cff"
  }
}

O QUE CADA COR PINTA
- fundo (obrigatória): fundo da ilha. Pode ser degradê.
- fundo_mixer: fundo da janela do mixer. Pode ser degradê. Sem ela, usa o fundo.
- borda: contorno fino da ilha e do mixer.
- texto (obrigatória): títulos, hora, nome da música.
- texto_suave: textos secundários (artista, legendas).
- destaque (obrigatória): botão de play, barra da música, barras de volume, botões dos avisos. Pode ser degradê.
- texto_no_destaque: ícone em cima do destaque (ex.: o símbolo de pause).
- aneis: anéis do Pomodoro e do uso das IAs.
- trilho: fundo das barras (a parte "vazia").
- barrinha: cor da ilha quando ela recolhe numa barrinha.
- brilho_cor: cor do brilho em volta do destaque.

ANIMAÇÃO DO FUNDO (opcional, campo "animacao")
Escolha UMA destas animações prontas, a que mais combinar com o pedido (se pedirem algo que não está na lista, use a mais parecida):
- "bolhas": bolhinhas subindo (gás de bebida, aquário, espumante)
- "neve": flocos caindo devagar
- "estrelas": pontinhos piscando (noite, céu, brilho discreto)
- "chuva": riscos finos caindo
- "confete": papeizinhos coloridos caindo (festa, comemoração)
- "brilho": uma faixa de luz passando de tempos em tempos (metal, vidro, premium)
- "aurora": manchas de cor se movendo bem devagar (calmo, atmosférico)
- "nenhuma": sem animação
Ajustes: "cor" e "cor2" (cores das partículas; confete e aurora usam as duas), "intensidade" de 0.1 a 1 (quantidade e força), "velocidade" "lenta", "media" ou "rapida", "onde" "ambos", "ilha" ou "mixer".
A animação fica atrás do conteúdo: use cores e intensidade que não atrapalhem a leitura.

REGRAS (o Mose confere e descarta o que não seguir)
1. Cores só nestes formatos: #rrggbb, #rgb, #rrggbbaa, rgb(), rgba(), hsl(), hsla().
2. Degradê só em fundo, fundo_mixer e destaque, e só linear-gradient(...) ou radial-gradient(...) com cores, ângulos (deg) e porcentagens. Nada de url(), var(), calc(), imagens, emojis ou textos.
3. "brilho" é um número de 0 (sem brilho) a 1 (brilho forte).
4. "movimento" é "calmo", "mola" ou "elastico" (o jeito como a ilha abre e fecha).
5. Não invente outros campos nem outras animações: tamanho, posição, fonte, textos e botões NÃO mudam, e não dá para escrever código de animação.
6. Legibilidade: o texto precisa contrastar bem com o fundo (pelo menos 4.5:1, nas duas pontas do degradê) e o texto_no_destaque com o destaque.
7. A ilha fica no topo da tela, por cima de tudo: fundos escuros ou bem saturados funcionam melhor que branco puro.

Interprete as referências com bom gosto: tire a paleta principal, escolha um destaque marcante e deixe o resto equilibrado. Se for uma marca ou um time, use as cores oficiais. Depois do JSON, não escreva mais nada.

MINHAS REFERÊNCIAS E O QUE EU QUERO:
`,
  en: `You will create a THEME for Mose, a Windows app with an "island" at the top of the screen (music player, alerts, Pomodoro) and a volume mixer.
Use the references I send along (images, wallpaper, sports team, brand, brand guidelines, design system or just an idea) and translate their mood into colors.

HOW TO ANSWER
Answer only with one JSON block, exactly in this format (keep the Portuguese key names):

{
  "mose_tema": 1,
  "nome": "Short theme name (up to 40 letters)",
  "autor": "optional",
  "descricao": "optional, one sentence",
  "brilho": 0.4,
  "movimento": "mola",
  "animacao": { "tipo": "estrelas", "cor": "#8fcbff", "cor2": "#ffffff", "intensidade": 0.4, "velocidade": "media", "onde": "ambos" },
  "cores": {
    "fundo": "#101014",
    "fundo_mixer": "linear-gradient(180deg, #16161c, #0c0c10)",
    "borda": "rgba(255, 255, 255, 0.14)",
    "texto": "#f5f5f7",
    "texto_suave": "#9b9ba1",
    "destaque": "linear-gradient(135deg, #8fcbff, #3b8cff)",
    "texto_no_destaque": "#ffffff",
    "aneis": "#3b8cff",
    "trilho": "rgba(255, 255, 255, 0.12)",
    "barrinha": "#3b8cff",
    "brilho_cor": "#3b8cff"
  }
}

WHAT EACH COLOR PAINTS
- fundo (required): island background. Can be a gradient.
- fundo_mixer: mixer window background. Can be a gradient. Defaults to fundo.
- borda: thin outline of the island and the mixer.
- texto (required): titles, clock, song name.
- texto_suave: secondary text (artist, captions).
- destaque (required): play button, song bar, volume bars, alert buttons. Can be a gradient.
- texto_no_destaque: icon on top of the accent (e.g. the pause symbol).
- aneis: Pomodoro and AI usage rings.
- trilho: background of the bars (the "empty" part).
- barrinha: island color when it collapses into a small bar.
- brilho_cor: glow color around the accent.

BACKGROUND ANIMATION (optional, "animacao" field)
Pick ONE of these ready-made animations, the one that best fits the request (if they ask for something not listed, use the closest one):
- "bolhas": bubbles rising (drink fizz, aquarium, sparkling)
- "neve": snowflakes falling slowly
- "estrelas": twinkling dots (night, sky, subtle sparkle)
- "chuva": thin rain streaks
- "confete": colorful confetti falling (party, celebration)
- "brilho": a light sweep passing now and then (metal, glass, premium)
- "aurora": color blobs drifting very slowly (calm, atmospheric)
- "nenhuma": no animation
Settings: "cor" and "cor2" (particle colors; confetti and aurora use both), "intensidade" 0.1 to 1 (amount and strength), "velocidade" "lenta" (slow), "media" (medium) or "rapida" (fast), "onde" "ambos" (both), "ilha" (island) or "mixer".
The animation sits behind the content: pick colors and intensity that keep text readable.

RULES (Mose checks them and drops anything that does not follow)
1. Colors only as: #rrggbb, #rgb, #rrggbbaa, rgb(), rgba(), hsl(), hsla().
2. Gradients only in fundo, fundo_mixer and destaque, and only linear-gradient(...) or radial-gradient(...) with colors, angles (deg) and percentages. No url(), var(), calc(), images, emojis or text.
3. "brilho" is a number from 0 (no glow) to 1 (strong glow).
4. "movimento" is "calmo" (calm), "mola" (springy) or "elastico" (bouncy): how the island opens and closes.
5. Do not invent other fields or animations: size, position, font, texts and buttons do NOT change, and animation code cannot be written.
6. Readability: text must contrast well with the background (at least 4.5:1, at both ends of a gradient), and texto_no_destaque with destaque.
7. The island sits at the top of the screen over everything: dark or rich backgrounds work better than pure white.

Interpret the references with good taste: pull the main palette, pick a striking accent and keep the rest balanced. For a brand or a team, use the official colors. Write nothing after the JSON.

MY REFERENCES AND WHAT I WANT:
`,
};
