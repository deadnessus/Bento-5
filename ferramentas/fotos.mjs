// Tira fotos do jogo em vários momentos, para conferir o visual sem precisar jogar. Precisa do Playwright.
// Uso: npm run fotos            (computador)     npm run fotos -- 390x844   (tamanho de celular)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), pasta = path.join(raiz, 'fotos'), [w, h] = (process.argv[2] || '1280x720').split('x').map(Number);
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const s = http.createServer((q, r) => { const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(raiz)) { r.writeHead(403); r.end(); return; } fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0, '127.0.0.1');
await new Promise((ok) => s.once('listening', ok)); fs.mkdirSync(pasta, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: w, height: h } });
let erros = 0; p.on('pageerror', (e) => { erros++; console.log('ERRO', e.message); }); p.on('console', (m) => { if (m.type() === 'error') { erros++; console.log('ERRO', m.text()); } });
await p.addInitScript(() => { window.__parado = true; }); await p.goto(`http://127.0.0.1:${s.address().port}/?robo&qualidade=alta`); await p.waitForFunction('window.__reta', null, { timeout: 120000 });
const cenas = {
  menu: () => window.__reta.passar(30),
  largada: () => { document.getElementById('btn-fugir').click(); window.__reta.passar(70); },
  freada: () => { const R = window.__reta; window.__piloto = () => ({ freio: true, dir: 0.8 }); R.passar(30); window.__piloto = null; },
  chuva: () => { const R = window.__reta; R.sair?.(); Object.assign(R.salvo, { ceu: 'noite', tempo: 'chuva' }); R.jogar(); R.passar(90); },
  perto: () => { const R = window.__reta; R.j.policias.push(...[1, 2].map((i) => ({ ...R.j.policias[0], id: 90 + i }))); R.j.policias.forEach((q, i) => { q.s = R.j.s + [-9, -13, -19][i % 3]; q.x = R.j.x + [2.6, -2.6, 0.4][i % 3]; q.v = R.j.v; }); R.passar(6); },
  pego: () => { const R = window.__reta; R.j.policias[0].s = R.j.s - 4.2; R.j.policias[0].x = R.j.x; R.passar(280); },
  replay: () => { const R = window.__reta; R.verReplay(); R.passar(60); },
  corrida: () => { const R = window.__reta; Object.assign(R.salvo, { ceu: 'sol', tempo: 'seco' }); R.correr({ pilotos: 16, semente: 5 }); R.passar(150); },
  caixas: () => { const R = window.__reta, j = R.j, k = j.caixas[0].s - 26 - j.s; j.largada = 0.001; R.passar(1); for (const c of j.corredores) { c.s += k; c.v = 40; } R.mundo.base = null; R.passar(4); },
  chegada: () => { const R = window.__reta, j = R.j, k = j.pista.chegada - 60 - j.s; for (const c of j.corredores) { c.s += k; c.v = 45; } j.volta = 3; R.mundo.base = null; R.passar(260); },
};
for (const [n, f] of Object.entries(cenas)) { await p.evaluate(f); await p.evaluate(() => { const R = window.__reta; R.ver(); R.ver(); if (R.estado === 'jogo') R.hud.mostrar(1); }); await p.screenshot({ path: path.join(pasta, `${n}-${w}x${h}.png`) }); console.log(`fotos/${n}-${w}x${h}.png`); }
await b.close(); s.close(); process.exit(erros ? 1 : 0);
