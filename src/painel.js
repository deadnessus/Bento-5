// O painel do carro, no estilo dos simuladores de corrida: uma barra de giros curva, a marcha grande no meio, os km/h e o
// tempo da volta, tudo em SVG. Também o mapa: na corrida, o circuito visto de cima (SVG); na fuga, a avenida de lado (canvas).
// Atualiza umas 20 vezes por segundo e só mexe no que mudou, para não pesar no celular.
import { FISICA, PONTE, CHICANE } from './config.js';
import { altura, centroDoBox, vistaDeCima, naPonte, ilha } from './pista.js';
import { psi } from './dinamica.js';

const C = { branco: '#f3f7f1', fraco: '#ffffff80', fundo: '#0c0e12a6', amarelo: '#ffb52e', vermelho: '#ff4136', azul: '#6fc8ff' };
const limitar = (v, a, b) => Math.min(b, Math.max(a, v)), NS = 'http://www.w3.org/2000/svg';

class Quadro { // um canvas que acompanha o tamanho dele na tela
  constructor(el) { this.el = el; this.x = el.getContext('2d'); }
  comecar() { const r = Math.min(2, devicePixelRatio || 1), w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return false; if (this.el.width !== Math.round(w * r) || this.el.height !== Math.round(h * r)) { this.el.width = Math.round(w * r); this.el.height = Math.round(h * r); } this.x.setTransform(r, 0, 0, r, 0, 0); this.x.clearRect(0, 0, w, h); this.w = w; this.h = h; return true; }
  texto(t, x, y, tam, cor = C.branco, alinha = 'center', peso = 900) { const c = this.x; c.font = `${peso} ${tam}px Roboto, system-ui, sans-serif`; c.textAlign = alinha; c.textBaseline = 'alphabetic'; c.fillStyle = cor; c.fillText(t, x, y); }
  caixa(x, y, w, h, r, cor) { const c = this.x; c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = cor; c.fill(); }
}

/** Escreve num elemento só quando o valor mudou. */
class Peca { constructor(el) { this.el = el; this.v = {}; } por(k, v) { if (this.v[k] === v) return; this.v[k] = v; k === 'texto' ? (this.el.textContent = v) : this.el.setAttribute(k, v); } }

const X0 = 24, LARG = 432, CIMA = 27, Y0 = 41, yArco = (p, d = 0) => Y0 + d - 4 * CIMA * p * (1 - p), arco = (d, a = 0, b = 1) => { const n = 24; let s = ''; for (let i = 0; i <= n; i++) { const p = a + ((b - a) * i) / n; s += `${i ? 'L' : 'M'}${(X0 + LARG * p).toFixed(1)} ${yArco(p, d).toFixed(1)}`; } return s; }; // o arco: x anda junto com o giro
const GOMOS = 32, FIM = Math.round(GOMOS * 0.8625), BARRAS = [['pneus', 'Pneus'], ['freio', 'Freio'], ['motor', 'Motor'], ['gas', 'Gasolina'], ['nitro', 'Nitro']];
const cronometro = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${String(Math.floor((t * 1000) % 1000)).padStart(3, '0')}`;

export class Painel {
  constructor(tele, circuito, faixa) { this.svg = tele; this.ci = circuito; this.m = new Quadro(faixa); this.n = 0; this.cor = () => '#fff'; this.montar(); }
  desenhar(j, dt, tempo) { this.n -= dt; if (this.n > 0) return; this.n = 0.045; this.telemetria(j, tempo); if (j.corrida) this.tracado(j); else this.mapa(j, tempo); }

  /** O painel: um arco de gomos (o conta-giros) com o ponteiro vermelho, e embaixo a marcha, os km/h e o tempo da volta. */
  montar() {
    const gomo = (i) => { const f = 0.0062, a = (i + f * GOMOS) / GOMOS, b = (i + 1 - f * GOMOS) / GOMOS, P = [[a, 0], [b, 0], [b, 13], [a, 13]].map(([p, d]) => { const s = (-4 * CIMA * (1 - 2 * p)) / LARG, l = Math.hypot(1, s); return `${(X0 + LARG * p - (d * s) / l).toFixed(1)} ${(yArco(p) + d / l).toFixed(1)}`; }); return `<path id="p-g${i}" class="gomo${i >= FIM ? ' alto' : ''}" d="M${P.join('L')}Z"/>`; };
    this.svg.innerHTML = `<defs><clipPath id="corte-turbo"><rect id="p-turbo" x="0" y="-20" width="0" height="120"/></clipPath><linearGradient id="p-tinta" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15181d" stop-opacity=".78"/><stop offset="1" stop-color="#090b0e" stop-opacity=".90"/></linearGradient></defs>
