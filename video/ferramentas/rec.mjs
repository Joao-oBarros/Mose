// Grava as animações reais do Mose (wwwroot) quadro a quadro, com o relógio sob controle:
// o JavaScript anda pelo relógio do Playwright e as animações/transições do CSS são posicionadas a cada quadro.
// Saída: uma pasta de PNGs (com transparência) por clipe, e depois um .webm com alfa (ffmpeg).
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = 'C:/Users/joaov/Documents/Mose/Mose/wwwroot';
const OUT = path.resolve(process.argv[2]);
const ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const FPS = 30, DT = 1000 / FPS;
const exe = 'C:/Users/joaov/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe';
const FFMPEG = 'C:/Users/joaov/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.2-full_build/bin/ffmpeg.exe';
const T0 = new Date('2026-11-18T16:20:00-03:00').getTime();

const MOCK = `
  window.__h = [];
  window.chrome = window.chrome || {};
  window.chrome.webview = { addEventListener: (t, f) => { if (t === 'message') window.__h.push(f); }, postMessage: () => {} };
  window.__send = (m) => window.__h.forEach((f) => f({ data: m }));
  window.__step = (dt) => {
    for (const a of document.getAnimations()) {
      if (a.__own === undefined) { a.pause(); a.__own = dt; } else a.__own += dt;
      try { a.currentTime = a.__own; } catch {}
    }
  };
`;
const H = 3600e3;
const AI = { type: 'ai', on: true, providers: [
  { id: 'claude', name: 'Claude', plan: 'Pro', status: 'ok', windows: [
    { id: 'session', used: 0.46, resetsAt: T0 + 2.4 * H }, { id: 'week', used: 0.21, resetsAt: T0 + 80 * H } ] },
  { id: 'codex', name: 'Codex', plan: 'Plus', status: 'ok', windows: [
    { id: 'session', used: 0.18, resetsAt: T0 + 3.1 * H }, { id: 'week', used: 0.09, resetsAt: T0 + 90 * H } ] },
] };
const COVER = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a59"/><stop offset=".55" stop-color="#c2417a"/><stop offset="1" stop-color="#3b2a7a"/></linearGradient></defs><rect width="200" height="200" fill="url(#g)"/><circle cx="140" cy="70" r="34" fill="#ffd28a" opacity=".9"/></svg>')}`;
const MEDIA = { type: 'media', media: { title: 'Fim de tarde', artist: 'Lua Clara', album: '', app: 'Spotify', playing: true, canPrev: true, canNext: true, cover: COVER, position: 74, duration: 212, updatedAt: T0 } };
const WATER = { enabled: true, goalMl: 2000, intervalMin: 60, cupMl: 250, todayMl: 1250 };

const browser = await chromium.launch({ executablePath: exe });

// Grava um clipe: setup(page) prepara; events = [[segundos, async (page) => ...]]; clip = área {x,y,width,height}
async function record(name, { file, w, h, clip, secs, setup, events = [], level = true }) {
  if (ONLY && !ONLY.includes(name)) return;
  const dir = path.join(OUT, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, colorScheme: 'dark' });
  const p = await ctx.newPage();
  await p.clock.install({ time: T0 });
  await p.addInitScript(MOCK);
  await p.goto('file:///' + ROOT + '/' + file);
  await p.waitForLoadState('load');
  await p.clock.runFor(50);
  await setup(p);
  // deixa assentar (carregar CSS do tema, fontes) antes do 1º quadro
  for (let i = 0; i < 40; i++) { await p.clock.runFor(DT); await p.evaluate((d) => __step(d), DT); }
  await p.waitForTimeout(250);
  await p.evaluate(() => document.fonts.ready);
  const n = Math.round(secs * FPS);
  const ev = events.slice().sort((a, b) => a[0] - b[0]);
  let k = 0;
  for (let f = 0; f < n; f++) {
    const t = f / FPS;
    while (k < ev.length && ev[k][0] <= t + 1e-6) { await ev[k][1](p, t); k++; }
    if (level) await p.evaluate((f) => __send({ type: 'level', v: 0.35 + 0.45 * Math.abs(Math.sin(f * 0.7)) * Math.abs(Math.cos(f * 0.23)) }), f);
    await p.clock.runFor(DT);
    await p.evaluate((d) => __step(d), DT);
    await p.screenshot({ path: path.join(dir, String(f).padStart(4, '0') + '.png'), omitBackground: true, clip });
  }
  await ctx.close();
  // PNGs → webm com transparência
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'),
    '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '18', '-row-mt', '1', '-auto-alt-ref', '0', path.join(OUT, name + '.webm')]);
  console.log(name, n, 'quadros');
}

