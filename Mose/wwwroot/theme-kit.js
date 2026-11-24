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

ANIMAÇÃO COM CÓDIGO (opcional, campo "animacao_codigo", para efeitos mais trabalhados)
Se o pedido pedir algo que as animações prontas não fazem, escreva a animação em JavaScript (pode usar GSAP 3) e CSS:
"animacao_codigo": { "css": "...", "js": "...", "onde": "ambos" }
Como é o lugar onde ela roda:
- Uma caixa fechada, atrás do conteúdo da ilha e do mixer. Desenhe tudo dentro do elemento #cena (ocupa a caixa inteira; use % e não pixels fixos: a ilha aberta tem uns 340×150 px e o mixer uns 360×500 px).
- "gsap" já está carregado (só o núcleo do GSAP 3, sem plugins). "tema" tem as cores da receita (ex.: tema.destaque, tema.texto, tema.fundo).
- Sem internet: nada de fetch, imagens, fontes ou links de fora. Formas só com elementos HTML, SVG escrito no próprio código ou degradês em CSS.
- Não recebe cliques nem mouse e não enxerga nada fora da caixa.
- Roda a no máximo 30 quadros por segundo e só enquanto a ilha está aberta ou o mixer à vista.
- Seja leve: até uns 40 elementos animados, anime só transform (x, y, scale, rotation) e opacity, sem desfoque ou sombra animados, e repita em loop (repeat: -1). Se ficar pesada ou travar, o Mose desliga.
- O código vai dentro de um texto JSON: use aspas simples dentro do código e escreva tudo numa linha ou com \n.
- Se a pessoa mandar uma referência em outra linguagem ou ferramenta (CSS, canvas, GSAP com plugins, Lottie, After Effects, um site), traduza para este formato.
- Mande também uma "animacao" pronta parecida: ela é usada quando a pessoa não liga "Permitir temas com código".

REGRAS (o Mose confere e descarta o que não seguir)
1. Cores só nestes formatos: #rrggbb, #rgb, #rrggbbaa, rgb(), rgba(), hsl(), hsla().
2. Degradê só em fundo, fundo_mixer e destaque, e só linear-gradient(...) ou radial-gradient(...) com cores, ângulos (deg) e porcentagens. Nada de url(), var(), calc(), imagens, emojis ou textos.
3. "brilho" é um número de 0 (sem brilho) a 1 (brilho forte).
4. "movimento" é "calmo", "mola" ou "elastico" (o jeito como a ilha abre e fecha).
5. Não invente outros campos: tamanho, posição, fonte, textos e botões NÃO mudam. Código só no campo "animacao_codigo", dentro das regras dele.
6. Legibilidade: o texto precisa contrastar bem com o fundo (pelo menos 4.5:1, nas duas pontas do degradê) e o texto_no_destaque com o destaque (também pelo menos 4.5:1). Tudo que fica "ligado" no painel (atalho aceso, chave, opção marcada) usa o destaque de fundo e o texto_no_destaque por cima, então o destaque precisa se destacar do fundo do mixer e o texto_no_destaque precisa ser lido sobre ele. Se não der, o Mose troca sozinho por preto ou branco.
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

CODE ANIMATION (optional, "animacao_codigo" field, for richer effects)
If the request asks for something the ready-made animations cannot do, write the animation in JavaScript (GSAP 3 allowed) and CSS:
"animacao_codigo": { "css": "...", "js": "...", "onde": "ambos" }
Where it runs:
- A closed box behind the island and mixer content. Draw everything inside the #cena element (fills the whole box; use % instead of fixed pixels: the open island is about 340×150 px and the mixer about 360×500 px).
- "gsap" is already loaded (GSAP 3 core only, no plugins). "tema" holds the recipe colors (e.g. tema.destaque, tema.texto, tema.fundo).
- Offline: no fetch, images, fonts or outside links. Shapes only with HTML elements, SVG written in the code itself or CSS gradients.
- No clicks or mouse, and it cannot see anything outside the box.
- Runs at most at 30 frames per second, only while the island is open or the mixer is showing.
- Keep it light: up to about 40 animated elements, animate only transform (x, y, scale, rotation) and opacity, no animated blur or shadow, loop it (repeat: -1). If it gets heavy or freezes, Mose turns it off.
- The code goes inside a JSON string: use single quotes inside the code and write it on one line or with \n.
- If the person sends a reference in another language or tool (CSS, canvas, GSAP with plugins, Lottie, After Effects, a website), translate it into this format.
- Also include a similar ready-made "animacao": it is used when the person has not turned on "Allow themes with code".

RULES (Mose checks them and drops anything that does not follow)
1. Colors only as: #rrggbb, #rgb, #rrggbbaa, rgb(), rgba(), hsl(), hsla().
2. Gradients only in fundo, fundo_mixer and destaque, and only linear-gradient(...) or radial-gradient(...) with colors, angles (deg) and percentages. No url(), var(), calc(), images, emojis or text.
3. "brilho" is a number from 0 (no glow) to 1 (strong glow).
4. "movimento" is "calmo" (calm), "mola" (springy) or "elastico" (bouncy): how the island opens and closes.
5. Do not invent other fields: size, position, font, texts and buttons do NOT change. Code only in the "animacao_codigo" field, within its rules.
6. Readability: text must contrast well with the background (at least 4.5:1, at both ends of a gradient), and texto_no_destaque with destaque (also at least 4.5:1). Everything that is "on" in the panel (a lit tile, a switch, a selected option) uses destaque as background with texto_no_destaque on top, so destaque must stand out from the mixer background and texto_no_destaque must be readable on it. If not, Mose swaps it for black or white by itself.
7. The island sits at the top of the screen over everything: dark or rich backgrounds work better than pure white.

Interpret the references with good taste: pull the main palette, pick a striking accent and keep the rest balanced. For a brand or a team, use the official colors. Write nothing after the JSON.

MY REFERENCES AND WHAT I WANT:
`,
};
