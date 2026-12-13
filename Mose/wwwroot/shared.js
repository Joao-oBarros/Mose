/* =========================================================
   Mose — o que o mixer (app.js) e a janela de configurações (settings.js) usam juntos:
   textos nos 3 idiomas, novidades da versão e formatação de água.
   Carregar antes do app.js / settings.js.
   ========================================================= */
window.Mose = (() => {
  'use strict';

  /* ---------------- Idiomas ----------------
     Português é o padrão. Para traduzir um texto novo: coloque data-i18n="chave" no HTML
     (ou data-i18n-title para a dica do mouse) e a chave nos três idiomas abaixo. */
  const I18N = {
    pt: {
      aiNoTokens: 'nenhum', aiToday: 'Hoje', aiYear: 'Ano', aiEmpty: 'Nenhum token do Claude Code ou do Codex neste período', aiTokens: 'tokens', aiInFront: 'na frente agora', aiLocalToggle: 'Reconhecer as IAs que você usa', aiLocalHint: 'Mostra na página das IAs o ChatGPT, Gemini, Copilot e as outras que você abre neste PC (programa ou aba do navegador). O tempo não é medido nem exibido', aiTokensToggle: 'Mostrar o gasto de tokens', aiBubbleToggle: 'Bolha dos tokens na ilha fechada', aiBubbleHint: 'Mostra ao lado da ilha fechada quantos tokens você gastou hoje. Precisa do gasto de tokens ligado', tourNew: 'Novo', tourSkip: 'Pular', tourNext: 'Próximo', tourDone: 'Pronto', tourTurnOn: 'Ligar', tourTurnOff: 'Desligar', tourReplay: 'Rever o tour das novidades', tourTaskbar: 'O som da barra abre o Mose, não o Windows', tourAi: 'Sessão e tokens de cada IA', tourBubble: 'Bolha de tokens ao lado da ilha fechada', tourSys: 'Sistema: CPU, GPU, RAM e rede', tourEdge: 'Ilha grudada na borda, em qualquer lado', st_welcome: 'Bem-vindo ao Mose|Este guia passa por cada seção e mostra o que ela muda. Clique no item destacado para seguir, ou use Próximo.', st_theme: 'Tema|Claro, escuro ou igual ao do Windows. Vale para a ilha e para o mixer.', st_lang: 'Idioma|Português, English ou Español. Troca todos os textos do app na hora.', st_auto: 'Iniciar com o Windows|O Mose abre sozinho quando você liga o computador e já fica pronto na tela.', st_lite: 'Modo leve|Tira o vidro e as animações para gastar menos memória. Bom para computadores mais simples.', st_taskbar: 'Painel do Mose na barra de tarefas|Ligado: clicar no som, Wi-Fi ou bateria da barra abre o painel do Mose. Desligado: abre o do Windows. Com Shift, o do Windows abre sempre.', st_navShortcut: 'Atalho|Clique em Atalho, no menu à esquerda.', st_hotkey: 'Atalho para abrir|Clique no botão e aperte as teclas que quiser. Esse atalho abre o mixer em qualquer programa.', st_navThemes: 'Temas|Clique em Temas, no menu.', st_skins: 'Aparência|Escolha o visual da ilha e do mixer: cores, enfeites e animações de cada tema.', st_lab: 'Crie o seu tema|Copie o kit, cole numa IA com suas referências e traga o resultado aqui para ver a prévia e salvar. Temas com código só rodam se você permitir.', st_navIsland: 'Ilha|Clique em Ilha, no menu. É a seção com mais opções.', st_islandOn: 'Mostrar a ilha|Liga ou desliga a ilha na tela, com música, água e avisos do Mose.', st_style: 'Formato|Grudada na borda da tela, com orelhas e canto reto, ou flutuante, solta da borda.', st_pos: 'Posição|Em cima, embaixo, na esquerda ou na direita da tela. Também dá para arrastar a própria ilha aberta pela barrinha do alto.', st_scale: 'Tamanho|Aumenta ou diminui a ilha aberta. Também dá para arrastar o cantinho dela; clique duplo volta ao normal.', st_osd: 'Indicadores|Volume, música, brilho, Caps Lock, Num Lock e microfone aparecem na ilha quando mudam.', st_tuck: 'Sair da frente dos apps|Quando uma janela chega ao topo da tela (navegador, Figma…), a ilha se recolhe para não atrapalhar.', st_extras: 'Páginas extras|Lista de tarefas, Sistema (CPU, GPU, RAM, rede) e bateria dos aparelhos viram páginas da ilha. Ligue as que quiser.', st_navFocus: 'Foco|Clique em Foco, no menu.', st_pomo: 'Pomodoro|Cronômetro de foco e pausas dentro da ilha. Você ajusta os tempos, a pausa longa e o som do fim.', st_stand: 'Lembrete para levantar|Avisa pela ilha depois de um tempo sentado. Use Testar aviso para ver como fica.', st_navWater: 'Água|Clique em Água, no menu.', st_water: 'Lembrete de água|Avisa de tempos em tempos e conta o que você bebeu, com meta por dia e tamanho do copo.', st_navAgenda: 'Agenda|Clique em Agenda, no menu.', st_cal: 'Sua agenda|Cole o endereço iCal (.ics) da sua agenda, como a do Google, e clique em Salvar. Os próximos compromissos aparecem na ilha.', st_navWeather: 'Clima|Clique em Clima, no menu.', st_wx: 'Clima|Digite sua cidade e salve para ver o clima e as próximas horas na ilha. Dá para escolher o que aparece na ilha fechada.', st_navAi: 'IAs|Clique em IAs, no menu.', st_aiOn: 'Limites das IAs|Mostra quanto você já usou da sessão e da semana no Claude e no Codex, usando o login que essas ferramentas já têm no computador.', st_tokens: 'Gasto de tokens|Soma os tokens por dia, semana, mês e ano. A bolha mostra o total de hoje ao lado da ilha fechada.', st_end: 'Tudo pronto|Você viu todas as seções. Para rever, use Rever o tour, em Geral. Agora veja as novidades na própria ilha.', aiTokensHint: 'Soma os tokens do Claude Code e do Codex por dia, semana, mês e ano, na página das IAs. Lê só a data e o número de tokens dos registros no PC, sem internet e sem login, nunca as conversas', aiLimitsToggle: 'Limites online do Claude e do Codex', aiLimitsHint: 'Mostra o % usado da sessão e da semana. Usa o login que essas ferramentas guardam neste PC e a internet', aiLocalPrivacy: 'Só olha o nome do programa da frente e o título da aba do navegador, na hora, para saber qual IA é. Nada do que você escreve ou lê é guardado, e nada sai deste PC',
      settings: 'Configurações', settingsTitle: 'Configurações do Mose', minimize: 'Minimizar', theme: 'Tema', language: 'Idioma',
      system: 'Sistema', dark: 'Escuro', light: 'Claro',
      autostart: 'Iniciar com o Windows', lite: 'Modo leve', liteHint: 'Sem vidro e animações; usa menos memória',
      taskbarPanel: "Abrir no lugar do painel do Windows", taskbarPanelHint: "Clicar no som, no Wi-Fi ou na bateria da barra de tarefas abre o Mose com mídia, brilho e volume. Shift + clique abre o painel original.",
      qsHotspotNoNet: "Sem internet", qsWait: "Aguarde…", qsClient: "conectado", qsClients: "conectados", qsNearMore: "Mais opções de compartilhamento", qsMute: "Mudo", qsSoundMore: "Saída de som e mixer", qsBack: "Voltar", qsBatteryHint: "Energia e bateria", qsAllSettings: "Todas as configurações do Windows", qsWifi: "Wi-Fi", qsBt: "Bluetooth", qsPlane: "Modo avião", qsA11y: "Acessibilidade", qsSaver: "Economia de energia", qsCaptions: "Legendas ao vivo", qsNight: "Luz noturna", qsHotspot: "Hotspot móvel", qsNear: "Compartilhar por perto", qsCast: "Transmitir", qsProject: "Projetar", qsSound: "Som", qsMore: "Mais opções", qsPage: "Página", qsUnavailable: "Indisponível", qsOn: "Ligado", qsOff: "Desligado", qsCharging: "Na tomada", qsNearMine: "Meus aparelhos", qsNearAll: "Todos por perto", qsMagnifier: "Lupa", qsColorFilter: "Filtros de cor", qsNarrator: "Narrador", qsMono: "Áudio mono", qsSticky: "Teclas de aderência", qsA11yMore: "Mais configurações de acessibilidade", qsProjPc: "Somente tela do PC", qsProjClone: "Duplicar", qsProjExtend: "Estender", qsProjExternal: "Somente segunda tela", qsProjMore: "Configurações de tela",
      wifiBlocked: "A localização está travada por uma regra do sistema (algum programa de privacidade costuma fazer isso). Sem ela, o Windows não deixa nenhum app listar redes.", wifiOff: "O Wi-Fi está desligado.", wifiDenied: "Para listar as redes, o Windows pede que o Mose possa usar a localização (regra do Windows 11 para qualquer app).", wifiAllow: "Abrir Privacidade → Localização", wifiDeniedAgain: "Depois de permitir, procure de novo.", wifiRetry: "Procurar de novo", wifiNoAdapter: "Nenhum adaptador de Wi-Fi encontrado.", wifiError: "Não deu para ler as redes agora.", wifiScanning: "Procurando redes…", wifiNone: "Nenhuma rede por perto.", wifiRefresh: "Procurar de novo", wifiMore: "Mais configurações de Wi-Fi", wifiConnecting: "Conectando…", wifiConnected: "Conectado", wifiSecured: "Protegida", wifiOpenNet: "Aberta", wifiDisconnect: "Desconectar", wifiPassword: "Senha da rede", wifiAuto: "Conectar automaticamente", wifiConnect: "Conectar", wifiBadPassword: "Senha incorreta. Tente de novo.", wifiFailed: "Não conectou. Tente de novo ou use as configurações de Wi-Fi.",
      btOff: "O Bluetooth está desligado.", btLoading: "Procurando seus aparelhos…", btNone: "Nenhum aparelho pareado.", btAdd: "Adicionar aparelho", btMore: "Mais configurações de Bluetooth", btConnecting: "Conectando…", btDisconnecting: "Desconectando…", btPaired: "Pareado", btFailed: "Não conectou. Veja se está ligado e por perto.",
      qsMediaSource: "Ir para o app que está tocando", qsPrev: "Anterior", qsPlay: "Tocar ou pausar", qsNext: "Próxima", qsBrightness: "Brilho", qsSoundSettings: "Configurações de som", qsNative: "Painel do Windows", qsNativeHint: "Abre as Configurações rápidas originais (também com Shift + clique no ícone)",
      apps: 'Aplicativos', empty: 'Nenhum app usando áudio agora',
      master: 'Volume geral', mic: 'Microfone', systemSounds: 'Sons do sistema',
      mute: 'Silenciar', unmute: 'Ativar som', micMute: 'Desligar microfone', micUnmute: 'Ligar microfone',
      micPick: 'Escolher microfone', outPick: 'Escolher saída de áudio', 
      hotkey: 'Atalho para abrir', hotkeyHint: 'Abre o mixer até no meio de um jogo', hotkeyPress: 'Pressione…',
      hotkeyRecordHint: 'Esc cancela · Backspace desliga', hotkeyNeedMod: 'Use Ctrl ou Alt junto',
      hotkeyBusy: 'Em uso por outro app', hotkeyOff: 'Desligado',
      kbLock: 'Travar teclado para limpar', skinGroupMine: 'Meus temas', themeLabTitle: 'Criar um tema com IA', themeLabHint: 'Copie o kit e cole na IA que preferir com suas referências: wallpaper, time, marca, manual, design system ou uma ideia. Depois cole a resposta aqui', themeCopyKit: 'Copiar kit para IA', themePastePh: 'Cole aqui a resposta da IA ou o código de um tema que mandaram para você', themePreview: 'Conferir e ver prévia', themeSave: 'Salvar e usar', themeShare: 'Copiar código para amigos', themeDelete: 'Apagar tema', themeDeleteConfirm: 'Clique de novo para apagar', themeCopied: 'Copiado', themeOk: 'Tudo certo: segue as regras', themeErrFormat: 'Não encontrei uma receita de tema nesse texto', themeErrName: 'Falta o "nome" do tema', themeErrMissing: 'Falta a cor obrigatória {0}', themeWarnUnknown: 'Ignorado, não faz parte das regras: {0}', themeWarnBlocked: 'Bloqueado, formato não permitido: {0}', themeWarnContrast: 'Texto com pouco contraste com o fundo ({0}:1): pode ficar difícil de ler', themeWarnAccent: 'O ícone em cima do destaque pode ficar difícil de ver', themeSaveFailed: 'Não consegui salvar o tema', themeBy: 'por {0}', themeAnimOk: 'Animação no fundo: {0}', themeWarnCode: 'Este tema tem animação com código. Só importe de quem você confia', themeWarnCodeBig: 'Animação com código grande demais (máximo 16 mil letras de JS e 8 mil de CSS): ignorada', themeCodeOff: 'Para usar a animação com código, ligue "Permitir temas com código". Até lá, vale a animação pronta (se tiver)', codeToggle: 'Permitir temas com código', codeToggleHint: 'Animações em JavaScript rodam isoladas, sem internet e sem acesso ao Mose. Pausam na bateria e no modo leve', codeKilled: 'A animação com código foi desligada nesta sessão porque {0}. Abra o Mose de novo para tentar outra vez', codeWhy_travou: 'parou de responder', codeWhy_pesada: 'estava pesada demais', codeWhy_pagina: 'travou a ilha ou o mixer', anim_bolhas: 'bolhas subindo', anim_neve: 'neve', anim_estrelas: 'estrelas piscando', anim_chuva: 'chuva', anim_confete: 'confete', anim_brilho: 'faixa de brilho', anim_aurora: 'aurora', skinNext: 'Trocar tema', openSettingsBtn: 'Configurações', sizerTip: 'Arraste para mudar o tamanho · clique duplo volta ao normal', islandScale: 'Tamanho da ilha aberta', islandScaleHint: 'Também dá para arrastar o cantinho da ilha aberta. Clique duplo nele volta ao normal', themeTrash: 'Apagar tema', themeTrashConfirm: 'Clique de novo para apagar',
      waterReminder: 'Lembrete de água', waterHint: 'Avisa de tempos em tempos e conta o que você bebeu',
      waterGoal: 'Meta por dia', waterEvery: 'Lembrar a cada', waterCup: 'Tamanho do copo', water: 'Água hoje',
      waterOf: '{0} de {1}', waterDone: 'Meta batida: {0}', waterMinus: 'Tirar um copo',
      pageGeneral: 'Geral', pageShortcut: 'Atalho', pageWater: 'Água', pageAbout: 'Sobre',
      shortcutHint: 'Clique no botão e aperte as teclas que quiser usar. Funciona sobre jogos em janela ou em "janela em tela cheia".',
      waterToday: 'Hoje: {0}', aboutVersion: 'Versão {0}',
      aboutText: 'Projeto pessoal do João: uma ilha no topo da tela que junta o volume de cada app, a música tocando, o foco, a água e quanto ainda resta das minhas IAs.',
      aboutWhat: 'O que ele faz',
      aboutF1: 'Volume separado para cada app, com atalho que abre até no meio de um jogo',
      aboutF2: 'Ilha no topo com a música, avisos, agenda e clima',
      aboutF3: 'Pomodoro, lembrete de água e de levantar',
      aboutF4: 'Anéis com o uso do Claude e do Codex, sempre à vista',
      aboutCredits: 'Feito a partir de',
      aboutCreditsText: 'O Mose parte do Volum, de Esdras Tomé, e o medidor de IAs se inspira no Codenotch, de Vinz. Os dois são código aberto, com licença MIT.',
      pageAi: 'IAs', aiToggle: 'Uso das IAs na ilha',
      aiToggleHint: 'Um anel por IA ao lado do relógio, enchendo conforme o limite é usado. Passe o mouse na ilha para ver a sessão, a semana e quando cada limite volta',
      aiWhich: 'Quais IAs', aiRefresh: 'Atualizar agora',
      aiPrivacy: 'Só os limites usam o login do Claude Code e do Codex e a internet: o Mose pergunta o uso à própria Anthropic e à OpenAI, a cada 5 minutos, e não salva nem envia sua chave para mais ninguém. O resto (tokens e IAs reconhecidas) fica 100% neste PC',
      aiStateOff: 'Desligado', aiStateWaiting: 'Lendo...', aiStateNoLogin: 'Sem login no Claude Code deste PC: toque em Entrar', aiSignIn: 'Entrar', aiSignInFail: 'Não achei o Claude Code ou o Codex neste PC',
      
      
      pageIsland: 'Ilha', islandToggle: 'Mostrar a ilha na tela',
      pageThemes: 'Temas', themesHint: 'Mudam o visual da ilha e do mixer.', skinDefault: 'Padrão', skinChristmas: 'Natal', skinSnowy: 'Noite de neve', skinCandy: 'Bengala', skinSleigh: 'Trenó', skinGlass: 'Vidro', skinMiami: 'Miami', skinSunset: 'Pôr do sol', skinCover: 'Capa da música', skinGroupClassic: 'Clássicos', skinGroupSummer: 'Verão Vice', skinGroupWinter: 'Inverno', skinFree: 'Grátis', 
      pageFocus: 'Foco', needsIsland: 'Isto aparece na ilha: ligue a ilha em Configurações → Ilha.', calField: 'Endereço da agenda (iCal)', wxField: 'Sua cidade',
      islandHint: 'Música, água e avisos do Mose no topo da tela',
      islandStyle: 'Formato', islandNotch: 'Grudada na borda', islandFloat: 'Flutuante',
      privMic: 'Microfone', privCam: 'Câmera',
      appNotesToggle: 'Notificações dos apps', appNotesHint: 'WhatsApp, Discord, e-mail... aparecem na ilha. Ligue o "Não incomodar" do Windows para elas aparecerem só aqui',
      appNotesStoreOnly: 'Só na versão da Microsoft Store: o Windows exige para deixar um app ler as notificações', appNotesAsking: 'Confirme a permissão na janela do Windows...', appNotesDenied: 'O Windows não deu a permissão. Libere em Configurações do Windows → Privacidade → Notificações',
      calTitle: 'Agenda', calHint: 'Cole o endereço iCal (.ics) da sua agenda. No Google Agenda: Configurações → sua agenda → "Endereço secreto no formato iCal". A ilha avisa 10 min antes de cada compromisso',
      calSave: 'Salvar', calLoading: 'Lendo a agenda...', calOk: '{0} compromisso(s) hoje e amanhã', calError: 'Não consegui abrir esse endereço. Confira se ele está completo', calNotIcs: 'Esse endereço não é de uma agenda iCal (.ics)', calHttps: 'Use um endereço que comece com https://',
      tabTodo: 'Tarefas', tabSys: 'Sistema', sysCpu: 'CPU', sysGpu: 'GPU', sysRam: 'RAM', sysDisk: 'Disco', sysTemp: 'Temperatura', sysDown: '↓ Baixando', sysUp: '↑ Enviando', sysReading: 'Lendo...', systemOn: 'Página Sistema', systemOnHint: 'CPU, GPU, RAM, disco, temperatura e rede numa página da ilha. Só mede enquanto a página está aberta, tudo neste PC',  todoEmpty: 'Nada pendente. Anote algo!', todoCount: '{0} de {1} feitas', todoAdd: 'Nova tarefa', todoPlaceholder: 'Escreva e aperte Enter', todoClear: 'Limpar feitas', todoDelete: 'Apagar', todoCheck: 'Marcar como feita', todoPending: '{0} tarefas pendentes', todoOn: 'Lista de tarefas', todoOnHint: 'Uma página na ilha para anotar tarefas rápidas e riscar o que já fez', devicesOn: 'Bateria dos aparelhos', devicesOnHint: 'Fone, mouse, teclado e caixinha sem fio: a bateria numa página da ilha e um aviso quando estiver fraca', tabDevices: 'Aparelhos', devCount1: '1 conectado', devCountN: '{0} conectados', islandAgenda: 'Agenda', agendaEmpty: 'Nada na agenda hoje', agendaAllDay: 'Dia todo', agendaTomorrow: 'Amanhã', agendaNow: 'Agora',
      wxTitle: 'Clima', wxHint: 'Digite a sua cidade para ver o clima e as próximas horas na ilha. Se houver outra com o mesmo nome, coloque o estado (ex.: Ubá, MG). Deixe vazio para desligar', wxPlaceholder: 'Ex.: Ubá, MG',
      wxLoading: 'Procurando a cidade...', wxOk: '{0}', wxNotFound: 'Não achei essa cidade. Confira o nome', wxError: 'Não consegui buscar o clima agora. Confira a internet',
      islandWeather: 'Clima', wxMax: 'Máx.', wxMin: 'Mín.', wxNow: 'Agora', islandVolume: 'Volume', islandClose: 'Fechar', islandNextMon: 'Mudar de monitor ({0} de {1})', islandMute: 'Silenciar', islandUnmute: 'Ativar o som', tabMedia: 'Música', tabFocus: 'Foco', tabWater: 'Água', tabAgenda: 'Agenda', tabWeather: 'Clima',
      tabAi: 'IAs', aiSession: 'Sessão', aiWeek: 'Semana', aiMonth: 'Mês', aiResets: 'volta', aiLogin: 'Login vencido: toque em Entrar', aiWait: 'Aguardando o servidor', aiNext: 'nova leitura às {0}', posDragHint: 'Ou arraste a própria ilha: abra, segure a barrinha no alto e leve até qualquer ponto de qualquer borda, em qualquer monitor', islandEdge: 'Borda', edgeTop: 'Cima', edgeBottom: 'Baixo', edgeLeft: 'Esquerda', edgeRight: 'Direita', posSideNote: 'Na lateral, a ilha fica em pé e abre para dentro da tela', aiError: 'Sem leitura agora', aiUpdated: 'atualizado',
      wxShowLabel: 'Na ilha fechada', wxShowBoth: 'Ícone e temperatura', wxShowIcon: 'Só o ícone', wxShowOff: 'Nada', wxUnitLabel: 'Unidade', wxUnitAuto: 'Automática',
      wx_clear: 'Céu limpo', wx_mostly: 'Quase limpo', wx_partly: 'Parcialmente nublado', wx_cloudy: 'Nublado', wx_fog: 'Neblina', wx_drizzle: 'Garoa', wx_rain: 'Chuva', wx_snow: 'Neve', wx_storm: 'Tempestade',
      islandNote: 'Com a ilha ligada, o Mose usa um pouco mais de memória.',
      islandNothing: 'Nada tocando agora', islandPrev: 'Anterior', islandPlay: 'Tocar / pausar', islandNext: 'Próxima',
      focus: 'Foco', focusShort: 'Pausa', focusLong: 'Pausa longa', focusPaused: 'pausado', focusReady: 'Pomodoro',
      focusReadyText: '{0} min de foco', focusCycle: 'Foco {0} de {1}', focusStart: 'Começar', focusPause: 'Pausar',
      focusResume: 'Continuar', focusSkip: 'Pular', focusStop: 'Parar',
      pomoToggle: 'Pomodoro na ilha', pomoHint: 'Foco e pausas com a contagem na ilha', pomoFocus: 'Foco', pomoShort: 'Pausa curta',
      pomoLong: 'Pausa longa', pomoEvery: 'Pausa longa a cada', pomoEveryUnit: 'focos',
      standToggle: 'Lembrete para levantar', standHint: 'Avisa pela ilha depois de um tempo sentado; zera quando você bloqueia a tela',
      standEvery: 'Avisar depois de', standTest: 'Testar aviso de levantar',
      focusNeedsIsland: 'Pomodoro e o lembrete para levantar funcionam com a ilha ligada.',
      pomoSound: 'Som do fim', snd_chime: 'Sininho', snd_drops: 'Gotinhas', snd_bell: 'Campainha', snd_none: 'Sem som',
      osdToggle: 'Indicadores na ilha', osdHint: 'Volume, músicas, brilho, Caps Lock, Num Lock e microfone mudo aparecem na ilha, no lugar dos avisos do Windows',
      autoHide: 'Recolher quando não estiver em uso', autoHideHint: 'Bom para telas OLED: depois de um tempo parada, a ilha vira uma barrinha no mesmo lugar e volta quando você passa o mouse nela. Avisos continuam aparecendo', stowOpacity: 'Visibilidade da barrinha', autoHideAfter: 'Recolher depois de',
      islandMonitor: 'Monitor', monitorPrimary: 'Principal', monitorOther: 'Outro monitor', monitorN: 'Monitor {0}',
      islandPos: 'Posição', posLeft: 'Esquerda', posCenter: 'Centro', posRight: 'Direita', posTop: 'Em cima', posBottom: 'Embaixo',
      posBottomNote: 'Embaixo, a ilha fica logo acima da barra de tarefas',
      islandTuckLine: 'Deixar um tracinho no topo', islandTuckLineHint: 'Em vez de sumir de vez, a ilha vira um tracinho que só abre com um clique. Passar o mouse nas abas não abre nada', islandTuck: 'Sair da frente dos apps', islandTuckHint: 'Quando uma janela chega no topo da tela (navegador, Figma...), a ilha some para não cobrir abas e menus. Desligado, ela fica sempre à vista',
      otherScreen: 'Outro monitor em tela cheia', otherScreenHint: 'Com um jogo ou vídeo em tela cheia no monitor principal, a ilha vai para o outro monitor',
      waterTest: 'Testar aviso', waterSound: 'Tocar som no aviso',
    },
    en: {
      aiNoTokens: 'none', aiToday: 'Today', aiYear: 'Year', aiEmpty: 'No Claude Code or Codex tokens in this period', aiTokens: 'tokens', aiInFront: 'in front now', aiLocalToggle: 'Recognize the AIs you use', aiLocalHint: 'Shows ChatGPT, Gemini, Copilot and the others you open on this PC (app or browser tab) on the AI page. Time is neither measured nor shown', aiTokensToggle: 'Show token usage', aiBubbleToggle: 'Token bubble on the closed island', aiBubbleHint: 'Shows how many tokens you used today next to the closed island. Needs token usage turned on', tourNew: 'New', tourSkip: 'Skip', tourNext: 'Next', tourDone: 'Done', tourTurnOn: 'Turn on', tourTurnOff: 'Turn off', tourReplay: 'Replay the what’s-new tour', tourTaskbar: 'The taskbar volume opens Mose, not Windows', tourAi: 'Session and tokens for each AI', tourBubble: 'Token bubble next to the closed island', tourSys: 'System: CPU, GPU, RAM and network', tourEdge: 'Island attached to the edge, on any side', st_welcome: 'Welcome to Mose|This guide walks through every section and shows what it changes. Click the highlighted item to continue, or use Next.', st_theme: 'Theme|Light, dark or same as Windows. Applies to the island and the mixer.', st_lang: 'Language|Português, English or Español. Changes every text in the app instantly.', st_auto: 'Start with Windows|Mose opens by itself when you turn on the computer and is ready on screen.', st_lite: 'Light mode|Removes glass and animations to use less memory. Good for simpler computers.', st_taskbar: 'Mose panel on the taskbar|On: clicking sound, Wi-Fi or battery on the taskbar opens the Mose panel. Off: the Windows one opens. With Shift, the Windows one always opens.', st_navShortcut: 'Shortcut|Click Shortcut in the left menu.', st_hotkey: 'Shortcut to open|Click the button and press the keys you want. This shortcut opens the mixer from any program.', st_navThemes: 'Themes|Click Themes in the menu.', st_skins: 'Look|Pick the look of the island and mixer: colors, decorations and animations of each theme.', st_lab: 'Make your own theme|Copy the kit, paste it into an AI with your references and bring the result here to preview and save. Themes with code only run if you allow it.', st_navIsland: 'Island|Click Island in the menu. It is the section with the most options.', st_islandOn: 'Show the island|Turns the island on or off on screen, with music, water and Mose alerts.', st_style: 'Shape|Attached to the screen edge, with ears and a square corner, or floating, away from the edge.', st_pos: 'Position|Top, bottom, left or right of the screen. You can also drag the open island by the bar at its top.', st_scale: 'Size|Makes the open island bigger or smaller. You can also drag its corner; double-click resets it.', st_osd: 'Indicators|Volume, music, brightness, Caps Lock, Num Lock and microphone show on the island when they change.', st_tuck: 'Get out of the way|When a window reaches the top of the screen (browser, Figma…), the island tucks away so it does not get in the way.', st_extras: 'Extra pages|To-do list, System (CPU, GPU, RAM, network) and device battery become island pages. Turn on the ones you want.', st_navFocus: 'Focus|Click Focus in the menu.', st_pomo: 'Pomodoro|Focus and break timer inside the island. You set the times, the long break and the end sound.', st_stand: 'Stand-up reminder|Alerts you on the island after sitting for a while. Use Test alert to see how it looks.', st_navWater: 'Water|Click Water in the menu.', st_water: 'Water reminder|Reminds you from time to time and counts what you drank, with a daily goal and glass size.', st_navAgenda: 'Agenda|Click Agenda in the menu.', st_cal: 'Your agenda|Paste the iCal (.ics) address of your calendar, like Google’s, and click Save. Upcoming events show on the island.', st_navWeather: 'Weather|Click Weather in the menu.', st_wx: 'Weather|Type your city and save to see the weather and next hours on the island. You can pick what shows on the closed island.', st_navAi: 'AIs|Click AIs in the menu.', st_aiOn: 'AI limits|Shows how much of your session and week you used on Claude and Codex, using the login those tools already have on the computer.', st_tokens: 'Token usage|Adds up tokens per day, week, month and year. The bubble shows today’s total next to the closed island.', st_end: 'All set|You have seen every section. To replay, use Replay tour in General. Now see what is new on the island itself.', aiTokensHint: 'Adds up Claude Code and Codex tokens per day, week, month and year on the AI page. Reads only the date and token count from logs on this PC, with no internet and no sign-in, never your conversations', aiLimitsToggle: 'Online Claude and Codex limits', aiLimitsHint: 'Shows the % used of the session and the week. Uses the sign-in those tools keep on this PC and the internet', aiLocalPrivacy: 'Only looks at the front program name and the browser tab title, on the spot, to tell which AI it is. Nothing you write or read is stored, and nothing leaves this PC',
      settings: 'Settings', settingsTitle: 'Mose settings', minimize: 'Minimize', theme: 'Theme', language: 'Language',
      system: 'System', dark: 'Dark', light: 'Light',
      autostart: 'Start with Windows', lite: 'Lite mode', liteHint: 'No glass or animations; uses less memory',
      taskbarPanel: "Open instead of the Windows panel", taskbarPanelHint: "Clicking sound, Wi-Fi or battery on the taskbar opens Mose with media, brightness and volume. Shift + click opens the original panel.",
      qsHotspotNoNet: "No internet", qsWait: "Wait…", qsClient: "connected", qsClients: "connected", qsNearMore: "More sharing options", qsMute: "Mute", qsSoundMore: "Sound output and mixer", qsBack: "Back", qsBatteryHint: "Power and battery", qsAllSettings: "All Windows settings", qsWifi: "Wi-Fi", qsBt: "Bluetooth", qsPlane: "Airplane mode", qsA11y: "Accessibility", qsSaver: "Energy saver", qsCaptions: "Live captions", qsNight: "Night light", qsHotspot: "Mobile hotspot", qsNear: "Nearby sharing", qsCast: "Cast", qsProject: "Project", qsSound: "Sound", qsMore: "More options", qsPage: "Page", qsUnavailable: "Unavailable", qsOn: "On", qsOff: "Off", qsCharging: "Plugged in", qsNearMine: "My devices", qsNearAll: "Everyone nearby", qsMagnifier: "Magnifier", qsColorFilter: "Color filters", qsNarrator: "Narrator", qsMono: "Mono audio", qsSticky: "Sticky keys", qsA11yMore: "More accessibility settings", qsProjPc: "PC screen only", qsProjClone: "Duplicate", qsProjExtend: "Extend", qsProjExternal: "Second screen only", qsProjMore: "Display settings",
      wifiBlocked: "Location is locked by a system policy (privacy tools often set this). Without it, Windows lets no app list networks.", wifiOff: "Wi-Fi is off.", wifiDenied: "To list networks, Windows requires Mose to have location access (Windows 11 rule for every app).", wifiAllow: "Open Privacy → Location", wifiDeniedAgain: "After allowing it, search again.", wifiRetry: "Search again", wifiNoAdapter: "No Wi-Fi adapter found.", wifiError: "Couldn’t read networks right now.", wifiScanning: "Looking for networks…", wifiNone: "No networks nearby.", wifiRefresh: "Search again", wifiMore: "More Wi-Fi settings", wifiConnecting: "Connecting…", wifiConnected: "Connected", wifiSecured: "Secured", wifiOpenNet: "Open", wifiDisconnect: "Disconnect", wifiPassword: "Network password", wifiAuto: "Connect automatically", wifiConnect: "Connect", wifiBadPassword: "Wrong password. Try again.", wifiFailed: "Couldn’t connect. Try again or use Wi-Fi settings.",
      btOff: "Bluetooth is off.", btLoading: "Looking for your devices…", btNone: "No paired devices.", btAdd: "Add device", btMore: "More Bluetooth settings", btConnecting: "Connecting…", btDisconnecting: "Disconnecting…", btPaired: "Paired", btFailed: "Couldn’t connect. Check that it’s on and nearby.",
      qsMediaSource: "Go to the app that is playing", qsPrev: "Previous", qsPlay: "Play or pause", qsNext: "Next", qsBrightness: "Brightness", qsSoundSettings: "Sound settings", qsNative: "Windows panel", qsNativeHint: "Opens the original Quick Settings (also Shift + click on the icon)",
      apps: 'Apps', empty: 'No apps playing audio right now',
      master: 'Master volume', mic: 'Microphone', systemSounds: 'System sounds',
      mute: 'Mute', unmute: 'Unmute', micMute: 'Mute microphone', micUnmute: 'Unmute microphone',
      micPick: 'Choose microphone', outPick: 'Choose audio output', 
      hotkey: 'Shortcut to open', hotkeyHint: 'Opens the mixer even mid-game', hotkeyPress: 'Press keys…',
      hotkeyRecordHint: 'Esc cancels · Backspace turns off', hotkeyNeedMod: 'Add Ctrl or Alt',
      hotkeyBusy: 'Used by another app', hotkeyOff: 'Off',
      kbLock: 'Lock keyboard to clean', skinGroupMine: 'My themes', themeLabTitle: 'Create a theme with AI', themeLabHint: 'Copy the kit and paste it into any AI with your references: wallpaper, team, brand, guidelines, design system or an idea. Then paste the answer here', themeCopyKit: 'Copy kit for AI', themePastePh: 'Paste the AI answer or a theme code someone sent you', themePreview: 'Check and preview', themeSave: 'Save and use', themeShare: 'Copy code for friends', themeDelete: 'Delete theme', themeDeleteConfirm: 'Click again to delete', themeCopied: 'Copied', themeOk: 'All good: it follows the rules', themeErrFormat: 'No theme recipe found in this text', themeErrName: 'The theme "nome" (name) is missing', themeErrMissing: 'Missing required color {0}', themeWarnUnknown: 'Ignored, not part of the rules: {0}', themeWarnBlocked: 'Blocked, format not allowed: {0}', themeWarnContrast: 'Low text contrast with the background ({0}:1): may be hard to read', themeWarnAccent: 'The icon on the accent may be hard to see', themeSaveFailed: 'Could not save the theme', themeBy: 'by {0}', themeAnimOk: 'Background animation: {0}', themeWarnCode: 'This theme has a code animation. Only import it from people you trust', themeWarnCodeBig: 'Code animation too large (max 16k characters of JS and 8k of CSS): ignored', themeCodeOff: 'To use the code animation, turn on "Allow themes with code". Until then the ready-made animation (if any) is used', codeToggle: 'Allow themes with code', codeToggleHint: 'JavaScript animations run isolated, offline and with no access to Mose. They pause on battery and in light mode', codeKilled: 'The code animation was turned off for this session because it {0}. Reopen Mose to try again', codeWhy_travou: 'stopped responding', codeWhy_pesada: 'was too heavy', codeWhy_pagina: 'froze the island or the mixer', anim_bolhas: 'rising bubbles', anim_neve: 'snow', anim_estrelas: 'twinkling stars', anim_chuva: 'rain', anim_confete: 'confetti', anim_brilho: 'light sweep', anim_aurora: 'aurora', skinNext: 'Change theme', openSettingsBtn: 'Settings', sizerTip: 'Drag to resize · double-click to reset', islandScale: 'Open island size', islandScaleHint: 'You can also drag the corner of the open island. Double-click it to reset', themeTrash: 'Delete theme', themeTrashConfirm: 'Click again to delete',
      waterReminder: 'Water reminder', waterHint: 'Reminds you now and then and counts what you drink',
      waterGoal: 'Daily goal', waterEvery: 'Remind every', waterCup: 'Glass size', water: 'Water today',
      waterOf: '{0} of {1}', waterDone: 'Goal reached: {0}', waterMinus: 'Remove a glass',
      pageGeneral: 'General', pageShortcut: 'Shortcut', pageWater: 'Water', pageAbout: 'About',
      shortcutHint: 'Click the button and press the keys you want. Works over games in windowed or borderless fullscreen mode.',
      waterToday: 'Today: {0}', aboutVersion: 'Version {0}',
      aboutText: 'João\'s personal project: an island at the top of the screen with per-app volume, what is playing, focus, water and how much is left of my AI limits.',
      aboutWhat: 'What it does',
      aboutF1: 'Separate volume for each app, with a shortcut that works even mid-game',
      aboutF2: 'An island at the top with music, alerts, calendar and weather',
      aboutF3: 'Pomodoro, water and stand-up reminders',
      aboutF4: 'Rings showing Claude and Codex usage, always in sight',
      aboutCredits: 'Built from',
      aboutCreditsText: 'Mose starts from Volum, by Esdras Tomé, and the AI meter is inspired by Codenotch, by Vinz. Both are open source under the MIT license.',
      pageAi: 'AI', aiToggle: 'AI usage on the island',
      aiToggleHint: 'One ring per AI next to the clock, filling up as the limit is used. Hover the island to see the session, the week and when each limit resets',
      aiWhich: 'Which AIs', aiRefresh: 'Refresh now',
      aiPrivacy: 'Only the limits use the Claude Code and Codex sign-in and the internet: Mose asks Anthropic and OpenAI for the usage, every 5 minutes, and never saves or sends your key anywhere else. Everything else (tokens and recognized AIs) stays 100% on this PC',
      aiStateOff: 'Off', aiStateWaiting: 'Reading...', aiStateNoLogin: 'Not signed in to the CLI on this PC: tap Sign in', aiSignIn: 'Sign in', aiSignInFail: 'Could not find Claude Code or Codex on this PC',
      
      
      pageIsland: 'Island', islandToggle: 'Show the island on screen',
      pageThemes: 'Themes', themesHint: 'They change how the island and the mixer look.', skinDefault: 'Default', skinChristmas: 'Christmas', skinSnowy: 'Snowy night', skinCandy: 'Candy cane', skinSleigh: 'Sleigh ride', skinGlass: 'Glass', skinMiami: 'Miami', skinSunset: 'Sunset', skinCover: 'Album cover', skinGroupClassic: 'Classics', skinGroupSummer: 'Vice summer', skinGroupWinter: 'Winter', skinFree: 'Free', 
      pageFocus: 'Focus', needsIsland: 'This shows up on the island: turn the island on in Settings → Island.', calField: 'Calendar address (iCal)', wxField: 'Your city',
      islandHint: 'Music, water and Mose alerts at the top of the screen',
      islandStyle: 'Shape', islandNotch: 'Attached to the edge', islandFloat: 'Floating',
      privMic: 'Microphone', privCam: 'Camera',
      appNotesToggle: 'App notifications', appNotesHint: 'WhatsApp, Discord, email... show up on the island. Turn on Windows "Do not disturb" so they only show up here',
      appNotesStoreOnly: 'Microsoft Store version only: Windows requires it to let an app read notifications', appNotesAsking: 'Confirm the permission in the Windows window...', appNotesDenied: 'Windows did not grant the permission. Allow it in Windows Settings → Privacy → Notifications',
      calTitle: 'Calendar', calHint: 'Paste your calendar iCal (.ics) address. In Google Calendar: Settings → your calendar → "Secret address in iCal format". The island alerts you 10 min before each event',
      calSave: 'Save', calLoading: 'Reading the calendar...', calOk: '{0} event(s) today and tomorrow', calError: "Couldn't open that address. Check that it's complete", calNotIcs: "That address isn't an iCal (.ics) calendar", calHttps: 'Use an address that starts with https://',
      tabTodo: 'Tasks', tabSys: 'System', sysCpu: 'CPU', sysGpu: 'GPU', sysRam: 'RAM', sysDisk: 'Disk', sysTemp: 'Temperature', sysDown: '↓ Down', sysUp: '↑ Up', sysReading: 'Reading...', systemOn: 'System page', systemOnHint: 'CPU, GPU, RAM, disk, temperature and network on an island page. It only measures while the page is open, all on this PC',  todoEmpty: 'All clear. Jot something down!', todoCount: '{0} of {1} done', todoAdd: 'New task', todoPlaceholder: 'Type and press Enter', todoClear: 'Clear done', todoDelete: 'Delete', todoCheck: 'Mark as done', todoPending: '{0} pending tasks', todoOn: 'Task list', todoOnHint: 'A page in the island to jot down quick tasks and check them off', devicesOn: 'Device battery', devicesOnHint: 'Wireless headphones, mouse, keyboard and speaker: battery on an island page and a heads-up when it runs low', tabDevices: 'Devices', devCount1: '1 connected', devCountN: '{0} connected', islandAgenda: 'Calendar', agendaEmpty: 'Nothing on the calendar today', agendaAllDay: 'All day', agendaTomorrow: 'Tomorrow', agendaNow: 'Now',
      wxTitle: 'Weather', wxHint: 'Type your city to see the weather and the next hours on the island. If there are others with the same name, add the state or country (e.g.: Springfield, Illinois). Leave it empty to turn it off', wxPlaceholder: 'E.g.: London',
      wxLoading: 'Looking up the city...', wxOk: '{0}', wxNotFound: "Couldn't find that city. Check the name", wxError: "Couldn't get the weather right now. Check your internet",
      islandWeather: 'Weather', wxMax: 'H', wxMin: 'L', wxNow: 'Now', islandVolume: 'Volume', islandClose: 'Close', islandNextMon: 'Move to the next screen ({0} of {1})', islandMute: 'Mute', islandUnmute: 'Unmute', tabMedia: 'Music', tabFocus: 'Focus', tabWater: 'Water', tabAgenda: 'Agenda', tabWeather: 'Weather',
      tabAi: 'AI', aiSession: 'Session', aiWeek: 'Week', aiMonth: 'Month', aiResets: 'resets', aiLogin: 'Sign-in expired: tap Sign in', aiWait: 'Waiting for the server', aiNext: 'next reading at {0}', posDragHint: 'Or drag the island itself: open it, grab the little bar at the top and take it anywhere along any edge, on any monitor', islandEdge: 'Edge', edgeTop: 'Top', edgeBottom: 'Bottom', edgeLeft: 'Left', edgeRight: 'Right', posSideNote: 'On a side, the island stands upright and opens into the screen', aiError: 'No reading right now', aiUpdated: 'updated',
      wxShowLabel: 'On the closed island', wxShowBoth: 'Icon and temperature', wxShowIcon: 'Icon only', wxShowOff: 'Nothing', wxUnitLabel: 'Unit', wxUnitAuto: 'Automatic',
      wx_clear: 'Clear', wx_mostly: 'Mostly clear', wx_partly: 'Partly cloudy', wx_cloudy: 'Cloudy', wx_fog: 'Fog', wx_drizzle: 'Drizzle', wx_rain: 'Rain', wx_snow: 'Snow', wx_storm: 'Thunderstorm',
      islandNote: 'With the island on, Mose uses a bit more memory.',
      islandNothing: 'Nothing playing', islandPrev: 'Previous', islandPlay: 'Play / pause', islandNext: 'Next',
      focus: 'Focus', focusShort: 'Break', focusLong: 'Long break', focusPaused: 'paused', focusReady: 'Pomodoro',
      focusReadyText: '{0} min of focus', focusCycle: 'Focus {0} of {1}', focusStart: 'Start', focusPause: 'Pause',
      focusResume: 'Resume', focusSkip: 'Skip', focusStop: 'Stop',
      pomoToggle: 'Pomodoro on the island', pomoHint: 'Focus and breaks with a countdown on the island', pomoFocus: 'Focus', pomoShort: 'Short break',
      pomoLong: 'Long break', pomoEvery: 'Long break every', pomoEveryUnit: 'focuses',
      standToggle: 'Stand-up reminder', standHint: 'Reminds you on the island after sitting for a while; resets when you lock the screen',
      standEvery: 'Remind after', standTest: 'Test stand-up reminder',
      focusNeedsIsland: 'Pomodoro and the stand-up reminder work while the island is on.',
      pomoSound: 'End sound', snd_chime: 'Chime', snd_drops: 'Drops', snd_bell: 'Bell', snd_none: 'No sound',
      osdToggle: 'Island indicators', osdHint: 'Volume, music, brightness, Caps Lock, Num Lock and a muted microphone show up on the island instead of the Windows pop-ups',
      autoHide: 'Collapse when not in use', autoHideHint: 'Good for OLED screens: after a while idle, the island shrinks to a small bar in the same spot and comes back when you hover it. Alerts still show up', stowOpacity: 'Bar visibility', autoHideAfter: 'Collapse after',
      islandMonitor: 'Monitor', monitorPrimary: 'Main', monitorOther: 'Other monitor', monitorN: 'Monitor {0}',
      islandPos: 'Position', posLeft: 'Left', posCenter: 'Center', posRight: 'Right', posTop: 'Top', posBottom: 'Bottom',
      posBottomNote: 'At the bottom, the island sits just above the taskbar',
      islandTuckLine: 'Leave a small line at the top', islandTuckLineHint: 'Instead of hiding completely, the island becomes a small line that only opens with a click. Hovering over tabs opens nothing', islandTuck: 'Get out of the way of apps', islandTuckHint: 'When a window reaches the top of the screen (browser, Figma...), the island hides so it does not cover tabs and menus. Off, it always stays visible',
      otherScreen: 'Other monitor in full screen', otherScreenHint: 'With a game or video in full screen on the main monitor, the island moves to the other monitor',
      waterTest: 'Test reminder', waterSound: 'Play a sound',
    },
    es: {
      aiSignIn: 'Entrar', aiSignInFail: 'No encontré Claude Code ni Codex en este PC', aiNoTokens: 'ninguno', aiToday: 'Hoy', aiYear: 'Año', aiEmpty: 'Ningún token de Claude Code o Codex en este período', aiTokens: 'tokens', aiInFront: 'al frente ahora', aiPrivacy: 'Solo los límites usan el inicio de sesión de Claude Code y Codex e internet: Mose consulta el uso a Anthropic y OpenAI, cada 5 minutos, y nunca guarda ni envía tu clave a nadie más. Todo lo demás (tokens e IAs reconocidas) queda 100% en este PC', aiLocalToggle: 'Reconocer las IAs que usas', aiLocalHint: 'Muestra en la página de IAs ChatGPT, Gemini, Copilot y las demás que abres en este PC (programa o pestaña del navegador). El tiempo no se mide ni se muestra', aiTokensToggle: 'Mostrar el gasto de tokens', aiBubbleToggle: 'Burbuja de tokens en la isla cerrada', aiBubbleHint: 'Muestra junto a la isla cerrada cuántos tokens gastaste hoy. Requiere el gasto de tokens activado', tourNew: 'Nuevo', tourSkip: 'Saltar', tourNext: 'Siguiente', tourDone: 'Listo', tourTurnOn: 'Activar', tourTurnOff: 'Desactivar', tourReplay: 'Ver de nuevo el tour de novedades', tourTaskbar: 'El sonido de la barra abre Mose, no Windows', tourAi: 'Sesión y tokens de cada IA', tourBubble: 'Burbuja de tokens junto a la isla cerrada', tourSys: 'Sistema: CPU, GPU, RAM y red', tourEdge: 'Isla pegada al borde, en cualquier lado', st_welcome: 'Bienvenido a Mose|Esta guía recorre cada sección y muestra qué cambia. Haz clic en el elemento resaltado para seguir, o usa Siguiente.', st_theme: 'Tema|Claro, oscuro o igual al de Windows. Vale para la isla y el mezclador.', st_lang: 'Idioma|Português, English o Español. Cambia todos los textos de la app al instante.', st_auto: 'Iniciar con Windows|Mose se abre solo al encender el equipo y queda listo en pantalla.', st_lite: 'Modo ligero|Quita el vidrio y las animaciones para usar menos memoria. Útil en equipos sencillos.', st_taskbar: 'Panel de Mose en la barra|Activado: al hacer clic en sonido, Wi-Fi o batería de la barra se abre el panel de Mose. Desactivado: el de Windows. Con Shift, siempre el de Windows.', st_navShortcut: 'Atajo|Haz clic en Atajo, en el menú de la izquierda.', st_hotkey: 'Atajo para abrir|Haz clic en el botón y pulsa las teclas que quieras. Ese atajo abre el mezclador desde cualquier programa.', st_navThemes: 'Temas|Haz clic en Temas, en el menú.', st_skins: 'Aspecto|Elige el aspecto de la isla y del mezclador: colores, adornos y animaciones de cada tema.', st_lab: 'Crea tu tema|Copia el kit, pégalo en una IA con tus referencias y trae el resultado aquí para ver la vista previa y guardar. Los temas con código solo corren si lo permites.', st_navIsland: 'Isla|Haz clic en Isla, en el menú. Es la sección con más opciones.', st_islandOn: 'Mostrar la isla|Activa o desactiva la isla en pantalla, con música, agua y avisos de Mose.', st_style: 'Formato|Pegada al borde de la pantalla, con orejas y esquina recta, o flotante, separada del borde.', st_pos: 'Posición|Arriba, abajo, izquierda o derecha de la pantalla. También puedes arrastrar la isla abierta por la barrita de arriba.', st_scale: 'Tamaño|Agranda o reduce la isla abierta. También puedes arrastrar su esquina; doble clic la restablece.', st_osd: 'Indicadores|Volumen, música, brillo, Bloq Mayús, Bloq Num y micrófono aparecen en la isla cuando cambian.', st_tuck: 'Quitarse del medio|Cuando una ventana llega arriba de la pantalla (navegador, Figma…), la isla se recoge para no estorbar.', st_extras: 'Páginas extra|Lista de tareas, Sistema (CPU, GPU, RAM, red) y batería de dispositivos pasan a ser páginas de la isla. Activa las que quieras.', st_navFocus: 'Foco|Haz clic en Foco, en el menú.', st_pomo: 'Pomodoro|Cronómetro de foco y pausas dentro de la isla. Ajustas los tiempos, la pausa larga y el sonido final.', st_stand: 'Recordatorio para levantarte|Avisa en la isla tras un rato sentado. Usa Probar aviso para ver cómo queda.', st_navWater: 'Agua|Haz clic en Agua, en el menú.', st_water: 'Recordatorio de agua|Avisa cada cierto tiempo y cuenta lo que bebiste, con meta diaria y tamaño del vaso.', st_navAgenda: 'Agenda|Haz clic en Agenda, en el menú.', st_cal: 'Tu agenda|Pega la dirección iCal (.ics) de tu agenda, como la de Google, y pulsa Guardar. Los próximos eventos aparecen en la isla.', st_navWeather: 'Clima|Haz clic en Clima, en el menú.', st_wx: 'Clima|Escribe tu ciudad y guarda para ver el clima y las próximas horas en la isla. Puedes elegir qué aparece en la isla cerrada.', st_navAi: 'IAs|Haz clic en IAs, en el menú.', st_aiOn: 'Límites de las IAs|Muestra cuánto usaste de la sesión y de la semana en Claude y Codex, con el inicio de sesión que esas herramientas ya tienen en el equipo.', st_tokens: 'Gasto de tokens|Suma los tokens por día, semana, mes y año. La burbuja muestra el total de hoy junto a la isla cerrada.', st_end: 'Todo listo|Viste todas las secciones. Para repetir, usa Ver de nuevo el tour, en General. Ahora mira las novedades en la propia isla.', aiTokensHint: 'Suma los tokens de Claude Code y Codex por día, semana, mes y año en la página de IAs. Lee solo la fecha y el número de tokens de los registros del PC, sin internet ni inicio de sesión, nunca las conversaciones', aiLimitsToggle: 'Límites online de Claude y Codex', aiLimitsHint: 'Muestra el % usado de la sesión y la semana. Usa el inicio de sesión que esas herramientas guardan en este PC e internet', aiLocalPrivacy: 'Solo mira el nombre del programa al frente y el título de la pestaña del navegador, al momento, para saber qué IA es. Nada de lo que escribes o lees se guarda y nada sale de este PC',
      settings: 'Configuración', settingsTitle: 'Configuración de Mose', minimize: 'Minimizar', theme: 'Tema', language: 'Idioma',
      system: 'Sistema', dark: 'Oscuro', light: 'Claro',
      autostart: 'Iniciar con Windows', lite: 'Modo ligero', liteHint: 'Sin vidrio ni animaciones; usa menos memoria',
      taskbarPanel: "Abrir en lugar del panel de Windows", taskbarPanelHint: "Al hacer clic en sonido, Wi-Fi o batería de la barra de tareas se abre Mose con multimedia, brillo y volumen. Mayús + clic abre el panel original.",
      qsHotspotNoNet: "Sin internet", qsWait: "Espera…", qsClient: "conectado", qsClients: "conectados", qsNearMore: "Más opciones de uso compartido", qsMute: "Silencio", qsSoundMore: "Salida de sonido y mezclador", qsBack: "Volver", qsBatteryHint: "Energía y batería", qsAllSettings: "Toda la configuración de Windows", qsWifi: "Wi-Fi", qsBt: "Bluetooth", qsPlane: "Modo avión", qsA11y: "Accesibilidad", qsSaver: "Ahorro de energía", qsCaptions: "Subtítulos en directo", qsNight: "Luz nocturna", qsHotspot: "Zona con cobertura", qsNear: "Uso compartido cercano", qsCast: "Transmitir", qsProject: "Proyectar", qsSound: "Sonido", qsMore: "Más opciones", qsPage: "Página", qsUnavailable: "No disponible", qsOn: "Activado", qsOff: "Desactivado", qsCharging: "Enchufado", qsNearMine: "Mis dispositivos", qsNearAll: "Todos cerca", qsMagnifier: "Lupa", qsColorFilter: "Filtros de color", qsNarrator: "Narrador", qsMono: "Audio mono", qsSticky: "Teclas especiales", qsA11yMore: "Más configuración de accesibilidad", qsProjPc: "Solo pantalla del PC", qsProjClone: "Duplicar", qsProjExtend: "Extender", qsProjExternal: "Solo segunda pantalla", qsProjMore: "Configuración de pantalla",
      wifiBlocked: "La ubicación está bloqueada por una directiva del sistema (suelen ponerla programas de privacidad). Sin ella, Windows no deja que ninguna app liste redes.", wifiOff: "El Wi-Fi está desactivado.", wifiDenied: "Para listar redes, Windows exige que Mose pueda usar la ubicación (regla de Windows 11 para cualquier app).", wifiAllow: "Abrir Privacidad → Ubicación", wifiDeniedAgain: "Después de permitirlo, busca de nuevo.", wifiRetry: "Buscar de nuevo", wifiNoAdapter: "No se encontró un adaptador Wi-Fi.", wifiError: "No se pudieron leer las redes ahora.", wifiScanning: "Buscando redes…", wifiNone: "No hay redes cerca.", wifiRefresh: "Buscar de nuevo", wifiMore: "Más configuración de Wi-Fi", wifiConnecting: "Conectando…", wifiConnected: "Conectado", wifiSecured: "Protegida", wifiOpenNet: "Abierta", wifiDisconnect: "Desconectar", wifiPassword: "Contraseña de la red", wifiAuto: "Conectar automáticamente", wifiConnect: "Conectar", wifiBadPassword: "Contraseña incorrecta. Inténtalo de nuevo.", wifiFailed: "No se conectó. Inténtalo de nuevo o usa la configuración de Wi-Fi.",
      btOff: "El Bluetooth está desactivado.", btLoading: "Buscando tus dispositivos…", btNone: "No hay dispositivos emparejados.", btAdd: "Agregar dispositivo", btMore: "Más configuración de Bluetooth", btConnecting: "Conectando…", btDisconnecting: "Desconectando…", btPaired: "Emparejado", btFailed: "No se conectó. Comprueba que esté encendido y cerca.",
      qsMediaSource: "Ir a la app que está sonando", qsPrev: "Anterior", qsPlay: "Reproducir o pausar", qsNext: "Siguiente", qsBrightness: "Brillo", qsSoundSettings: "Configuración de sonido", qsNative: "Panel de Windows", qsNativeHint: "Abre la Configuración rápida original (también Mayús + clic en el icono)",
      apps: 'Aplicaciones', empty: 'Ninguna app está reproduciendo audio',
      master: 'Volumen general', mic: 'Micrófono', systemSounds: 'Sonidos del sistema',
      mute: 'Silenciar', unmute: 'Activar sonido', micMute: 'Silenciar micrófono', micUnmute: 'Activar micrófono',
      micPick: 'Elegir micrófono', outPick: 'Elegir salida de audio', 
      hotkey: 'Atajo para abrir', hotkeyHint: 'Abre el mezclador incluso en pleno juego', hotkeyPress: 'Pulsa las teclas…',
      hotkeyRecordHint: 'Esc cancela · Retroceso desactiva', hotkeyNeedMod: 'Usa Ctrl o Alt',
      hotkeyBusy: 'En uso por otra app', hotkeyOff: 'Desactivado',
      kbLock: 'Bloquear teclado para limpiar', skinNext: 'Cambiar tema', openSettingsBtn: 'Configuración', sizerTip: 'Arrastra para cambiar el tamaño · doble clic vuelve al normal', islandScale: 'Tamaño de la isla abierta', islandScaleHint: 'También puedes arrastrar la esquina de la isla abierta. Doble clic vuelve al normal', themeTrash: 'Borrar tema', themeTrashConfirm: 'Haz clic de nuevo para borrar',
      waterReminder: 'Recordatorio de agua', waterHint: 'Te avisa cada tanto y cuenta lo que bebes',
      waterGoal: 'Meta diaria', waterEvery: 'Recordar cada', waterCup: 'Tamaño del vaso', water: 'Agua hoy',
      waterOf: '{0} de {1}', waterDone: 'Meta cumplida: {0}', waterMinus: 'Quitar un vaso',
      pageGeneral: 'General', pageShortcut: 'Atajo', pageWater: 'Agua', pageAbout: 'Acerca de',
      shortcutHint: 'Haz clic en el botón y pulsa las teclas que quieras. Funciona sobre juegos en ventana o en pantalla completa sin bordes.',
      waterToday: 'Hoy: {0}', aboutVersion: 'Versión {0}',
      aboutText: 'Proyecto personal de João: una isla arriba de la pantalla con el volumen de cada app, la música, el enfoque, el agua y cuánto queda de mis IA.',
      
      
      pageIsland: 'Isla', islandToggle: 'Mostrar la isla en la pantalla',
      pageThemes: 'Temas', themesHint: 'Cambian el aspecto de la isla y del mezclador.', skinDefault: 'Predeterminado', skinChristmas: 'Navidad', skinSnowy: 'Noche de nieve', skinCandy: 'Bastón de caramelo', skinSleigh: 'Trineo', skinGlass: 'Cristal', skinMiami: 'Miami', skinSunset: 'Atardecer', skinCover: 'Portada del álbum', skinGroupClassic: 'Clásicos', skinGroupSummer: 'Verano Vice', skinGroupWinter: 'Invierno', skinFree: 'Gratis', 
      pageFocus: 'Enfoque', needsIsland: 'Esto aparece en la isla: activa la isla en Configuración → Isla.', calField: 'Dirección de la agenda (iCal)', wxField: 'Tu ciudad',
      islandHint: 'Música, agua y avisos de Mose arriba de la pantalla',
      islandStyle: 'Forma', islandNotch: 'Pegada al borde', islandFloat: 'Flotante',
      privMic: 'Micrófono', privCam: 'Cámara',
      appNotesToggle: 'Notificaciones de las apps', appNotesHint: 'WhatsApp, Discord, correo... aparecen en la isla. Activa "No molestar" de Windows para que aparezcan solo aquí',
      appNotesStoreOnly: 'Solo en la versión de Microsoft Store: Windows lo exige para dejar que una app lea las notificaciones', appNotesAsking: 'Confirma el permiso en la ventana de Windows...', appNotesDenied: 'Windows no dio el permiso. Actívalo en Configuración de Windows → Privacidad → Notificaciones',
      calTitle: 'Agenda', calHint: 'Pega la dirección iCal (.ics) de tu agenda. En Google Calendar: Configuración → tu calendario → "Dirección secreta en formato iCal". La isla avisa 10 min antes de cada evento',
      calSave: 'Guardar', calLoading: 'Leyendo la agenda...', calOk: '{0} evento(s) hoy y mañana', calError: 'No pude abrir esa dirección. Revisa que esté completa', calNotIcs: 'Esa dirección no es de una agenda iCal (.ics)', calHttps: 'Usa una dirección que empiece con https://',
      tabTodo: 'Tareas', tabSys: 'Sistema', sysCpu: 'CPU', sysGpu: 'GPU', sysRam: 'RAM', sysDisk: 'Disco', sysTemp: 'Temperatura', sysDown: '↓ Bajada', sysUp: '↑ Subida', sysReading: 'Leyendo...', systemOn: 'Página Sistema', systemOnHint: 'CPU, GPU, RAM, disco, temperatura y red en una página de la isla. Solo mide mientras la página está abierta, todo en este PC',  todoEmpty: 'Nada pendiente. ¡Anota algo!', todoCount: '{0} de {1} hechas', todoAdd: 'Nueva tarea', todoPlaceholder: 'Escribe y pulsa Enter', todoClear: 'Borrar hechas', todoDelete: 'Borrar', todoCheck: 'Marcar como hecha', todoPending: '{0} tareas pendientes', todoOn: 'Lista de tareas', todoOnHint: 'Una página en la isla para anotar tareas rápidas y tacharlas', devicesOn: 'Batería de los dispositivos', devicesOnHint: 'Auriculares, ratón, teclado y altavoz inalámbricos: la batería en una página de la isla y un aviso cuando esté baja', tabDevices: 'Dispositivos', devCount1: '1 conectado', devCountN: '{0} conectados', islandAgenda: 'Agenda', agendaEmpty: 'Nada en la agenda hoy', agendaAllDay: 'Todo el día', agendaTomorrow: 'Mañana', agendaNow: 'Ahora',
      wxTitle: 'Clima', wxHint: 'Escribe tu ciudad para ver el clima y las próximas horas en la isla. Si hay otra con el mismo nombre, agrega la provincia o el país (ej.: Córdoba, Argentina). Déjalo vacío para desactivarlo', wxPlaceholder: 'Ej.: Madrid',
      wxLoading: 'Buscando la ciudad...', wxOk: '{0}', wxNotFound: 'No encontré esa ciudad. Revisa el nombre', wxError: 'No pude obtener el clima ahora. Revisa la conexión',
      islandWeather: 'Clima', wxMax: 'Máx.', wxMin: 'Mín.', wxNow: 'Ahora', islandVolume: 'Volumen', islandClose: 'Cerrar', islandNextMon: 'Cambiar de monitor ({0} de {1})', islandMute: 'Silenciar', islandUnmute: 'Activar sonido', tabMedia: 'Música', tabFocus: 'Foco', tabWater: 'Agua', tabAgenda: 'Agenda', tabWeather: 'Clima',
      wxShowLabel: 'En la isla cerrada', wxShowBoth: 'Icono y temperatura', wxShowIcon: 'Solo el icono', wxShowOff: 'Nada', wxUnitLabel: 'Unidad', wxUnitAuto: 'Automática',
      wx_clear: 'Despejado', wx_mostly: 'Casi despejado', wx_partly: 'Parcialmente nublado', wx_cloudy: 'Nublado', wx_fog: 'Niebla', wx_drizzle: 'Llovizna', wx_rain: 'Lluvia', wx_snow: 'Nieve', wx_storm: 'Tormenta',
      islandNote: 'Con la isla activada, Mose usa un poco más de memoria.',
      islandNothing: 'No suena nada', islandPrev: 'Anterior', islandPlay: 'Reproducir / pausar', islandNext: 'Siguiente',
      focus: 'Enfoque', focusShort: 'Descanso', focusLong: 'Descanso largo', focusPaused: 'en pausa', focusReady: 'Pomodoro',
      focusReadyText: '{0} min de enfoque', focusCycle: 'Enfoque {0} de {1}', focusStart: 'Empezar', focusPause: 'Pausar',
      focusResume: 'Seguir', focusSkip: 'Saltar', focusStop: 'Detener',
      pomoToggle: 'Pomodoro en la isla', pomoHint: 'Enfoque y descansos con la cuenta en la isla', pomoFocus: 'Enfoque', pomoShort: 'Descanso corto',
      pomoLong: 'Descanso largo', pomoEvery: 'Descanso largo cada', pomoEveryUnit: 'enfoques',
      standToggle: 'Recordatorio para levantarse', standHint: 'Avisa en la isla después de un rato sentado; se reinicia al bloquear la pantalla',
      standEvery: 'Avisar después de', standTest: 'Probar aviso de levantarse',
      focusNeedsIsland: 'El Pomodoro y el recordatorio para levantarse funcionan con la isla activada.',
      pomoSound: 'Sonido al terminar', snd_chime: 'Campanita', snd_drops: 'Gotitas', snd_bell: 'Campana', snd_none: 'Sin sonido',
      osdToggle: 'Indicadores en la isla', osdHint: 'El volumen, la música, el brillo, Bloq Mayús, Bloq Num y el micrófono silenciado aparecen en la isla, en lugar de los avisos de Windows',
      autoHide: 'Recoger cuando no se use', autoHideHint: 'Ideal para pantallas OLED: tras un rato sin uso, la isla se convierte en una barrita en el mismo lugar y vuelve cuando pasas el mouse por ella. Los avisos siguen apareciendo', stowOpacity: 'Visibilidad de la barrita', autoHideAfter: 'Recoger después de',
      islandMonitor: 'Monitor', monitorPrimary: 'Principal', monitorOther: 'Otro monitor', monitorN: 'Monitor {0}',
      islandPos: 'Posición', posLeft: 'Izquierda', posCenter: 'Centro', posRight: 'Derecha', posTop: 'Arriba', posBottom: 'Abajo',
      posBottomNote: 'Abajo, la isla queda justo encima de la barra de tareas',
      islandTuckLine: 'Dejar una rayita arriba', islandTuckLineHint: 'En lugar de desaparecer del todo, la isla se vuelve una rayita que solo se abre con un clic. Pasar el ratón por las pestañas no abre nada', islandTuck: 'Apartarse de las apps', islandTuckHint: 'Cuando una ventana llega a la parte superior de la pantalla (navegador, Figma...), la isla se oculta para no tapar pestañas y menús. Desactivado, siempre queda visible',
      otherScreen: 'Otro monitor en pantalla completa', otherScreenHint: 'Con un juego o video en pantalla completa en el monitor principal, la isla pasa al otro monitor',
      waterTest: 'Probar aviso', waterSound: 'Reproducir sonido',
    },
  };

  const t = (lang, key) => (I18N[lang] && I18N[lang][key]) || I18N.pt[key] || key;
  const langTag = (lang) => ({ pt: 'pt-BR', en: 'en', es: 'es' }[lang] || 'pt-BR');

  // Troca os textos marcados com data-i18n / data-i18n-title / data-i18n-aria
  function applyI18n(lang) {
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(lang, el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(lang, el.dataset.i18nTitle); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(lang, el.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(lang, el.dataset.i18nAria)); });
  }

  /* ---------------- Água ---------------- */
  // "250 ml", "2 L", "1,25 L" (vírgula ou ponto conforme o idioma) e "45 min", "1 h", "1 h 30"
  const fmtMl = (ml, lang) => (ml < 1000 ? `${ml} ml`
    : `${(ml / 1000).toLocaleString(langTag(lang), { maximumFractionDigits: 2 })} L`);
  const fmtMin = (m) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60}` : `${m / 60} h`);

  /* ---------------- Mascote em pixel art (16 bits) ----------------
     Usado na ilha (ociosa) e no mixer (cabeçalho e popup de novidades). As animações ficam no mascot.css.
     Os desenhos são mapas de caracteres: cada letra é um pixel de uma cor da paleta e "." é vazio. */
  // Junta pixels vizinhos da mesma cor numa linha só (menos <rect> na página)
  function pixels(rows, pal, ox = 0, oy = 0) {
    let out = '';
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        const ch = row[x];
        if (ch === '.' || !pal[ch]) { x++; continue; }
        let w = 1;
        while (row[x + w] === ch) w++;
        out += `<rect x="${ox + x}" y="${oy + y}" width="${w}" height="1" fill="${pal[ch]}"/>`;
        x += w;
      }
    });
    return out;
  }

  // Mascote: rosto branco (sombra embaixo) e os olhos em "degradê" de 4 tons, do azul-escuro ao claro
  const M_PAL = { W: '#f9f9f9', S: '#c9ced6', a: '#002e5f', b: '#0d4077', c: '#3d6a99', d: '#a9c0d9' };
  const M_FACE = [
    '..WWWWWWWWWWWW..',
    '.WWWWWWWWWWWWWW.',
    'WWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWW',
    'WWWWWWWWWWWWWWWW',
    'SWWWWWWWWWWWWWWS',
    '.SSSSSSSSSSSSSS.',
  ];
  // Só os olhos mudam de um quadro para outro (linhas 2 a 5 do rosto)
  const M_EYES = {
    open:  ['...aa......aa...', '...bb......bb...', '...cc......cc...', '...dd......dd...'],
    half:  ['................', '...bb......bb...', '...cc......cc...', '...dd......dd...'],   // pálpebra descendo
    blink: ['................', '................', '................', '...bb......bb...'],
    happy: ['................', '...aa......aa...', '..a..a....a..a..', '................'],
    left:  ['..aa......aa....', '..bb......bb....', '..cc......cc....', '..dd......dd....'],
    right: ['....aa......aa..', '....bb......bb..', '....cc......cc..', '....dd......dd..'],
  };
  // Gorro de Papai Noel (tema de Natal): fica escondido e só aparece com o tema (skins.css); ponta caída para a direita com pompom
  const HAT_PAL = { R: '#d7263d', r: '#a1162b', F: '#f2f2f2', f: '#cfd4da' };
  const M_HAT = [
    '...........FF...',
    '.........rRFFf..',
    '......RRRRRr....',
    '....RRRRRRRRr...',
    '..RRRRRRRRRRRr..',
    '.FFFFFFFFFFFFFF.',
    '.ffffffffffffff.',
  ];
  // Óculos escuros (tema Miami): armação preta e lentes em degradê rosa, roxo e pêssego; escondidos fora do tema (skins.css)
  const SHADES_PAL = { k: '#111111', P: '#ff6fa8', p: '#8f5cff', c: '#ffc078' };
  const M_SHADES = [
    '.kkkkkkkkkkkkkk.',
    '.kPPPk....kPPPk.',
    '.kppck....kppck.',
    '..kkk......kkk..',
  ];
  const MASCOT_PX =
    '<svg class="mascot px" viewBox="0 -1 16 11" aria-hidden="true">' +
    '<g class="px-body">' + pixels(M_FACE, M_PAL) +
    '<g class="px-hat">' + pixels(M_HAT, HAT_PAL, 0, -6) + '</g>' +
    Object.entries(M_EYES).map(([k, rows]) => `<g class="pe pe-${k}">${pixels(rows, M_PAL, 0, 2)}</g>`).join('') +
    '<g class="px-shades">' + pixels(M_SHADES, SHADES_PAL, 0, 2) + '</g>' +
    '</g></svg>';


  // Tema: o mixer e a ilha carregam só a parte comum (skins/base.css, link #skinBase) e o arquivo do tema escolhido.
  // Páginas com o skins.css inteiro (configurações, site) não têm o #skinBase: aí não faz nada.
  // Mose: tema próprio ("custom:<id>") não tem arquivo: o visual é gerado da receita (theme), sempre conferida antes.
  function useSkin(id, theme, codeAllowed) {
    const custom = typeof id === 'string' && id.startsWith('custom:');
    applyCustomSkin(custom ? theme : null, !!codeAllowed);
    coverOn = id === 'capa'; applyCover();
    if (custom) document.documentElement.dataset.skin = 'custom';
    const base = document.getElementById('skinBase');
    if (!base) return;
    let link = document.getElementById('skinCss');
    if (!id || id === 'default' || custom || !/^[a-z-]+$/.test(id)) { if (link) link.remove(); return; }
    const href = base.getAttribute('href').replace(/base\.css$/, id + '.css');
    if (!link) { link = document.createElement('link'); link.rel = 'stylesheet'; link.id = 'skinCss'; base.after(link); }
    if (link.getAttribute('href') !== href) link.setAttribute('href', href);
  }

  /* ---------------- Tema "Capa da música" ----------------
     O fundo da ilha e do mixer vira a capa da música tocando, ampliada e desfocada (skins/capa.css), e o destaque
     ganha a cor mais viva da capa. A capa só muda quando a música muda: é uma imagem parada, sem animação contínua.
     Fora desse tema guarda só o endereço, sem pintar nada. */
  let coverSrc = '', coverShown = null, coverOn = false;
  function coverBg(src) { coverSrc = src || ''; applyCover(); }
  function applyCover() {
    const root = document.documentElement, want = coverOn ? coverSrc : '';
    if (want === coverShown) return;
    coverShown = want;
    if (!want) { root.style.removeProperty('--capa'); root.style.removeProperty('--capa-tint'); root.classList.remove('has-capa'); return; }
    root.style.setProperty('--capa', 'url("' + want + '")');
    root.classList.add('has-capa');
    const img = new Image();
    img.onload = () => {
      if (coverShown !== want) return;
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 12;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, 12, 12);
        const d = g.getImageData(0, 0, 12, 12).data;
        let best = null, bestScore = 0.12;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
          const max = Math.max(r, gg, b), min = Math.min(r, gg, b), l = (max + min) / 2, dd = max - min;
          if (!dd) continue;
          const s = l > 0.5 ? dd / (2 - max - min) : dd / (max + min);
          const score = s * (1 - Math.abs(l - 0.5) * 1.6);   // vivo e nem muito escuro nem muito claro
          if (score > bestScore) {
            bestScore = score;
            const h = max === r ? (gg - b) / dd + (gg < b ? 6 : 0) : max === gg ? (b - r) / dd + 2 : (r - gg) / dd + 4;
            best = [h / 6, s];
          }
        }
        // Clara (68%) para o texto escuro do botão e a barra aparecerem sobre o fundo escurecido
        if (best) root.style.setProperty('--capa-tint', `hsl(${Math.round(best[0] * 360)} ${Math.round(Math.max(0.55, best[1]) * 100)}% 68%)`);
        else root.style.removeProperty('--capa-tint');
      } catch { root.style.removeProperty('--capa-tint'); }
    };
    img.src = want;
  }

  /* ---------------- Mose: "Meus temas" (receita feita por qualquer IA) ----------------
     A receita só tem cores, degradês e duas escolhas (brilho e movimento). Tudo passa por cleanTheme, que só deixa
     passar o que está nas regras: cores e degradês simples (sem url, var, calc ou qualquer outra coisa), números
     dentro do limite e textos curtos. O CSS é montado aqui, a partir do que sobrou, sempre nas mesmas partes:
     tamanhos, posições, textos e botões nunca mudam. Um arquivo mexido à mão passa pela mesma conferência. */
  const THEME_PREFIX = 'MOSE-TEMA:';
  // nome na receita → nome interno (a receita usa os nomes em português do kit)
  const THEME_COLORS = {
    fundo: 'bg', fundo_mixer: 'bgMixer', borda: 'border', texto: 'text', texto_suave: 'subtext',
    destaque: 'accent', texto_no_destaque: 'onAccent', aneis: 'rings', trilho: 'track', barrinha: 'stow', brilho_cor: 'glow',
  };
  const THEME_KEYS = ['mose_tema', 'nome', 'autor', 'descricao', 'cores', 'brilho', 'movimento', 'animacao', 'animacao_codigo'];
  const CODE_MAX = { css: 8000, js: 16000 };
  // Animações prontas do fundo (a receita só escolhe uma e ajusta): o desenho é feito aqui, nunca pela IA
  const ANIM_TYPES = ['nenhuma', 'bolhas', 'neve', 'estrelas', 'chuva', 'confete', 'brilho', 'aurora'];
  const ANIM_SPEEDS = { lenta: 1.6, media: 1, rapida: 0.6 };
  const ANIM_WHERE = ['ambos', 'ilha', 'mixer'];
  const GRADIENT_OK = ['bg', 'bgMixer', 'accent'];   // só estes aceitam degradê
  const REQUIRED = ['bg', 'text', 'accent'];
  const COLOR_TOKEN = /#[0-9a-f]{3,8}\b|(?:rgba?|hsla?)\(\s*[-0-9.%\s,/deg]+\)/gi;
  const GRAD_WORDS = new Set(['to', 'top', 'bottom', 'left', 'right', 'center', 'at', 'circle', 'ellipse', 'deg', 'turn',
    'closest-side', 'closest-corner', 'farthest-side', 'farthest-corner', 'transparent', 'px']);

  function isColor(v) {
    if (typeof v !== 'string') return false;
    v = v.trim();
    if (v.length > 60) return false;
    if (!/^(#[0-9a-f]{3,8}|(rgba?|hsla?)\(\s*[-0-9.%\s,/deg]+\)|transparent)$/i.test(v)) return false;
    return !window.CSS || CSS.supports('color', v);
  }
  function isGradient(v) {
    if (typeof v !== 'string') return false;
    v = v.trim();
    if (v.length > 400) return false;
    const m = /^(linear|radial)-gradient\((.*)\)$/i.exec(v);
    if (!m) return false;
    const rest = m[2].replace(COLOR_TOKEN, ' ');
    if (!/^[\s,.0-9%a-z-]*$/i.test(rest)) return false;   // nada de parênteses, aspas, url, var...
    if ((rest.match(/[a-z-]+/gi) || []).some((w) => !GRAD_WORDS.has(w.toLowerCase()))) return false;
    return !window.CSS || CSS.supports('background-image', v);
  }
  const colorsOf = (v) => v.match(COLOR_TOKEN) || [];
  const firstColor = (v) => (isGradient(v) ? colorsOf(v)[0] || '#000' : v);
  const lastColor = (v) => { if (!isGradient(v)) return v; const c = colorsOf(v); return c[c.length - 1] || '#000'; };

  // Cor → [r, g, b] (0-255), pelo próprio navegador
  let cx2d;
  function rgbOf(color) {
    try {
      cx2d = cx2d || document.createElement('canvas').getContext('2d');
      cx2d.fillStyle = '#000'; cx2d.fillStyle = color;
      const s = cx2d.fillStyle;
      if (s[0] === '#') return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
      return s.match(/[\d.]+/g).slice(0, 3).map(Number);
    } catch { return [0, 0, 0]; }
  }
  function luminance(c) {
    const [r, g, b] = rgbOf(c).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrast(a, b) { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

  // Texto que veio da IA (com ou sem ```json, com conversa em volta) ou código de compartilhar → objeto
  function parseThemeText(text) {
    text = String(text || '').trim();
    const code = text.indexOf(THEME_PREFIX);
    if (code >= 0) {
      const b64 = text.slice(code + THEME_PREFIX.length).trim().split(/\s/)[0];
      const bin = atob(b64);
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0))));
    }
    const a = text.indexOf('{'), z = text.lastIndexOf('}');
    if (a < 0 || z <= a) throw new Error('json');
    return JSON.parse(text.slice(a, z + 1));
  }

  // Confere a receita. Devolve { theme, errors, warnings } (theme = null quando não dá para usar).
  // Cada aviso/erro é [chave do texto, detalhe].
  function cleanTheme(raw) {
    const errors = [], warnings = [];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { theme: null, errors: [['themeErrFormat', '']], warnings };
    const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max) : '');
    const name = str(raw.nome, 40);
    if (!name) errors.push(['themeErrName', '']);
    for (const k of Object.keys(raw)) if (!THEME_KEYS.includes(k)) warnings.push(['themeWarnUnknown', k]);
    const colors = {};
    const src = raw.cores && typeof raw.cores === 'object' ? raw.cores : {};
    for (const [k, v] of Object.entries(src)) {
      const key = THEME_COLORS[k];
      if (!key) { warnings.push(['themeWarnUnknown', 'cores.' + k]); continue; }
      const val = typeof v === 'string' ? v.trim() : v;
      if (isColor(val) || (GRADIENT_OK.includes(key) && isGradient(val))) colors[key] = val;
      else warnings.push(['themeWarnBlocked', 'cores.' + k]);
    }
    for (const k of REQUIRED) if (!colors[k]) errors.push(['themeErrMissing', 'cores.' + Object.keys(THEME_COLORS).find((p) => THEME_COLORS[p] === k)]);
    if (errors.length) return { theme: null, errors, warnings };
    // O que faltar sai das cores que vieram
    const c = {
      bg: colors.bg, bgMixer: colors.bgMixer || colors.bg, text: colors.text, accent: colors.accent,
      border: colors.border || 'rgba(255, 255, 255, .14)',
      subtext: colors.subtext || `color-mix(in srgb, ${colors.text} 62%, transparent)`,
      onAccent: colors.onAccent || (luminance(firstColor(colors.accent)) > 0.4 ? '#111111' : '#ffffff'),
      rings: colors.rings || lastColor(colors.accent),
      track: colors.track || `color-mix(in srgb, ${colors.text} 14%, transparent)`,
      stow: colors.stow || lastColor(colors.accent),
      glow: colors.glow || lastColor(colors.accent),
    };
    let glow = Number(raw.brilho ?? 0.4);
    glow = Number.isFinite(glow) ? Math.min(1, Math.max(0, glow)) : 0.4;
    const motion = ['calmo', 'mola', 'elastico'].includes(raw.movimento) ? raw.movimento : 'mola';
    let anim = null;
    if (raw.animacao != null) {
      const a = raw.animacao;
      if (typeof a !== 'object' || Array.isArray(a)) warnings.push(['themeWarnBlocked', 'animacao']);
      else {
        for (const k of Object.keys(a)) if (!['tipo', 'cor', 'cor2', 'intensidade', 'velocidade', 'onde'].includes(k)) warnings.push(['themeWarnUnknown', 'animacao.' + k]);
        if (!ANIM_TYPES.includes(a.tipo)) warnings.push(['themeWarnBlocked', 'animacao.tipo']);
        else if (a.tipo !== 'nenhuma') {
          const cor = isColor(a.cor) ? a.cor.trim() : lastColor(c.accent);
          if (a.cor != null && !isColor(a.cor)) warnings.push(['themeWarnBlocked', 'animacao.cor']);
          const cor2 = isColor(a.cor2) ? a.cor2.trim() : c.text;
          if (a.cor2 != null && !isColor(a.cor2)) warnings.push(['themeWarnBlocked', 'animacao.cor2']);
          let inten = Number(a.intensidade ?? 0.5);
          inten = Number.isFinite(inten) ? Math.min(1, Math.max(0.1, inten)) : 0.5;
          anim = { type: a.tipo, color: cor, color2: cor2, intensity: inten,
            speed: ANIM_SPEEDS[a.velocidade] ? a.velocidade : 'media', where: ANIM_WHERE.includes(a.onde) ? a.onde : 'ambos' };
        }
      }
    }
    // Leitura: texto sobre o fundo (pior ponta do degradê) e o ícone em cima do destaque
    const bgs = [firstColor(c.bg), lastColor(c.bg), firstColor(c.bgMixer), lastColor(c.bgMixer)];
    const ratio = Math.min(...bgs.map((b) => contrast(c.text, b)));
    if (ratio < 4.5) warnings.push(['themeWarnContrast', ratio.toFixed(1)]);
    // Regra de todos os temas: o que fica "ligado" (destaque com texto_no_destaque por cima) precisa ser lido.
    // Abaixo de 4,5:1 o Mose não só avisa: troca o texto_no_destaque por preto ou branco, o que ler melhor.
    if (contrast(c.onAccent, firstColor(c.accent)) < 4.5 || contrast(c.onAccent, lastColor(c.accent)) < 4.5) {
      warnings.push(['themeWarnAccent', '']);
      const acc = [firstColor(c.accent), lastColor(c.accent)];
      const worst = (fg) => Math.min(...acc.map((x) => contrast(fg, x)));
      c.onAccent = worst('#111111') >= worst('#ffffff') ? '#111111' : '#ffffff';
    }
    // Animação com código (JS/GSAP + CSS): só roda dentro da caixa fechada (codeScene), se a pessoa permitir
    let code = null;
    if (raw.animacao_codigo != null) {
      const k = raw.animacao_codigo;
      if (typeof k !== 'object' || Array.isArray(k)) warnings.push(['themeWarnBlocked', 'animacao_codigo']);
      else {
        for (const x of Object.keys(k)) if (!['css', 'js', 'onde'].includes(x)) warnings.push(['themeWarnUnknown', 'animacao_codigo.' + x]);
        const css = typeof k.css === 'string' ? k.css : '', js = typeof k.js === 'string' ? k.js : '';
        if (css.length > CODE_MAX.css || js.length > CODE_MAX.js) warnings.push(['themeWarnCodeBig', '']);
        else if (css.trim() || js.trim()) code = { css, js, where: ANIM_WHERE.includes(k.onde) ? k.onde : 'ambos' };
      }
    }
    if (code) warnings.push(['themeWarnCode', '']);
    return { theme: { v: 1, name, author: str(raw.autor, 40), colors: c, glow, motion, anim, code }, errors, warnings };
  }

  // Tema conferido → receita (só as cores que vieram de fato, sem as calculadas)
  function themeToRaw(theme) {
    if (!theme || typeof theme !== 'object') return null;
    if (theme.cores || theme.nome) return theme;
    const cores = {};
    for (const [pt, k] of Object.entries(THEME_COLORS)) {
      const v = theme.colors && theme.colors[k];
      if (typeof v === 'string' && !v.startsWith('color-mix')) cores[pt] = v;
    }
    const a = theme.anim;
    const animacao = a ? { tipo: a.type, cor: a.color, cor2: a.color2, intensidade: a.intensity, velocidade: a.speed, onde: a.where } : undefined;
    const k = theme.code;
    const animacao_codigo = k ? { css: k.css, js: k.js, onde: k.where } : undefined;
    return { mose_tema: 1, nome: theme.name, autor: theme.author || undefined, brilho: theme.glow, movimento: theme.motion, animacao, animacao_codigo, cores };
  }

  // Receita → código para mandar aos amigos (base64 da receita)
  function themeShareCode(theme) {
    const bytes = new TextEncoder().encode(JSON.stringify(themeToRaw(theme)));
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return THEME_PREFIX + btoa(bin);
  }

  // CSS do tema próprio: as mesmas partes que os temas oficiais pintam (ilha, avisos, mixer, barrinha)
  function themeCss(theme, codeOn) {
    const c = theme.colors, g = theme.glow;
    const S = 'html:root[data-skin="custom"][data-skin]';
    const t1 = firstColor(c.text);
    const glowS = g > 0 ? `0 0 ${Math.round(6 + 14 * g)}px color-mix(in srgb, ${c.glow} ${Math.round(25 + 50 * g)}%, transparent)` : 'none';
    const motion = theme.motion === 'calmo' ? '--bounce: var(--spring); --soft-spring: var(--spring);'
      : theme.motion === 'elastico' ? '--bounce: cubic-bezier(.34, 1.9, .64, 1); --soft-spring: cubic-bezier(.34, 1.5, .64, 1);' : '';
    return `
${S} { --accent: ${firstColor(c.accent)}; --on-accent: ${c.onAccent}; --text: ${c.text}; --subtext: ${c.subtext}; --ink: ${c.text}; --ink-soft: ${c.subtext}; --ink-dim: ${c.subtext};
  --ink-faint: ${c.track}; --track: ${c.track}; --meter-bg: ${c.track}; --thumb: ${c.text}; --stow-color: ${c.stow};
  --meter-a: ${firstColor(c.accent)}; --meter-b: ${lastColor(c.accent)};
  --surface: color-mix(in srgb, ${t1} 5%, transparent); --surface-hover: color-mix(in srgb, ${t1} 9%, transparent);
  --border: color-mix(in srgb, ${t1} 10%, transparent); --seg-bg: color-mix(in srgb, ${t1} 4%, transparent);
  --seg-active: color-mix(in srgb, ${t1} 12%, transparent); ${motion} }
${S} .shape-svg path, ${S}.floating .shape-svg path { fill: url(#customSky); stroke: ${c.border}; stroke-width: 1.2; }
${S} :is(.mini, .full, .noticebar), ${S} .clock, ${S} #time { color: ${c.text}; }
${S} .progress .bar span, ${S} .noticebar[data-kind="osd"] .osd-bar i, ${S} .wave i { background: ${c.accent}; }
${S} .controls .play, ${S} .focus-buttons .main, ${S} .noticebar:not([data-kind="drop"]) .notice-action {
  background: ${c.accent}; color: ${c.onAccent}; text-shadow: none; box-shadow: ${glowS}; }
${S} .controls .play { border-radius: 50%; }
${S} .ring-fg { stroke: ${c.rings}; }
${S} .pomo-bubble { background: ${firstColor(c.bg)}; box-shadow: inset 0 0 0 1px ${c.border}; }
${S} .card, ${S}[data-scheme="dark"] .card, ${S}[data-scheme="light"] .card { background: ${c.bgMixer}; }
${S} .card::before { background: ${c.border}; }
${S} .brand { color: ${c.text}; }
${S} .section-label { color: ${firstColor(c.accent)}; }
${S} .header .icon-btn { color: ${c.subtext}; }
${S} .header .icon-btn:hover { color: ${c.text}; background: ${c.track}; }
${S} .slider-track, ${S} .slider:hover .slider-track { background: ${c.track}; }
${S} .slider-fill, ${S}.glass .slider-fill { background: ${c.accent}; box-shadow: ${glowS}; }
${S} .slider-thumb, ${S} .row.dragging .slider-thumb { background: ${c.text}; }
${codeOn ? codeDecoCss(theme.code, S) : animCss(theme.anim, S)}`;
  }

  /* Animações do fundo: desenhadas aqui (SVG gerado com as cores já conferidas) nas camadas .deco que a ilha e o
     mixer já têm (as mesmas da neve do Natal). Modo leve e "reduzir movimento" do Windows param tudo (base.css). */
  function rng(seed) { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; }; }
  const svgUrl = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`;
  function particles(kind, size, count, color, color2, seed) {
    const r = rng(seed);
    let body = '';
    for (let i = 0; i < count; i++) {
      const x = (r() * size).toFixed(1), y = (r() * size).toFixed(1), k = r();
      const col = kind === 'confete' && k > 0.5 ? color2 : color;
      if (kind === 'bolhas') {
        const rad = (0.8 + k * 2.6).toFixed(1);
        body += `<circle cx='${x}' cy='${y}' r='${rad}' fill='${col}' fill-opacity='.22' stroke='${col}' stroke-opacity='.85' stroke-width='.7'/>`;
      } else if (kind === 'neve' || kind === 'estrelas') {
        const rad = (0.6 + k * (kind === 'neve' ? 1.6 : 1)).toFixed(1);
        body += `<circle cx='${x}' cy='${y}' r='${rad}' fill='${col}' fill-opacity='${(0.5 + k * 0.5).toFixed(2)}'/>`;
      } else if (kind === 'chuva') {
        body += `<line x1='${x}' y1='${y}' x2='${(x - 2).toFixed(1)}' y2='${(+y + 7 + k * 5).toFixed(1)}' stroke='${col}' stroke-opacity='${(0.4 + k * 0.5).toFixed(2)}' stroke-width='.8' stroke-linecap='round'/>`;
      } else if (kind === 'confete') {
        body += `<rect x='${x}' y='${y}' width='${(2 + k * 2).toFixed(1)}' height='${(1.4 + k).toFixed(1)}' fill='${col}' transform='rotate(${Math.round(k * 180)} ${x} ${y})'/>`;
      }
    }
    return svgUrl(size, size, body);
  }
  // Com a cena de código ligada: só deixa a camada de enfeite visível (a janelinha mora nela)
  function codeDecoCss(k, S) {
    const where = k.where === 'ilha' ? ' .shape' : k.where === 'mixer' ? ' .card' : '';
    return `${S}${where ? where + ' > .deco' : ' .deco'} { display: block; position: absolute; inset: 0; overflow: hidden; border-radius: inherit; pointer-events: none; }
