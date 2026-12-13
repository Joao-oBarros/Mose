// Monta os prints do README: telas reais do Mose sobre um fundo de papel de parede, e as Configurações.
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path';
const ROOT = 'C:/Users/joaov/Documents/Mose', RAW = ROOT + '/docs/img/raw', OUT = ROOT + '/docs/img';
const exe = 'C:/Users/joaov/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe';
const b = await chromium.launch({ executablePath: exe });
const BG = 'radial-gradient(120% 120% at 20% 10%,#3b2a7a 0,#1b1640 45%,#0b0a1c 100%)';
async function comp(name, files, w, h, extra = '') {
  const imgs = files.map(([f, css]) => `<img src="data:image/png;base64,${fs.readFileSync(`${RAW}/${f}.png`).toString('base64')}" style="position:absolute;${css}">`).join('');
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await p.setContent(`<body style="margin:0;width:${w}px;height:${h}px;background:${BG};position:relative;overflow:hidden">${extra}${imgs}</body>`);
  await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/${name}.png` }); await p.close();
}
const c = (w) => `left:50%;transform:translateX(-50%);width:${w}px;`;
await comp('ilha-fechada', [['ilha-fechada', c(560) + 'top:0']], 760, 90);
await comp('ilha-aberta', [['ilha-aberta', c(560) + 'top:0']], 760, 160);
await comp('ilha-ia', [['ilha-ia', c(560) + 'top:0']], 760, 160);
await comp('ilha-agua', [['ilha-agua', c(560) + 'top:0']], 760, 160);
await comp('mixer', [['mixer', c(380) + 'top:20px']], 560, 440);
await comp('lateral', [['ilha-esquerda-aberta', 'left:0;top:0;width:560px']], 760, 560);
for (const s of ['sunset', 'miami', 'glass', 'candy']) await comp('tema-' + s, [['tema-' + s, c(560) + 'top:0']], 760, 160);
// Configurações
const MOCK = `window.__h=[];window.__posted=[];window.chrome=window.chrome||{};window.chrome.webview={addEventListener:(t,f)=>{if(t==='message')window.__h.push(f)},postMessage:m=>window.__posted.push(m)};window.__send=m=>window.__h.forEach(f=>f({data:m}));`;
for (const [pg, name] of [['general', 'config-geral'], ['island', 'config-ilha'], ['ai', 'config-ias'], ['themes', 'config-temas']]) {
  const p = await b.newPage({ viewport: { width: 900, height: 620 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  await p.addInitScript(MOCK);
  await p.goto('file:///' + ROOT + '/Mose/wwwroot/settings.html'); await p.waitForTimeout(300);
  await p.evaluate(() => __send({ type: 'settings', language: 'pt', theme: 'dark', version: '0.6.0', island: true, taskbarPanel: true }));
  await p.waitForTimeout(500);
  await p.click(`.nav-item[data-page="${pg}"]`); await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/${name}.png` }); await p.close();
}
await b.close(); console.log('ok');