<path class="fundo" d="M2 44Q2 32 14 27Q240 -26 466 27Q478 32 478 44V152H2Z"/>
${Array.from({ length: GOMOS }, (_, i) => gomo(i)).join('')}
<path class="turbo0" d="${arco(19)}"/><path class="turbo" clip-path="url(#corte-turbo)" d="${arco(19)}"/>
<g id="p-agulha"><path class="halo" d="M0 -5V20"/><path class="fio" d="M0 -5V20"/></g>
<text class="rot" x="24" y="98">RPM</text><text id="p-abs" class="luz" x="24" y="80">ABS</text><text id="p-tc" class="luz" x="52" y="80">TC</text>
<path class="risco" d="M131 66L143 104M335 104L347 66"/>
<text id="p-marcha" x="177" y="102">1</text><text id="p-kmh" x="276" y="100">0</text><text class="uni" x="282" y="100">km/h</text>
<text id="p-rotulo" class="rot dir" x="456" y="78">Volta</text><text id="p-volta" x="456" y="99">0:00.000</text>
${BARRAS.map(([k, n], i) => { const x = 24 + i * 88; return `<text class="nome" id="p-n-${k}" x="${x}" y="127">${n}</text><rect class="caixa" x="${x}" y="133" width="80" height="4" rx="2"/><rect id="p-${k}" x="${x}" y="133" width="80" height="4" rx="2"/>`; }).join('')}`;
    this.p = {}; for (const e of this.svg.querySelectorAll('[id]')) this.p[e.id.slice(2)] = new Peca(e);
  }

  telemetria(j, tempo) {
    const p = this.p, mo = j.motor, r = limitar(mo.rpm / 8000, 0, 1), k = mo.rpm / FISICA.corte, alto = k > 0.965, n = Math.round(r * GOMOS);
    for (let i = 0; i < GOMOS; i++) p[`g${i}`].por('class', `gomo${i >= FIM ? ' alto' : ''}${i < n ? ' on' : ''}${i < n && i >= n - 2 ? ' ponta' : ''}`);
    { const s = (-4 * CIMA * (1 - 2 * r)) / LARG; p.agulha.por('transform', `translate(${(X0 + LARG * r).toFixed(1)} ${yArco(r).toFixed(1)}) rotate(${((Math.atan(s) * 180) / Math.PI).toFixed(1)})`); }
    p.turbo.por('width', (X0 + LARG * limitar(mo.turbo, 0, 1)).toFixed(0)); p.marcha.por('texto', mo.re ? 'R' : String(mo.marcha)); p.marcha.por('class', alto ? 'corte' : '');
    p.kmh.por('texto', String(Math.round(Math.abs(j.v) * 3.6))); p.abs.por('class', `luz${j.abs ? ' tem' : ''}${j.luzAbs > 0 ? ' on' : ''}`); p.tc.por('class', `luz${j.ctrl ? ' tem' : ''}${j.luzCtrl > 0 ? ' on' : ''}`);
    if (j.corrida) { p.rotulo.por('texto', `Volta ${Math.min(j.volta, j.pista.voltas)}`); p.volta.por('texto', cronometro(j.tVolta || 0)); } else { p.rotulo.por('texto', `Km ${(j.km || 0) + 1}`); p.volta.por('texto', cronometro(j.t - (j.tKm || 0))); }
    const barra = (q, v, c, mal) => { p[q].por('width', (80 * limitar(v, 0, 1)).toFixed(1)); p[q].por('fill', c); p[`n-${q}`].por('class', `nome${mal ? ' mal' : ''}`); }, pisca = Math.sin(tempo * 7) > 0, f = j.forca, fr = limitar((j.freio - 60) / 820, 0, 1), ct = (j.calor[2] + j.calor[3]) / 2;
    barra('pneus', 1 - j.gasto * 0.85, ct < 62 ? '#8fc4ea' : ct < 118 ? C.branco : ct < 135 ? C.amarelo : C.vermelho, j.gasto > 0.6); barra('freio', fr, fr > 0.5 ? C.vermelho : fr > 0.25 ? C.amarelo : C.branco, j.freio > FISICA.freioCansa); barra('motor', f, f > 0.6 ? C.branco : f > 0.3 ? C.amarelo : C.vermelho, f < 0.35); barra('gas', j.tanque, j.tanque < 0.18 && pisca ? C.vermelho : j.tanque < 0.3 ? C.amarelo : C.branco, j.tanque < 0.18); barra('nitro', j.nitro, C.azul);
    this.svg.dataset.psi = psi(mo).toFixed(0);
  }

  /** O circuito visto de cima, só com o contorno da pista: onde a rua se divide, as pontes, a largada, os outros pilotos e você (o ponto branco). */
  tracado(j) {
    let M = this.vista; if (!M || M.p !== j.pista) {
      const L = vistaDeCima(j.pista), X = L.map((g) => g[0]), Y = L.map((g) => -g[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), k = 178 / Math.max(x1 - x0, y1 - y0), T = L.map(([x, y, s]) => [100 + (x - (x0 + x1) / 2) * k, 100 + (-y - (y0 + y1) / 2) * k, s]);
      const linha = (se, lado = 0) => { let d = '', on = false; T.forEach(([x, y, s], i) => { if (!se(s)) { on = false; return; } if (lado) { const n = T[Math.min(T.length - 1, i + 1)], a = T[Math.max(0, i - 1)], dx = n[0] - a[0], dy = n[1] - a[1], z = Math.hypot(dx, dy) || 1, e = lado * ilha(s) * 0.62; x -= (dy / z) * e; y += (dx / z) * e; } d += `${on ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; on = true; }); return d; };
      const ruas = linha((s) => ilha(s) < 1.5) + linha((s) => ilha(s) > 0, 1) + linha((s) => ilha(s) > 0, -1), [a, b] = T, z = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / z, ny = (b[0] - a[0]) / z;
      this.ci.innerHTML = `<path class="sombra" d="${ruas}"/><path class="borda" d="${ruas}"/><path class="rua" d="${ruas}"/><path class="ponte" d="${linha((s) => naPonte(s, 24))}"/><path class="largada" d="M${a[0] - nx * 9} ${a[1] - ny * 9}L${a[0] + nx * 9} ${a[1] + ny * 9}"/>`;
      M = this.vista = { p: j.pista, T, k, quem: new Map() }; const g = document.createElementNS(NS, 'g'); this.ci.append(g); for (const c of [...j.corredores].filter((c) => c !== j)) { const o = document.createElementNS(NS, 'circle'); o.setAttribute('r', 4.6); g.append(o); M.quem.set(c.id, new Peca(o)); }
      const eu = document.createElementNS(NS, 'g'); eu.innerHTML = '<circle class="halo" r="13"/><circle class="eu" r="7"/>'; this.ci.append(eu); M.eu = new Peca(eu);
    }
    const p = j.pista, T = M.T, em = (s) => { const i = ((((s - p.largada) % p.volta) + p.volta) % p.volta) / 32, n = Math.min(T.length - 2, Math.floor(i)), k = i - n; return [T[n][0] + (T[n + 1][0] - T[n][0]) * k, T[n][1] + (T[n + 1][1] - T[n][1]) * k]; };
    for (const c of j.corredores) if (c !== j) { const o = M.quem.get(c.id), [x, y] = em(c.s); if (!o) continue; o.por('cx', x.toFixed(1)); o.por('cy', y.toFixed(1)); o.por('fill', this.cor(c)); }
    const [x, y] = em(j.s); M.eu.por('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  }

  // A rua vista de lado: a polícia atrás, você, e o que vem pela frente (pontes, box, bloqueio, tanque, cones e bandeira)
  mapa(j, tempo) {
    const q = this.m; if (!q.comecar()) return; const c = q.x, { w, h } = q, xe = w * 0.24, X = (s) => { const d = s - j.s; return d < 0 ? xe + (d / 110) * (xe - 8) : xe + (d / 900) * (w - xe - 8); }, chao = h - 7, Y = (s) => chao - (altura(s) / PONTE.alt) * (h * 0.42);
    q.caixa(0, 0, w, h, 9, C.fundo); const am = j.amarela; if (am) { const a = limitar(X(am.ini), 4, w - 4), b = limitar(X(am.fim), 4, w - 4); if (b > a) q.caixa(a, 3, b - a, h - 6, 4, '#ffc21a55'); }
    c.beginPath(); for (let i = 0; i <= 70; i++) { const x = 6 + ((w - 12) * i) / 70, s = x < xe ? j.s + ((x - xe) / (xe - 8)) * 110 : j.s + ((x - xe) / (w - xe - 8)) * 900; i ? c.lineTo(x, Y(s)) : c.moveTo(x, Y(s)); } c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = C.branco; c.stroke();
    const placa = (s, t, cor, tinta) => { const x = X(s); if (x < 10 || x > w - 9) return; q.caixa(x - 8, Y(s) - 19, 16, 15, 4, cor); q.texto(t, x, Y(s) - 7.5, 12, tinta); };
    const bo = centroDoBox(j.s + 300); placa(bo, 'P', C.amarelo, '#15120a'); for (const b of j.bloqueios) placa(b.s, '✕', C.vermelho, '#fff'); for (const t of j.tanques) if (!t.estourou) placa(t.s, '!', '#ff8a1c', '#15120a'); for (const k of j.chicanes) placa(k.filas[0].s + CHICANE.vao / 2, 'S', '#ff8a1c', '#15120a');
    for (const p of j.policias) if (!p.fora) { const x = limitar(X(p.s), 6, w - 8), on = Math.sin(tempo * 9 + p.fase * 2) > 0; c.beginPath(); c.arc(x, Y(p.s) - 5, 4.6, 0, 7); c.fillStyle = on ? '#ff3b47' : '#4b8bff'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#fff'; c.stroke(); }
    c.beginPath(); c.moveTo(xe + 7, Y(j.s) - 6); c.lineTo(xe - 5, Y(j.s) - 12); c.lineTo(xe - 5, Y(j.s)); c.closePath(); c.fillStyle = C.branco; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#15120a'; c.stroke();
  }
}
