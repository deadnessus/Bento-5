// O painel de telemetria (conta-giros, marcha, km/h, turbo, motor, pneus, freio, gasolina) e a faixa do mapa, desenhados
// em 2D. Desenha umas 20 vezes por segundo, para não pesar no celular.
import { FISICA, PONTE, CHICANE } from './config.js';
import { altura, centroDoBox, vistaDeCima, rumo, naPonte, ilha } from './pista.js';
import { psi } from './dinamica.js';

const C = { branco: '#f3f7f1', fraco: '#ffffff80', fundo: '#0b1220b8', trilho: '#ffffff2e', amarelo: '#ffc21a', vermelho: '#ff3b47', azul: '#35c8ff', verde: '#5fe08a' };
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
const corDoCalor = (c) => (c < 62 ? '#5cb8ff' : c < 118 ? C.verde : c < 135 ? C.amarelo : C.vermelho);

class Quadro { // um canvas que acompanha o tamanho dele na tela
  constructor(el) { this.el = el; this.x = el.getContext('2d'); }
  comecar() { const r = Math.min(2, devicePixelRatio || 1), w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return false; if (this.el.width !== Math.round(w * r) || this.el.height !== Math.round(h * r)) { this.el.width = Math.round(w * r); this.el.height = Math.round(h * r); } this.x.setTransform(r, 0, 0, r, 0, 0); this.x.clearRect(0, 0, w, h); this.w = w; this.h = h; return true; }
  texto(t, x, y, tam, cor = C.branco, alinha = 'center', peso = 900) { const c = this.x; c.font = `${peso} ${tam}px Overpass, system-ui, sans-serif`; c.textAlign = alinha; c.textBaseline = 'alphabetic'; c.fillStyle = cor; c.fillText(t, x, y); }
  caixa(x, y, w, h, r, cor) { const c = this.x; c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = cor; c.fill(); }
}

export class Painel {
  constructor(tele, mapa) { this.t = new Quadro(tele); this.m = new Quadro(mapa); this.n = 0; this.cor = () => '#fff'; }
  desenhar(j, dt, tempo) { this.n -= dt; if (this.n > 0) return; this.n = 0.045; this.telemetria(j, tempo); if (j.corrida) this.tracado(j, tempo); else this.mapa(j, tempo); }