${S} .card > .deco { z-index: 0; }
${S} .deco > iframe.mose-scene { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; pointer-events: none; background: transparent; color-scheme: normal; }
`;
  }
  function animCss(a, S) {
    if (!a) return '';
    const T = ANIM_SPEEDS[a.speed] || 1, op = (0.25 + 0.75 * a.intensity).toFixed(2);
    const where = a.where === 'ilha' ? ' .shape' : a.where === 'mixer' ? ' .card' : '';
    const D = `${S}${where} .deco`;
    let css = `${S}${where ? where + ' > .deco' : ' .deco'} { display: block; position: absolute; inset: 0; overflow: hidden; border-radius: inherit; pointer-events: none; }
${S} .card > .deco { z-index: 0; }
`;
    const n = Math.round(6 + 18 * a.intensity);
    const layer = (cls, size, count, seed, dir, dur) => {
      const img = particles(a.type, size, count, a.color, a.color2, seed);
      const from = dir === 'up' ? `top: 0; bottom: -${size}px;` : `top: -${size}px; bottom: 0;`;
      return `${D} .${cls} { display: block; ${from} background: ${img} 0 0 / ${size}px ${size}px; opacity: ${op}; image-rendering: auto;
  animation: ms-${dir}-${size} ${(dur * T).toFixed(1)}s linear infinite; will-change: transform; }
