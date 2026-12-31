// O painel do carro, no estilo dos simuladores de corrida: uma barra de giros curva, a marcha grande no meio, os km/h e o
// tempo da volta, tudo em SVG. Também o mapa: na corrida, o circuito visto de cima (SVG); na fuga, a avenida de lado (canvas).
// Atualiza umas 20 vezes por segundo e só mexe no que mudou, para não pesar no celular.
import { FISICA, PONTE, CHICANE } from './config.js';
import { altura, centroDoBox, vistaDeCima, rumo, naPonte, ilha } from './pista.js';
import { psi } from './dinamica.js';

const C = { branco: '#f3f7f1', fraco: '#ffffff80', fundo: '#0b1220b8', trilho: '#ffffff2e', amarelo: '#ffc21a', vermelho: '#ff3b47', azul: '#35c8ff', verde: '#5fe08a' };
const limitar = (v, a, b) => Math.min(b, Math.max(a, v)), NS = 'http://www.w3.org/2000/svg';
const corDoCalor = (c) => (c < 62 ? '#5cb8ff' : c < 118 ? C.verde : c < 135 ? C.amarelo : C.vermelho);
const relogio = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')},${Math.floor((t * 10) % 10)}`;

class Quadro { // um canvas que acompanha o tamanho dele na tela
  constructor(el) { this.el = el; this.x = el.getContext('2d'); }
  comecar() { const r = Math.min(2, devicePixelRatio || 1), w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return false; if (this.el.width !== Math.round(w * r) || this.el.height !== Math.round(h * r)) { this.el.width = Math.round(w * r); this.el.height = Math.round(h * r); } this.x.setTransform(r, 0, 0, r, 0, 0); this.x.clearRect(0, 0, w, h); this.w = w; this.h = h; return true; }
  texto(t, x, y, tam, cor = C.branco, alinha = 'center', peso = 900) { const c = this.x; c.font = `${peso} ${tam}px Overpass, system-ui, sans-serif`; c.textAlign = alinha; c.textBaseline = 'alphabetic'; c.fillStyle = cor; c.fillText(t, x, y); }
  caixa(x, y, w, h, r, cor) { const c = this.x; c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = cor; c.fill(); }
}

/** Escreve num elemento só quando o valor mudou. */
class Peca { constructor(el) { this.el = el; this.v = {}; } por(k, v) { if (this.v[k] === v) return; this.v[k] = v; k === 'texto' ? (this.el.textContent = v) : this.el.setAttribute(k, v); } }

const X0 = 26, LARG = 428, arco = (d) => `M${X0} ${62 + d}Q240 ${-6 + d} ${X0 + LARG} ${62 + d}`, yArco = (p, d) => 62 + d - 136 * p * (1 - p); // a barra curva: x anda junto com o giro
const BARRAS = [['pneus', 'Pneus'], ['freio', 'Freio'], ['motor', 'Motor'], ['gas', 'Gasolina'], ['nitro', 'Nitro']];

export class Painel {
  constructor(tele, circuito, faixa) { this.svg = tele; this.ci = circuito; this.m = new Quadro(faixa); this.n = 0; this.cor = () => '#fff'; this.montar(); }
  desenhar(j, dt, tempo) { this.n -= dt; if (this.n > 0) return; this.n = 0.045; this.telemetria(j, tempo); if (j.corrida) this.tracado(j); else this.mapa(j, tempo); }

  montar() {
    const risca = Array.from({ length: 9 }, (_, i) => { const p = i / 8, x = X0 + LARG * p, y = yArco(p, 0); return `<text x="${x}" y="${y + 25}" class="mil${i >= 7 ? ' alto' : ''}">${i}</text>`; }).join('');
    this.svg.innerHTML = `<defs><clipPath id="corte-giro"><rect id="p-giro" x="0" y="-20" width="0" height="120"/></clipPath><clipPath id="corte-turbo"><rect id="p-turbo" x="0" y="-20" width="0" height="120"/></clipPath><clipPath id="corte-fim"><rect x="${X0 + LARG * 0.8625}" y="-20" width="90" height="120"/></clipPath></defs>
<path class="fundo" d="M6 66Q240 -22 474 66L474 138Q474 150 462 150L18 150Q6 150 6 138Z"/>
<path class="trilho" d="${arco(0)}"/><path class="fim" clip-path="url(#corte-fim)" d="${arco(0)}"/><path id="p-barra" clip-path="url(#corte-giro)" d="${arco(0)}"/>
<path class="turbo0" d="${arco(10)}"/><path class="turbo" clip-path="url(#corte-turbo)" d="${arco(10)}"/>${risca}
<text id="p-marcha" x="240" y="107">1</text><text id="p-abs" class="luz" x="186" y="104">ABS</text><text id="p-tc" class="luz" x="296" y="104">TC</text>
<text id="p-rotulo" class="rot" x="100" y="88">Volta</text><text id="p-volta" x="100" y="113">0:00,0</text>
<text id="p-kmh" x="398" y="106">0</text><text class="rot" x="398" y="119">km/h</text>
${BARRAS.map(([k, n], i) => { const x = 20 + i * 89.5; return `<text class="nome" id="p-n-${k}" x="${x}" y="133">${n}</text><rect class="caixa" x="${x}" y="137" width="82" height="6" rx="3"/><rect id="p-${k}" x="${x}" y="137" width="82" height="6" rx="3"/>`; }).join('')}`;
    this.p = {}; for (const e of this.svg.querySelectorAll('[id]')) this.p[e.id.slice(2)] = new Peca(e);
  }