  telemetria(j, tempo) {
    const q = this.t; if (!q.comecar()) return; const c = q.x, { w, h } = q, R = Math.min(h / 2 - 3, w * 0.24), cx = w / 2, cy = h - R - 1, k = R / 60, mo = j.motor, rpm = limitar(mo.rpm / 8000, 0, 1), de = Math.PI * 0.78, ate = Math.PI * 2.22, em = (p) => de + (ate - de) * p, corte = FISICA.corte / 8000;
    q.caixa(1, cy - R * 0.80, w - 2, R * 1.80, 16 * k, C.fundo); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fillStyle = '#0b1220e6'; c.fill();
    // conta-giros
    c.lineCap = 'butt'; const arco = (a, b, r, l, cor) => { c.beginPath(); c.arc(cx, cy, r, em(a), em(b)); c.lineWidth = l; c.strokeStyle = cor; c.stroke(); };
    arco(0, 1, R - 6 * k, 8 * k, C.trilho); arco(6900 / 8000, 1, R - 6 * k, 8 * k, '#ff3b4766'); arco(0, Math.min(rpm, 6900 / 8000), R - 6 * k, 8 * k, C.branco); if (rpm > 6900 / 8000) arco(6900 / 8000, rpm, R - 6 * k, 8 * k, C.vermelho);
    for (let i = 0; i <= 8; i++) { const a = em(i / 8), r1 = R - 11 * k, r2 = R - 15 * k; c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); c.lineWidth = 1.6 * k; c.strokeStyle = i >= 7 ? C.vermelho : C.fraco; c.stroke(); }
    { const a = em(rpm), s = Math.sin(a), o = Math.cos(a); c.beginPath(); c.moveTo(cx + o * (R - 26 * k), cy + s * (R - 26 * k)); c.lineTo(cx + o * (R - 2 * k), cy + s * (R - 2 * k)); c.lineWidth = 2.6 * k; c.strokeStyle = C.amarelo; c.stroke(); }
    // turbo: arco fininho por dentro
    { const p = mo.turbo; arco(0, 1, R - 20 * k, 3 * k, '#ffffff1c'); if (p > 0.02) arco(0, p, R - 20 * k, 3 * k, C.azul); }
    q.texto(String(Math.round(Math.abs(j.v) * 3.6)), cx, cy + 19 * k, 35 * k); q.texto('km/h', cx, cy + 31 * k, 10.5 * k, C.fraco, 'center', 800);
    q.texto(mo.re ? 'R' : String(mo.marcha), cx, cy - 11 * k, 30 * k, rpm > corte * 0.93 ? C.vermelho : C.amarelo); q.texto(`${psi(mo).toFixed(0)} PSI`, cx, cy + 50 * k, 10.5 * k, C.azul, 'center', 800);
    // coluna da esquerda: pneus e freio
    const lado = cx - R - 8 * k, miudo = lado < 74, tl = Math.max(10, 11 * k), y0 = cy - R * 0.80; { const x0 = 8 * k + 2, lw = lado - 8 * k, pw = Math.max(9, 11 * k), ph = 19 * k, gx = Math.min(30 * k, lw * 0.42), ox = x0 + 2;
      j.calor.forEach((t, i) => { const x = ox + (i % 2) * gx, y = y0 + 9 * k + (i > 1 ? ph + 6 * k : 0); q.caixa(x, y, pw, ph, 3 * k, C.trilho); const v = ph * (1 - j.gasto * 0.85); q.caixa(x, y + ph - v, pw, v, 3 * k, corDoCalor(t)); });
      const xt = ox + gx + pw + 6 * k; if (!miudo) { q.texto('Pneus', xt, y0 + 21 * k, tl, C.fraco, 'left', 800); q.texto(`${Math.round((1 - j.gasto) * 100)}%`, xt, y0 + 37 * k, 15 * k, j.gasto > 0.6 ? C.vermelho : C.branco, 'left'); q.texto(`${Math.round((j.calor[2] + j.calor[3]) / 2)} °C`, xt, y0 + 51 * k, tl, C.fraco, 'left', 800); }
      const fy = y0 + 2 * ph + 23 * k, fr = limitar((j.freio - 60) / 820, 0, 1); q.texto(miudo ? 'Freio' : `Freio ${Math.round(j.freio)} °C`, ox, fy + 7 * k, tl, j.freio > FISICA.freioCansa ? C.vermelho : C.fraco, 'left', 800); q.caixa(ox, fy + 11 * k, lw - 6 * k, 5 * k, 3 * k, C.trilho); q.caixa(ox, fy + 11 * k, (lw - 6 * k) * fr, 5 * k, 3 * k, fr > 0.5 ? C.vermelho : C.amarelo);
      const luz = (t, x, liga, acesa) => { const lg = t.length * 7.2 * k + 7 * k; q.caixa(x, fy + 21 * k, lg, 13 * k, 4 * k, acesa ? C.amarelo : '#ffffff18'); q.texto(t, x + lg / 2, fy + 31.5 * k, 10.5 * k, acesa ? '#15120a' : liga ? C.branco : '#ffffff45', 'center', 900); return x + lg + 4 * k; }; luz('TC', luz('ABS', ox, j.abs, j.luzAbs > 0), j.ctrl, j.luzCtrl > 0); }
    // coluna da direita: motor, gasolina e nitro
    { const x0 = cx + R + 10 * k, lw = w - x0 - 10 * k, linha = (y, nome, valor, p, cor, blocos) => { q.texto(nome, x0, y, tl, C.fraco, 'left', 800); if (valor) q.texto(valor, x0 + lw, y, tl + 1, cor === C.vermelho ? C.vermelho : C.branco, 'right'); if (blocos) for (let i = 0; i < 10; i++) q.caixa(x0 + (i * lw) / 10, y + 4 * k, lw / 10 - 1.5, 7 * k, 1.5 * k, i < Math.round(p * 10) ? cor : C.trilho); else { q.caixa(x0, y + 4 * k, lw, 6 * k, 3 * k, C.trilho); q.caixa(x0, y + 4 * k, lw * limitar(p, 0, 1), 6 * k, 3 * k, cor); } };
      const f = j.forca, pisca = Math.sin(tempo * 7) > 0; linha(y0 + 19 * k, 'Motor', `${Math.round(f * 100)}%`, f, f > 0.6 ? C.verde : f > 0.3 ? C.amarelo : C.vermelho, true); linha(y0 + 48 * k, miudo ? 'Gás' : 'Gasolina', '', j.tanque, j.tanque < 0.18 && pisca ? C.vermelho : C.amarelo); linha(y0 + 76 * k, 'Nitro', '', j.nitro, C.azul); }
  }

  /** O traçado da corrida visto de cima, no canto: as ruas, as pontes (azul), onde a rua se divide e todos os pilotos. */
  tracado(j, tempo) {
    const q = this.m; if (!q.comecar()) return; const c = q.x, { w, h } = q; let M = this.vista;
    if (!M || M.p !== j.pista || M.w !== w || M.h !== h) { // o desenho fixo fica pronto numa figura à parte
      const L = vistaDeCima(j.pista), a = Math.atan2(L[L.length - 1][0], L[L.length - 1][1]), co = Math.cos(a), se = Math.sin(a), G = L.map(([x, y, s]) => [x * co - y * se, x * se + y * co, s]), X = G.map((g) => g[0]), Y = G.map((g) => g[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), k = Math.min((w - 26) / Math.max(1, x1 - x0), (h - 26) / (y1 - y0));
      const T = G.map(([x, y, s]) => [w / 2 + (x - (x0 + x1) / 2) * k, h / 2 - (y - (y0 + y1) / 2) * k, s]), f = document.createElement('canvas'), r = Math.min(2, devicePixelRatio || 1); f.width = Math.round(w * r); f.height = Math.round(h * r); const g = f.getContext('2d'); g.scale(r, r); g.lineCap = g.lineJoin = 'round'; M = this.vista = { p: j.pista, w, h, T, f, a };
      const linha = (l, cor, se2, lado = 0) => { g.lineWidth = l; g.strokeStyle = cor; g.beginPath(); let on = false; T.forEach(([x, y, s], i) => { if (se2 && !se2(s)) { on = false; return; } if (lado) { const n = T[Math.min(T.length - 1, i + 1)], p = T[Math.max(0, i - 1)], dx = n[0] - p[0], dy = n[1] - p[1], z = Math.hypot(dx, dy) || 1, e = lado * ilha(s) * 0.34; x -= (dy / z) * e; y += (dx / z) * e; } on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; }); g.stroke(); };
      for (const [l, cor] of [[7, '#0b1220'], [3.6, '#f3f7f1']]) { linha(l, cor, (s) => ilha(s) < 1); linha(l * 0.8, cor, (s) => ilha(s) > 0, 1); linha(l * 0.8, cor, (s) => ilha(s) > 0, -1); } linha(3.6, C.azul, (s) => naPonte(s, 20));
      for (const [s, cor] of [[j.pista.largada, C.verde], [j.pista.chegada, C.vermelho]]) { const i = T.findIndex((t) => t[2] >= s), [x, y] = T[i], [a1, b1] = T[Math.max(0, i - 1)], z = Math.hypot(x - a1, y - b1) || 1, nx = -(y - b1) / z, ny = (x - a1) / z; g.lineWidth = 4; g.strokeStyle = '#0b1220'; g.beginPath(); g.moveTo(x - nx * 8, y - ny * 8); g.lineTo(x + nx * 8, y + ny * 8); g.stroke(); g.lineWidth = 2.4; g.strokeStyle = cor; g.stroke(); }
    }
    q.caixa(0, 0, w, h, 12, '#0b122099'); c.drawImage(M.f, 0, 0, w, h); const T = M.T, em = (s) => { const i = limitar((s - T[0][2]) / 40, 0, T.length - 1.001), n = Math.floor(i), k = i - n; return [T[n][0] + (T[n + 1][0] - T[n][0]) * k, T[n][1] + (T[n + 1][1] - T[n][1]) * k]; };
    for (const o of [...j.corredores].sort((a, b) => b.lugar - a.lugar)) if (o !== j) { const [x, y] = em(o.s); c.beginPath(); c.arc(x, y, 4, 0, 7); c.fillStyle = this.cor(o); c.fill(); c.lineWidth = 1.3; c.strokeStyle = '#fff'; c.stroke(); }
    const [x, y] = em(j.s), a = rumo(j.s) - M.a, s = 8.5; c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.72, s * 0.8); c.lineTo(0, s * 0.42); c.lineTo(-s * 0.72, s * 0.8); c.closePath(); c.fillStyle = C.amarelo; c.fill(); c.lineWidth = 1.8; c.strokeStyle = '#15120a'; c.stroke(); c.restore();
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