const islandSetup = (opts = {}) => async (p) => {
  await p.evaluate(([o, AI, MEDIA, WATER]) => {
    __send({ type: 'settings', language: 'pt', skin: o.skin || 'default', side: o.side || '', bottom: !!o.bottom, pomodoro: false, stowOpacity: .5 });
    __send({ type: 'battery', percent: 82, charging: false, present: true });
    __send(MEDIA); __send(AI);
    __send({ type: 'sound', on: o.sound !== false });
    __send({ type: 'water', water: WATER });
    __send({ type: 'mode', mode: o.mode || 'closed', seq: 1 });
  }, [opts, AI, MEDIA, WATER]);
};
const mode = (m) => (p) => p.evaluate((m) => __send({ type: 'mode', mode: m, seq: 2 }), m);
const turn = () => (p) => p.click('#pageNext', { force: true });

// Área da ilha: janela de 560×300 (topo); a ilha fica centrada no alto
const TOP = { file: 'island.html', w: 560, h: 300, clip: { x: 80, y: 0, width: 400, height: 170 } };

await record('ilha-abre', { ...TOP, secs: 2.2, setup: islandSetup({ mode: 'closed' }), events: [[0.5, mode('open')]] });
await record('ilha-paginas', { ...TOP, secs: 3.6, setup: islandSetup({ mode: 'open' }), events: [[0.6, turn()], [2.0, turn()]] });
await record('ilha-fecha', { ...TOP, secs: 2.0, setup: async (p) => { await islandSetup({ mode: 'open' })(p); await p.evaluate(() => document.getElementById('pageNext').click()); await p.clock.runFor(800); await p.evaluate(() => document.getElementById('pageNext').click()); await p.clock.runFor(800); }, events: [[0.6, mode('closed')]] });
await record('ilha-aberta', { ...TOP, secs: 4.0, setup: islandSetup({ mode: 'open' }) });
await record('ilha-fechada', { ...TOP, secs: 4.0, setup: islandSetup({ mode: 'closed' }) });
await record('ilha-esquerda', { file: 'island.html', w: 560, h: 560, clip: { x: 0, y: 80, width: 400, height: 400 }, secs: 2.4, setup: islandSetup({ mode: 'closed', side: 'left' }), events: [[0.5, mode('open')]] });
for (const s of ['snowy', 'sunset', 'miami', 'candy', 'glass', 'sleigh']) {
  await record('tema-' + s, { ...TOP, secs: 2.0, setup: islandSetup({ mode: 'open', skin: s }) });
}
await record('ilha-mascote', { ...TOP, secs: 2.6, level: false, setup: islandSetup({ mode: 'closed', sound: false }), events: [[0.3, (p) => p.evaluate(() => __send({ type: 'pet', on: true, ms: 0 }))]] });

