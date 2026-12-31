// O painel de telemetria (conta-giros, marcha, km/h, turbo, motor, pneus, freio, gasolina) e a faixa do mapa, desenhados
// em 2D. Desenha umas 20 vezes por segundo, para não pesar no celular.
import { FISICA, PONTE, CHICANE } from './config.js';
import { altura, centroDoBox } from './pista.js';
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
  constructor(tele, mapa) { this.t = new Quadro(tele); this.m = new Quadro(mapa); this.n = 0; }
  desenhar(j, dt, tempo) { this.n -= dt; if (this.n > 0) return; this.n = 0.045; this.telemetria(j, tempo); this.mapa(j, tempo); }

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
    q.texto(String(Math.round(Math.abs(j.v) * 3.6)), cx, cy + 12 * k, 38 * k); q.texto('km/h', cx, cy + 25 * k, 11 * k, C.fraco, 'center', 800);
    q.texto(mo.re ? 'R' : String(mo.marcha), cx, cy - 22 * k, 20 * k, rpm > corte * 0.93 ? C.vermelho : C.amarelo); q.texto(`${psi(mo).toFixed(0)} PSI`, cx, cy + 48 * k, 11 * k, C.azul, 'center', 800);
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
