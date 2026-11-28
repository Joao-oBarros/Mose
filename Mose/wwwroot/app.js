/* =========================================================
   Mose — comportamento do mixer (as configurações ficam na janela própria: settings.js)
   Textos, novidades e formatação vêm do shared.js (window.Mose).
   Fala com o C# por mensagens JSON:
     C# -> JS : settings | state | peaks | open | close | water
     JS -> C# : ready | resize | setVolume | setMute | setMicDevice | openSite | openSettings
                | lockKeyboard | waterAdd | hide | tick
   ========================================================= */
(() => {
  'use strict';

  const MASTER = '__master';
  const MIC = '__mic';
  const isFixed = (id) => id === MASTER || id === MIC;   // linhas fixas do painel de cima
  const $ = (id) => document.getElementById(id);
  const V = window.Mose;

  let lang = 'pt';
  const t = (key) => V.t(lang, key);

  // Linhas do sistema: o nome vem da tradução, não do C#
  const SYSTEM_NAMES = { __master: 'master', __mic: 'mic', __system: 'systemSounds' };
  const displayName = (id, name) => (SYSTEM_NAMES[id] ? t(SYSTEM_NAMES[id]) : name);
  const post = (msg) => window.chrome.webview.postMessage(msg);

  const card = $('card');
  const appsEl = $('apps');
  const masterEl = $('master');
  const micEl = $('mic');
  const outEl = $('out');
  const micRowEl = $('micRow');
  const micPickBtn = $('micPickBtn');
  const micCurrentEl = $('micCurrent');
  const micListEl = $('micList');
  const micListInner = micListEl.firstElementChild;
  const emptyEl = $('empty');
  const appCountEl = $('appCount');
  const root = document.documentElement;
  const prefersLight = window.matchMedia('(prefers-color-scheme: light)');

  // Ícones de traço, todos com o mesmo peso (classe .ico no style.css)
  const svg = (body) => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
  const SPEAKER = '<path d="M11 5 6.5 9H4a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2.5l4.5 4z"/>';
  const ICON_VOL = svg(SPEAKER + '<path d="M15.5 9a4.5 4.5 0 0 1 0 6M18.5 6.5a8.5 8.5 0 0 1 0 11"/>');
  const ICON_MUTE = svg(SPEAKER + '<path d="m16 9.5 5 5M21 9.5l-5 5"/>');

  // Ícones das linhas do sistema (não têm .exe de onde tirar o ícone)
  const SYSTEM_ICONS = {
    // Volume geral: fone de ouvido
    __master: svg('<path d="M3.5 17v-5a8.5 8.5 0 0 1 17 0v5"/>' +
      '<path d="M20.5 18a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3.5 18a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2h-3z"/>'),
    // Sons do sistema: sino
    __system: svg('<path d="M6 8.5a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15 6 8.5"/><path d="M10.2 20.5a2 2 0 0 0 3.6 0"/>'),
    // Microfone
    __mic: svg('<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M18.5 10.5a6.5 6.5 0 0 1-13 0M12 17v4"/>'),
  };

  // Onda do fim da linha dos apps: 7 barrinhas, cada uma num <path> para poder animar
  const WAVE =
    '<svg class="wave ico" viewBox="0 0 24 24" aria-hidden="true">' +
    ['M3 11v2', 'M6 8v8', 'M9 4v16', 'M12 7v10', 'M15 10v4', 'M18 8v8', 'M21 11v2']
      .map((d) => '<path d="' + d + '"/>').join('') + '</svg>';

  const rows = new Map();       // id -> { el, slider, ... }
  const iconCache = new Map();  // id -> data URI (o C# envia cada ícone uma única vez)

  /* ---------------- Linhas ---------------- */

  function createRow(id, name) {
    const el = document.createElement('div');
    el.className = 'row';
    el.dataset.id = id;
    el.innerHTML =
      '<div class="row-icon"></div>' +
      '<div class="row-main">' +
        '<div class="row-top"><span class="row-name"></span><span class="row-pct"></span></div>' +
        '<div class="slider">' +
          '<div class="slider-track"><div class="slider-fill"></div></div>' +
          '<div class="slider-thumb"></div>' +
          '<input class="slider-input" type="range" min="0" max="100" step="1">' +
        '</div>' +
        '<div class="meter"><div class="meter-fill"></div></div>' +
      '</div>' +
      // Volume geral e microfone: alto-falante (Figma). Apps: onda de 7 barrinhas que anda com o som (vira linha reta no mudo)
      (isFixed(id) ? '<button class="icon-btn mute"></button>'
        : '<button class="icon-btn mute wave-btn">' + WAVE + '</button>');

    const r = {
      id, el, name,
      iconEl: el.querySelector('.row-icon'),
      nameEl: el.querySelector('.row-name'),
      pct: el.querySelector('.row-pct'),
      sliderBox: el.querySelector('.slider'),        // desenho (trilho, preenchimento, bolinha)
      slider: el.querySelector('.slider-input'),     // input invisível que recebe o mouse
      meter: el.querySelector('.meter-fill'),
      mute: el.querySelector('.mute'),
      muted: false,
      dragging: false,
      peak: 0,
      iconSrc: undefined,                // diferente de null: o primeiro setIcon sempre desenha
    };

    r.nameEl.textContent = displayName(id, name);
    setIcon(r, iconCache.get(id));
    updateMuteUi(r);

    r.slider.addEventListener('pointerdown', () => {
      r.dragging = true;
      el.classList.add('dragging');                // bolinha cresce, número em destaque
    });
    r.slider.addEventListener('input', () => {
      const v = Number(r.slider.value);
      tick(r, v);
      setFill(r, v);
      post({ type: 'setVolume', id, value: v / 100 });
      if (r.muted && v > 0) {            // mexeu no slider -> tira o mute
        r.muted = false;
        updateMuteUi(r);
        post({ type: 'setMute', id, muted: false });
      }
    });
    r.mute.addEventListener('click', () => {
      r.muted = !r.muted;
      updateMuteUi(r);
      post({ type: 'setMute', id, muted: r.muted });
    });

    rows.set(id, r);
    return r;
  }

  function setIcon(r, src) {
    if (r.iconSrc === (src || null)) return;
    r.iconSrc = src || null;
    if (src) {
      r.iconEl.textContent = '';
      const img = document.createElement('img');
      img.src = src;
      img.alt = '';
      r.iconEl.appendChild(img);
    } else if (SYSTEM_ICONS[r.id]) {
      r.iconEl.innerHTML = SYSTEM_ICONS[r.id];
    } else {
      r.iconEl.textContent = (r.name[0] || '?').toUpperCase();
    }
  }

  // Som sutil: um "tic" a cada 5% (como os dentes de um botão giratório), no máximo um a cada 45 ms
  const TICK_STEP = 5;
  let lastTickAt = 0;
  function tick(r, v) {
    const step = Math.floor(v / TICK_STEP);
    const prev = Math.floor(Number(r.pct.textContent) / TICK_STEP);
    const now = performance.now();
    if (step !== prev && now - lastTickAt > 45) {
      lastTickAt = now;
      post({ type: 'tick' });
    }
  }

  // --fill vai de 0 a 100; o CSS anima a mudança (o slider desliza até o valor novo)
  function setFill(r, v) {
    r.sliderBox.style.setProperty('--fill', v);
    r.pct.textContent = String(v);
  }

  function updateMuteUi(r) {
    const mic = r.id === MIC;
    if (isFixed(r.id)) {                  // a onda (apps) só muda pelo CSS, com a classe .muted
      const html = r.muted ? ICON_MUTE : ICON_VOL;
      if (r.muteHtml !== html) { r.mute.innerHTML = html; r.muteHtml = html; }   // só troca se mudou
    }
    r.mute.title = t(mic ? (r.muted ? 'micUnmute' : 'micMute') : (r.muted ? 'unmute' : 'mute'));
    r.el.classList.toggle('muted', r.muted);
  }

  function updateRow(r, d, dim) {
    if (d.name && d.name !== r.name) { r.name = d.name; r.nameEl.textContent = displayName(r.id, d.name); }
    if (d.icon) { iconCache.set(r.id, d.icon); setIcon(r, d.icon); }
    r.muted = !!d.muted;
    updateMuteUi(r);
    if (!r.dragging) {                    // não mexe no slider enquanto o usuário arrasta
      const v = Math.round(d.volume * 100);
      r.slider.value = v;
      setFill(r, v);
    }
    r.el.classList.toggle('dim', !!dim);
  }

  /* ---------------- Mensagens do C# ---------------- */

  function applyState(s) {
    // Volume geral
    let master = rows.get(MASTER);
    if (!master) {
      master = createRow(MASTER, '');
      masterEl.appendChild(master.el);
    }
    updateRow(master, { volume: s.master.volume, muted: s.master.muted }, false);
    if (panelMode) updateQsVolume(s.master, s.output && s.output.device);   // Mose: volume da tela principal do painel

    // Microfone padrão do Windows (o slider é o ganho). Sem microfone, a linha some.
    let mic = rows.get(MIC);
    if (s.mic) {
      if (!mic) {
        mic = createRow(MIC, '');
        micRowEl.appendChild(mic.el);
      }
      updateRow(mic, { volume: s.mic.volume, muted: s.mic.muted }, false);
      updateMicPicker(s.mic);
    }
    micEl.hidden = !s.mic;

    // Saída de áudio (fone, soundbar...): só aparece com mais de uma conectada (com uma só, não há o que trocar)
    const out = s.output;
    // (na 1ª leitura a lista vem vazia: mantém como estava, para o mixer não mudar de altura ao abrir)
    const showOut = !!out && (out.devices.length ? out.devices.length > 1 : !outEl.hidden);
    if (showOut) outPicker.update(out);
    outEl.hidden = !showOut;

    // Apps
    const ids = s.apps.map((a) => a.id);
    for (const [id, r] of [...rows]) {
      if (!isFixed(id) && !ids.includes(id)) { r.el.remove(); rows.delete(id); }
    }
    for (const a of s.apps) {
      const r = rows.get(a.id) || createRow(a.id, a.name);
      updateRow(r, a, !a.active);
    }

    // Reordena só se a ordem mudou (mexer no DOM durante o arrasto cancelaria o slider)
    const current = [...appsEl.children].map((c) => c.dataset.id);
    if (ids.join('|') !== current.join('|')) {
      ids.forEach((id, i) => {
        const r = rows.get(id);
        r.el.style.setProperty('--i', i + 1);
        appsEl.appendChild(r.el);
      });
    }

    emptyEl.hidden = ids.length > 0;
    appCountEl.textContent = String(ids.length);
    reportHeight();
  }

  /* ---------------- Escolha do microfone ---------------- */

  const ICON_CHECK =
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" ' +
    'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // Lista para escolher o dispositivo padrão do Windows (microfone ou saída de áudio).
  // Mostra o atual e só (re)monta a lista quando os dispositivos conectados mudam.
  function makePicker(btn, currentEl, listEl, msgType) {
    const inner = listEl.firstElementChild;
    let sig = '';
    const setOpen = (open) => {
      listEl.classList.toggle('open', open);
      listEl.inert = !open;
      btn.setAttribute('aria-expanded', String(open));
    };
    btn.addEventListener('click', () => {
      const open = !listEl.classList.contains('open');
      closePickers();          // uma lista aberta por vez
      setOpen(open);
    });
    const update = (m) => {
      if (m.device) currentEl.textContent = m.device;   // vazio = ainda lendo (chega no próximo estado)
      const s = m.id + '|' + m.devices.map((d) => d.id + '=' + d.name).join('|');
      if (s === sig) return;
      sig = s;
      inner.textContent = '';
      for (const d of m.devices) {
        const b = document.createElement('button');
        b.className = 'mic-option';
        b.setAttribute('role', 'option');
        b.setAttribute('aria-selected', String(d.id === m.id));
        b.innerHTML = '<span></span>' + ICON_CHECK;
        b.firstChild.textContent = d.name;
        b.title = d.name;
        b.addEventListener('click', () => {
          // Resposta imediata na tela; o C# troca o padrão do Windows e manda o estado novo
          inner.querySelectorAll('.mic-option').forEach((o) => o.setAttribute('aria-selected', String(o === b)));
          currentEl.textContent = d.name;
          setOpen(false);
          post({ type: msgType, id: d.id });
        });
        inner.appendChild(b);
      }
    };
    return { update, setOpen };
  }
  const micPicker = makePicker(micPickBtn, micCurrentEl, micListEl, 'setMicDevice');
  const outPicker = makePicker($('outPickBtn'), $('outCurrent'), $('outList'), 'setOutputDevice');
  function closePickers() { micPicker.setOpen(false); outPicker.setOpen(false); }
  const updateMicPicker = (m) => micPicker.update(m);
  const setMicListOpen = () => closePickers();

  // Medidor do microfone: ignora o chiado de fundo (silêncio = barra parada) e,
  // como a voz tem nível baixo, usa a raiz para a barra crescer bem visível ao falar.
  const MIC_GATE = 0.01;   // aumente se a barra se mexer sem você falar
  const micLevel = (raw) => (raw > MIC_GATE ? Math.sqrt((raw - MIC_GATE) / (1 - MIC_GATE)) : 0);

  function applyPeaks(p) {
    const smooth = (r, raw) => {
      r.peak = raw > r.peak ? raw : r.peak * 0.85;   // sobe rápido, desce suave
      const lvl = Math.min(1, r.peak);
      r.meter.style.transform = 'scaleX(' + lvl + ')';
      // Onda do fim da linha: altura das barrinhas acompanha o som; parada e baixa sem som
      if (!isFixed(r.id)) {
        r.mute.style.setProperty('--lvl', lvl.toFixed(2));
        r.mute.classList.toggle('sounding', lvl > 0.02);
      }
    };
    const m = rows.get(MASTER);
    if (m) smooth(m, p.master);
    const mic = rows.get(MIC);
    if (mic) smooth(mic, micLevel(p.mic || 0));
    for (const [id, r] of rows) if (!isFixed(id)) smooth(r, p.apps[id] || 0);
  }

  function applySettings(s) {
    setLanguage(s.language || 'pt');
    if (typeof s.systemDark === 'boolean') systemDark = s.systemDark;   // tema do Windows (o C# lê)
    setTheme(s.theme);
    glassSupported = !!s.glass;
    setLite(!!s.lite);
    document.documentElement.classList.toggle('acrylic', !!s.acrylic);   // tema Vidro com o acrílico do Windows atrás
    document.documentElement.dataset.skin = s.skin || 'default';   // tema (Configurações → Temas)
    if (V.useSkin) V.useSkin(s.skin, s.customTheme, s.codeAllowed);               // carrega só o arquivo desse tema (ou monta o tema próprio)
    if (s.water) water = s.water;                   // lembrete de água: o contador de hoje
    showWater();
    setPanelMode(!!s.panel);                        // Mose: modo painel (ligado nas configurações)
    if (panelMode) buildTiles();                    // nomes dos atalhos no idioma escolhido
    setMicListOpen(false);                          // sempre abre com a lista de microfones fechada
    forceResize = true;                             // o C# espera um "resize" para mostrar a janela
  }

  function replay(cls) {
    card.classList.remove('enter', 'leave');
    void card.offsetWidth;                          // reinicia a animação
    card.classList.add(cls);
  }

  let sceneOff = 0;
  window.chrome.webview.addEventListener('message', (e) => {
    const m = e.data;
    switch (m.type) {
      case 'settings': applySettings(m); break;
      case 'skin':   // Mose: tema trocado nas configurações com o mixer carregado (sem mexer no tamanho da janela)
        document.documentElement.classList.toggle('acrylic', !!m.acrylic);
        document.documentElement.dataset.skin = m.skin || 'default';
        if (V.useSkin) V.useSkin(m.skin, m.customTheme, m.codeAllowed);
        contrastKey = ''; setTimeout(ensureOnContrast, 400);   // Mose: o tema novo pode trazer outro destaque
        break;
      case 'systemTheme': systemDark = m.dark; applyScheme(); break;   // trocou o tema do Windows
      case 'state':    applyState(m);    break;
      case 'peaks':    applyPeaks(m);    break;
      case 'open':     if (panelMode) showView('qs'); replay('enter'); clearTimeout(sceneOff); if (V.codeScene) V.codeScene.visible('mixer', true); break;
      case 'close':    replay('leave'); sceneOff = setTimeout(() => { if (V.codeScene) V.codeScene.visible('mixer', false); }, 400); break;   // Mose: para a animação com código quando o mixer some
      case 'water':    water = m.water; showWater(); break;   // contador mudou por fora ("Bebi um copo" no aviso)
      case 'qs':       applyQs(m); break;
      case 'wifi':     applyWifi(m); break;                  // Mose, subpainel de Wi-Fi
      case 'wifiResult': applyWifiResult(m); break;
      case 'bt':       applyBt(m); break;                    // Mose, subpainel de Bluetooth
      case 'btResult': applyBtResult(m); break;                    // Mose, modo painel: estado dos atalhos
      case 'media':    showMedia(m.media); break;            // Mose, modo painel
      case 'brightness': showBrightness(m.value); break;      // Mose, modo painel (null = tela sem brilho ajustável)
    }
  });

  /* ---------------- Mose: modo painel (no lugar das Configurações rápidas do Windows) ----------------
     Tela principal (#qsView): mídia, atalhos em páginas, brilho e volume, rodapé.
     Subpainéis: Som (o mixer de sempre, #soundView), Acessibilidade e Projetar (#subBody).
     Cada atalho diz o que sabe fazer (pesquisa em reports/Substituir Configurações rápidas do Windows.md):
       toggle = liga/desliga de verdade | open = mostra o estado e abre as Configurações | sub = abre um subpainel */

  const qsView = $('qsView');
  const qsMedia = $('qsMedia');
  const qsBright = $('qsBright');
  const qsFooter = $('qsFooter');
  const soundView = $('soundView');
  const subHead = $('subHead');
  const subBody = $('subBody');
  let panelMode = false;
  let view = 'sound';          // 'qs' | 'sound' | 'a11y' | 'project'
  let qs = null;               // último estado dos atalhos (QuickActions.Snapshot)

  const tileSvg = (body) => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
  const TI = {
    wifi: tileSvg('<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><path d="M12 19.5h.01" stroke-width="2.6"/>'),
    bt: tileSvg('<path d="m7 7 10 10-5 4.5V2.5l5 4.5L7 17"/>'),
    plane: tileSvg('<path d="M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0v5l-8 5v2l8-2.5v5l-2.5 2v1.5l4-1 4 1V20l-2.5-2v-5z"/>'),
    a11y: tileSvg('<circle cx="12" cy="4.5" r="1.5"/><path d="M4.5 8.5 12 10l7.5-1.5M12 10v4.5M12 14.5 9 21M12 14.5l3 6.5"/>'),
    saver: tileSvg('<rect x="2.5" y="7" width="17" height="10" rx="2.5"/><path d="M21.5 10.5v3M8 15c0-3 2-5 6-5-1 3-3 5-6 5z"/>'),
    captions: tileSvg('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M6.5 11h3M11.5 11h6M6.5 14.5h7M15.5 14.5h2"/>'),
    night: tileSvg('<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>'),
    hotspot: tileSvg('<circle cx="12" cy="12" r="1.8"/><path d="M8.2 15.8a5.4 5.4 0 0 1 0-7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M5.4 18.6a9.3 9.3 0 0 1 0-13.2M18.6 5.4a9.3 9.3 0 0 1 0 13.2"/>'),
    near: tileSvg('<path d="M4 12a8 8 0 0 1 8-8M20 12a8 8 0 0 1-8 8"/><path d="m9 15 6-6M10 9h5v5"/>'),
    cast: tileSvg('<path d="M2.5 16.5a4 4 0 0 1 4 4M2.5 12.5a8 8 0 0 1 8 8M2.5 8V6a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5"/><path d="M2.5 20.5h.01" stroke-width="2.6"/>'),
    project: tileSvg('<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'),
    chevron: tileSvg('<path d="m9 6 6 6-6 6"/>'),
  };

  // id, ícone, nome, tipo, e (para os "open") a página das Configurações
  const QS_TILES = [
    { id: 'wifi', icon: 'wifi', key: 'qsWifi', kind: 'toggle', more: 'ms-settings:network-wifi' },
    { id: 'bt', icon: 'bt', key: 'qsBt', kind: 'toggle', more: 'ms-settings:bluetooth' },
    { id: 'plane', icon: 'plane', key: 'qsPlane', kind: 'toggle', uri: 'ms-settings:network-airplanemode' },
    { id: 'a11y', icon: 'a11y', key: 'qsA11y', kind: 'sub' },
    { id: 'saver', icon: 'saver', key: 'qsSaver', kind: 'open', uri: 'ms-settings:batterysaver' },
    { id: 'captions', icon: 'captions', key: 'qsCaptions', kind: 'toggle' },
    { id: 'night', icon: 'night', key: 'qsNight', kind: 'open', uri: 'ms-settings:nightlight' },
    { id: 'hotspot', icon: 'hotspot', key: 'qsHotspot', kind: 'toggle', uri: 'ms-settings:network-mobilehotspot', more: 'ms-settings:network-mobilehotspot' },
    { id: 'near', icon: 'near', key: 'qsNear', kind: 'toggle', more: 'sub' },
    { id: 'cast', icon: 'cast', key: 'qsCast', kind: 'cast' },
    { id: 'project', icon: 'project', key: 'qsProject', kind: 'sub' },
  ];
  const PER_PAGE = 6;
  let qsPage = 0;
  const tiles = new Map();     // id -> { el, btn, sub }

  function buildTiles() {
    const grid = $('qsTiles');
    grid.textContent = '';
    tiles.clear();
    for (const d of QS_TILES) {
      const el = document.createElement('div');
      el.className = 'qs-tile ' + d.kind + (d.more ? ' split' : '');
      el.dataset.id = d.id;
      el.innerHTML =
        '<div class="qs-tile-btns">' +
          '<button class="qs-tile-main">' + TI[d.icon] + '</button>' +
          (d.more ? '<button class="qs-tile-more" title="' + t('qsMore') + '">' + TI.chevron + '</button>' : '') +
        '</div>' +
        '<span class="qs-tile-name">' + t(d.key) + '</span>' +
        '<span class="qs-tile-sub"></span>';
      const main = el.querySelector('.qs-tile-main');
      main.addEventListener('click', () => tileClick(d));
      const more = el.querySelector('.qs-tile-more');
      // Wi-Fi: a seta abre a lista de redes do próprio Mose; os outros ainda abrem as Configurações
      if (more) more.addEventListener('click', () => (d.id === 'wifi' || d.id === 'bt' || d.id === 'near' ? showView(d.id) : post({ type: 'qsOpen', uri: d.more })));
      grid.appendChild(el);
      tiles.set(d.id, { el, sub: el.querySelector('.qs-tile-sub') });
    }
    const pages = Math.ceil(QS_TILES.length / PER_PAGE);
    const pager = $('qsPager');
    pager.textContent = '';
    for (let i = 0; i < pages; i++) {
      const dot = document.createElement('button');
      dot.className = 'qs-dot';
      dot.title = t('qsPage') + ' ' + (i + 1);
      dot.addEventListener('click', () => setPage(i));
      pager.appendChild(dot);
    }
    pager.hidden = pages < 2;
    setPage(Math.min(qsPage, pages - 1));
    renderQs();
  }

  function setPage(i) {
    qsPage = i;
    [...$('qsTiles').children].forEach((el, k) => { el.hidden = Math.floor(k / PER_PAGE) !== i; });
    [...$('qsPager').children].forEach((d, k) => d.classList.toggle('on', k === i));
  }
  // Roda do mouse sobre os atalhos troca de página, como no original
  $('qsTiles').parentElement.addEventListener('wheel', (e) => {
    const pages = Math.ceil(QS_TILES.length / PER_PAGE);
    const next = Math.max(0, Math.min(pages - 1, qsPage + (e.deltaY > 0 ? 1 : -1)));
    if (next !== qsPage) { e.preventDefault(); setPage(next); }
  }, { passive: false });

  function tileClick(d) {
    // Modo avião e hotspot: se o Windows não respondeu (null), o atalho vira "abrir as Configurações"
    if (d.kind === 'toggle' && d.uri && qs && qs[d.id] == null) { post({ type: 'qsOpen', uri: d.uri }); return; }
    if (d.kind === 'toggle') {
      const on = !tileOn(d.id);
      setTile(d.id, on, null);                     // responde na hora; o estado real chega em seguida
      post({ type: 'qsToggle', id: d.id, on });
    } else if (d.kind === 'open') post({ type: 'qsOpen', uri: d.uri });
    else if (d.kind === 'cast') post({ type: 'qsCast' });
    else if (d.kind === 'sub') showView(d.id === 'a11y' ? 'a11y' : 'project');
  }

  function tileOn(id) {
    if (!qs) return false;
    switch (id) {
      case 'wifi': return !!(qs.wifi && qs.wifi.on);
      case 'bt': return !!(qs.bt && qs.bt.on);
      case 'saver': return qs.saver === 'on';
      case 'captions': return !!qs.captions;
      case 'plane': return qs.plane === true;
      case 'hotspot': return !!(qs.hotspot && qs.hotspot.on);
      case 'near': return qs.nearShare > 0;
      default: return false;
    }
  }

  function setTile(id, on, sub) {
    const tl = tiles.get(id);
    if (!tl) return;
    tl.el.classList.toggle('on', !!on);
    if (sub !== null) tl.sub.textContent = sub || '';
  }

  function renderQs() {
    if (!qs) return;
    setTile('wifi', tileOn('wifi'), !qs.wifi ? t('qsUnavailable') : qs.wifi.on ? (qs.wifi.net || t('qsOn')) : t('qsOff'));
    setTile('bt', tileOn('bt'), !qs.bt ? t('qsUnavailable') : qs.bt.on ? t('qsOn') : t('qsOff'));
    setTile('saver', tileOn('saver'), qs.saver === 'disabled' ? t('qsCharging') : '');
    setTile('captions', tileOn('captions'), '');
    setTile('plane', tileOn('plane'), '');
    const hs = qs.hotspot;
    setTile('hotspot', tileOn('hotspot'), !hs ? t('qsHotspotNoNet') : hs.busy ? t('qsWait') : hs.on ? (hs.clients ? hs.clients + ' ' + t(hs.clients === 1 ? 'qsClient' : 'qsClients') : hs.name) : '');
    setTile('near', tileOn('near'), qs.nearShare === 1 ? t('qsNearMine') : qs.nearShare === 2 ? t('qsNearAll') : '');
    for (const id of ['wifi', 'bt']) { const tl = tiles.get(id); if (tl) tl.el.classList.toggle('disabled', !qs[id]); }

    // Rodapé: bateria
    const bat = $('qsBattery');
    bat.hidden = !qs.battery;
    if (qs.battery) {
      $('qsBatText').textContent = qs.battery.pct + '%' + (qs.battery.charging ? ' ⚡' : '');
      $('qsBatFill').setAttribute('width', String(Math.max(1, Math.round(13 * qs.battery.pct / 100))));
    }
    if (view === 'a11y' || view === 'project' || view === 'near') renderSub();
    if (view === 'wifi') syncWifiSwitch();
    if (view === 'bt') syncBtSwitch();
  }

  /* ---- Subpainéis ---- */

  // Acessibilidade: as seis chaves do original (as que o Windows não deixa mudar por fora abrem as Configurações)
  const A11Y = [
    { id: 'magnifier', key: 'qsMagnifier', kind: 'toggle' },
    { id: 'colorFilter', key: 'qsColorFilter', kind: 'open', uri: 'ms-settings:easeofaccess-colorfilter' },
    { id: 'narrator', key: 'qsNarrator', kind: 'toggle' },
    { id: 'mono', key: 'qsMono', kind: 'open', uri: 'ms-settings:easeofaccess-audio' },
    { id: 'captions', key: 'qsCaptions', kind: 'toggle' },
    { id: 'sticky', key: 'qsSticky', kind: 'toggle' },
  ];
  const PROJECT = [
    { id: 'pc', key: 'qsProjPc' }, { id: 'clone', key: 'qsProjClone' },
    { id: 'extend', key: 'qsProjExtend' }, { id: 'external', key: 'qsProjExternal' },
  ];

  function renderSub() {
    subBody.textContent = '';
    if (view === 'a11y') {
      for (const d of A11Y) {
        const on = !!(qs && qs[d.id]);
        const row = document.createElement('button');
        row.className = 'sub-row' + (on ? ' on' : '');
        row.innerHTML = '<span class="sub-name">' + t(d.key) + '</span>' +
          (d.kind === 'toggle' ? '<span class="sub-switch"><i></i></span>'
            : '<span class="sub-open">' + (on ? t('qsOn') : t('qsOff')) + ' ' + TI.chevron + '</span>');
        row.addEventListener('click', () => {
          if (d.kind === 'toggle') { post({ type: 'qsToggle', id: d.id, on: !on }); if (qs) { qs[d.id] = !on; renderSub(); } }
          else post({ type: 'qsOpen', uri: d.uri });
        });
        subBody.appendChild(row);
      }
      subBody.appendChild(moreLink('qsA11yMore', 'ms-settings:easeofaccess'));
    } else if (view === 'project') {
      for (const d of PROJECT) {
        const row = document.createElement('button');
        row.className = 'sub-row option' + (qs && qs.project === d.id ? ' on' : '');
        row.innerHTML = '<span class="sub-name">' + t(d.key) + '</span><span class="sub-check"></span>';
        row.addEventListener('click', () => { post({ type: 'qsProject', mode: d.id }); if (qs) { qs.project = d.id; renderSub(); } });
        subBody.appendChild(row);
      }
      subBody.appendChild(moreLink('qsProjMore', 'ms-settings:display'));
    } else if (view === 'near') {
      // Compartilhar por perto: as três opções do Windows (NearShare.cs aplica na hora)
      for (const [mode, key] of [[0, 'qsOff'], [1, 'qsNearMine'], [2, 'qsNearAll']]) {
        const row = document.createElement('button');
        row.className = 'sub-row option' + (qs && qs.nearShare === mode ? ' on' : '');
        row.innerHTML = '<span class="sub-name">' + t(key) + '</span><span class="sub-check"></span>';
        row.addEventListener('click', () => { post({ type: 'qsNear', mode }); if (qs) { qs.nearShare = mode; renderSub(); renderQs(); } });
        subBody.appendChild(row);
      }
      subBody.appendChild(moreLink('qsNearMore', 'ms-settings:crossdevice'));
    }
  }

  function moreLink(key, uri) {
    const b = document.createElement('button');
    b.className = 'qs-link qs-more';
    b.innerHTML = '<span>' + t(key) + '</span>';
    b.addEventListener('click', () => post({ type: 'qsOpen', uri }));
    return b;
  }

  function showView(v) {
    if (!panelMode) v = 'sound';
    view = v;
    const sub = panelMode && v !== 'qs';
    qsView.hidden = v !== 'qs';
    soundView.hidden = v !== 'sound';
    subHead.hidden = !sub;
    subBody.hidden = !(v === 'a11y' || v === 'project' || v === 'wifi' || v === 'bt' || v === 'near');
    $('subToggle').hidden = v !== 'wifi' && v !== 'bt';
    clearInterval(btTimer);
    qsFooter.hidden = !panelMode || v !== 'qs';
    $('qsSoundSettings').hidden = !panelMode;
    $('subTitle').textContent = v === 'sound' ? t('qsSound') : v === 'a11y' ? t('qsA11y') : v === 'project' ? t('qsProject') : v === 'wifi' ? t('qsWifi') : v === 'bt' ? t('qsBt') : v === 'near' ? t('qsNear') : '';
    card.dataset.view = v;
    if (v === 'wifi') { wifiOpen(); }
    else if (v === 'bt') { btOpen(); }
    else if (sub && v !== 'sound') renderSub();
    ensureOnContrast();
    replayView();
  }
  function replayView() {
    card.classList.remove('view-in');
    void card.offsetWidth;
    card.classList.add('view-in');
  }
  $('subBack').addEventListener('click', () => showView('qs'));
  $('qsVolMore').addEventListener('click', () => showView('sound'));

  function setPanelMode(on) {
    const changed = on !== panelMode;
    panelMode = on;
    card.classList.toggle('panel-mode', on);
    if (!on) { qsMedia.hidden = true; qsBright.hidden = true; }
    if (changed && on) buildTiles();
    showView(on ? 'qs' : 'sound');
  }

  function applyQs(m) { qs = m; renderQs(); ensureOnContrast(); }

  /* ---- Subpainel de Wi-Fi (WifiPanel.cs): lista de redes, conectar com senha, desconectar ---- */

  let wifi = { state: 'scanning', networks: [] };
  let wifiOpenSsid = null;       // rede com as opções abertas
  let wifiAsk = null;            // rede pedindo senha
  let wifiBusy = null;           // rede conectando agora
  let wifiMsg = null;            // { ssid, key } aviso embaixo da rede (senha errada, falhou)
  const BARS = (n) => tileSvg(
    [['M2.5 9a14 14 0 0 1 19 0', 4], ['M5.5 12.5a9.5 9.5 0 0 1 13 0', 3], ['M8.5 16a5 5 0 0 1 7 0', 2]]
      .map(([d, min]) => '<path d="' + d + '"' + (n >= min ? '' : ' opacity=".25"') + '/>').join('') +
    '<path d="M12 19.5h.01" stroke-width="2.6"/>');
  const LOCK = tileSvg('<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>');

  function wifiOpen() {
    wifiOpenSsid = null; wifiAsk = null; wifiMsg = null;
    syncWifiSwitch();
    if (qs && qs.wifi && !qs.wifi.on) { wifi = { state: 'off', networks: [] }; renderWifi(); return; }
    wifi = { state: 'scanning', networks: wifi.networks || [] };
    renderWifi();
    post({ type: 'wifiScan' });
  }

  function syncWifiSwitch() {
    const sw = $('subToggle');
    const on = !!(qs && qs.wifi && qs.wifi.on);
    sw.classList.toggle('on', on);
    sw.setAttribute('aria-checked', String(on));
    sw.disabled = !(qs && qs.wifi);
    if (view === 'wifi' && !on && wifi.state !== 'off') { wifi = { state: 'off', networks: [] }; renderWifi(); }
    if (view === 'wifi' && on && wifi.state === 'off') wifiOpen();
  }
  $('subToggle').addEventListener('click', () => {
    if (view === 'bt') { btToggle(); return; }
    if (view !== 'wifi' || !qs || !qs.wifi) return;
    const on = !qs.wifi.on;
    qs.wifi.on = on;
    post({ type: 'qsToggle', id: 'wifi', on });
    syncWifiSwitch();
    renderQs();
    if (on) setTimeout(wifiOpen, 2500);         // o adaptador leva uns segundos para voltar
  });

  function renderWifi() {
    if (view !== 'wifi') return;
    subBody.textContent = '';
    const note = (key, btnKey, onClick) => {
      const p = document.createElement('div');
      p.className = 'sub-note';
      p.innerHTML = '<span>' + t(key) + '</span>';
      if (btnKey) {
        const b = document.createElement('button');
        b.className = 'qs-link'; b.textContent = t(btnKey);
        b.addEventListener('click', onClick);
        p.appendChild(b);
      }
      subBody.appendChild(p);
    };
    if (wifi.state === 'off') note('wifiOff');
    else if (wifi.state === 'denied') {
      note('wifiDenied', 'wifiAllow', () => post({ type: 'qsOpen', uri: 'ms-settings:privacy-location' }));
      note('wifiDeniedAgain', 'wifiRetry', wifiOpen);
    } else if (wifi.state === 'blocked') {
      note('wifiBlocked', 'wifiRetry', wifiOpen);
    } else if (wifi.state === 'noadapter' || wifi.state === 'error') note(wifi.state === 'noadapter' ? 'wifiNoAdapter' : 'wifiError', 'wifiRetry', wifiOpen);
    if (wifi.state === 'scanning' && !wifi.networks.length) note('wifiScanning');

    if (wifi.state === 'ok' || wifi.state === 'scanning') {
      for (const n of wifi.networks) subBody.appendChild(wifiRow(n));
      if (wifi.state === 'ok' && !wifi.networks.length) note('wifiNone');
    }
    const foot = document.createElement('div');
    foot.className = 'sub-foot';
    const again = document.createElement('button');
    again.className = 'qs-link'; again.textContent = wifi.state === 'scanning' ? t('wifiScanning') : t('wifiRefresh');
    again.disabled = wifi.state === 'scanning' || wifi.state === 'off';
    again.addEventListener('click', wifiOpen);
    foot.appendChild(again);
    foot.appendChild(moreLink('wifiMore', 'ms-settings:network-wifi'));
    subBody.appendChild(foot);
  }

  function wifiRow(n) {
    const box = document.createElement('div');
    box.className = 'wifi-net' + (n.connected ? ' connected' : '') + (wifiOpenSsid === n.ssid ? ' open' : '');
    const head = document.createElement('button');
    head.className = 'sub-row wifi-head';
    const status = wifiBusy === n.ssid ? t('wifiConnecting') : n.connected ? t('wifiConnected') : n.secure ? t('wifiSecured') : t('wifiOpenNet');
    head.innerHTML = '<span class="wifi-ico">' + BARS(n.bars) + (n.secure ? '<i class="wifi-lock">' + LOCK + '</i>' : '') + '</span>' +
      '<span class="wifi-text"><span class="sub-name"></span><span class="wifi-status">' + status + '</span></span>';
    head.querySelector('.sub-name').textContent = n.ssid;   // nome da rede vem de fora: só como texto
    head.addEventListener('click', () => {
      wifiOpenSsid = wifiOpenSsid === n.ssid ? null : n.ssid;
      if (wifiAsk !== wifiOpenSsid) wifiAsk = null;
      wifiMsg = null;
      renderWifi();
    });
    box.appendChild(head);
    if (wifiOpenSsid !== n.ssid) return box;

    const panel = document.createElement('div');
    panel.className = 'wifi-actions';
    if (n.connected) {
      panel.appendChild(button('wifiDisconnect', 'qs-btn', () => { wifiBusy = null; post({ type: 'wifiDisconnect' }); wifi.state = 'scanning'; renderWifi(); }));
    } else if (wifiAsk === n.ssid) {
      const pw = document.createElement('input');
      pw.type = 'password'; pw.className = 'wifi-pw'; pw.placeholder = t('wifiPassword'); pw.autocomplete = 'off';
      const auto = document.createElement('label');
      auto.className = 'wifi-auto';
      auto.innerHTML = '<input type="checkbox" checked> <span>' + t('wifiAuto') + '</span>';
      const go = button('wifiConnect', 'qs-btn primary', () => {
        if (!pw.value) { pw.focus(); return; }
        wifiBusy = n.ssid; wifiMsg = null;
        post({ type: 'wifiConnect', ssid: n.ssid, password: pw.value, auto: auto.querySelector('input').checked });
        pw.value = '';
        renderWifi();
      });
      pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); if (e.key === 'Escape') { wifiAsk = null; renderWifi(); } });
      panel.append(pw, auto, go);
      setTimeout(() => pw.focus(), 30);
    } else {
      const auto = document.createElement('label');
      auto.className = 'wifi-auto';
      auto.innerHTML = '<input type="checkbox" checked> <span>' + t('wifiAuto') + '</span>';
      panel.append(auto, button('wifiConnect', 'qs-btn primary', () => {
        wifiBusy = n.ssid; wifiMsg = null;
        post({ type: 'wifiConnect', ssid: n.ssid, auto: auto.querySelector('input').checked });
        renderWifi();
      }));
    }
    if (wifiMsg && wifiMsg.ssid === n.ssid) {
      const m = document.createElement('p');
      m.className = 'wifi-msg'; m.textContent = t(wifiMsg.key);
      panel.appendChild(m);
    }
    box.appendChild(panel);
    return box;
  }

  /* ---- Subpainel de Bluetooth (BluetoothPanel.cs): aparelhos pareados, bateria, conectar fones ---- */

  let bt = null;                 // lista (null = carregando)
  let btBusy = {};               // id -> 'connect' | 'disconnect' enquanto o driver trabalha
  let btFail = null;             // id que não conectou
  let btTimer = 0;
  const BT_ICONS = {
    audio: tileSvg('<path d="M3.5 17v-5a8.5 8.5 0 0 1 17 0v5"/><path d="M20.5 18a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3.5 18a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2h-3z"/>'),
    input: tileSvg('<rect x="6.5" y="3" width="11" height="18" rx="5.5"/><path d="M12 7v3"/>'),
    phone: tileSvg('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
    computer: tileSvg('<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M2 19.5h20"/>'),
    other: TI.bt,
  };

  function btOpen() {
    btFail = null;
    btShownOn = !!(qs && qs.bt && qs.bt.on);   // a lista é pedida logo abaixo (uma vez só)
    syncBtSwitch();
    renderBt();
    if (qs && qs.bt && qs.bt.on) post({ type: 'btList' });
    clearInterval(btTimer);
    btTimer = setInterval(() => { if (view === 'bt' && qs && qs.bt && qs.bt.on) post({ type: 'btList' }); }, 5000);
  }

  function syncBtSwitch() {
    const sw = $('subToggle');
    const on = !!(qs && qs.bt && qs.bt.on);
    sw.classList.toggle('on', on);
    sw.setAttribute('aria-checked', String(on));
    sw.disabled = !(qs && qs.bt);
    if (view === 'bt') renderBtIfOffChanged(on);
  }
  let btShownOn = null;
  function renderBtIfOffChanged(on) {
    if (btShownOn === on) return;
    btShownOn = on;
    renderBt();
    if (on) post({ type: 'btList' });
  }
  function btToggle() {
    if (!qs || !qs.bt) return;
    const on = !qs.bt.on;
    qs.bt.on = on;
    post({ type: 'qsToggle', id: 'bt', on });
    syncBtSwitch();
    renderQs();
  }

  function renderBt() {
    if (view !== 'bt') return;
    subBody.textContent = '';
    const on = !!(qs && qs.bt && qs.bt.on);
    btShownOn = on;
    const note = (key) => { const p = document.createElement('div'); p.className = 'sub-note'; p.textContent = t(key); subBody.appendChild(p); };
    if (!on) note('btOff');
    else if (!bt) note('btLoading');
    else if (!bt.length) note('btNone');
    else for (const d of bt) subBody.appendChild(btRow(d));
    const foot = document.createElement('div');
    foot.className = 'sub-foot';
    const add = document.createElement('button');
    add.className = 'qs-link'; add.textContent = t('btAdd');
    add.addEventListener('click', () => post({ type: 'btAdd' }));
    foot.append(add, moreLink('btMore', 'ms-settings:bluetooth'));
    subBody.appendChild(foot);
  }

  function btRow(d) {
    const row = document.createElement('button');
    row.className = 'sub-row bt-dev' + (d.connected ? ' connected' : '') + (d.canConnect ? '' : ' static');
    const busy = btBusy[d.id];
    let status = busy === 'connect' ? t('btConnecting') : busy === 'disconnect' ? t('btDisconnecting')
      : d.connected ? t('wifiConnected') : t('btPaired');
    if (d.connected && d.battery != null) status += ' · ' + d.battery + '%';
    if (btFail === d.id && !busy) status = t('btFailed');
    row.innerHTML = '<span class="wifi-ico">' + (BT_ICONS[d.kind] || BT_ICONS.other) + '</span>' +
      '<span class="wifi-text"><span class="sub-name"></span><span class="wifi-status">' + status + '</span></span>' +
      (d.canConnect ? '<span class="bt-action">' + (d.connected ? t('wifiDisconnect') : t('wifiConnect')) + '</span>' : '');
    row.querySelector('.sub-name').textContent = d.name;   // nome vem do aparelho: só como texto
    if (d.canConnect) row.addEventListener('click', () => {
      if (btBusy[d.id]) return;
      btFail = null;
      btBusy[d.id] = d.connected ? 'disconnect' : 'connect';
      post({ type: 'btConnect', id: d.id, connect: !d.connected });
      renderBt();
    });
    return row;
  }

  function applyBt(m) {
    bt = m.devices || [];
    for (const d of bt) {
      const b = btBusy[d.id];
      if ((b === 'connect' && d.connected) || (b === 'disconnect' && !d.connected)) delete btBusy[d.id];
    }
    renderBt();
  }
  function applyBtResult(m) {
    if (!m.ok) { delete btBusy[m.id]; btFail = m.id; renderBt(); return; }
    // o pedido foi aceito: o estado real chega pelas próximas listas; se nada mudar em 8 s, libera o botão
    setTimeout(() => { if (btBusy[m.id]) { delete btBusy[m.id]; renderBt(); } }, 8000);
  }

  function button(key, cls, onClick) {
    const b = document.createElement('button');
    b.className = cls; b.textContent = t(key);
    b.addEventListener('click', onClick);
    return b;
  }

  function applyWifi(m) {
    wifi = { state: m.state, networks: m.networks || [] };
    if (wifiBusy && wifi.networks.some((n) => n.ssid === wifiBusy && n.connected)) wifiBusy = null;
    renderWifi();
  }
  function applyWifiResult(m) {
    if (wifiBusy === m.ssid) wifiBusy = null;
    if (m.status === 'connected') { wifiOpenSsid = null; wifiAsk = null; }
    else if (m.status === 'needPassword') { wifiAsk = m.ssid; wifiOpenSsid = m.ssid; }
    else { wifiAsk = m.status === 'badPassword' ? m.ssid : wifiAsk; wifiMsg = { ssid: m.ssid, key: m.status === 'badPassword' ? 'wifiBadPassword' : 'wifiFailed' }; }
    renderWifi();
  }

  /* REGRA DE TEMAS (vale para todos, inclusive os que ainda vão ser criados): tudo que fica "ligado"
     (atalho aceso, chave, opção marcada) usa --qs-on de fundo e --qs-on-fg de texto/ícone, e os dois
     são calculados aqui com contraste garantido (pelo menos 4,5:1). O tema pode sugerir as cores por
     --accent / --on-accent; se a sugestão não for legível, o Mose troca o texto por preto ou branco.
     Se o destaque do tema quase some no fundo do cartão, o "ligado" usa a cor do texto do tema. */
  const probe = document.createElement('i');
  probe.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden;pointer-events:none';
  function cssColor(value) {
    probe.style.color = '';
    probe.style.color = value;
    if (!probe.isConnected) card.appendChild(probe);
    return parseRgb(getComputedStyle(probe).color);
  }
  function parseRgb(str) {
    const n = (str.match(/[\d.]+/g) || []).map(Number);
    if (str.startsWith('color(srgb')) return { r: n[0] * 255, g: n[1] * 255, b: n[2] * 255, a: n.length > 3 ? n[3] : 1 };
    if (n.length < 3) return null;
    return { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 };
  }
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  let contrastKey = '';
  function ensureOnContrast() {
    const cs = getComputedStyle(card);
    const accentRaw = cs.getPropertyValue('--accent').trim();
    const onRaw = cs.getPropertyValue('--on-accent').trim();
    const inkRaw = cs.getPropertyValue('--ink').trim() || cs.getPropertyValue('--text').trim();
    const bgRaw = cs.backgroundColor;
    const key = [accentRaw, onRaw, inkRaw, bgRaw, root.dataset.skin, root.dataset.scheme].join('|');
    if (key === contrastKey) return;            // nada mudou desde a última conta
    contrastKey = key;
    // fundo do cartão: a cor sólida ou, nos temas com degradê, a primeira cor do degradê
    let cardBg = parseRgb(bgRaw);
    if (!cardBg || cardBg.a < 0.5) {
      const m = (cs.backgroundImage || '').match(/rgba?\([^)]*\)|color\(srgb[^)]*\)/);
      cardBg = m ? parseRgb(m[0]) : null;
    }
    let on = accentRaw ? cssColor(accentRaw) : null;
    const ink = inkRaw ? cssColor(inkRaw) : null;
    // destaque inválido, transparente ou sumindo no fundo do cartão: usa a cor do texto do tema
    if (!on || on.a < 0.6 || (cardBg && cardBg.a > 0.5 && ratio(on, cardBg) < 1.6)) on = ink || { r: 255, g: 255, b: 255, a: 1 };
    const BLACK = { r: 17, g: 17, b: 17, a: 1 }, WHITE = { r: 255, g: 255, b: 255, a: 1 };
    let fg = onRaw ? cssColor(onRaw) : null;
    if (!fg || fg.a < 0.9 || ratio(fg, on) < 4.5) fg = ratio(BLACK, on) >= ratio(WHITE, on) ? BLACK : WHITE;
    card.style.setProperty('--qs-on', hex(on));
    card.style.setProperty('--qs-on-fg', hex(fg));
  }

  function showMedia(info) {
    if (V.coverBg) V.coverBg(info && info.cover);   // tema "Capa da música"
    qsMedia.hidden = !panelMode || !info;
    if (!info) return;
    $('qsTitle').textContent = info.title || '';
    $('qsArtist').textContent = info.artist || '';
    $('qsApp').textContent = info.app || '';
    const cover = $('qsCover');
    if (info.cover) { cover.src = info.cover; cover.hidden = false; } else { cover.removeAttribute('src'); cover.hidden = true; }
    qsMedia.classList.toggle('playing', !!info.playing);
    $('qsPrev').disabled = !info.canPrev;
    $('qsNext').disabled = !info.canNext;
  }

  // Brilho e volume da tela principal: mesma linha dos volumes (ícone | slider | %)
  function sliderRow(rowEl) {
    return {
      el: rowEl,
      sliderBox: rowEl.querySelector('.slider'),
      slider: rowEl.querySelector('.slider-input'),
      pct: rowEl.querySelector('.row-pct'),
      dragging: false,
      sentAt: 0,
    };
  }
  const bright = sliderRow(qsBright);
  const qsVol = sliderRow($('qsVol'));
  for (const r of [bright, qsVol]) {
    r.slider.addEventListener('pointerdown', () => { r.dragging = true; r.el.classList.add('dragging'); });
    window.addEventListener('pointerup', () => { if (r.dragging) { r.dragging = false; r.el.classList.remove('dragging'); } });
  }
  function showBrightness(v) {
    qsBright.hidden = !panelMode || v === null || v === undefined;
    if (qsBright.hidden || bright.dragging || performance.now() - bright.sentAt < 1500) return;   // não briga com o dedo
    bright.slider.value = v;
    setFill(bright, v);
  }
  bright.slider.addEventListener('input', () => {
    const v = Number(bright.slider.value);
    setFill(bright, v);
    bright.sentAt = performance.now();
    post({ type: 'setBrightness', value: v });
  });
  let qsMuted = false;
  function updateQsVolume(master, deviceName) {
    $('qsVolName').textContent = deviceName || t('master');
    qsMuted = !!master.muted;
    $('qsVol').classList.toggle('muted', qsMuted);
    $('qsVolMute').innerHTML = qsMuted ? ICON_MUTE : ICON_VOL;
    if (qsVol.dragging || performance.now() - qsVol.sentAt < 800) return;
    const v = Math.round(master.volume * 100);
    qsVol.slider.value = v;
    setFill(qsVol, v);
  }
  qsVol.slider.addEventListener('input', () => {
    const v = Number(qsVol.slider.value);
    setFill(qsVol, v);
    qsVol.sentAt = performance.now();
    post({ type: 'setVolume', id: MASTER, value: v / 100 });
    if (qsMuted && v > 0) { qsMuted = false; post({ type: 'setMute', id: MASTER, muted: false }); }
  });
  $('qsVolMute').addEventListener('click', () => {
    qsMuted = !qsMuted;
    $('qsVol').classList.toggle('muted', qsMuted);
    $('qsVolMute').innerHTML = qsMuted ? ICON_MUTE : ICON_VOL;
    post({ type: 'setMute', id: MASTER, muted: qsMuted });
  });

  $('qsPlay').addEventListener('click', () => post({ type: 'mediaPlayPause' }));
  $('qsPrev').addEventListener('click', () => post({ type: 'mediaPrev' }));
  $('qsNext').addEventListener('click', () => post({ type: 'mediaNext' }));
  $('qsMediaInfo').addEventListener('click', () => post({ type: 'mediaSource' }));
  $('qsSoundSettings').addEventListener('click', () => post({ type: 'openSoundSettings' }));
  $('qsNative').addEventListener('click', () => post({ type: 'openNativePanel' }));
  $('qsAllSettings').addEventListener('click', () => post({ type: 'qsOpen', uri: 'ms-settings:' }));
  $('qsBattery').addEventListener('click', () => post({ type: 'qsOpen', uri: 'ms-settings:batterysaver' }));

  /* ---------------- Tema e idioma (escolhidos na janela de configurações) ---------------- */

  function setTheme(mode) {
    root.dataset.theme = mode;
    applyScheme();
  }

  // Troca todos os textos do mixer para o idioma escolhido
  function setLanguage(value) {
    lang = V.I18N[value] ? value : 'pt';
    root.lang = V.langTag(lang);
    V.applyI18n(lang);
    rows.forEach((r) => {
      if (SYSTEM_NAMES[r.id]) r.nameEl.textContent = displayName(r.id, r.name);
      updateMuteUi(r);
    });
    showWater();
  }

  // Tema efetivo (claro/escuro). "Sistema" segue o tema do Windows que o C# informa (systemDark);
  // sem C# (a demo do site), usa o prefers-color-scheme do navegador.
  let systemDark = null;
  function applyScheme() {
    const mode = root.dataset.theme;
    const sysLight = systemDark === null ? prefersLight.matches : !systemDark;
    const light = mode === 'light' || (mode === 'system' && sysLight);
    root.dataset.scheme = light ? 'light' : 'dark';
  }
  prefersLight.addEventListener('change', applyScheme);

  // Vidro só quando o Windows suporta e o modo leve está desligado
  let glassSupported = false;
  function setLite(on) {
    root.classList.toggle('lite', on);
    root.classList.toggle('glass', glassSupported && !on);
  }

  // Mascote em pixel art (o mesmo da ilha) ao lado do "Mose" no cabeçalho; animações no mascot.css
  { const el = $('brandMascot'); if (el && V.MASCOT_PX) el.innerHTML = V.MASCOT_PX; }

  /* ---------------- Água bebida hoje ---------------- */
  // Quem lembra e guarda o contador é o C# (Water.cs). As opções ficam na janela de configurações.
  const waterEl = $('water');
  let water = { enabled: false, goalMl: 2000, intervalMin: 60, cupMl: 250, todayMl: 0 };
  const fmtMl = (ml) => V.fmtMl(ml, lang).replace(' ', '');   // compacto como no Figma: "2L", "150ml"

  function showWater() {
    if (!waterEl) return;                           // sem o contador no HTML (ex.: demo antiga)
    waterEl.hidden = !water.enabled;
    const done = water.todayMl >= water.goalMl;
    const amount = $('waterAmount');
    amount.textContent = done
      ? t('waterDone').replace('{0}', fmtMl(water.todayMl))
      : t('waterOf').replace('{0}', fmtMl(water.todayMl)).replace('{1}', fmtMl(water.goalMl));
    amount.classList.toggle('done', done);
    $('waterFill').style.width = Math.min(100, (water.todayMl / water.goalMl) * 100) + '%';
    $('waterPlus').textContent = '+ ' + fmtMl(water.cupMl);
    $('waterMinus').disabled = water.todayMl <= 0;
  }

  $('waterPlus')?.addEventListener('click', () => {
    water.todayMl += water.cupMl;
    showWater();
    post({ type: 'waterAdd', ml: water.cupMl });
    post({ type: 'tick' });                         // o mesmo "tic" do volume, para confirmar
  });

  $('waterMinus')?.addEventListener('click', () => {
    const ml = Math.min(water.cupMl, water.todayMl);
    if (!ml) return;
    water.todayMl -= ml;
    showWater();
    post({ type: 'waterAdd', ml: -ml });
  });

  /* ---------------- Botões do cabeçalho ---------------- */
  $('settingsBtn').addEventListener('click', () => post({ type: 'openSettings' }));   // o C# abre a janela de configurações
  $('minimizeBtn').addEventListener('click', () => post({ type: 'hide' }));
  $('kbLockBtn')?.addEventListener('click', () => post({ type: 'lockKeyboard' }));
  $('skinBtn')?.addEventListener('click', () => post({ type: 'cycleSkin' }));   // Mose: próximo tema   // o C# fecha o mixer e trava o teclado

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    post({ type: 'hide' });                    // Esc fecha o mixer (prático no meio de um jogo)
  });

  const endDrag = () => rows.forEach((r) => { r.dragging = false; r.el.classList.remove('dragging'); });
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  /* ---------------- Tamanho da janela ---------------- */
  // O C# redimensiona a janela para caber exatamente no conteúdo.

  let lastH = 0;
  let forceResize = true;

  function reportHeight() {
    const h = card.offsetHeight;                    // offsetHeight ignora transform (animações)
    if (h !== lastH || forceResize) {
      lastH = h;
      forceResize = false;
      post({ type: 'resize', height: h });
    }
  }
  new ResizeObserver(reportHeight).observe(card);

  document.addEventListener('contextmenu', (e) => e.preventDefault());

  post({ type: 'ready' });
  // Escala em que o WebView desenha de verdade (monitor × "Tamanho do texto" do Windows): o C# ajusta o tamanho da janela.
  // Avisa ao abrir e sempre que mudar (trocou de monitor, mudou a escala ou o tamanho do texto).
  (function watchScale() {
    post({ type: 'dpr', v: window.devicePixelRatio });
    matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener('change', watchScale, { once: true });
  })();

})();