// Mixer: abre, baixa o Spotify, sobe a Chamada, silencia o Jogo
const ic = (c, d) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96"><rect x="1" y="1" width="22" height="22" rx="6" fill="${c}"/><path d="${d}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
const ICONS = {
  spotify: ic('#1ed760', 'M8 9.5c3-1 6-.8 8.5.6M8.5 12.5c2.5-.7 4.8-.5 6.8.5M9 15.3c2-.5 3.7-.3 5.2.4'),
  web: ic('#4c8dff', 'M12 5.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M5.5 12h13M12 5.5c2 2 2 11 0 13M12 5.5c-2 2-2 11 0 13'),
  call: ic('#7b6cff', 'M6.5 8.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-4l-3 2.5v-2.5a2 2 0 0 1-2-2z'),
  game: ic('#ff8a3d', 'M7.5 10h9a3 3 0 0 1 3 3v1a2 2 0 0 1-3.5 1.3L14.5 14h-5L8 15.3A2 2 0 0 1 4.5 14v-1a3 3 0 0 1 3-3zM8.5 12v2M7.5 13h2M15 12.5h.01M16.5 13.5h.01'),
};
const mix = { spotify: 0.72, web: 0.38, call: 0.45, game: 0.5, gameMuted: false };
const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
const KEYS = [  // [início, fim, campo, de, para]
  [1.3, 2.3, 'spotify', 0.72, 0.28],
  [2.9, 3.8, 'call', 0.45, 0.92],
];
const cursor = [];
async function mixerState(p, t) {
  for (const [a, b, k, from, to] of KEYS) mix[k] = from + (to - from) * ease((t - a) / (b - a));
  mix.gameMuted = t >= 4.55;
  const drag = KEYS.find(([a, b]) => t >= a - 0.12 && t <= b + 0.1);
  await p.evaluate((id) => document.querySelectorAll("#apps > .row").forEach((r) => r.classList.toggle("dragging", r.dataset.id === id)), drag ? drag[2] : "");
  await p.evaluate(([m, I, t]) => {
    __send({ type: 'state', master: { volume: 0.72, muted: false }, mic: null, output: null, apps: [
      { id: 'spotify', name: 'Spotify', volume: m.spotify, muted: false, active: true, icon: I.spotify },
      { id: 'web', name: 'Navegador', volume: m.web, muted: false, active: true, icon: I.web },
      { id: 'call', name: 'Chamada', volume: m.call, muted: false, active: true, icon: I.call },
      { id: 'game', name: 'Jogo', volume: m.game, muted: m.gameMuted, active: true, icon: I.game },
    ] });
    const s = (x) => Math.abs(Math.sin(t * 9 + x)) * 0.6 + 0.2;
    __send({ type: 'peaks', master: s(0) * 0.9, mic: 0, apps: { spotify: s(1) * m.spotify, web: s(2) * m.web * 0.6, call: s(3) * m.call, game: m.gameMuted ? 0 : s(4) * 0.5 } });
  }, [mix, ICONS, t]);
  // onde está cada bolinha (thumb) e o botão de silenciar do Jogo: o cursor do vídeo mira aqui
  const pos = await p.evaluate(() => {
    const out = {};
    document.querySelectorAll('#apps > *').forEach((row) => {
      const id = row.dataset.id; const th = row.querySelector('.slider-thumb');
      const mute = row.querySelector('.mute');
      const r = th ? th.getBoundingClientRect() : null; const v = 0;
      out[id] = { thumb: r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }, v, mute: mute && (() => { const b = mute.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; })() };
    });
    return out;
  });
  cursor.push({ t, pos });
}
const mixerEvents = [];
for (let f = 0; f < 6.4 * FPS; f++) mixerEvents.push([f / FPS, (p, t) => mixerState(p, t)]);
await record('mixer', {
  file: 'index.html', w: 380, h: 560, clip: { x: 0, y: 0, width: 380, height: 520 }, secs: 6.4, level: false,
  setup: async (p) => {
    await p.evaluate((W) => __send({ type: 'settings', language: 'pt', theme: 'dark', systemDark: true, skin: 'default', glass: false, lite: false, water: W }), WATER);
    await mixerState(p, 0); cursor.length = 0;
  },
  events: [[0.15, (p) => p.evaluate(() => __send({ type: 'open' }))], ...mixerEvents],
});
if (cursor.length) fs.writeFileSync(path.join(OUT, 'mixer-cursor.json'), JSON.stringify(cursor));

await browser.close();
console.log('ok');