  telemetria(j, tempo) {
    const p = this.p, mo = j.motor, r = limitar(mo.rpm / 8000, 0, 1), k = mo.rpm / FISICA.corte, alto = k > 0.965, quase = k > 0.86, cor = alto ? C.vermelho : quase ? C.amarelo : C.branco;
    p.giro.por('width', (X0 + LARG * r).toFixed(1)); p.barra.por('style', `stroke:${cor}`); p.turbo.por('width', (X0 + LARG * limitar(mo.turbo, 0, 1)).toFixed(0)); p.marcha.por('texto', mo.re ? 'R' : String(mo.marcha)); p.marcha.por('style', `fill:${alto ? C.vermelho : C.amarelo}`);
    p.kmh.por('texto', String(Math.round(Math.abs(j.v) * 3.6))); p.abs.por('class', `luz${j.abs ? ' tem' : ''}${j.luzAbs > 0 ? ' on' : ''}`); p.tc.por('class', `luz${j.ctrl ? ' tem' : ''}${j.luzCtrl > 0 ? ' on' : ''}`);
    if (j.corrida) { p.rotulo.por('texto', `Volta ${Math.min(j.volta, j.pista.voltas)}`); p.volta.por('texto', relogio(j.tVolta || 0)); } else { p.rotulo.por('texto', `Km ${(j.km || 0) + 1}`); p.volta.por('texto', relogio(j.t - (j.tKm || 0))); }
    const barra = (n, v, c, mal) => { p[n].por('width', (82 * limitar(v, 0, 1)).toFixed(1)); p[n].por('fill', c); p[`n-${n}`].por('class', `nome${mal ? ' mal' : ''}`); }, pisca = Math.sin(tempo * 7) > 0, f = j.forca, fr = limitar((j.freio - 60) / 820, 0, 1);
    barra('pneus', 1 - j.gasto * 0.85, corDoCalor((j.calor[2] + j.calor[3]) / 2), j.gasto > 0.6); barra('freio', fr, fr > 0.5 ? C.vermelho : C.amarelo, j.freio > FISICA.freioCansa); barra('motor', f, f > 0.6 ? C.verde : f > 0.3 ? C.amarelo : C.vermelho, f < 0.35); barra('gas', j.tanque, j.tanque < 0.18 && pisca ? C.vermelho : C.amarelo, j.tanque < 0.18); barra('nitro', j.nitro, C.azul);
    this.svg.dataset.psi = psi(mo).toFixed(0);
  }

