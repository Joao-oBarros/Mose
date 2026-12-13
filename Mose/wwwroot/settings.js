/* =========================================================
   Mose — janela de configurações (settings.html)
   Textos, novidades e formatação vêm do shared.js (window.Mose).
   Fala com o C# (SettingsForm.cs) por mensagens JSON:
     C# -> JS : settings | systemTheme | hotkey | water
     JS -> C# : ready | setTheme | setLanguage | setAutostart | setLightMode | hotkeyRecord | setHotkey
                | setWater | testWater | setIsland | openSite
   ========================================================= */
(() => {
  'use strict';

  const V = window.Mose;
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const post = (msg) => window.chrome.webview.postMessage(msg);
  const prefersLight = window.matchMedia('(prefers-color-scheme: light)');

  let lang = 'pt';
  const t = (key) => V.t(lang, key);
  let version = '';
  let fromStore = false;   // instalado pela Microsoft Store

  /* ---------------- Seções (menu à esquerda) ---------------- */
  const navItems = [...document.querySelectorAll('.nav-item')];
  function showPage(page) {
    navItems.forEach((b) => {
      if (b.dataset.page === page) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    document.querySelectorAll('.page').forEach((p) => { p.hidden = p.id !== 'page-' + page; });
  }
  navItems.forEach((b) => b.addEventListener('click', () => showPage(b.dataset.page)));

  /* ---------------- Tema e idioma ---------------- */
  // Marca a opção escolhida num seletor (tema ou idioma); a pílula desliza até ela
  function selectSegment(seg, value) {
    [...seg.querySelectorAll('button')].forEach((b, i) => {
      const on = b.dataset.value === value;
      b.setAttribute('aria-checked', String(on));
      if (on) seg.style.setProperty('--seg-i', i);
    });
  }

  // Tema efetivo (claro/escuro). "Sistema" segue o tema do Windows que o C# informa (systemDark)
  let systemDark = null;
  function applyScheme() {
    const mode = root.dataset.theme;
    const sysLight = systemDark === null ? prefersLight.matches : !systemDark;
    root.dataset.scheme = mode === 'light' || (mode === 'system' && sysLight) ? 'light' : 'dark';
  }
  prefersLight.addEventListener('change', applyScheme);

  function setTheme(mode) {
    root.dataset.theme = mode;
    selectSegment($('themeSeg'), mode);
    applyScheme();
  }

  function setLanguage(value) {
    lang = V.I18N[value] ? value : 'pt';
    root.lang = V.langTag(lang);
    selectSegment($('langSeg'), lang);
    V.applyI18n(lang);
    document.title = t('settingsTitle');
    showHotkey();
    showWater();
    showFocus();
    showAbout();
    showAi();
  }

  $('themeSeg').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    setTheme(b.dataset.value);
    post({ type: 'setTheme', mode: b.dataset.value });
  }));

  $('langSeg').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    setLanguage(b.dataset.value);
    post({ type: 'setLanguage', lang: b.dataset.value });
  }));

  $('autostart').addEventListener('change', (e) => post({ type: 'setAutostart', enabled: e.target.checked }));
  $('lite').addEventListener('change', (e) => post({ type: 'setLightMode', enabled: e.target.checked }));
  /* Passeio guiado: roda sozinho na primeira vez que a janela abre (C# manda settingsTour) e no botão "Rever o tour".
     Passos em V.TOUR.settings: { id, page, sel?, mode }. Textos: st_<id> = "Título|Texto".
     mode: nav = botão do menu (clicar leva ao próximo passo) · ctl = controle (usar leva ao próximo) ·
           manual = campo de digitação (só Próximo) · none = só leitura. */
  let stI = -1, stIsland = false, stAt = 0, stOff = null;
  function stTarget(s) {
    if (s.mode === 'nav') return { el: document.querySelector('.nav-item[data-page="' + s.page + '"]') };
    if (!s.sel) return { el: null };
    const c = document.querySelector(s.sel);
    if (!c) return { el: null };
    return { el: c.closest('.setting-row, .segmented') || c, ctl: c };
  }
  function stPlace(s) {
    const ring = $('stRing'), card = $('stCard'), { el } = stTarget(s);
    card.classList.remove('top');
    if (!el) { ring.hidden = true; return; }
    const r = el.getBoundingClientRect();
    Object.assign(ring.style, { left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px' });
    ring.hidden = false;
    const c = card.getBoundingClientRect();
    if (r.bottom + 4 > c.top && r.top - 4 < c.bottom && r.right + 4 > c.left && r.left - 4 < c.right) card.classList.add('top');   // não cobre o item destacado
  }
  function stShow(i) {
    const steps = V.TOUR.settings;
    if (stOff) { stOff(); stOff = null; }
    if (i >= steps.length) { stEnd(); return; }
    stI = i;
    const s = steps[i];
    if (s.mode !== 'nav') { showPage(s.page); document.querySelector('.pages').scrollTo({ top: 0, behavior: 'instant' }); }
    const [title, body] = t('st_' + s.id).split('|');
    $('stTitle').textContent = title;
    $('stText').textContent = body;
    $('stN').textContent = (i + 1) + '/' + steps.length;
    $('stBar').style.width = ((i + 1) / steps.length * 100) + '%';
    $('stNext').textContent = t(i === steps.length - 1 ? 'tourDone' : 'tourNext');
    $('stCard').hidden = false;
    const tg = stTarget(s);
    if (tg.el) tg.el.scrollIntoView({ block: 'center', behavior: 'instant' });
    stPlace(s);
    // usar o item destacado já leva ao próximo passo
    if (tg.el && s.mode !== 'manual' && s.mode !== 'none') {
      const isCheck = tg.ctl && tg.ctl.type === 'checkbox';
      const node = isCheck ? tg.ctl : tg.el, ev = isCheck ? 'change' : 'click';
      const go = () => setTimeout(() => { if (stI === i) stShow(i + 1); }, 420);
      node.addEventListener(ev, go, true);
      stOff = () => node.removeEventListener(ev, go, true);
    }
  }
  function stEnd() {
    if (stOff) { stOff(); stOff = null; }
    if (stI < 0) return;
    stI = -1;
    $('stRing').hidden = true; $('stCard').hidden = true;
    showPage('general');
    post({ type: 'settingsTourDone', island: stIsland });
    stIsland = false;
  }
  function stStart(withIsland) { stIsland = !!withIsland; stShow(0); }
  $('stNext').addEventListener('click', () => { if (performance.now() - stAt < 400) return; stAt = performance.now(); stShow(stI + 1); });   // um clique = um passo
  $('stSkip').addEventListener('click', stEnd);
  const stRelayout = () => { if (stI >= 0) stPlace(V.TOUR.settings[stI]); };
  window.addEventListener('resize', stRelayout);
  window.addEventListener('scroll', stRelayout, true);
  $('tourReplay').addEventListener('click', () => stStart(true));
  $('taskbarPanel').addEventListener('change', (e) => post({ type: 'setTaskbarPanel', enabled: e.target.checked }));

  /* ---------------- Atalho para abrir ---------------- */
  // Quem registra o atalho no Windows é o C#; aqui só mostramos o atual e gravamos um novo.
  // Mods = soma de Alt 1, Ctrl 2, Shift 4 (como no Windows); key = código da tecla (VK); 0 = desligado.
  const hotkeyBtn = $('hotkeyBtn');
  const hotkeyHint = $('hotkeyHint');
  let hotkey = { mods: 2 | 1, key: 86 };
  let recording = false;

  const keyName = (vk) =>
    (vk >= 65 && vk <= 90) || (vk >= 48 && vk <= 57) ? String.fromCharCode(vk)
      : vk >= 112 && vk <= 135 ? 'F' + (vk - 111) : '?';

  const hotkeyLabel = (h) => !h.key ? t('hotkeyOff')
    : [h.mods & 2 && 'Ctrl', h.mods & 1 && 'Alt', h.mods & 4 && 'Shift', keyName(h.key)].filter(Boolean).join(' + ');

  // Tecla física → código do Windows: letras, números e F1–F24 (não depende do layout do teclado)
  function codeToVk(code) {
    let m = /^Key([A-Z])$/.exec(code);
    if (m) return m[1].charCodeAt(0);
    if ((m = /^Digit(\d)$/.exec(code))) return 48 + +m[1];
    if ((m = /^F(\d{1,2})$/.exec(code)) && +m[1] <= 24) return 111 + +m[1];
    return 0;
  }

  function showHotkey(hint) {
    hotkeyBtn.textContent = recording ? t('hotkeyPress') : hotkeyLabel(hotkey);
    hotkeyBtn.classList.toggle('recording', recording);
    hotkeyHint.textContent = hint || t(recording ? 'hotkeyRecordHint' : 'hotkeyHint');
  }

  // Gravando, o C# solta o atalho atual (senão apertar as mesmas teclas abriria o mixer)
  function setRecording(on) {
    if (recording === on) return;
    recording = on;
    post({ type: 'hotkeyRecord', on });
    showHotkey();
  }

  function saveHotkey(mods, key) {
    recording = false;
    showHotkey();
    post({ type: 'setHotkey', mods, key });         // o C# responde com "hotkey" (ok ou em uso)
  }

  hotkeyBtn.addEventListener('click', () => setRecording(!recording));
  hotkeyBtn.addEventListener('blur', () => setRecording(false));

  document.addEventListener('keydown', (e) => {
    if (!recording) return;
    e.preventDefault();
    if (e.key === 'Escape') return setRecording(false);
    if (e.key === 'Backspace' || e.key === 'Delete') return saveHotkey(0, 0);
    const vk = codeToVk(e.code);
    if (!vk) return;                                // só Ctrl/Alt/Shift até agora: espera a tecla
    const mods = (e.altKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.shiftKey ? 4 : 0);
    // Sem Ctrl ou Alt, a tecla (ou Shift + tecla) pararia de funcionar em todos os apps e jogos
    if (!(mods & 3)) return showHotkey(t('hotkeyNeedMod'));
    saveHotkey(mods, vk);
  });

  /* ---------------- Lembrete de água ---------------- */
  // Quem lembra e guarda tudo é o C# (Water.cs). Meta e copo: os botões − e + andam nestas listas.
  // Intervalo: livre (a pessoa digita os minutos); − e + andam de 5 em 5.
  const WATER_STEPS = {
    goalMl: [1000, 1500, 2000, 2500, 3000, 3500, 4000],
    cupMl: [150, 200, 250, 300, 350, 500],
  };
  const EVERY_MIN = 5, EVERY_MAX = 480, EVERY_STEP = 5;
  const clampEvery = (m) => Math.min(EVERY_MAX, Math.max(EVERY_MIN, Math.round(m) || 60));
  const everyInput = $('waterEvery');
  let water = { enabled: false, goalMl: 2000, intervalMin: 60, cupMl: 250, todayMl: 0, sound: true };

  // Posição na lista mais perto do valor atual (o C# pode ter guardado um valor fora da lista)
  const nearest = (list, v) => list.reduce((best, x, i) => (Math.abs(x - v) < Math.abs(list[best] - v) ? i : best), 0);

  function showWater() {
    $('waterOn').checked = water.enabled;
    $('waterSound').checked = water.sound !== false;
    $('waterOptions').hidden = !water.enabled;
    document.querySelectorAll('#waterOptions .stepper').forEach((st) => {
      const field = st.dataset.field;
      if (field === 'intervalMin') {
        if (document.activeElement !== everyInput) everyInput.value = water.intervalMin;   // não atrapalha quem está digitando
        st.querySelector('[data-step="-1"]').disabled = water.intervalMin <= EVERY_MIN;
        st.querySelector('[data-step="1"]').disabled = water.intervalMin >= EVERY_MAX;
        return;
      }
      const list = WATER_STEPS[field], i = nearest(list, water[field]);
      st.querySelector('output').textContent = V.fmtMl(water[field], lang);
      st.querySelector('[data-step="-1"]').disabled = i <= 0;
      st.querySelector('[data-step="1"]').disabled = i >= list.length - 1;
    });
    $('waterToday').textContent = water.enabled
      ? t('waterToday').replace('{0}', t('waterOf').replace('{0}', V.fmtMl(water.todayMl, lang)).replace('{1}', V.fmtMl(water.goalMl, lang)))
      : '';
  }

  const saveWater = () => post({
    type: 'setWater', enabled: water.enabled, goalMl: water.goalMl, intervalMin: water.intervalMin, cupMl: water.cupMl, sound: water.sound !== false,
  });

  $('waterOn').addEventListener('change', (e) => {
    water.enabled = e.target.checked;
    showWater();
    saveWater();
  });

  document.querySelectorAll('#waterOptions .stepper').forEach((st) => st.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const field = st.dataset.field, step = Number(b.dataset.step);
    if (field === 'intervalMin') {
      // − / +: vai para o próximo múltiplo de 5 (ex.: 47 → 45 ou 50)
      const m = water.intervalMin;
      water.intervalMin = clampEvery(step > 0 ? Math.floor(m / EVERY_STEP) * EVERY_STEP + EVERY_STEP
                                              : Math.ceil(m / EVERY_STEP) * EVERY_STEP - EVERY_STEP);
    } else {
      const list = WATER_STEPS[field];
      water[field] = list[Math.min(list.length - 1, Math.max(0, nearest(list, water[field]) + step))];
    }
    showWater();
    saveWater();
  }));

  // Intervalo digitado: vale ao sair do campo ou com Enter (de 5 a 480 minutos)
  const applyEvery = () => {
    const m = clampEvery(Number(everyInput.value));
    everyInput.value = m;
    if (m === water.intervalMin) return;
    water.intervalMin = m;
    showWater();
    saveWater();
  };
  everyInput.addEventListener('change', applyEvery);
  everyInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') everyInput.blur(); });

  $('waterSound').addEventListener('change', (e) => { water.sound = e.target.checked; saveWater(); });
  $('waterTest').addEventListener('click', () => post({ type: 'testWater' }));

  /* ---------------- Ilha ---------------- */
  let islandOn = false;
  $('islandOn').addEventListener('change', (e) => {
    islandOn = e.target.checked;
    showFocus();
    showAppNotes('');
    post({ type: 'setIsland', enabled: islandOn });
  });
  /* Notificações dos apps: o Windows só libera para apps da Microsoft Store. O Mose não é da Store: a opção fica escondida */
  let appNotesSupported = false;
  function showAppNotes(msg) {
    $('appNotesOn').closest('.setting-row').hidden = !appNotesSupported;
    $('appNotesOn').disabled = !appNotesSupported || !islandOn;
    $('appNotesHint').textContent = msg || (appNotesSupported ? t('appNotesHint') : t('appNotesStoreOnly'));
  }
  $('appNotesOn').addEventListener('change', (e) => {
    showAppNotes(e.target.checked ? t('appNotesAsking') : '');
    post({ type: 'setAppNotes', on: e.target.checked });
  });

  /* ---------- Mudar de forma: carregando e botões ---------- */
  // Texto de status com a forma que se transforma na frente (carregando)
  function busyText(el, text) {
    const sp = document.createElement('span');
    sp.className = 'morph-spin';
    el.replaceChildren(sp, document.createTextNode(text));
  }
  // Botão que vira círculo carregando (busy), depois ✓ (done) e volta a ser botão (idle). A largura é animada
  // de um número para outro (auto não anima): mede antes, fixa, e solta quando volta.
  function morphButton(btn) {
    if (btn.classList.contains('morph')) return;
    btn.classList.add('morph');
    const label = document.createElement('span');
    label.className = 'bm-label';
    label.append(...btn.childNodes);
    if (btn.dataset.i18n) { label.dataset.i18n = btn.dataset.i18n; delete btn.dataset.i18n; }   // a tradução vai para o texto de dentro
    const spin = document.createElement('span'); spin.className = 'bm-icon bm-spin'; spin.innerHTML = '<span class="morph-spin"></span>';
    const ok = document.createElement('span'); ok.className = 'bm-icon bm-ok'; ok.innerHTML = '<svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg>';
    btn.append(label, spin, ok);
  }
  function setMorph(btn, state) {
    morphButton(btn);
    clearTimeout(btn._morphT);
    const h = btn.offsetHeight;
    if (state === 'idle') {
      if (!btn.style.width) return;
      btn.style.width = btn._fullW + 'px';
      btn.classList.remove('busy', 'done');
      btn._morphT = setTimeout(() => { btn.style.width = ''; }, 450);
      return;
    }
    if (!btn.style.width) { btn._fullW = btn.offsetWidth; btn.style.width = btn._fullW + 'px'; void btn.offsetWidth; }
    btn.style.width = h + 'px';
    btn.classList.toggle('busy', state === 'busy');
    btn.classList.toggle('done', state === 'done');
    if (state === 'done') btn._morphT = setTimeout(() => setMorph(btn, 'idle'), 1300);
  }

  /* Agenda: salva o endereço iCal e o C# baixa para conferir */
  $('calSave').addEventListener('click', () => {
    const url = $('calUrl').value.trim();
    $('calSave').disabled = true;
    $('calStatus').classList.remove('bad');
    if (url) { busyText($('calStatus'), t('calLoading')); setMorph($('calSave'), 'busy'); } else $('calStatus').textContent = '';
    post({ type: 'setCalendar', url });
  });
  $('calUrl').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('calSave').click(); });

  /* Clima: salva a cidade e o C# procura e baixa a previsão para conferir */
  $('wxSave').addEventListener('click', () => {
    const city = $('wxCity').value.trim();
    $('wxSave').disabled = true;
    $('wxStatus').classList.remove('bad');
    if (city) { busyText($('wxStatus'), t('wxLoading')); setMorph($('wxSave'), 'busy'); } else $('wxStatus').textContent = '';
    post({ type: 'setWeather', city });
  });
  $('wxCity').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('wxSave').click(); });

  /* ---------------- Temas ----------------
     Cartões com prévia (mini mixer + mascote). Para um tema novo: o nome aqui, as regras no skins.css e o nome aceito no
     "setSkin" do SettingsForm.cs. tag: etiqueta do cartão (ex.: grátis). group: seção da página (SKIN_GROUPS, nessa ordem). */
  const SKIN_GROUPS = [['classic', 'skinGroupClassic'], ['summer', 'skinGroupSummer'], ['winter', 'skinGroupWinter']];
  const SKINS = [
    { id: 'default', name: 'skinDefault', group: 'classic' },
    { id: 'glass', name: 'skinGlass', group: 'classic' },
    { id: 'capa', name: 'skinCover', group: 'classic' },
    { id: 'miami', name: 'skinMiami', group: 'summer' },
    { id: 'sunset', name: 'skinSunset', group: 'summer' },
    { id: 'christmas', name: 'skinChristmas', group: 'winter' },
    { id: 'snowy', name: 'skinSnowy', group: 'winter' },
    { id: 'candy', name: 'skinCandy', group: 'winter' },
    { id: 'sleigh', name: 'skinSleigh', group: 'winter' },
  ];
  let skin = 'default';
  function showSkins() {
    const list = $('skinList');
    if (!list.children.length) {
      // Uma seção por grupo: título (ocupa a linha toda) e os cartões do grupo
      const cards = SKINS.map((k) => {
        const b = document.createElement('button');
        b.className = 'skin-card';
        b.dataset.skin = k.id;
        b.setAttribute('role', 'radio');
        // A prévia usa o próprio tema (data-skin no cartão): mini cartão do mixer com o mascote e um slider
        b.innerHTML = '<span class="skin-prev" data-skin="' + k.id + '"><div class="deco" aria-hidden="true"><i class="d-snow1"></i><i class="d-snow2"></i><i class="d-cap"></i><i class="d-base"></i><i class="d-l d-l0"></i><i class="d-l d-l1"></i><i class="d-l d-l2"></i><i class="d-l d-l3"></i><i class="d-pile"></i><i class="d-sleigh"></i></div><span class="sp-mascot"></span><span class="sp-bar"><i></i></span><span class="sp-bar short"><i></i></span></span>' +
          '<span class="skin-name"></span>' + (k.tag ? '<span class="skin-tag"></span>' : '');
        b.querySelector('.sp-mascot').innerHTML = V.MASCOT_PX;
        b.querySelector('.skin-name').textContent = t(k.name);
        if (k.tag) b.querySelector('.skin-tag').textContent = t(k.tag);
        b.addEventListener('click', () => { skin = k.id; showSkins(); post({ type: 'setSkin', skin: k.id }); });
        return b;
      });
      list.replaceChildren(...SKIN_GROUPS.flatMap(([g, title]) => {
        const h = document.createElement('div');
        h.className = 'skin-group';
        h.dataset.title = title;
        return [h, ...cards.filter((b) => SKINS.find((k) => k.id === b.dataset.skin).group === g)];
      }));
    }
    showMyThemes(list);
    list.querySelectorAll('.skin-group').forEach((h) => { h.textContent = t(h.dataset.title); });
    list.querySelectorAll('.skin-card').forEach((b) => {
      b.setAttribute('aria-checked', String(b.dataset.skin === skin));
      const k = SKINS.find((x) => x.id === b.dataset.skin);
      if (k) b.querySelector('.skin-name').textContent = t(k.name);
    });
    $('themeMineActions').hidden = !skin.startsWith('custom:');
    resetDelete();
  }

  /* ---------------- Mose: explicações ao passar o mouse ----------------
     As dicas embaixo de cada opção (e algumas notas da página) saem da tela e aparecem numa mensagem quando o mouse
     para no nome da opção ou no controle dela (ou quando o controle recebe o foco pelo teclado). O texto continua no
     HTML (traduzido pelo applyI18n) e é lido na hora de mostrar, então muda de idioma e respeita o que estiver escondido.
     Ficam à vista os textos de situação: status das IAs, erros da agenda/clima, permissão das notificações e o atalho. */
  const tipBox = document.createElement('div');
  tipBox.className = 'tip';
  tipBox.setAttribute('role', 'tooltip');
  tipBox.id = 'settingsTip';
  document.body.appendChild(tipBox);
  const tipSources = new Map();   // elemento-alvo → textos de origem
  let tipTimer = 0;

  function addTip(target, src, label) {
    if (!target || !src) return;
    src.classList.add('tip-src');
    if (!tipSources.has(target)) {
      tipSources.set(target, []);
      target.classList.add('has-tip');
      (label || target).classList.add('tip-label');
      const control = target.matches('.setting-row') ? target.querySelector('.switch, button, input, select, .stepper') : null;
      for (const el of [label || target, control].filter(Boolean)) {
        el.addEventListener('mouseenter', () => showTip(target, el));
        el.addEventListener('mouseleave', hideTip);
      }
      target.addEventListener('focusin', () => showTip(target, label || target, 0));
      target.addEventListener('focusout', hideTip);
    }
    tipSources.get(target).push(src);
  }
  function tipText(target) {
    return (tipSources.get(target) || []).filter((s) => !s.hidden && s.textContent.trim()).map((s) => s.textContent.trim()).join('\n\n');
  }
  function showTip(target, anchor, delay = 350) {
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => {
      const text = tipText(target);
      if (!text) return;
      tipBox.textContent = text;
      const r = anchor.getBoundingClientRect();
      tipBox.style.left = '0px'; tipBox.style.top = '0px';
      tipBox.classList.add('show');
      const w = tipBox.offsetWidth, h = tipBox.offsetHeight;
      let x = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
      let y = r.bottom + 8;
      if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 8);   // sem espaço embaixo: aparece em cima
      tipBox.style.left = x + 'px'; tipBox.style.top = y + 'px';
      const input = target.querySelector && target.querySelector('input');
      if (input) input.setAttribute('aria-describedby', 'settingsTip');
    }, delay);
  }
  function hideTip() { clearTimeout(tipTimer); tipBox.classList.remove('show'); }

  // Dicas embaixo das opções (com tradução fixa); as de situação continuam à vista
  document.querySelectorAll('.setting-row .setting-text > small[data-i18n]').forEach((src) => {
    if (src.id === 'appNotesHint') return;
    const row = src.closest('.setting-row');
    addTip(row, src, src.parentElement.querySelector(':scope > span'));
  });
  // Notas soltas da página que dizem para onde vão
  document.querySelectorAll('[data-tip-for]').forEach((src) => addTip(document.querySelector(src.dataset.tipFor), src));
  window.addEventListener('scroll', hideTip, true);

  /* ---------------- Mose: "Meus temas" ----------------
     Receitas feitas por qualquer IA a partir do kit (KIT abaixo). Tudo passa pelo V.cleanTheme antes de aparecer:
     prévia, salvar e usar. O C# guarda em %APPDATA%\Mose\temas e manda a lista de volta (customThemes). */
  let customThemes = [];   // [{ id, theme (receita) }]
  let pending = null;      // receita conferida, esperando "Salvar e usar"
  let allowCode = false;   // opção "Permitir temas com código"

  function previewInto(el, theme) {
    const st = V.themePreviewStyle(theme);
    el.setAttribute('style', st.prev);
    el.querySelectorAll('.sp-bar').forEach((bar) => { bar.setAttribute('style', st.bar); bar.querySelector('i').setAttribute('style', st.fill); });
    const m = el.querySelector('.sp-mascot');
    if (m && !m.children.length) m.innerHTML = V.MASCOT_PX;
  }

  function showMyThemes(list) {
    list.querySelectorAll('.mine').forEach((n) => n.remove());
    const ok = customThemes.map((c) => ({ id: c.id, theme: V.cleanTheme(V.themeToRaw(c.theme)).theme })).filter((c) => c.theme);
    if (!ok.length) return;
    const h = document.createElement('div');
    h.className = 'skin-group mine';
    h.dataset.title = 'skinGroupMine';
    const cards = ok.map(({ id, theme }) => {
      const b = document.createElement('button');
      b.className = 'skin-card mine';
      b.dataset.skin = 'custom:' + id;
      b.setAttribute('role', 'radio');
      b.innerHTML = '<span class="skin-prev"><span class="sp-mascot"></span><span class="sp-bar"><i></i></span><span class="sp-bar short"><i></i></span></span><span class="skin-name"></span>' + (theme.author ? '<span class="skin-tag mine"></span>' : '') +
        '<span class="skin-trash" role="button" tabindex="0"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg></span>';
      // Mose: lixeira no cartão. Primeiro clique arma (fica vermelha), o segundo apaga; sozinha desarma em 3 s
      const trash = b.querySelector('.skin-trash');
      trash.title = t('themeTrash'); trash.setAttribute('aria-label', t('themeTrash'));
      const hit = (e) => {
        e.preventDefault(); e.stopPropagation();
        if (!trash.classList.contains('armed')) {
          trash.classList.add('armed'); trash.title = t('themeTrashConfirm');
          clearTimeout(trash._t); trash._t = setTimeout(() => { trash.classList.remove('armed'); trash.title = t('themeTrash'); }, 3000);
          return;
        }
        clearTimeout(trash._t);
        post({ type: 'deleteTheme', id });
      };
      trash.addEventListener('click', hit);
      trash.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') hit(e); });
      previewInto(b.querySelector('.skin-prev'), theme);
      b.querySelector('.skin-name').textContent = theme.name;
      if (theme.author) b.querySelector('.skin-tag').textContent = t('themeBy').replace('{0}', theme.author);
      b.addEventListener('click', () => { skin = b.dataset.skin; showSkins(); post({ type: 'setSkin', skin: b.dataset.skin }); });
      return b;
    });
    list.append(h, ...cards);
  }

  const note = (cls, key, detail) => { const li = document.createElement('li'); li.className = cls; li.textContent = t(key).replace('{0}', detail || ''); return li; };
  function checkTheme() {
    let raw = null;
    try { raw = V.parseThemeText($('themeInput').value); } catch { /* sem receita no texto */ }
    const res = raw ? V.cleanTheme(raw) : { theme: null, errors: [['themeErrFormat', '']], warnings: [] };
    pending = res.theme;
    $('themeResult').hidden = false;
    $('themeName').textContent = res.theme ? res.theme.name : '';
    $('themePrev').hidden = !res.theme;
    if (res.theme) previewInto($('themePrev'), res.theme);
    const notes = [...res.errors.map(([k, d]) => note('err', k, d)), ...res.warnings.map(([k, d]) => note('warn', k, d))];
    if (res.theme && res.theme.anim) notes.unshift(note('ok', 'themeAnimOk', t('anim_' + res.theme.anim.type)));
    if (res.theme && res.theme.code && !allowCode) notes.push(note('warn', 'themeCodeOff'));
    if (res.theme && !res.warnings.length) notes.unshift(note('ok', 'themeOk'));
    $('themeNotes').replaceChildren(...notes);
    $('themeSave').hidden = !res.theme;
  }

  let copyBtn = null;
  function copy(text, btn) { copyBtn = btn; post({ type: 'copyText', text }); }
  function flashCopied() {
    if (!copyBtn) return;
    const b = copyBtn, label = b.textContent;
    b.textContent = t('themeCopied'); b.classList.add('copied');
    setTimeout(() => { b.textContent = label; b.classList.remove('copied'); }, 1600);
    copyBtn = null;
  }

  let deleteArmed = false;
  function resetDelete() { deleteArmed = false; const b = $('themeDelete'); if (b) b.textContent = t('themeDelete'); }

  $('themeKit').addEventListener('click', (e) => copy((window.MOSE_THEME_KIT || {})[lang] || (window.MOSE_THEME_KIT || {}).pt || '', e.currentTarget));
  $('themeCheck').addEventListener('click', checkTheme);
  $('codeOn').addEventListener('change', (e) => { allowCode = e.target.checked; post({ type: 'setAllowCode', on: allowCode }); });
  $('themeInput').addEventListener('input', () => { $('themeResult').hidden = true; pending = null; });
  $('themeSave').addEventListener('click', () => {
    if (!pending) return;
    post({ type: 'saveTheme', theme: V.themeToRaw(pending) });
    $('themeInput').value = ''; $('themeResult').hidden = true; pending = null;
  });
  $('themeShare').addEventListener('click', (e) => {
    const c = customThemes.find((x) => 'custom:' + x.id === skin);
    const th = c && V.cleanTheme(V.themeToRaw(c.theme)).theme;
    if (th) copy(V.themeShareCode(th), e.currentTarget);
  });
  $('themeDelete').addEventListener('click', (e) => {
    if (!skin.startsWith('custom:')) return;
    if (!deleteArmed) { deleteArmed = true; e.currentTarget.textContent = t('themeDeleteConfirm'); return; }
    post({ type: 'deleteTheme', id: skin.slice(7) });
    resetDelete();
  });


  /* Clima: o que aparece na ilha fechada e a unidade */
  const wxOpts = { show: 'both', unit: 'auto' };
  [['wxShowSeg', 'show'], ['wxUnitSeg', 'unit']].forEach(([id, key]) =>
    $(id).querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      selectSegment($(id), b.dataset.value);
      wxOpts[key] = b.dataset.value;
      post({ type: 'setWeatherOpts', ...wxOpts });
    })));

  $('islandStyleSeg').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    selectSegment($('islandStyleSeg'), b.dataset.value);
    post({ type: 'setIslandStyle', style: b.dataset.value });
  }));

  /* ---------------- Pomodoro e lembrete para levantar (página Ilha) ---------------- */
  const FOCUS_STEPS = {
    focusMin: [15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90],
    shortMin: [3, 5, 10, 15],
    longMin: [10, 15, 20, 25, 30],
    every: [2, 3, 4, 5, 6],
    standMin: [30, 45, 60, 75, 90, 120],
    autoHideSec: [5, 10, 15, 30, 60, 120, 300],   // esconder a ilha depois de (segundos)
    stowOpacity: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],   // Mose: quanto a barrinha da ilha recolhida aparece (%)
    islandScale: [75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130],   // Mose: tamanho da ilha aberta (%)
    pomoSound: ['chime', 'drops', 'bell', 'none'],   // som do fim do Pomodoro (nomes no PomodoroSound do C#)
  };
  let focus = { pomodoro: true, focusMin: 25, shortMin: 5, longMin: 15, every: 4, pomoSound: 'chime', osd: true, otherScreen: true, tuck: true, todo: true, standUp: true, standMin: 60, autoHide: false, autoHideSec: 10, stowOpacity: 50, islandScale: 100, monitor: 'primary', monitors: [], posH: 'center', posV: 'top' };

  const fmtFocus = (v, unit) => unit === 'sound' ? t('snd_' + v) : unit === 'cycles' ? `${v} ${t('pomoEveryUnit')}`
    : unit === 'time' ? V.fmtMin(v) : unit === 'sec' ? (v < 60 ? `${v} s` : V.fmtMin(v / 60)) : unit === 'pct' ? `${v}%` : `${v} min`;

  function showFocus() {
    $('pomoOn').checked = focus.pomodoro;
    $('standOn').checked = focus.standUp;
    $('osdOn').checked = focus.osd !== false;
    $('otherScreenOn').checked = focus.otherScreen !== false;
    $('tuckOn').checked = focus.tuck !== false;
    $('tuckLineOn').checked = !!focus.tuckLine;
    $('tuckLineRow').hidden = focus.tuck === false;   // só faz sentido com a ilha saindo da frente
    $('todoOn').checked = focus.todo !== false;
    $('devicesOn').checked = focus.devices !== false;
    $('systemOn').checked = focus.system !== false;
    $('autoHideOn').checked = !!focus.autoHide;
    $('autoHideOptions').hidden = !focus.autoHide;
    showMonitors();
    selectSegment($('posHSeg'), focus.posH || 'center');
    selectSegment($('posVSeg'), focus.posV || 'top');
    const side = focus.posV === 'left' || focus.posV === 'right';
    $('posNote').hidden = focus.posV !== 'bottom';
    $('posSideNote').hidden = !side;
    $('posHRow').hidden = side;   // nas laterais o ponto é escolhido arrastando a ilha
    $('pomoOptions').hidden = !focus.pomodoro;
    $('standOptions').hidden = !focus.standUp;
    $('standTest').disabled = !islandOn;
    document.querySelectorAll('.needs-island').forEach((n) => { n.hidden = islandOn; });   // com a ilha desligada, avisa que depende dela
    document.querySelectorAll('.fstep').forEach((st) => {
      const key = st.dataset.key, list = FOCUS_STEPS[key], i = typeof focus[key] === 'string' ? Math.max(0, list.indexOf(focus[key])) : nearest(list, focus[key]);
      st.querySelector('output').textContent = fmtFocus(focus[key], st.dataset.unit);
      st.querySelector('[data-step="-1"]').disabled = i <= 0;
      st.querySelector('[data-step="1"]').disabled = i >= list.length - 1;
    });
  }

  const saveFocus = () => post({ type: 'setFocus', ...focus });

  $('pomoOn').addEventListener('change', (e) => { focus.pomodoro = e.target.checked; showFocus(); saveFocus(); });
  $('standOn').addEventListener('change', (e) => { focus.standUp = e.target.checked; showFocus(); saveFocus(); });
  $('osdOn').addEventListener('change', (e) => { focus.osd = e.target.checked; saveFocus(); });
  $('otherScreenOn').addEventListener('change', (e) => { focus.otherScreen = e.target.checked; saveFocus(); });
  $('tuckOn').addEventListener('change', (e) => { focus.tuck = e.target.checked; showFocus(); saveFocus(); });
  $('tuckLineOn').addEventListener('change', (e) => { focus.tuckLine = e.target.checked; saveFocus(); });
  $('todoOn').addEventListener('change', (e) => { focus.todo = e.target.checked; saveFocus(); });
  $('systemOn').addEventListener('change', (e) => { focus.system = e.target.checked; saveFocus(); });
  $('devicesOn').addEventListener('change', (e) => { focus.devices = e.target.checked; saveFocus(); });
  $('autoHideOn').addEventListener('change', (e) => { focus.autoHide = e.target.checked; showFocus(); saveFocus(); });
  // Monitores: um botão para cada, da esquerda para a direita ("Principal", "Monitor 2", ...); o nome completo na dica
  let monitorSig = '';
  function showMonitors() {
    const list = focus.monitors || [];
    $('monitorRow').hidden = list.length < 2;
    if (list.length < 2) return;
    const sig = list.map((m) => m.id).join('|');
    if (sig !== monitorSig) {
      monitorSig = sig;
      const seg = $('monitorSeg');
      seg.style.setProperty('--n', list.length);
      seg.replaceChildren(...list.map((m, i) => {
        const b = document.createElement('button');
        b.setAttribute('role', 'radio');
        b.dataset.value = m.id;
        b.textContent = m.primary ? t('monitorPrimary') : t('monitorN').replace('{0}', i + 1);
        b.title = `${b.textContent} · ${m.w}×${m.h}`;
        b.addEventListener('click', () => { focus.monitor = m.id; selectSegment(seg, m.id); saveFocus(); });
        return b;
      }));
    }
    // "other" (versão anterior) = o primeiro que não é o principal; monitor desconectado = principal
    let cur = focus.monitor === 'other' ? (list.find((m) => !m.primary) || {}).id : focus.monitor;
    if (!list.some((m) => m.id === cur)) cur = 'primary';
    selectSegment($('monitorSeg'), cur);
  }
  [['posHSeg', 'posH'], ['posVSeg', 'posV']].forEach(([id, key]) =>
    $(id).querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      focus[key] = b.dataset.value;
      showFocus();
      // Clicou em Esquerda/Centro/Direita: troca o ponto onde a ilha tinha sido arrastada por esse
      if (key === 'posH') { focus.posX = -1; post({ type: 'setFocus', ...focus, posHClick: true }); }
      else saveFocus();
    })));
  document.querySelectorAll('.fstep').forEach((st) => st.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const key = st.dataset.key, list = FOCUS_STEPS[key];
    const at = typeof focus[key] === 'string' ? Math.max(0, list.indexOf(focus[key])) : nearest(list, focus[key]);
    focus[key] = list[Math.min(list.length - 1, Math.max(0, at + Number(b.dataset.step)))];
    if (key === 'pomoSound') post({ type: 'testPomoSound', sound: focus[key] });   // toca o som escolhido
    showFocus();
    saveFocus();
  }));
  $('standTest').addEventListener('click', () => post({ type: 'testStand' }));

  /* ---------------- Sobre ---------------- */
  function showAbout() {
    $('aboutVersion').textContent = version ? t('aboutVersion').replace('{0}', version) : '';
  }

  // Créditos: abrem o código dos projetos de origem no navegador
  $('volumBtn').addEventListener('click', () => post({ type: 'openSite', section: 'volum' }));
  $('codenotchBtn').addEventListener('click', () => post({ type: 'openSite', section: 'codenotch' }));

  /* ---------------- IAs (Claude e Codex) ----------------
     Chave geral + uma chave por IA. A situação de cada uma vem do C# (mensagem "aiStatus"): plano e % usado,
     sem login neste PC, login vencido, servidor pedindo para esperar. */
  let ai = { use: true, tokens: false, bubble: false, limits: true, claude: true, codex: true };
  let aiStatus = {};
  document.querySelectorAll('[data-ai-icon]').forEach((el) => { el.innerHTML = V.aiIcon(el.dataset.aiIcon); });

  function aiStateText(p, enabled) {
    if (!enabled) return t('aiStateOff');
    if (!p) return t('aiStateWaiting');
    if (p.status === 'off') return t('aiStateNoLogin');
    if (p.status === 'login') return t('aiLogin');
    const has = (p.windows || []).length > 0;
    if (p.status === 'wait' && !has) return t('aiWait');
    if (p.status === 'error' && !has) return t('aiError');
    const parts = (p.windows || []).map((w) => V.aiWindowLabel(lang, w) + ' ' + Math.round(w.used * 100) + '%');
    // Pausa pedida pelo servidor: mantém os últimos números e diz quando lê de novo
    const next = p.status === 'wait' && p.nextAt
      ? t('aiNext').replace('{0}', new Date(p.nextAt).toLocaleTimeString(V.langTag(lang), { hour: '2-digit', minute: '2-digit' })) : '';
    return [p.plan ? p.plan.charAt(0).toUpperCase() + p.plan.slice(1) : '', ...parts, next].filter(Boolean).join(' · ');
  }

  function showAi() {
    $('aiTokensOn').checked = ai.tokens;
    $('aiBubbleOn').checked = ai.bubble && ai.tokens;
    $('aiBubbleOn').disabled = !ai.tokens;
    $('aiBubbleRow').classList.toggle('disabled', !ai.tokens);
    $('aiUseOn').checked = ai.use;
    $('aiOn').checked = ai.limits;
    $('aiProviders').hidden = !ai.limits;
    $('aiProviders').classList.toggle('disabled', !ai.limits);
    $('aiClaude').checked = ai.claude;
    $('aiCodex').checked = ai.codex;
    $('aiClaude').disabled = $('aiCodex').disabled = $('aiRefresh').disabled = !ai.limits;
    $('aiStateClaude').textContent = aiStateText(aiStatus.claude, ai.limits && ai.claude);
    $('aiStateCodex').textContent = aiStateText(aiStatus.codex, ai.limits && ai.codex);
    ['claude', 'codex'].forEach((id) => {
      const st = aiStatus[id] && aiStatus[id].status;
      // Sem login ou login vencido: botão "Entrar" abre o login oficial da ferramenta
      const row = document.querySelector('.ai-provider[data-ai="' + id + '"]');
      let btn = row.querySelector('.ai-login');
      const need = ai.limits && ai[id] && (st === 'off' || st === 'login');
      if (need && !btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn ai-login';
        btn.textContent = t('aiSignIn');
        btn.addEventListener('click', () => post({ type: 'aiLogin', id }));
        row.querySelector('.switch').before(btn);
      }
      if (btn) btn.hidden = !need;
      document.querySelector('.ai-provider[data-ai="' + id + '"] .ai-state').classList.toggle('bad', ai.limits && ai[id] && (st === 'login' || st === 'error'));
    });
  }
  const saveAi = () => post({ type: 'setAi', use: ai.use, tokens: ai.tokens, bubble: ai.bubble, limits: ai.limits, claude: ai.claude, codex: ai.codex });
  $('aiUseOn').addEventListener('change', (e) => { ai.use = e.target.checked; showAi(); saveAi(); });
  $('aiBubbleOn').addEventListener('change', (e) => { ai.bubble = e.target.checked; showAi(); saveAi(); });
  $('aiTokensOn').addEventListener('change', (e) => { ai.tokens = e.target.checked; showAi(); saveAi(); });
  $('aiOn').addEventListener('change', (e) => { ai.limits = e.target.checked; showAi(); saveAi(); });
  $('aiClaude').addEventListener('change', (e) => { ai.claude = e.target.checked; showAi(); saveAi(); });
  $('aiCodex').addEventListener('change', (e) => { ai.codex = e.target.checked; showAi(); saveAi(); });
  $('aiRefresh').addEventListener('click', () => {
    post({ type: 'aiRefresh' });
    $('aiRefresh').disabled = true;
    setTimeout(() => { $('aiRefresh').disabled = !ai.limits; }, 4000);
  });

  /* ---------------- Mensagens do C# ---------------- */
  function applySettings(s) {
    if (typeof s.systemDark === 'boolean') systemDark = s.systemDark;
    version = s.version || '';
    if (s.settingsTour && stI < 0) setTimeout(() => stStart(false), 600);   // primeiro contato
    fromStore = !!s.store;
    skin = s.skin || 'default';
    customThemes = Array.isArray(s.customThemes) ? s.customThemes : [];
    allowCode = !!s.allowCode;
    $('codeOn').checked = allowCode;
    $('codeStatus').hidden = !s.codeBlocked;
    if (s.codeBlocked) $('codeStatus').textContent = t('codeKilled').replace('{0}', t('codeWhy_' + s.codeBlocked));
    showSkins();
    if (s.ai) ai = s.ai;
    if (s.aiStatus) aiStatus = s.aiStatus;
    if (s.hotkey) hotkey = s.hotkey;
    if (s.water) water = s.water;
    recording = false;
    $('autostart').checked = !!s.autostart;
    $('lite').checked = !!s.lite;
    $('taskbarPanel').checked = !!s.taskbarPanel;
    $('islandOn').checked = islandOn = !!s.island;
    selectSegment($('islandStyleSeg'), s.islandStyle === 'float' ? 'float' : 'notch');
    appNotesSupported = !!s.appNotesSupported;
    $('appNotesOn').checked = !!s.appNotes;
    $('calUrl').value = s.calendarUrl || '';
    $('wxCity').value = s.weatherCity || '';
    wxOpts.show = s.weatherShow || 'both';
    wxOpts.unit = s.weatherUnit || 'auto';
    selectSegment($('wxShowSeg'), wxOpts.show);
    selectSegment($('wxUnitSeg'), wxOpts.unit);
    showAppNotes('');
    if (s.focus) focus = s.focus;
    setTheme(s.theme || 'system');
    setLanguage(s.language || 'pt');                // também redesenha atalho, água e "Sobre"
  }

  window.chrome.webview.addEventListener('message', (e) => {
    const m = e.data;
    switch (m.type) {
      case 'settings':    applySettings(m); break;
      case 'copied':      flashCopied(); break;   // Mose: kit ou código de tema copiado
      case 'themeSaveFailed': $('themeResult').hidden = false; $('themeNotes').replaceChildren(note('err', 'themeSaveFailed')); break;
      case 'page':        if (navItems.some((b) => b.dataset.page === m.page)) showPage(m.page); break;   // ex.: o coração do mixer abre "Apoiar"
      case 'systemTheme': systemDark = m.dark; applyScheme(); break;   // trocou o tema do Windows
      case 'hotkey':      hotkey = m; showHotkey(m.ok ? '' : t('hotkeyBusy')); break;   // resposta do setHotkey
      case 'water':       water = m.water; showWater(); break;          // contador mudou (mixer ou aviso)
      case 'aiLoginFail': $('aiStateClaude').textContent = t('aiSignInFail'); break;
      case 'aiStatus':    aiStatus = m.status || {}; showAi(); break;   // nova leitura do Claude / Codex
      case 'appNotes':    // resposta do setAppNotes (o Windows pode ter negado a permissão)
        $('appNotesOn').checked = !!m.on;
        showAppNotes(m.denied ? t('appNotesDenied') : '');
        break;
      case 'weatherCity': // resposta do setWeather: a cidade achada, ou erro
        $('wxSave').disabled = false;
        $('wxStatus').textContent = m.empty ? '' : m.place == null ? t(m.error === 'notFound' ? 'wxNotFound' : 'wxError')
          : t('wxOk').replace('{0}', m.place);
        $('wxStatus').classList.toggle('bad', !m.empty && m.place == null);
        setMorph($('wxSave'), !m.empty && m.place != null ? 'done' : 'idle');
        break;
      case 'calendar':    // resposta do setCalendar: quantos compromissos hoje e amanhã, ou erro
        $('calSave').disabled = false;
        $('calStatus').textContent = m.empty ? '' : m.count < 0 ? t(m.error === 'notIcs' ? 'calNotIcs' : m.error === 'https' ? 'calHttps' : 'calError')
          : t('calOk').replace('{0}', m.count);
        $('calStatus').classList.toggle('bad', !m.empty && m.count < 0);
        setMorph($('calSave'), !m.empty && m.count >= 0 ? 'done' : 'idle');
        break;
    }
  });

  document.addEventListener('contextmenu', (e) => e.preventDefault());

  post({ type: 'ready' });
})();