@keyframes ms-${dir}-${size} { from { transform: translateY(0); } to { transform: translateY(${dir === 'up' ? -size : size}px); } }
`;
    };
    if (a.type === 'bolhas') css += layer('d-snow1', 90, n, 7, 'up', 9) + layer('d-snow2', 140, Math.round(n * 0.6), 13, 'up', 6);
    else if (a.type === 'neve') css += layer('d-snow1', 120, n, 3, 'down', 16) + layer('d-snow2', 160, Math.round(n * 0.6), 5, 'down', 10);
    else if (a.type === 'chuva') css += layer('d-snow1', 100, n, 11, 'down', 1.6) + layer('d-snow2', 150, Math.round(n * 0.5), 17, 'down', 1.1);
    else if (a.type === 'confete') css += layer('d-snow1', 120, n, 19, 'down', 12) + layer('d-snow2', 160, Math.round(n * 0.6), 23, 'down', 8);
    else if (a.type === 'estrelas') {
      const tw = (cls, size, seed, dur, delay) => `${D} .${cls} { display: block; top: 0; bottom: 0; background: ${particles('estrelas', size, n, a.color, a.color2, seed)} 0 0 / ${size}px ${size}px;
  image-rendering: auto; animation: ms-twinkle ${(dur * T).toFixed(1)}s ease-in-out ${delay}s infinite alternate; }
