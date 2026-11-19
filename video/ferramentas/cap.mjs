// Captura as telas reais do Mose (wwwroot) num navegador, com um C# de mentira mandando os estados.
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';

const ROOT = 'C:/Users/joaov/Documents/Mose/Mose/wwwroot';
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });
const exe = 'C:/Users/joaov/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe';

const MOCK = `
  window.__h = []; window.__posted = [];
  window.chrome = window.chrome || {};
  window.chrome.webview = {
    addEventListener: (t, f) => { if (t === 'message') window.__h.push(f); },
    postMessage: (m) => window.__posted.push(m),
  };
  window.__send = (m) => window.__h.forEach((f) => f({ data: m }));
`;

const now = Date.now();
const H = 3600e3;
const AI = { type: 'ai', on: true, providers: [
  { id: 'claude', name: 'Claude', plan: 'Pro', status: 'ok', windows: [
    { id: 'session', used: 0.46, resetsAt: now + 2.4 * H }, { id: 'week', used: 0.21, resetsAt: now + 80 * H } ] },
  { id: 'codex', name: 'Codex', plan: 'Plus', status: 'ok', windows: [
    { id: 'session', used: 0.18, resetsAt: now + 3.1 * H }, { id: 'week', used: 0.09, resetsAt: now + 90 * H } ] },
] };

function cover() {
  // capa de exemplo (degradê), feita aqui mesmo
  return `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a59"/><stop offset=".55" stop-color="#c2417a"/><stop offset="1" stop-color="#3b2a7a"/></linearGradient></defs><rect width="200" height="200" fill="url(#g)"/><circle cx="140" cy="70" r="34" fill="#ffd28a" opacity=".9"/></svg>')}`;
}
const MEDIA = { type: 'media', media: { title: 'Fim de tarde', artist: 'Lua Clara', album: '', app: 'Spotify', playing: true, canPrev: true, canNext: true, cover: cover(), position: 74, duration: 212 } };

const browser = await chromium.launch({ executablePath: exe });

async function island(name, { skin = 'default', side = 'top', mode = 'open', page = 'media', w = 560, h = 300 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3 });
  const p = await ctx.newPage();
  await p.addInitScript(MOCK);
  await p.goto('file:///' + ROOT + '/island.html');
  await p.waitForTimeout(300);
  await p.evaluate(([skin, side, AI, MEDIA]) => {
    __send({ type: 'settings', language: 'pt', skin, side: side === 'top' || side === 'bottom' ? '' : side, bottom: side === 'bottom', pomodoro: false, stowOpacity: .5 });
    __send({ type: 'battery', percent: 82, charging: false, present: true });
    MEDIA.media.updatedAt = Date.now(); __send(MEDIA);
    __send(AI);
    __send({ type: 'sound', on: true });
    __send({ type: 'water', water: { enabled: true, goalMl: 2000, intervalMin: 60, cupMl: 250, todayMl: 1250 } });
  }, [skin, side, AI, MEDIA]);
  await p.evaluate((m) => __send({ type: 'mode', mode: m, seq: 1 }), mode);
  if (mode === 'open' && page !== 'media') {
    for (let i = 0; i < 6; i++) {
      const vis = await p.evaluate((pg) => { const s = document.querySelector(`.page[data-page="${pg}"]`); return s && !s.hidden && !s.classList.contains("off"); }, page);
      if (vis) break;
      await p.click('#pageNext', { force: true }).catch(() => {});
      await p.waitForTimeout(700);
    }
  }
  for (let i = 0; i < 12; i++) { await p.evaluate((v) => __send({ type: 'level', v }), 0.3 + 0.5 * Math.abs(Math.sin(i))); await p.waitForTimeout(60); }
  await p.waitForTimeout(1400);
  await p.screenshot({ path: path.join(OUT, name + '.png'), omitBackground: true });
  await ctx.close();
}

async function mixer(name, { skin = 'default' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 380, height: 640 }, deviceScaleFactor: 3, colorScheme: 'dark' });
  const p = await ctx.newPage();
  await p.addInitScript(MOCK);
  await p.goto('file:///' + ROOT + '/index.html');
  await p.waitForTimeout(300);
  await p.evaluate((skin) => { const ic = (c, d) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96"><rect x="1" y="1" width="22" height="22" rx="6" fill="${c}"/><path d="${d}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
    __send({ type: 'settings', language: 'pt', theme: 'dark', systemDark: true, skin, glass: false, lite: false,
      water: { enabled: true, goalMl: 2000, intervalMin: 60, cupMl: 250, todayMl: 1250 } });
    __send({ type: 'state', master: { volume: 0.72, muted: false }, mic: null, output: null, apps: [
      { id: 'spotify', name: 'Spotify', volume: 0.64, muted: false, active: true, icon: ic('#1ed760','M8 9.5c3-1 6-.8 8.5.6M8.5 12.5c2.5-.7 4.8-.5 6.8.5M9 15.3c2-.5 3.7-.3 5.2.4') },
      { id: 'chrome', name: 'Navegador', volume: 0.38, muted: false, active: true, icon: ic('#4c8dff','M12 5.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M5.5 12h13M12 5.5c2 2 2 11 0 13M12 5.5c-2 2-2 11 0 13') },
      { id: 'discord', name: 'Chamada', volume: 0.85, muted: false, active: true, icon: ic('#7b6cff','M6.5 8.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-4l-3 2.5v-2.5a2 2 0 0 1-2-2z') },
      { id: 'game', name: 'Jogo', volume: 0.5, muted: true, active: true, icon: ic('#ff8a3d','M7.5 10h9a3 3 0 0 1 3 3v1a2 2 0 0 1-3.5 1.3L14.5 14h-5L8 15.3A2 2 0 0 1 4.5 14v-1a3 3 0 0 1 3-3zM8.5 12v2M7.5 13h2M15 12.5h.01M16.5 13.5h.01') },
    ] });
    __send({ type: 'open' });
  }, skin);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: path.join(OUT, name + '.png'), omitBackground: true });
  await ctx.close();
}

await island('ilha-fechada', { mode: 'closed' });
await island('ilha-aberta', {});
await island('ilha-ia', { page: 'ai' });
await island('ilha-agua', { page: 'water' });
await island('ilha-esquerda-fechada', { side: 'left', mode: 'closed', w: 300, h: 560 });
await island('ilha-esquerda-aberta', { side: 'left', w: 560, h: 560 });
await island('ilha-baixo-aberta', { side: 'bottom' });
for (const s of ['snowy', 'sunset', 'miami', 'glass', 'candy', 'christmas', 'sleigh']) await island('tema-' + s, { skin: s });
await mixer('mixer');
await mixer('mixer-sunset', { skin: 'sunset' });
await browser.close();
console.log('ok');