  /** O circuito visto de cima: as ruas, as pontes (azul), onde a rua se divide, a largada e todos os pilotos. */
  tracado(j) {
    let M = this.vista; if (!M || M.p !== j.pista) {
      const L = vistaDeCima(j.pista), X = L.map((g) => g[0]), Y = L.map((g) => -g[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), k = 176 / Math.max(x1 - x0, y1 - y0), T = L.map(([x, y, s]) => [100 + (x - (x0 + x1) / 2) * k, 100 + (-y - (y0 + y1) / 2) * k, s]);
      const linha = (se, lado = 0) => { let d = '', on = false; T.forEach(([x, y, s], i) => { if (!se(s)) { on = false; return; } if (lado) { const n = T[Math.min(T.length - 1, i + 1)], a = T[Math.max(0, i - 1)], dx = n[0] - a[0], dy = n[1] - a[1], z = Math.hypot(dx, dy) || 1, e = lado * ilha(s) * 0.62; x -= (dy / z) * e; y += (dx / z) * e; } d += `${on ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; on = true; }); return d; };
      const ruas = linha((s) => ilha(s) < 1.5) + linha((s) => ilha(s) > 0, 1) + linha((s) => ilha(s) > 0, -1), [a, b] = T, z = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / z, ny = (b[0] - a[0]) / z;
      this.ci.innerHTML = `<rect class="fundo" width="200" height="200" rx="18"/><path class="borda" d="${ruas}"/><path class="rua" d="${ruas}"/><path class="ponte" d="${linha((s) => naPonte(s, 24))}"/><path class="largada0" d="M${a[0] - nx * 11} ${a[1] - ny * 11}L${a[0] + nx * 11} ${a[1] + ny * 11}"/><path class="largada" d="M${a[0] - nx * 11} ${a[1] - ny * 11}L${a[0] + nx * 11} ${a[1] + ny * 11}"/>`;
      M = this.vista = { p: j.pista, T, k, quem: new Map() }; const g = document.createElementNS(NS, 'g'); this.ci.append(g); for (const c of [...j.corredores].filter((c) => c !== j)) { const o = document.createElementNS(NS, 'circle'); o.setAttribute('r', 5.6); g.append(o); M.quem.set(c.id, new Peca(o)); }
      const eu = document.createElementNS(NS, 'path'); eu.setAttribute('class', 'eu'); eu.setAttribute('d', 'M0 -12L8.6 9.6L0 5L-8.6 9.6Z'); this.ci.append(eu); M.eu = new Peca(eu);
    }
    const p = j.pista, T = M.T, em = (s) => { const i = ((((s - p.largada) % p.volta) + p.volta) % p.volta) / 32, n = Math.min(T.length - 2, Math.floor(i)), k = i - n; return [T[n][0] + (T[n + 1][0] - T[n][0]) * k, T[n][1] + (T[n + 1][1] - T[n][1]) * k]; };
    for (const c of j.corredores) if (c !== j) { const o = M.quem.get(c.id), [x, y] = em(c.s); if (!o) continue; o.por('cx', x.toFixed(1)); o.por('cy', y.toFixed(1)); o.por('fill', this.cor(c)); }
    const [x, y] = em(j.s); M.eu.por('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(((rumo(j.s) - rumo(p.largada)) * 180) / Math.PI).toFixed(0)})`);
  }

  // A rua vista de lado: a polícia atrás, você, e o que vem pela frente (pontes, box, bloqueio, tanque, cones e bandeira)
  mapa(j, tempo) {
    const q = this.m; if (!q.comecar()) return; const c = q.x, { w, h } = q, xe = w * 0.24, X = (s) => { const d = s - j.s; return d < 0 ? xe + (d / 110) * (xe - 8) : xe + (d / 900) * (w - xe - 8); }, chao = h - 7, Y = (s) => chao - (altura(s) / PONTE.alt) * (h * 0.42);
    q.caixa(0, 0, w, h, 9, C.fundo); const am = j.amarela; if (am) { const a = limitar(X(am.ini), 4, w - 4), b = limitar(X(am.fim), 4, w - 4); if (b > a) q.caixa(a, 3, b - a, h - 6, 4, '#ffc21a55'); }
    c.beginPath(); for (let i = 0; i <= 70; i++) { const x = 6 + ((w - 12) * i) / 70, s = x < xe ? j.s + ((x - xe) / (xe - 8)) * 110 : j.s + ((x - xe) / (w - xe - 8)) * 900; i ? c.lineTo(x, Y(s)) : c.moveTo(x, Y(s)); } c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = C.branco; c.stroke();
    const placa = (s, t, cor, tinta) => { const x = X(s); if (x < 10 || x > w - 9) return; q.caixa(x - 8, Y(s) - 19, 16, 15, 4, cor); q.texto(t, x, Y(s) - 7.5, 12, tinta); };
    const bo = centroDoBox(j.s + 300); placa(bo, 'P', C.amarelo, '#15120a'); for (const b of j.bloqueios) placa(b.s, '✕', C.vermelho, '#fff'); for (const t of j.tanques) if (!t.estourou) placa(t.s, '!', '#ff8a1c', '#15120a'); for (const k of j.chicanes) placa(k.filas[0].s + CHICANE.vao / 2, 'S', '#ff8a1c', '#15120a');
    for (const p of j.policias) if (!p.fora) { const x = limitar(X(p.s), 6, w - 8), on = Math.sin(tempo * 9 + p.fase * 2) > 0; c.beginPath(); c.arc(x, Y(p.s) - 5, 4.6, 0, 7); c.fillStyle = on ? '#ff3b47' : '#4b8bff'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#fff'; c.stroke(); }
    c.beginPath(); c.moveTo(xe + 7, Y(j.s) - 6); c.lineTo(xe - 5, Y(j.s) - 12); c.lineTo(xe - 5, Y(j.s)); c.closePath(); c.fillStyle = C.amarelo; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#15120a'; c.stroke();
  }
}