`;
      css += tw('d-snow1', 110, 29, 2.2, 0) + tw('d-snow2', 150, 31, 3.1, -1.4) + `@keyframes ms-twinkle { from { opacity: .08; } to { opacity: ${op}; } }
`;
    } else if (a.type === 'brilho') {
      css += `${D} .d-snow1 { display: block; top: 0; bottom: 0; background: linear-gradient(105deg, transparent 38%, color-mix(in srgb, ${a.color} 55%, transparent) 50%, transparent 62%) 0 0 / 250% 100% no-repeat;
  opacity: ${op}; animation: ms-sweep ${(4.5 * T).toFixed(1)}s ease-in-out infinite; }
@keyframes ms-sweep { 0% { background-position: 130% 0; } 60%, 100% { background-position: -40% 0; } }
`;
    } else if (a.type === 'aurora') {
      css += `${D} .d-snow1 { display: block; top: 0; bottom: 0; opacity: ${op};
  background: radial-gradient(40% 60% at 20% 30%, color-mix(in srgb, ${a.color} 55%, transparent), transparent 70%),
    radial-gradient(45% 55% at 80% 70%, color-mix(in srgb, ${a.color2} 40%, transparent), transparent 70%) 0 0 / 200% 200%;
  animation: ms-aurora ${(14 * T).toFixed(1)}s ease-in-out infinite alternate; }
