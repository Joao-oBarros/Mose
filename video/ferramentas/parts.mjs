import fs from 'node:fs';
const s = fs.readFileSync(process.argv[2], 'utf8').split('\n')[1];
const fix = (x) => x.replace(/(<rect [^>]*?)>/g, '$1/>').replace(/<\/rect>/g, '');
const body = s.match(/<g class="px-body">([\s\S]*?)<g class="px-hat">/)[1];
const grp = (k) => {
  const i = s.indexOf(`<g class="pe pe-${k}">`);
  const j = s.indexOf('</g>', i);
  return s.slice(i + `<g class="pe pe-${k}">`.length, j);
};
const out = { body: fix(body), open: fix(grp('open')), happy: fix(grp('happy')), blink: fix(grp('blink')), half: fix(grp('half')) };
fs.writeFileSync(process.argv[3], JSON.stringify(out, null, 1));
console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));
