import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: 'C:/Users/joaov/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe' });
const MOCK = `window.__h=[];window.chrome={webview:{addEventListener:(t,f)=>{if(t==='message')__h.push(f)},postMessage(){}}};window.__send=(m)=>__h.forEach(f=>f({data:m}));`;
async function m(side, mode, w, h) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.addInitScript(MOCK);
  await p.goto('file:///C:/Users/joaov/Documents/Mose/Mose/wwwroot/island.html'); await p.waitForTimeout(200);
  await p.evaluate(([side, mode]) => { __send({ type: 'settings', language: 'pt', skin: 'default', side, pomodoro: false });
    __send({ type: 'media', media: { title: 'x', artist: 'y', playing: true, duration: 200, position: 10, updatedAt: Date.now() } });
    __send({ type: 'ai', on: true, providers: [{ id: 'claude', name: 'Claude', status: 'ok', windows: [{ id: 'session', used: .46 }] }, { id: 'codex', name: 'Codex', status: 'ok', windows: [{ id: 'session', used: .18 }] }] });
    __send({ type: 'water', water: { enabled: true, goalMl: 2000, cupMl: 250, todayMl: 1250 } }); __send({ type: 'sound', on: true });
    __send({ type: 'mode', mode, seq: 1 }); }, [side, mode]);
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => { const R = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    return { shape: R('.shape-svg path') || R('.shape'), next: R('#pageNext'), rings: [...document.querySelectorAll('#miniAi .ai-ring')].map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width)]; }), clock: R('#clock'), grip: R('#grip') }; });
  console.log(side || 'top', mode, JSON.stringify(r)); await p.close();
}
await m('', 'closed', 560, 300); await m('', 'open', 560, 300); await m('left', 'closed', 560, 560);
await b.close();