@keyframes ms-aurora { from { background-position: 0% 0%; } to { background-position: 100% 100%; } }
`;
    }
    return css;
  }

  // Liga (ou desliga, com null) o tema próprio na página: CSS gerado + degradê do fundo da ilha (o SVG não aceita degradê do CSS)
  function applyCustomSkin(theme, codeAllowed) {
    let style = document.getElementById('customSkinCss');
    const ok = theme ? cleanTheme(themeToRaw(theme)).theme : null;   // o que chega do arquivo também passa pelas regras
    codeScene.config(ok && ok.code ? ok : null, !!codeAllowed);
    if (!ok) { if (style) style.remove(); return; }
    if (!style) { style = document.createElement('style'); style.id = 'customSkinCss'; document.head.appendChild(style); }
    style.textContent = themeCss(ok, !!(ok.code && codeAllowed));
    const defs = document.querySelector('svg defs');
    if (!defs) return;
    let grad = document.getElementById('customSky');
    if (!grad) { grad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient'); grad.id = 'customSky'; defs.appendChild(grad); }
    grad.setAttribute('x1', '0'); grad.setAttribute('y1', '0'); grad.setAttribute('x2', '0'); grad.setAttribute('y2', '1');
    const cols = isGradient(ok.colors.bg) ? colorsOf(ok.colors.bg) : [ok.colors.bg];
    grad.replaceChildren(...(cols.length ? cols : ['#000']).map((col, i, a) => {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
      s.setAttribute('offset', a.length > 1 ? String(i / (a.length - 1)) : '0');
      s.setAttribute('stop-color', col);
      return s;
    }));
  }

  /* ---------------- Mose: caixa fechada para animação com código (JS/GSAP) ----------------
     A animação roda numa janelinha (iframe) isolada, atrás do conteúdo:
     - sandbox só com "allow-scripts": origem própria, não enxerga a ilha, o mixer nem o canal com o Mose;
     - política de segurança dentro dela: sem internet (nada de fetch, imagem, fonte ou página de fora);
     - o GSAP vem do próprio Mose (vendor/gsap.min.js), copiado para dentro da janelinha;
     - no máximo 30 quadros por segundo e só existe enquanto a ilha está aberta / o mixer à vista;
     - vigia: a janelinha manda "estou viva" a cada segundo; se parar ou ficar lenta demais, é desligada.
     O C# também vigia a página (codeAlive): se ela congelar inteira, ele recarrega sem a animação com código. */
  const codeScene = (() => {
    let theme = null, allowed = false, area = null, shown = false, frame = null, gsapSrc = null;
    let lastBeat = 0, slow = 0, watch = 0, alive = 0, killed = false;
    const post = (m) => { try { window.chrome.webview.postMessage(m); } catch { /* fora do Mose */ } };
    const wanted = () => !!(theme && allowed && shown && !document.hidden && !killed && (theme.code.where === 'ambos' || theme.code.where === area));
    document.addEventListener('visibilitychange', () => refresh());   // janela escondida ou coberta: a cena some

    function config(t, ok) {
      const key = t ? JSON.stringify(t.code) + JSON.stringify(t.colors) : '';
      if (key !== (theme ? JSON.stringify(theme.code) + JSON.stringify(theme.colors) : '')) { stop(); killed = false; }
      theme = t; allowed = ok;
      refresh();
    }
    function visible(a, on) { area = a; shown = on; refresh(); }
    function refresh() { if (wanted()) { if (!frame) start(); } else stop(); }

    function colorsForCode(c) {
      const o = {};
      for (const [pt, k] of Object.entries(THEME_COLORS)) o[pt] = firstColor(String(c[k] || ''));
      return o;
    }
    async function start() {
      if (!gsapSrc) {
        try { gsapSrc = await (await fetch('vendor/gsap.min.js')).text(); } catch { gsapSrc = ''; }
        if (!wanted() || frame) return;
      }
      const host = document.querySelector(area === 'ilha' ? '.shape > .deco' : '.card > .deco');
      if (!host) return;
      const k = theme.code;
      const safe = (txt, tag) => txt.replace(new RegExp('</' + tag, 'gi'), '<\\/' + tag);
      const tema = JSON.stringify(colorsForCode(theme.colors)).replace(/</g, '\\u003c');
      const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src 'none'; connect-src 'none'; media-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'";
      const boot = `(function(){
  var raf = window.requestAnimationFrame.bind(window), last = 0, cur = -1, open = true, frames = 0;
  function gate(t) { if (t !== cur) { cur = t; open = t - last >= 31; if (open) { last = t; frames++; } } return open; }
  window.requestAnimationFrame = function (cb) { return raf(function tick(t) { if (gate(t)) cb(t); else raf(tick); }); };
  if (window.gsap) { gsap.ticker.fps(30); }
  window.tema = ${tema};
  setInterval(function () { parent.postMessage({ mose: 'beat', fps: frames }, '*'); frames = 0; }, 1000);
  (function loop() { raf(function (t) { gate(t); loop(); }); })();
})();`;
      const doc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}">
<style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}#cena{position:absolute;inset:0;overflow:hidden}
${safe(k.css, 'style')}</style></head><body><div id="cena"></div>
<script>${safe(gsapSrc, 'script')}<\/script><script>${boot}<\/script>
<script>try{${safe(k.js, 'script')}
}catch(e){}<\/script></body></html>`;
      frame = document.createElement('iframe');
      frame.className = 'mose-scene';
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.setAttribute('aria-hidden', 'true');
      frame.setAttribute('tabindex', '-1');
      frame.srcdoc = doc;
      host.appendChild(frame);
      lastBeat = Date.now(); slow = 0;
      let lastTick = Date.now();
      post({ type: 'codeScene', on: true });
      watch = setInterval(() => {
        const now = Date.now();
        if (now - lastTick > 2500) lastBeat = now;   // o próprio vigia atrasou: o navegador pausou a página, não é a animação
        lastTick = now;
        if (!document.hidden && now - lastBeat > 4000) kill('travou');
      }, 1000);
      alive = setInterval(() => post({ type: 'codeAlive' }), 2000);
    }
    function stop() {
      clearInterval(watch); clearInterval(alive);
      if (frame) { frame.remove(); frame = null; post({ type: 'codeScene', on: false }); }
    }
    function kill(reason) {
      if (killed) return;
      killed = true;
      stop();
      post({ type: 'codeKilled', reason });
    }
    window.addEventListener('message', (e) => {
      if (!frame || e.source !== frame.contentWindow || !e.data || e.data.mose !== 'beat') return;
      lastBeat = Date.now();
      // Menos de 12 quadros por segundo durante 6 s seguidos: a animação está pesada demais
      const fps = Number(e.data.fps) || 0;
      slow = fps > 0 && fps < 12 && !document.hidden ? slow + 1 : 0;
      if (slow >= 6) kill('pesada');
    });
    return { config, visible };
  })();

  // Prévia de cartão (página Temas): as cores do tema, sem depender do CSS dele
  function themePreviewStyle(theme) {
    const c = theme.colors;
    return { prev: `background: ${c.bgMixer}; box-shadow: inset 0 0 0 1px ${c.border};`, bar: `background: ${c.track};`, fill: `background: ${c.accent};` };
  }

  /* Ícones das IAs (do @lobehub/icons, MIT, os mesmos do Codenotch): Claude na cor da marca, OpenAI na cor do texto */
  const AI_ICONS = {
    claude: '<svg class="ai-ico" viewBox="0 0 24 24" fill="#D97757" aria-hidden="true"><path d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z"/></svg>',
    codex: '<svg class="ai-ico" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.970-3.473 1.950-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.950-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.950-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.230 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.570v-3.330L12 8.658l2.795 1.570v3.330L12 15.128zm1.796 7.230c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.210 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.950 1.118a.432.432 0 01-.476 0zm-.262 3.900c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.710c.286.167.571.167.856 0l5.970-3.448v2.260c0 .19-.070.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.830a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.840 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.260.095-1.880.310A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.490c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.260-.095 1.880-.309a5.960 5.960 0 004.162 1.713z"/></svg>',
  };
  // IAs do tempo e tokens: ícones do ai-brands.js (Lobe Icons, MIT); o limite do Codex usa o do ChatGPT
  const aiIcon = (id) => (window.MoseAI && window.MoseAI.icon(id === 'codex' ? 'chatgpt' : id)) || AI_ICONS[id] || '';
  const aiName = (id) => (window.MoseAI && window.MoseAI.names[id]) || id;
  // Nome de uma janela de limite pela duração (o Codex grátis usa 30 dias na principal, não 5 h)
  function aiWindowLabel(lang, w) {
    const m = w.durationMin || 0;
    if (m >= 25 * 24 * 60) return t(lang, 'aiMonth');
    if (m >= 6 * 24 * 60) return t(lang, 'aiWeek');
    if (m > 0 && m < 24 * 60) return t(lang, 'aiSession') + ' ' + Math.round(m / 60) + 'h';
    return t(lang, w.id === 'week' ? 'aiWeek' : 'aiSession');
  }

  /* Tour das novidades: lista declarativa. page = página da ilha mostrada no passo; feat = opção que o botão liga/desliga
     (taskbar, ai, sys); toggle = o botão aparece sempre (Ligar/Desligar); needs = só entra no tour se essa página já está ligada. */
  const TOUR = { version: '0.6', settings: [
    { id: 'welcome', page: 'general', mode: 'none' },
    { id: 'theme', page: 'general', sel: '#themeSeg', mode: 'ctl' },
    { id: 'lang', page: 'general', sel: '#langSeg', mode: 'ctl' },
    { id: 'auto', page: 'general', sel: '#autostart', mode: 'ctl' },
    { id: 'lite', page: 'general', sel: '#lite', mode: 'ctl' },
    { id: 'taskbar', page: 'general', sel: '#taskbarPanel', mode: 'ctl' },
    { id: 'navShortcut', page: 'shortcut', mode: 'nav' },
    { id: 'hotkey', page: 'shortcut', sel: '#hotkeyBtn', mode: 'ctl' },
    { id: 'navThemes', page: 'themes', mode: 'nav' },
    { id: 'skins', page: 'themes', sel: '#skinList', mode: 'ctl' },
    { id: 'lab', page: 'themes', sel: '#themeKit', mode: 'manual' },
    { id: 'navIsland', page: 'island', mode: 'nav' },
    { id: 'islandOn', page: 'island', sel: '#islandOn', mode: 'ctl' },
    { id: 'style', page: 'island', sel: '#islandStyleSeg', mode: 'ctl' },
    { id: 'pos', page: 'island', sel: '#posVSeg', mode: 'ctl' },
    { id: 'scale', page: 'island', sel: '[data-key="islandScale"]', mode: 'ctl' },
    { id: 'osd', page: 'island', sel: '#osdOn', mode: 'ctl' },
    { id: 'tuck', page: 'island', sel: '#tuckOn', mode: 'ctl' },
    { id: 'extras', page: 'island', sel: '#systemOn', mode: 'ctl' },
    { id: 'navFocus', page: 'focus', mode: 'nav' },
    { id: 'pomo', page: 'focus', sel: '#pomoOn', mode: 'ctl' },
    { id: 'stand', page: 'focus', sel: '#standOn', mode: 'ctl' },
    { id: 'navWater', page: 'water', mode: 'nav' },
    { id: 'water', page: 'water', sel: '#waterOn', mode: 'ctl' },
    { id: 'navAgenda', page: 'agenda', mode: 'nav' },
    { id: 'cal', page: 'agenda', sel: '#calUrl', mode: 'manual' },
    { id: 'navWeather', page: 'weather', mode: 'nav' },
    { id: 'wx', page: 'weather', sel: '#wxCity', mode: 'manual' },
    { id: 'navAi', page: 'ai', mode: 'nav' },
    { id: 'aiOn', page: 'ai', sel: '#aiOn', mode: 'ctl' },
    { id: 'tokens', page: 'ai', sel: '#aiTokensOn', mode: 'ctl' },
    { id: 'end', page: 'general', mode: 'none' },
  ], island: [
    { page: 'media', feat: 'taskbar', toggle: true, text: 'tourTaskbar' },
    { page: 'ai', feat: 'ai', text: 'tourAi' },
    { page: 'ai', text: 'tourBubble', needs: 'ai' },
    { page: 'sys', feat: 'sys', text: 'tourSys' },
    { page: 'media', text: 'tourEdge' },
  ] };

  return { TOUR, I18N, t, langTag, applyI18n, fmtMl, fmtMin, pixels, MASCOT_PX, useSkin, coverBg, aiIcon, aiName, aiWindowLabel,
    parseThemeText, cleanTheme, themeShareCode, themeToRaw, themePreviewStyle, applyCustomSkin, codeScene,
    MASCOT_PARTS: { pal: M_PAL, face: M_FACE, eyes: M_EYES } };   // o site monta o mascote interativo com estas peças
})();
