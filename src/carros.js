// Fábrica de carros: a lataria é gerada aqui por seções (como as costelas de um barco), com caixas de roda recortadas,
// e a pintura (vidros, portas, faixas, placa) é desenhada num canvas e projetada nos lados, em cima, na frente e atrás.
import * as THREE from 'three';
import { iluminar, mapaDeNormais, GLSL_TARDE, GLSL_ESPELHO } from './materiais.js';

// ---------- medidas (metros). Frente do carro = -z ----------
// lataria: z, fundo, largura embaixo, largura no meio, largura no ombro, altura do meio, altura do ombro, altura do capô/porta-malas
// cabine:  z, largura na cintura, largura no teto, altura da cintura, altura do teto
export const MODELOS = {
  esporte: { // cupê de 2 portas: capô comprido, teto baixo, para-lamas altos e um rabinho na tampa de trás
    passo: 0.042, eixos: [-1.30, 1.28], roda: [0.343, 0.348], larguraRoda: [0.23, 0.25], bitola: [0.752, 0.768], fino: 0.95, alto: 1.085, arco: 0.373, y0: 0.08,
    corpo: [
      [-2.18, 0.24, 0.58, 0.64, 0.56, 0.42, 0.600, 0.625], [-2.12, 0.18, 0.74, 0.79, 0.70, 0.45, 0.655, 0.675], [-1.96, 0.155, 0.83, 0.875, 0.79, 0.49, 0.715, 0.728],
      [-1.68, 0.145, 0.865, 0.915, 0.825, 0.52, 0.790, 0.772], [-1.32, 0.145, 0.875, 0.935, 0.845, 0.55, 0.852, 0.815], [-0.90, 0.145, 0.855, 0.895, 0.82, 0.56, 0.865, 0.872],
      [-0.30, 0.145, 0.855, 0.875, 0.81, 0.56, 0.880, 0.90], [0.45, 0.145, 0.865, 0.885, 0.815, 0.58, 0.915, 0.93], [0.95, 0.150, 0.885, 0.925, 0.835, 0.61, 0.965, 0.96],
      [1.30, 0.160, 0.895, 0.955, 0.855, 0.63, 1.000, 0.985], [1.70, 0.20, 0.875, 0.935, 0.845, 0.65, 1.005, 1.005], [1.98, 0.215, 0.83, 0.90, 0.81, 0.66, 0.985, 1.015],
      [2.10, 0.225, 0.79, 0.865, 0.765, 0.67, 0.955, 1.000], [2.16, 0.265, 0.72, 0.80, 0.69, 0.67, 0.900, 0.935],
    ],
    cabine: [
      [-0.92, 0.66, 0.63, 0.845, 0.855], [-0.72, 0.72, 0.625, 0.87, 0.955], [-0.42, 0.765, 0.59, 0.885, 1.112], [-0.10, 0.78, 0.56, 0.90, 1.245], [0.15, 0.785, 0.545, 0.91, 1.310],
      [0.45, 0.785, 0.54, 0.92, 1.332], [0.78, 0.78, 0.53, 0.94, 1.297], [1.10, 0.76, 0.525, 0.96, 1.205], [1.42, 0.72, 0.53, 0.98, 1.094], [1.72, 0.64, 0.54, 0.995, 1.01],
    ],
    vidroFrente: [-0.82, -0.16], vidroTras: [0.80, 1.62], janela: [-0.58, 1.04], coluna: [0.50], lanternaY: 0.84, farolY: 0.68, div: [2, 1, 6, 6, 6, 5, 3, 3, 5],
    // vincos: a porta afunda no meio, a saia abre antes da roda de trás, o capô tem um ressalto e a tampa termina num rabinho
    esculpe(p) {
      const l = p[0] < 0 ? -1 : 1, x = Math.abs(p[0]), y = p[1], z = p[2], s = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
      if (x > 0.55 && y < 0.86) { const yc = 0.66 + 0.09 * (z + 0.6), k = s(-0.93, -0.45, z) * s(1.00, 0.55, z); p[0] -= l * k * 0.040 * s(yc + 0.03, yc - 0.06, y) * s(0.24, 0.42, y); }
      if (x > 0.55 && y < 0.42) { const ys = 0.22 + 0.13 * s(0.1, 0.92, z); p[0] += l * 0.034 * s(-0.92, -0.6, z) * s(0.98, 0.86, z) * s(ys + 0.075, ys, y); }
      if (y > 0.5 && z < -0.8) p[1] += (0.020 * s(0.44, 0.30, x) - 0.010 * s(0.40, 0.50, x) * s(0.72, 0.58, x)) * s(-2.05, -1.70, z) * s(-0.84, -1.10, z);
      if (y > 0.90 && z > 1.84) { p[1] += 0.030 * s(1.84, 2.10, z) * s(0.80, 0.66, x); p[2] += 0.035 * s(2.02, 2.12, z) * s(0.92, 0.96, y) * s(0.80, 0.66, x); }
    },
  },
  policia: {
    passo: 0.055, eixos: [-1.42, 1.40], roda: [0.345, 0.345], larguraRoda: [0.24, 0.24], bitola: [0.79, 0.79], arco: 0.40, y0: 0.08,
    corpo: [
      [-2.36, 0.30, 0.56, 0.62, 0.54, 0.46, 0.63, 0.65], [-2.30, 0.23, 0.76, 0.81, 0.72, 0.49, 0.71, 0.73], [-2.10, 0.18, 0.86, 0.905, 0.82, 0.53, 0.79, 0.81],
      [-1.78, 0.17, 0.89, 0.935, 0.86, 0.57, 0.855, 0.86], [-1.42, 0.17, 0.895, 0.945, 0.87, 0.59, 0.89, 0.90], [-0.90, 0.17, 0.89, 0.935, 0.865, 0.59, 0.91, 0.945],
      [-0.20, 0.17, 0.895, 0.93, 0.86, 0.60, 0.93, 0.95], [0.60, 0.17, 0.895, 0.93, 0.86, 0.61, 0.95, 0.96], [1.40, 0.18, 0.895, 0.945, 0.865, 0.63, 0.97, 0.985],
      [1.85, 0.22, 0.88, 0.93, 0.85, 0.65, 0.975, 0.995], [2.18, 0.28, 0.84, 0.90, 0.82, 0.67, 0.97, 0.99], [2.31, 0.34, 0.77, 0.83, 0.75, 0.68, 0.94, 0.955], [2.36, 0.42, 0.68, 0.74, 0.66, 0.68, 0.88, 0.89],
    ],
    cabine: [
      [-1.10, 0.70, 0.67, 0.91, 0.92], [-0.90, 0.76, 0.66, 0.92, 1.02], [-0.55, 0.81, 0.62, 0.93, 1.22], [-0.25, 0.82, 0.59, 0.935, 1.36], [0.0, 0.825, 0.575, 0.94, 1.425],
      [0.45, 0.825, 0.57, 0.95, 1.45], [0.85, 0.82, 0.565, 0.955, 1.425], [1.15, 0.81, 0.57, 0.96, 1.34], [1.45, 0.78, 0.58, 0.97, 1.19], [1.75, 0.70, 0.60, 0.98, 1.0],
    ],
    vidroFrente: [-1.02, -0.32], vidroTras: [1.00, 1.66], janela: [-0.74, 1.34], coluna: [0.22, 0.98], lanternaY: 0.84, farolY: 0.72,
  },
  suv: {
    passo: 0.10, eixos: [-1.40, 1.38], roda: [0.37, 0.37], larguraRoda: [0.24, 0.24], bitola: [0.80, 0.80], arco: 0.44, y0: 0.08,
    corpo: [
      [-2.28, 0.34, 0.58, 0.66, 0.58, 0.55, 0.80, 0.82], [-2.22, 0.27, 0.78, 0.84, 0.76, 0.58, 0.89, 0.91], [-2.02, 0.22, 0.88, 0.94, 0.86, 0.62, 0.97, 0.99],
      [-1.40, 0.22, 0.92, 0.975, 0.895, 0.68, 1.04, 1.05], [-0.80, 0.22, 0.91, 0.965, 0.89, 0.68, 1.06, 1.08], [0.60, 0.22, 0.91, 0.965, 0.89, 0.70, 1.08, 1.08],
      [1.38, 0.23, 0.915, 0.975, 0.89, 0.71, 1.09, 1.09], [1.95, 0.28, 0.89, 0.95, 0.87, 0.72, 1.09, 1.09], [2.20, 0.34, 0.83, 0.89, 0.81, 0.73, 1.07, 1.075], [2.28, 0.42, 0.72, 0.78, 0.70, 0.73, 1.0, 1.01],
    ],
    cabine: [
      [-1.02, 0.74, 0.72, 1.04, 1.05], [-0.80, 0.80, 0.70, 1.05, 1.19], [-0.50, 0.84, 0.67, 1.06, 1.42], [-0.25, 0.85, 0.65, 1.065, 1.58], [0.05, 0.855, 0.64, 1.07, 1.66],
      [0.8, 0.855, 0.635, 1.075, 1.68], [1.5, 0.85, 0.64, 1.08, 1.65], [1.85, 0.84, 0.65, 1.08, 1.56], [2.05, 0.82, 0.68, 1.08, 1.34], [2.18, 0.76, 0.70, 1.07, 1.12],
    ],
    vidroFrente: [-0.95, -0.34], vidroTras: [1.86, 2.14], janela: [-0.66, 1.78], coluna: [0.12, 1.02], lanternaY: 0.94, farolY: 0.86,
  },
};
for (const n of ['policia', 'suv']) MODELOS[n].passo = 0.066;
MODELOS.seda = { ...MODELOS.policia, bitola: [...MODELOS.policia.bitola], roda: [...MODELOS.policia.roda], larguraRoda: [...MODELOS.policia.larguraRoda] };

/** Aberturas de verdade na lataria: contorno (em metros), fundura e onde fica. 'frente' e 'tras': [x, y]; 'lados': [z, y]; 'topo': [z, x].
 *  O modelo (ferramentas/fazer-carro.mjs) corta a chapa aqui; o desenho da pintura escurece o fundo no mesmo lugar. tipo: grade, farol, lanterna ou difusor. */
export const RECORTES = {
  esporte: [
    { tipo: 'grade', face: 'frente', pts: [[-0.46, 0.215], [0.46, 0.215], [0.60, 0.330], [0.50, 0.465], [-0.50, 0.465], [-0.60, 0.330]], raio: 0.03, fundo: 0.13 },
    { tipo: 'grade', face: 'frente', dois: true, pts: [[0.675, 0.235], [0.80, 0.255], [0.835, 0.520], [0.735, 0.450]], raio: 0.025, fundo: 0.10 },
    { tipo: 'farol', face: 'frente', dois: true, pts: [[0.475, 0.590], [0.60, 0.568], [0.935, 0.690], [0.935, 0.780], [0.76, 0.745], [0.50, 0.640]], raio: 0.02, fundo: 0.085, corte: (y, z) => -1.60 - z - (0.78 - y) * 0.7 },
    { tipo: 'lanterna', face: 'tras', dois: true, pts: [[0.415, 0.735], [0.475, 0.880], [0.95, 0.955], [0.97, 0.845], [0.80, 0.755]], raio: 0.02, fundo: 0.042, corte: (y, z) => z - 1.70 - (0.955 - y) * 1.5 },
    { tipo: 'friso', face: 'tras', pts: [[-0.46, 0.884], [0.46, 0.884], [0.46, 0.906], [-0.46, 0.906]], raio: 0.008, fundo: 0.03 },
    { tipo: 'placa', face: 'tras', pts: [[-0.29, 0.440], [0.29, 0.440], [0.33, 0.615], [-0.33, 0.615]], raio: 0.03, fundo: 0.012 },
    { tipo: 'grade', face: 'lados', pts: [[-0.905, 0.40], [-0.835, 0.40], [-0.765, 0.700], [-0.815, 0.745]], raio: 0.015, fundo: 0.06 },
  ],
  policia: [
    { tipo: 'grade', face: 'frente', pts: [[-0.46, 0.565], [0.46, 0.565], [0.42, 0.715], [-0.42, 0.715]], raio: 0.03, fundo: 0.07 }, { tipo: 'grade', face: 'frente', pts: [[-0.66, 0.235], [0.66, 0.235], [0.58, 0.425], [-0.58, 0.425]], raio: 0.04, fundo: 0.10 },
    { tipo: 'farol', face: 'frente', dois: true, pts: [[0.495, 0.600], [0.86, 0.615], [0.90, 0.745], [0.70, 0.735], [0.515, 0.700]], raio: 0.025, fundo: 0.08 }, { tipo: 'lanterna', face: 'tras', dois: true, pts: [[0.42, 0.785], [0.86, 0.785], [0.86, 0.895], [0.42, 0.895]], raio: 0.025, fundo: 0.035 },
  ],
  seda: [
    { tipo: 'grade', face: 'frente', pts: [[-0.50, 0.500], [0.50, 0.500], [0.44, 0.690], [-0.44, 0.690]], raio: 0.05, fundo: 0.08 }, { tipo: 'grade', face: 'frente', pts: [[-0.70, 0.235], [0.70, 0.235], [0.60, 0.400], [-0.60, 0.400]], raio: 0.05, fundo: 0.10 },
    { tipo: 'farol', face: 'frente', dois: true, pts: [[0.535, 0.615], [0.88, 0.640], [0.90, 0.740], [0.70, 0.725], [0.545, 0.690]], raio: 0.022, fundo: 0.08 }, { tipo: 'lanterna', face: 'tras', dois: true, pts: [[0.40, 0.790], [0.88, 0.775], [0.88, 0.895], [0.40, 0.880]], raio: 0.025, fundo: 0.035 },
  ],
  suv: [
    { tipo: 'grade', face: 'frente', pts: [[-0.48, 0.640], [0.48, 0.640], [0.52, 0.885], [-0.52, 0.885]], raio: 0.05, fundo: 0.09 }, { tipo: 'grade', face: 'frente', pts: [[-0.68, 0.310], [0.68, 0.310], [0.58, 0.500], [-0.58, 0.500]], raio: 0.05, fundo: 0.10 },
    { tipo: 'farol', face: 'frente', dois: true, pts: [[0.575, 0.770], [0.90, 0.785], [0.92, 0.905], [0.70, 0.895], [0.585, 0.860]], raio: 0.022, fundo: 0.08 }, { tipo: 'lanterna', face: 'tras', dois: true, pts: [[0.62, 0.70], [0.86, 0.70], [0.86, 1.03], [0.66, 1.03]], raio: 0.03, fundo: 0.035 },
  ],
};
/** Quanto um ponto está para dentro de um contorno convexo (negativo: fora), com os cantos arredondados. */
export const arred = (r, ...d) => { let k = Math.min(...d); const p = d.filter((x) => x < r).sort((a, b) => a - b); if (p.length > 1 && k > -r) k = Math.min(k, r - Math.hypot(r - p[0], r - p[1])); return k; };
export function dentroDe(pts, raio) {
  const n = pts.length, area = pts.reduce((a, [x, y], i) => { const [u, v] = pts[(i + 1) % n]; return a + x * v - u * y; }, 0), s = area > 0 ? 1 : -1;
  const L = pts.map(([x, y], i) => { const [u, v] = pts[(i + 1) % n], c = Math.hypot(u - x, v - y); return [(-(v - y) / c) * s, ((u - x) / c) * s, x, y]; }); return (a, b) => arred(raio, ...L.map(([nx, ny, x, y]) => (a - x) * nx + (b - y) * ny));
}

const mix = (a, b, t) => a + (b - a) * t;

// Curva suave que passa por todos os pontos da tabela.
function curva(tab, col) {
  const n = tab.length, x = tab.map((l) => l[0]), y = tab.map((l) => l[col]), m = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push((y[1] - y[0]) / (x[1] - x[0]));
    else if (i === n - 1) m.push((y[i] - y[i - 1]) / (x[i] - x[i - 1]));
    else {
      const a = (y[i] - y[i - 1]) / (x[i] - x[i - 1]), b = (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
      m.push(a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a + b) / 2, 3 * Math.min(Math.abs(a), Math.abs(b))));
    }
  }
  return (z) => {
    if (z <= x[0]) return y[0]; if (z >= x[n - 1]) return y[n - 1];
    let i = 0; while (z > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (z - x[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

function catmull(P, div) { // pontos 2D -> linha suave
  const o = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < div[i]; k++) {
      const t = k / div[i], t2 = t * t, t3 = t2 * t, r = [];
      for (let c = 0; c < 2; c++) r.push(0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3));
      o.push(r);
    }
  }
  o.push(P[P.length - 1]); return o;
}

// ---------- montagem de malhas ----------
export class Malha {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.m = []; this.i = []; }
  /** m = [pintura, metal, aspereza, brilho]. pintura -1: lê do desenho projetado; 1: cor do carro; 0: cor própria. */
  por(geo, cor = [1, 1, 1], m = [0, 0, 0.6, 0], mat4 = null) {
    const g = geo.index ? geo : geo.clone(); if (mat4) { g.applyMatrix4(mat4); }
    const b = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      this.uv.push(T ? T.getX(i) : 0, T ? T.getY(i) : 0); this.c.push(...cor); this.m.push(...m);
    }
    if (g.index) for (const k of g.index.array) this.i.push(b + k); else for (let k = 0; k < P.count; k++) this.i.push(b + k);
    return this;
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aCor', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 4)); g.setIndex(this.i); return g;
  }
}
export const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** Caixa com quinas chanfradas, para pegar brilho nas bordas. */
export function caixa(w, h, d, r = 0.02) {
  const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
  s.moveTo(-a, -b - r); s.lineTo(a, -b - r); s.lineTo(a + r, -b); s.lineTo(a + r, b); s.lineTo(a, b + r); s.lineTo(-a, b + r); s.lineTo(-a - r, b); s.lineTo(-a - r, -b); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: 0.0001, bevelSegments: 1 });
  g.translate(0, 0, -(d - 2 * r) / 2); return g;
}

// Onde cada projeção fica dentro do desenho (0 a 1).
const FAIXA = { dir: 0, esq: 0.238, topo: 0.476, frente: 0.818 };
export function projecao(comp, alt, y0, larg = 2.06) {
  const E = 0.8 / comp, zf = -comp / 2, Ef = Math.min(0.178 / (alt - y0), 0.41 / larg), w = larg / 2;
  return {
    E, Ef, comp, y0, w,
    uv(face, x, y, z) {
      if (face === 'dir') return [(-zf - z) * E, FAIXA.dir + 0.003 + (y - y0) * E];
      if (face === 'esq') return [(z - zf) * E, FAIXA.esq + 0.003 + (y - y0) * E];
      if (face === 'topo') return [(z - zf) * E, FAIXA.topo + 0.003 + (x + w) * E];
      if (face === 'frente') return [(w - x) * Ef, FAIXA.frente + (y - y0) * Ef];
      return [0.42 + (x + w) * Ef, FAIXA.frente + (y - y0) * Ef];
    },
  };
}

/** O desenho da pintura de cada carro: a mesma conta vale para o modelo (ferramentas/fazer-carro.mjs) e para a textura. */
export function projecaoDe(nome) { const md = MODELOS[nome], comp = md.corpo.at(-1)[0] - md.corpo[0][0] + 0.16, topo = Math.max(...md.corpo.map((l) => l[7])) + 0.03; return projecao(comp, nome === 'suv' ? 1.7 : topo, md.y0); }

// Liga as seções (cada uma, uma lista de pontos [x,y,z]) numa casca com normais suaves e separa por projeção.
function casca(secoes, proj, fora, quina = 0) {
  const nA = secoes.length, nB = secoes[0].length, P = secoes.flat();
  const N = P.map(() => [0, 0, 0]), tris = [];
  const id = (a, b) => a * nB + b;
  const tri = (i, j, k, deLado) => {
    const A = P[i], B = P[j], C = P[k];
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n); if (l < 1e-9) return;
    for (const q of [i, j, k]) for (let c = 0; c < 3; c++) N[q][c] += n[c];
    tris.push([i, j, k, n[0] / l, n[1] / l, n[2] / l, deLado]);
  };
  for (let a = 0; a < nA - 1; a++) for (let b = 0; b < nB - 1; b++) {
    const q = [id(a, b), id(a, b + 1), id(a + 1, b + 1), id(a + 1, b)];
    if (fora && q.filter((k) => fora[k]).length) { if (q.some((k) => fora[k] === 2)) continue; }
    const lado = quina && Math.min(b, nB - 2 - b) < quina;
    tri(q[0], q[1], q[2], lado); tri(q[0], q[2], q[3], lado);
  }
  // costura o começo e o fim de cada anel (a linha de baixo)
  for (let a = 0; a < nA; a++) { const i = id(a, 0), j = id(a, nB - 1); for (let c = 0; c < 3; c++) { const s = N[i][c] + N[j][c]; N[i][c] = N[j][c] = s; } }
  const g = { p: [], n: [], uv: [], i: [] }, mapa = new Map();
  for (const [i, j, k, nx, ny, nz, deLado] of tris) {
    const ax = Math.abs(nx), az = Math.abs(nz) * 1.12;
    const face = az > ax && az > Math.abs(ny) && az > 0.6 ? (nz < 0 ? 'frente' : 'tras') : (quina ? deLado && ny > -0.8 : ax > 0.56) ? (P[i][0] + P[j][0] + P[k][0] > 0 ? 'dir' : 'esq') : 'topo';
    for (const q of [i, j, k]) {
      const ch = `${q}${face}`; let v = mapa.get(ch);
      if (v === undefined) {
        v = g.p.length / 3; mapa.set(ch, v); const L = Math.hypot(...N[q]) || 1;
        g.p.push(...P[q]); g.n.push(N[q][0] / L, N[q][1] / L, N[q][2] / L); g.uv.push(...proj.uv(face, ...P[q]));
      }
      g.i.push(v);
    }
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2)); o.setIndex(g.i);
  return o;
}

const espelhar = (meia, z) => { // meia seção (x>=0, de baixo para cima) -> volta inteira
  const o = []; for (const [x, y] of meia) o.push([x, y, z]);
  for (let i = meia.length - 2; i >= 0; i--) o.push([-meia[i][0], meia[i][1], z]);
  return o;
};

/** Faz a lataria e a cabine de um carro comum e devolve também funções que dizem onde fica a superfície. */
export function lataria(md, malha, proj) {
  const C = [1, 2, 3, 4, 5, 6, 7].map((c) => curva(md.corpo, c));
  const zi = md.corpo[0][0], zf = md.corpo[md.corpo.length - 1][0], fino = md.passo < 0.08;
  const div = fino && md.div ? md.div : fino ? [2, 1, 4, 4, 4, 3, 2, 3, 4] : [1, 1, 3, 3, 2, 2, 1, 2, 2];
  const secao = (z) => {
    const [yb, w1, w2, w3, ym, ys, yd] = C.map((f) => f(z));
    return catmull([[0, yb], [w1 * 0.8, yb], [w1, yb + 0.035], [mix(w1, w2, 0.7), mix(yb, ym, 0.45)], [w2, ym], [mix(w2, w3, 0.42), mix(ym, ys, 0.62)], [w3, ys - 0.022], [w3 - 0.10, ys], [w3 * 0.55, mix(ys, yd, 0.75)], [0, yd]], div);
  };
  const zs = [zi]; // mais apertado nas pontas
  let z = zi; while (z < zf - 0.012) { const d = Math.min(z - zi, zf - z); z = Math.min(zf, z + Math.max(0.016, Math.min(md.passo, 0.016 + d * 0.28))); zs.push(z); }
  zs[zs.length - 1] = zf;
  const S = [];
  const tampa = (zz, k, dz) => secao(zz).map(([x, y]) => { const cy = (C[0](zz) + C[6](zz)) / 2; return [x * k, cy + (y - cy) * k, zz + dz]; });
  const fechar = (m) => { const o = m.slice(); for (let i = m.length - 2; i >= 0; i--) o.push([-m[i][0], m[i][1], m[i][2]]); return o; };
  S.push(fechar(tampa(zi, 0.001, -0.03)), fechar(tampa(zi, 0.55, -0.028)), fechar(tampa(zi, 0.88, -0.018)));
  for (const q of zs) S.push(espelhar(secao(q), q));
  S.push(fechar(tampa(zf, 0.88, 0.018)), fechar(tampa(zf, 0.55, 0.028)), fechar(tampa(zf, 0.001, 0.03)));

  if (md.esculpe) S.forEach((anel) => anel.forEach((p) => md.esculpe(p)));
  // Caixas de roda: empurra os pontos para o arco e tira o que sobra dentro.
  const fora = [], nB = S[0].length, R = md.arco, h = md.passo * 1.15;
  S.forEach((anel) => anel.forEach((p) => {
    let f = 0;
    if (Math.abs(p[0]) > 0.62) for (const e of [0, 1]) {
      const dy = p[1] - md.roda[e], dz = p[2] - md.eixos[e], d = Math.hypot(dy, dz);
      if (d < R) { if (d > R - h) { p[1] = md.roda[e] + (dy / d) * R; p[2] = md.eixos[e] + (dz / d) * R; f = 1; } else f = 2; }
    }
    fora.push(f);
  }));
  const ate = (d, n) => d.slice(0, n).reduce((a, b) => a + b, 0);
  malha.por(casca(S, proj, fora, ate(div, 6)), [1, 1, 1], [-1, 0, 0, 0]);

  const larguraEm = (zz, y) => { // meia largura da lataria numa altura
    const s = secao(zz); let w = 0;
    for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i]; if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) w = Math.max(w, mix(a[0], b[0], (y - a[1]) / (b[1] - a[1]))); }
    return w;
  };
  const pontaEm = (x, y, frente) => { // z da lataria na frente ou atrás, para um x e uma altura
    const z0 = frente ? zi : zf, s = frente ? -1 : 1, w = larguraEm(z0, y), cy = (C[0](z0) + C[6](z0)) / 2, my = (C[6](z0) - C[0](z0)) / 2;
    const k = Math.max(Math.abs(x) / (w || 1e-3), Math.abs(y - cy) / my);
    if (k <= 1) return z0 + s * (k < 0.55 ? 0.028 : k < 0.88 ? mix(0.028, 0.018, (k - 0.55) / 0.33) : mix(0.018, 0, (k - 0.88) / 0.12));
    let q = z0; for (let i = 0; i < 300 && larguraEm(q, y) < Math.abs(x); i++) q -= s * 0.004;
    return q;
  };

  // Lábio e forro das caixas de roda
  for (const e of [0, 1]) for (const lado of [1, -1]) {
    const P = [], I = [], n = fino ? 26 : 12, Rl = R - 0.004;
    for (let k = 0; k <= n; k++) {
      const a = mix(-0.32, Math.PI + 0.32, k / n), y = md.roda[e] + Math.sin(a) * Rl, zz = md.eixos[e] - Math.cos(a) * Rl;
      const w = Math.max(0.7, larguraEm(zz, Math.max(y, C[0](zz) + 0.05)));
      P.push([w + 0.006, y, zz, Rl + 0.022], [w + 0.014, y, zz, Rl], [w - 0.05, y, zz, Rl - 0.006], [0.5, y, zz, Rl - 0.006]);
      if (k < n) for (let c = 0; c < 3; c++) { const b = k * 4 + c; if (lado > 0) I.push(b, b + 4, b + 1, b + 1, b + 4, b + 5); else I.push(b, b + 1, b + 4, b + 1, b + 5, b + 4); }
    }
    const g = new THREE.BufferGeometry(), v = [];
    P.forEach(([x, y, zz, r]) => { const dy = y - md.roda[e], dz = zz - md.eixos[e]; v.push(x * lado, md.roda[e] + (dy / Rl) * r, md.eixos[e] + (dz / Rl) * r); });
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(I); g.computeVertexNormals();
    malha.por(g, [0.012, 0.012, 0.013], [0, 0, 0.7, 0]);
  }

  // Cabine
  const K = [1, 2, 3, 4].map((c) => curva(md.cabine, c)), ki = md.cabine[0][0], kf = md.cabine[md.cabine.length - 1][0];
  const dv = fino ? [2, 4, 5, 4, 3, 4] : [1, 2, 2, 2, 1, 2], KS = [], nk = Math.ceil((kf - ki) / (md.passo * 1.1));
  for (let i = 0; i <= nk; i++) {
    const q = mix(ki, kf, i / nk), [wb, wr, yb, yr] = K.map((f) => f(q)), alto = yr - yb, ye = yr - Math.min(0.055, alto * 0.35 + 0.008);
    KS.push(espelhar(catmull([[wb, yb - 0.07], [wb - 0.004, yb], [mix(wb, wr, 0.55), mix(yb, ye, 0.62)], [wr, ye], [wr - 0.075, yr - 0.017], [wr * 0.5, yr - 0.002], [0, yr]], dv), q));
  }
  malha.por(casca(KS, proj, null, ate(dv, 3)), [1, 1, 1], [-1, 0, 0, 0]);
  return { C, K, zi, zf, larguraEm, pontaEm, secao };
}

/** Faixa de luz que acompanha a curva da frente ou da traseira. */
export function faixaDeLuz(malha, sup, xs, yDe, alt, sai, frente, cor, brilho, esp = 0.02) {
  const g = new THREE.BufferGeometry(), v = [], I = [], s = frente ? -1 : 1;
  xs.forEach((x, k) => {
    const y = yDe(x), z = sup.pontaEm(x, y, frente);
    v.push(x, y - alt / 2, z - s * esp, x, y - alt / 2, z + s * sai, x, y + alt / 2, z + s * sai, x, y + alt / 2, z - s * esp);
    if (k) for (let c = 0; c < 3; c++) { const a = (k - 1) * 4 + c, b = k * 4 + c; if ((s > 0) === (xs[1] > xs[0])) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); }
  });
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(I); g.computeVertexNormals();
  malha.por(g, cor, [0, 0, 0.3, brilho]);
}
export const serie = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));

export const BRILHO = { nada: 0, lanterna: 1, farol: 2, vermelha: 3, azul: 4, disco: 5, desenho: 6, fogo: 7, re: 8, janela: 9 };

export function pecasEsporte(m, md, sup) { // o modelo de modelos/carro.glb nasce daqui (ferramentas/fazer-carro.mjs)
  const preto = [0.012, 0.012, 0.014], cromo = [0.75, 0.76, 0.78], fosco = [0, 0, 0.55, 0], met = [0, 1, 0.22, 0];
  // embaixo da placa: as duas luzes de ré e o refletor vermelho no meio
  for (const l of [1, -1]) faixaDeLuz(m, sup, serie(l * 0.075, l * 0.235, 4), () => 0.318, 0.036, 0.012, false, [0.80, 0.84, 0.88], BRILHO.re); faixaDeLuz(m, sup, serie(-0.06, 0.06, 3), () => 0.318, 0.036, 0.012, false, [0.20, 0.008, 0.006], BRILHO.nada);
  for (const l of [1, -1]) {
    // a lanterna: um "C" de luz que começa em cima, dá a volta na ponta e volta por baixo; dentro dele, a parte clara
    m.por(fitaDeLuz(sup, [[0.62, 0.866], [0.70, 0.876], [0.79, 0.888], [0.832, 0.882], [0.842, 0.856], [0.815, 0.818], [0.74, 0.789], [0.60, 0.770], [0.470, 0.760]].map(([x, y]) => [l * x, y]), 0.0165, 0.021, false), [1, 0.035, 0.020], [0, 0, 0.3, BRILHO.lanterna]);
    m.por(fitaDeLuz(sup, [[0.60, 0.893], [0.74, 0.912], [0.850, 0.922], [0.885, 0.890], [0.880, 0.846], [0.835, 0.796], [0.75, 0.765]].map(([x, y]) => [l * x, y]), 0.020, 0.030, false), [0.20, 0.008, 0.006], [0, 0, 0.22, BRILHO.nada]); // a capa vermelha em volta do LED
    m.por(fitaDeLuz(sup, [[0.525, 0.822], [0.60, 0.829], [0.68, 0.838]].map(([x, y]) => [l * x, y]), 0.026, 0.030, false), [0.30, 0.31, 0.34], [0, 0.6, 0.25, BRILHO.re]);
    m.por(fitaDeLuz(sup, [[0.505, 0.615], [0.60, 0.597], [0.72, 0.640], [0.84, 0.686], [0.90, 0.720]].map(([x, y]) => [l * x, y]), 0.0085, 0.020, true), [0.9, 0.96, 1], [0, 0, 0.2, BRILHO.farol]);
    // saias, escapamentos e o retrovisor preto
    m.por(caixa(0.05, 0.035, 1.62, 0.012), preto, fosco, M4(l * 0.865, 0.150, 0));
    m.por(new THREE.CylinderGeometry(0.056, 0.056, 0.16, 24, 1, true), cromo, met, M4(l * 0.585, 0.335, 2.10, Math.PI / 2)); m.por(new THREE.TorusGeometry(0.053, 0.007, 8, 24), cromo, met, M4(l * 0.585, 0.335, 2.18)); const f = new THREE.CylinderGeometry(0.05, 0.045, 0.12, 20, 1, true); f.index.array.reverse(); m.por(f, [0.05, 0.048, 0.046], [0, 0.8, 0.5, 0], M4(l * 0.585, 0.335, 2.12, Math.PI / 2)); m.por(new THREE.CircleGeometry(0.05, 18), [0.012, 0.011, 0.010], [0, 0, 0.9, BRILHO.fogo], M4(l * 0.585, 0.335, 2.07));
  }
  m.por(caixa(1.20, 0.018, 0.16, 0.006), preto, fosco, M4(0, 0.170, -2.06));
}

/** Cordão de luz que passa por pontos (x, y) da frente ou da traseira, um pouco para dentro da lataria. */
export function fitaDeLuz(sup, pts, raio, fundo, frente) {
  if (sup.ponto) pts = pts.flatMap((p, i) => { const q = pts[i + 1]; if (!q) return [p]; const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.028)); return Array.from({ length: n }, (_, k) => [mix(p[0], q[0], k / n), mix(p[1], q[1], k / n)]); }); // mais pontos: a fita segue a curva da lataria
  const s = frente ? 1 : -1, c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => { const q = sup.ponto?.(x, y, frente); if (q) { const l = Math.hypot(...q.n) || 1; return new THREE.Vector3(...q.p.map((v, k) => v - (q.n[k] / l) * fundo)); } return new THREE.Vector3(x, y, sup.pontaEm(x, y, frente) - s * 0.004); }), false, 'catmullrom', 0.5); return new THREE.TubeGeometry(c, pts.length * (sup.ponto ? 2 : 5), raio, 7, false);
}

/** Luzes de LED dentro dos nichos de RECORTES: a lanterna é um contorno aceso com uma barra no meio; o farol tem a linha de LED e dois canhões. */
function luzesDoNicho(m, sup, nome) {
  for (const r of RECORTES[nome]) {
    if (r.tipo !== 'farol' && r.tipo !== 'lanterna') continue; const n = r.pts.length, mx = r.pts.reduce((a, [x]) => a + x, 0) / n, my = r.pts.reduce((a, [, y]) => a + y, 0) / n, enc = ([x, y], k, q = k) => [mx + (x - mx) * k, my + (y - my) * q];
    for (const l of [1, -1]) { const em = (L) => L.map(([x, y]) => [l * x, y]);
      if (r.tipo === 'lanterna') { const q = r.pts.map((p) => enc(p, 0.86, 0.66)), [a, b, c, d] = q; m.por(fitaDeLuz(sup, em([a, [mix(a[0], b[0], 0.5), mix(a[1], b[1], 0.5)], b, [mix(b[0], c[0], 0.5), mix(b[1], c[1], 0.5)], c, [mix(c[0], d[0], 0.5), mix(c[1], d[1], 0.5)], d]), 0.011, 0.014, false), [1, 0.035, 0.020], [0, 0, 0.3, BRILHO.lanterna]); m.por(fitaDeLuz(sup, em([enc([mix(a[0], d[0], 0.5), mix(a[1], d[1], 0.5)], 0.6), enc([mix(b[0], c[0], 0.5), mix(b[1], c[1], 0.5)], 0.6)]), 0.014, 0.020, false), [0.62, 0.65, 0.70], [0, 0, 0.3, BRILHO.re]); }
      else { const q = r.pts.map((p) => enc(p, 0.86, 0.70)); m.por(fitaDeLuz(sup, em([q[4], q[0], q[1], q[2]]), 0.008, 0.018, true), [0.92, 0.97, 1], [0, 0, 0.2, BRILHO.farol]); for (const t of [0.32, 0.66]) { const x = mix(q[0][0], q[1][0], t), y = my + 0.012, s = sup.ponto?.(l * x, y, true); m.por(new THREE.SphereGeometry(0.024, 12, 8), [0.92, 0.97, 1], [0, 0, 0.2, BRILHO.farol], M4(l * x, y, (s ? s.p[2] : sup.pontaEm(x, y, true)) + 0.034)); } } } }
}

export function pecasPolicia(m, md, sup) {
  const preto = [0.012, 0.012, 0.014], fosco = [0, 0, 0.5, 0]; luzesDoNicho(m, sup, 'policia');
  for (const l of [1, -1]) m.por(caixa(0.05, 0.36, 0.05, 0.012), preto, fosco, M4(l * 0.26, 0.48, -2.44)); // para-choque de impulsão
  m.por(caixa(0.92, 0.055, 0.05, 0.015), preto, fosco, M4(0, 0.60, -2.45)); m.por(caixa(0.92, 0.055, 0.05, 0.015), preto, fosco, M4(0, 0.40, -2.45));
  for (const [i, x] of [-0.15, -0.05, 0.05, 0.15].entries()) m.por(caixa(0.075, 0.035, 0.03, 0.006), i < 2 ? [1, 0.03, 0.03] : [0.05, 0.16, 1], [0, 0, 0.3, i < 2 ? BRILHO.vermelha : BRILHO.azul], M4(x, 0.655, -2.455));
  m.por(caixa(1.12, 0.03, 0.26, 0.01), preto, fosco, M4(0, 1.475, 0.30)); // giroflex
  for (let k = 0; k < 8; k++) { const x = -0.49 + k * 0.14, verm = k < 4; m.por(caixa(0.125, 0.085, 0.25, 0.018), verm ? [1, 0.02, 0.03] : [0.03, 0.13, 1], [0, 0, 0.15, verm ? BRILHO.vermelha : BRILHO.azul], M4(x, 1.53, 0.30)); }
  m.por(new THREE.CylinderGeometry(0.006, 0.01, 0.6, 6), preto, fosco, M4(0.35, 1.68, 1.05, 0.3)); for (const l of [1, -1]) m.por(new THREE.CylinderGeometry(0.038, 0.038, 0.12, 14), [0.75, 0.76, 0.78], [0, 1, 0.22, 0], M4(l * 0.50, 0.30, 2.33, Math.PI / 2));
}

export function pecasComum(m, md, sup, nome) {
  luzesDoNicho(m, sup, nome); const suv = nome === 'suv', zf = md.corpo.at(-1)[0];
  for (const l of [1, -1]) { m.por(new THREE.CylinderGeometry(0.036, 0.036, 0.12, 14), [0.75, 0.76, 0.78], [0, 1, 0.22, 0], M4(l * 0.52, suv ? 0.36 : 0.30, zf - 0.02, Math.PI / 2)); if (suv) { m.por(caixa(0.035, 0.035, 1.8, 0.012), [0.75, 0.76, 0.78], [0, 1, 0.25, 0], M4(l * 0.60, 1.705, 0.72)); for (const z of [-0.1, 1.55]) m.por(caixa(0.03, 0.07, 0.08, 0.01), [0.012, 0.012, 0.014], [0, 0, 0.5, 0], M4(l * 0.60, 1.675, z)); } }
}

/** Roda detalhada: pneu, aro de 5 raios duplos, disco e pinça de freio. Eixo em x, face de fora em +x. */
export function geometriaRoda(simples = false) {
  const m = new Malha(), R = 1, borracha = [0.014, 0.014, 0.015];
  const perfil = [[0.70, -0.5], [0.86, -0.5], [0.95, -0.46], [0.995, -0.38], [1, -0.2], [1, 0.2], [0.995, 0.38], [0.95, 0.46], [0.86, 0.5], [0.70, 0.5]].map(([r, x]) => new THREE.Vector2(r * R, x));
  const seg = simples ? 14 : 36;
  const pneu = new THREE.LatheGeometry(perfil, seg); pneu.rotateZ(-Math.PI / 2); m.por(pneu, borracha, [0, 0, 0.82, 0]);
  const aro = new THREE.LatheGeometry([[0.71, 0.5], [0.685, 0.49], [0.66, 0.40], [0.62, -0.4]].map(([r, x]) => new THREE.Vector2(r, x)), seg); aro.rotateZ(-Math.PI / 2);
  m.por(aro, [0.5, 0.5, 0.53], [0, 0.95, 0.28, 0]);
  if (simples) { const d = new THREE.CircleGeometry(0.69, 14); d.rotateY(Math.PI / 2); m.por(d, [0.25, 0.25, 0.27], [0, 0.8, 0.4, 0], M4(0.40)); return m.geometria(); }
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const f = new THREE.Shape(); f.moveTo(0.10, s * 0.02); f.lineTo(0.69, s * 0.105); f.lineTo(0.69, s * 0.185); f.lineTo(0.12, s * 0.115); f.closePath();
    const g = new THREE.ExtrudeGeometry(f, { depth: 0.13, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.012, bevelSegments: 1 }); g.translate(0, 0, 0.30);
    g.rotateZ((k / 5) * Math.PI * 2); g.rotateY(Math.PI / 2); m.por(g, [0.62, 0.63, 0.66], [0, 0.95, 0.24, 0]);
  }
  const cubo = new THREE.CylinderGeometry(0.13, 0.15, 0.2, 16); cubo.rotateZ(-Math.PI / 2); m.por(cubo, [0.03, 0.03, 0.035], [0, 0.6, 0.3, 0], M4(0.38));
  const disco = new THREE.CylinderGeometry(0.55, 0.55, 0.06, 28); disco.rotateZ(-Math.PI / 2); m.por(disco, [0.35, 0.33, 0.32], [0, 0.9, 0.38, BRILHO.disco], M4(0.10));
  return m.geometria();
}

/** Forma bem simples de cada carro (umas 400 faces), só para desenhar o mapa de sombras. */
/** O corpo do cupê é um pouco mais alto e mais estreito que o desenho das fatias: a parte de cima estica, as rodas não. */
export const esticar = (md, y) => (md.alto && y > 0.30 ? 0.30 + (y - 0.30) * md.alto : y);
export function geometriaSombra(nome) {
  const P = [], I = [], md = MODELOS[nome];
  const casco = (S) => { // anéis de pontos fechados, com tampa nas pontas
    const b = P.length / 3, n = S[0].length, i0 = I.length; for (const s of S) for (const p of s) P.push(...p);
    const f = (i, j, k) => I.push(b + i, b + j, b + k);
    for (let a = 0; a < S.length - 1; a++) for (let k = 0; k < n; k++) { const q = (k + 1) % n; f(a * n + k, a * n + q, (a + 1) * n + q); f(a * n + k, (a + 1) * n + q, (a + 1) * n + k); }
    const u = (S.length - 1) * n; for (let k = 1; k < n - 1; k++) { f(0, k + 1, k); f(u, u + k, u + k + 1); }
    let v = 0; for (let i = i0; i < I.length; i += 3) { const [A, B, D] = [I[i], I[i + 1], I[i + 2]].map((q) => P.slice(q * 3, q * 3 + 3)); v += A[0] * (B[1] * D[2] - B[2] * D[1]) + A[1] * (B[2] * D[0] - B[0] * D[2]) + A[2] * (B[0] * D[1] - B[1] * D[0]); }
    if (v < 0) for (let i = i0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } // faces sempre viradas para fora
  };
  const bloco = (w, h, d, x, y, z) => casco([-d / 2, d / 2].map((e) => [[w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [-w / 2, -h / 2]].map(([a, b]) => [x + a, y + b, z + e])));
  const roda = (x, r, z, l) => casco([-l / 2, l / 2].map((e) => Array.from({ length: 10 }, (_, k) => { const a = -(k / 10) * Math.PI * 2; return [z + Math.cos(a) * r, r + Math.sin(a) * r, x + e]; })).map((s) => s.map(([a, y, b]) => [b, y, a])));
  if (md) {
    casco(md.corpo.map(([z, yb, w1, w2, w3, ym, ys, yd]) => [[w1, yb], [w2, ym], [w3, ys], [0, yd], [-w3, ys], [-w2, ym], [-w1, yb]].map(([x, y]) => [x * 0.985, y - 0.01, z])));
    casco(md.cabine.map(([z, wb, wr, yb, yr]) => [[wb, yb - 0.1], [wb, yb], [wr, yr - 0.02], [-wr, yr - 0.02], [-wb, yb], [-wb, yb - 0.1]].map(([x, y]) => [x * 0.985, y - 0.01, z])));
    md.eixos.forEach((z, e) => { for (const l of [1, -1]) roda(l * md.bitola[e], md.roda[e], z, 0.24); });
    for (const l of [1, -1]) bloco(0.18, 0.12, 0.12, l * (md.cabine[1][1] + 0.19), md.cabine[1][3] + 0.09, md.janela[0] + 0.07); // retrovisores
    if (md.fino) for (let i = 0; i < P.length; i += 3) { P[i] *= md.fino; P[i + 1] = esticar(md, P[i + 1]); }
    if (nome === 'policia') bloco(1.12, 0.1, 0.25, 0, 1.52, 0.3);
  } else if (nome === 'cone') { bloco(0.40, 0.04, 0.40, 0, 0.02, 0); casco([[0.15, 0.03], [0.03, 0.70]].map(([r, y]) => Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; })));
  } else if (nome === 'cavalete') { for (const y of [0.50, 0.86]) bloco(1.5, 0.24, 0.12, 0, y, 0); for (const l of [1, -1]) bloco(0.05, 1.1, 0.24, l * 0.62, 0.55, 0);
  } else if (nome === 'tambor') { casco([0.02, 0.9].map((y) => Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return [Math.cos(a) * 0.29, y, Math.sin(a) * 0.29]; })));
  } else if (nome === 'caixa') { bloco(1.2, 1.2, 1.2, 0, 0, 0); } else if (nome === 'foguete') { bloco(0.3, 0.3, 1.4, 0, 0, 0);
  } else if (nome === 'bomba') { casco([0.03, 0.22, 0.70, 0.89].map((y) => { const r = Math.sqrt(Math.max(0.01, 0.193 - (y - 0.46) ** 2)); return Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; }); }));
  } else if (nome === 'tanque') {
    casco([-1.6, -1.4, 4.1, 4.3].map((z, i) => Array.from({ length: 14 }, (_, k) => { const a = (k / 14) * Math.PI * 2, r = i % 3 ? 1.13 : 0.8; return [Math.cos(a) * r, 2.12 + Math.sin(a) * r, z]; })));
    bloco(2.24, 2.0, 1.84, 0, 1.6, -3.35); bloco(2.2, 0.5, 8.4, 0, 0.8, 0.1); for (const z of [-3.1, 2.3, 3.3]) for (const l of [1, -1]) roda(l * 1.02, 0.48, z, 0.3);
  } else if (nome === 'onibus') { bloco(2.46, 2.7, 11.9, 0, 1.75, 0); for (const z of [-3.6, 3.4]) for (const l of [1, -1]) roda(l * 1.08, 0.48, z, 0.3); } else { bloco(2.36, 2.56, 6.24, 0, 2.2, 1.2); bloco(2.24, 2.0, 1.84, 0, 1.6, -3.35); bloco(2, 0.3, 8.4, 0, 0.7, 0.1); for (const z of [-3.1, 2.3, 3.3]) for (const l of [1, -1]) roda(l * 1.02, 0.48, z, 0.3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
}

// ---------- pintura ----------
class Pincel {
  constructor(tam, proj) {
    this.S = tam; this.proj = proj;
    this.c = Object.assign(document.createElement('canvas'), { width: tam, height: tam }); this.m = Object.assign(document.createElement('canvas'), { width: tam, height: tam });
    this.gc = this.c.getContext('2d'); this.gm = this.m.getContext('2d');
    // desenho de alturas (claro = alto, escuro = fundo): vira o mapa de normais da lataria, com frestas, grades e placa
    this.h = Object.assign(document.createElement('canvas'), { width: tam / 2, height: tam / 2 }); this.gh = this.h.getContext('2d', { willReadFrequently: true }); this.gh.fillStyle = '#808080'; this.gh.fillRect(0, 0, tam, tam); this.gh.scale(0.5, 0.5);
    this.gc.fillStyle = '#000'; this.gc.fillRect(0, 0, tam, tam); /* preto onde é a cor do carro: o shader soma a tinta */ this.gm.fillStyle = Pincel.mat(0.42, 0.35, 1); this.gm.fillRect(0, 0, tam, tam);
  }
  static mat(rug, metal, pintura) { return `rgb(${rug * 255 | 0},${metal * 255 | 0},${pintura * 255 | 0})`; }
  px(face, a, b) { // a,b em metros: lados (z,y), topo (z,x), frente e trás (x,y)
    const uv = face === 'dir' || face === 'esq' ? this.proj.uv(face, 0, b, a) : face === 'topo' ? this.proj.uv(face, b, 0, a) : this.proj.uv(face, a, b, 0);
    return [uv[0] * this.S, (1 - uv[1]) * this.S];
  }
  escala(face) { return (face === 'frente' || face === 'tras' ? this.proj.Ef : this.proj.E) * this.S; }
  forma(face, pts, cor, mat, raio = 0, alto = RELEVO[mat]) {
    for (const f of face === 'lados' ? ['dir', 'esq'] : face === 'ladosX' ? ['topo', 'topo-'] : [face]) {
      const q = f === 'topo-' ? pts.map(([a, b]) => this.px('topo', a, -b)) : pts.map(([a, b]) => this.px(f, a, b));
      for (const [g, st] of [[this.gc, cor], [this.gm, mat], [this.gh, alto]]) {
        if (!st) continue; g.fillStyle = st; g.beginPath();
        if (raio) { const n = q.length, r = raio * this.escala(f === 'topo-' ? 'topo' : f); const md = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.moveTo(...md(q[n - 1], q[0])); for (let i = 0; i < n; i++) g.arcTo(...q[i], ...md(q[i], q[(i + 1) % n]), r); } else q.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
        g.closePath(); g.fill();
        if (g === this.gh && mat === FOSCO[1]) { // grade: lâminas
          const e = this.escala(f === 'topo-' ? 'topo' : f), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), a = Math.min(...xs), b = Math.max(...xs), topo = f.startsWith('topo'), c = topo ? a : Math.min(...ys), d = topo ? b : Math.max(...ys), t = Math.max(6, 0.034 * e);
          g.save(); g.clip(); for (let k = c + t / 2; k < d; k += t) { g.fillStyle = '#7c7c7c'; if (topo) g.fillRect(k, Math.min(...ys), t * 0.46, Math.max(...ys) - Math.min(...ys)); else g.fillRect(a, k, b - a, t * 0.46); } g.restore();
        }
      }
    }
  }
  colmeia(face, pts, lado = 0.030) { // tela de colmeia no fundo da grade
    const e = this.escala(face), q = pts.map(([a, b]) => this.px(face, a, b)), X = q.map((p) => p[0]), Y = q.map((p) => p[1]), r = lado * e * 0.5, dx = r * Math.sqrt(3), dy = r * 1.5;
    for (const [g, cor, lw] of [[this.gc, '#1d1e21', 0.26], [this.gm, Pincel.mat(0.35, 0.2, 0), 0.26], [this.gh, '#b0b0b0', 0.4]]) { g.save(); g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.clip(); g.strokeStyle = cor; g.lineWidth = r * lw; g.beginPath(); let k = 0; for (let y = Math.min(...Y) - r; y < Math.max(...Y) + r; y += dy, k++) for (let x = Math.min(...X) - dx + (k % 2) * dx / 2; x < Math.max(...X) + dx; x += dx) for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6, u = x + Math.cos(a) * r, v = y + Math.sin(a) * r; i ? g.lineTo(u, v) : g.moveTo(u, v); } g.stroke(); g.restore(); }
  }
  risco(face, pts, larg, lado = -1) { // só no relevo: sulco (-1) ou friso (1)
    const g = this.gh; for (const f of face === 'lados' ? ['dir', 'esq'] : [face]) for (const [k, t] of [[3.4, 0.3], [2.2, 0.62], [1.1, 0.95]]) { const v = Math.round(128 + lado * 74 * t); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = Math.max(k * 3.2, larg * k * this.escala(f)); g.lineJoin = 'round'; g.beginPath(); pts.forEach(([a, b], i) => { const p = this.px(f, a, b); i ? g.lineTo(...p) : g.moveTo(...p); }); g.stroke(); } // borda suave: não pisca de longe
  }
  linha(face, pts, larg, cor = 'rgba(0,0,0,.85)', mat = FRESTA) {
    for (const f of face === 'lados' ? ['dir', 'esq'] : [face]) for (const [g, st] of [[this.gc, cor], [this.gm, mat]]) {
      g.strokeStyle = st; g.lineWidth = Math.max(1, larg * this.escala(f)); g.lineJoin = 'round'; g.beginPath(); pts.forEach(([a, b], i) => { const p = this.px(f, a, b); i ? g.lineTo(...p) : g.moveTo(...p); }); g.stroke();
    }
    this.risco(face, pts, larg, mat === FRESTA ? -1 : 1);
  }
  texto(face, a, b, alt, txt, cor, mat, peso = 900, giro = 0, alto = null) {
    for (const f of face === 'lados' ? ['dir', 'esq'] : [face]) for (const [g, st] of [[this.gc, cor], [this.gm, mat], [this.gh, alto]]) {
      if (!st) continue; const [x, y] = this.px(f, a, b); g.save(); g.translate(x, y); g.rotate(giro); g.font = `${peso} ${alt * this.escala(f) * 1.38}px Overpass, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = st; g.fillText(txt, 0, alt * this.escala(f) * 0.08); g.restore();
    }
  }
  texturas() {
    const a = new THREE.CanvasTexture(this.c), b = new THREE.CanvasTexture(this.m); a.colorSpace = THREE.SRGBColorSpace;
    for (const t of [a, b]) { t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
    return [a, b, mapaDeNormais(this.h, 2.6)];
  }
}
const FRESTA = Pincel.mat(0.8, 0, 0);
const VIDRO = [`#04060a`, Pincel.mat(0.03, 0.0, 0.5)], PRETO = ['#08080a', Pincel.mat(0.45, 0, 0)], FOSCO = ['#0b0b0d', Pincel.mat(0.7, 0, 0)], PLASTICO = ['#121214', Pincel.mat(0.56, 0, 0)], COLMEIA = ['#070708', Pincel.mat(0.62, 0, 0)];
const RELEVO = { [VIDRO[1]]: '#5c5c5c', [PRETO[1]]: '#6c6c6c', [FOSCO[1]]: '#3c3c3c', [PLASTICO[1]]: '#747474', [COLMEIA[1]]: '#404040' }; // vidro, moldura e grade ficam para dentro

function vidros(p, md, sup) {
  const { K } = sup, ye = (z) => K[3](z) - Math.min(0.055, (K[3](z) - K[2](z)) * 0.35 + 0.008), yb = K[2];
  const [a, b] = md.janela, sob = [], desce = [];
  for (const z of serie(a, b, 26)) { sob.push([z, Math.max(yb(z) + 0.03, ye(z) - 0.03)]); desce.unshift([z, yb(z) + 0.028]); }
  const borda = [...sob.map(([z, y]) => [z, y + 0.016]), ...desce.map(([z, y]) => [z, y - 0.014])];
  p.forma('lados', borda, ...PRETO, 0.04); p.forma('lados', [...sob, ...desce], ...VIDRO, 0.03);
  for (const c of md.coluna) p.forma('lados', [[c - 0.035, yb(c) + 0.0], [c + 0.035, yb(c) + 0.0], [c + 0.055, ye(c)], [c - 0.015, ye(c)]], ...PRETO);
  const faixa = ([i, f], folga) => { const s = serie(i, f, 14); return [...s.map((z) => [z, K[1](z) - folga]), ...s.reverse().map((z) => [z, -(K[1](z) - folga)])]; };
  p.forma('topo', faixa(md.vidroFrente, 0.02), ...PRETO); p.forma('topo', faixa([md.vidroFrente[0] + 0.02, md.vidroFrente[1] - 0.02], 0.055), ...VIDRO);
  p.forma('topo', faixa(md.vidroTras, 0.02), ...PRETO); p.forma('topo', faixa([md.vidroTras[0] + 0.02, md.vidroTras[1] - 0.02], 0.055), ...VIDRO);
}

function portas(p, md, sup, duas) {
  const { C, K } = sup, ys = C[5], fr = duas ? [[-0.62, 0.66]] : [[-0.80, 0.22], [0.22, 1.08]];
  for (const [a, b] of fr) {
    p.linha('lados', [[a + 0.06, ys(a) + 0.02], [a, 0.62], [a + 0.03, 0.27], [b - 0.02, 0.27], [b + (duas ? 0.05 : 0), 0.62], [b, ys(b) + 0.02]], 0.007);
    p.forma('lados', [[b - 0.24, ys(b) - 0.115], [b - 0.07, ys(b) - 0.115], [b - 0.07, ys(b) - 0.09], [b - 0.24, ys(b) - 0.09]], '#000', Pincel.mat(0.42, 0.35, 1), 0.01, '#cccccc'); p.linha('lados', [[b - 0.225, ys(b) - 0.120], [b - 0.085, ys(b) - 0.118]], 0.010);
  }
  const zc = md.cabine[0][0], w = (z) => C[3](z) - 0.13; // capô e porta-malas
  p.linha('topo', [[zc + 0.02, w(zc)], [-1.5, w(-1.5) - 0.02], [md.corpo[2][0], w(-2) - 0.08], [md.corpo[2][0], -(w(-2) - 0.08)], [-1.5, -(w(-1.5) - 0.02)], [zc + 0.02, -w(zc)]], 0.007);
  const zt = md.cabine[md.cabine.length - 1][0];
  p.linha('topo', [[zt - 0.25, 0.80], [zt + 0.1, 0.70], [2.18, 0.68]], 0.007); p.linha('topo', [[zt - 0.25, -0.80], [zt + 0.1, -0.70], [2.18, -0.68]], 0.007);
}

const placa = (p, y, txt) => { p.forma('tras', [[-0.21, y - 0.07], [0.21, y - 0.07], [0.21, y + 0.07], [-0.21, y + 0.07]], '#e9ebee', Pincel.mat(0.4, 0, 0), 0.012, '#a4a4a4'); p.forma('tras', [[-0.21, y + 0.042], [0.21, y + 0.042], [0.21, y + 0.07], [-0.21, y + 0.07]], '#1b3fa8', null); p.texto('tras', 0, y - 0.014, 0.054, txt, '#111318', Pincel.mat(0.5, 0, 0), 800, 0, '#e0e0e0'); };

/** Escurece o fundo das aberturas da lataria (RECORTES) no desenho da pintura; a grade ganha uma tela de colmeia. */
function aberturas(p, nome) {
  for (const r of RECORTES[nome]) {
    if (r.tipo === 'placa') continue; const mx = r.pts.reduce((a, [x]) => a + x, 0) / r.pts.length, my = r.pts.reduce((a, [, y]) => a + y, 0) / r.pts.length, k = (a, b, d) => [a + Math.sign(a - mx) * d, b + Math.sign(b - my) * d];
    for (const l of r.dois ? [1, -1] : [1]) { const v = r.pts.map(([a, b]) => k(a, b, 0.006)).map(([a, b]) => (r.face === 'topo' ? [a, b * l] : r.face === 'lados' ? [a, b] : [a * l, b])); p.forma(r.face, v, ...(r.tipo === 'grade' ? COLMEIA : PRETO), r.raio); if (r.tipo === 'grade' && r.face === 'frente') p.colmeia(r.face, v); }
  }
}

function pinturaEsporte(p, md, sup) {
  // portas compridas, com maçaneta; capô e tampa de trás; tampa do tanque
  p.linha('lados', [[-0.62, 0.90], [-0.70, 0.66], [-0.66, 0.36], [-0.56, 0.29], [0.44, 0.29], [0.60, 0.50], [0.585, 0.72], [0.52, 0.93]], 0.006); p.linha('lados', [[-0.60, 0.232], [0.70, 0.262]], 0.004);
  p.forma('lados', [[0.30, 0.785], [0.47, 0.790], [0.47, 0.818], [0.30, 0.813]], '#000', Pincel.mat(0.42, 0.35, 1), 0.012, '#d0d0d0'); p.linha('lados', [[0.315, 0.782], [0.455, 0.786]], 0.010);
  { const q = []; for (let k = 0; k <= 28; k++) q.push([1.60 + Math.cos((k / 28) * Math.PI * 2) * 0.092, 0.795 + Math.sin((k / 28) * Math.PI * 2) * 0.092]); p.linha('dir', q, 0.005); }
  p.linha('lados', [[1.95, 0.755], [1.80, 0.690], [1.66, 0.625], [1.56, 0.585]], 0.005); // emenda do para-choque
  for (const l of [1, -1]) { p.linha('topo', [[-0.86, l * 0.69], [-1.40, l * 0.705], [-1.86, l * 0.62], [-2.02, l * 0.50]], 0.006); p.linha('topo', [[1.55, l * 0.70], [1.75, l * 0.66], [2.20, l * 0.60]], 0.006); } p.linha('topo', [[-2.02, 0.50], [-2.06, 0.2], [-2.06, -0.2], [-2.02, -0.50]], 0.006);
  for (const l of [1, -1]) p.linha('topo', [[-0.20, l * 0.505], [0.30, l * 0.490], [0.82, l * 0.475]], 0.012, 'rgba(0,0,0,.75)'); // canaletas do teto
  vidros(p, md, sup); aberturas(p, 'esporte');
  // traseira: a emenda da tampa, embaixo das lanternas, e a parte preta com os escapamentos
  p.linha('tras', [[-0.43, 0.735], [-0.37, 0.685], [0.37, 0.685], [0.43, 0.735]], 0.006); p.linha('tras', [[-0.35, 0.470], [-0.31, 0.655], [0.31, 0.655], [0.35, 0.470]], 0.004, 'rgba(0,0,0,.35)', null);
  const saia = [[-0.95, 0.05], [0.95, 0.05], [0.95, 0.375], [0.84, 0.405], [0.74, 0.452], [0.50, 0.452], [0.40, 0.375], [-0.40, 0.375], [-0.50, 0.452], [-0.74, 0.452], [-0.84, 0.405], [-0.95, 0.375]];
  p.forma('tras', saia, ...PLASTICO, 0.02); p.linha('tras', saia.slice(2), 0.006); p.forma('lados', [[1.80, 0.05], [2.4, 0.05], [2.4, 0.410], [2.06, 0.390], [1.92, 0.300]], ...PLASTICO, 0.02); p.forma('topo', [[1.9, 1.1], [2.4, 1.1], [2.4, 1.101], [1.9, 1.101]], ...PRETO);
  // frente: lábio preto embaixo da grade
  p.forma('frente', [[-0.95, 0.05], [0.95, 0.05], [0.90, 0.205], [-0.90, 0.205]], ...PLASTICO); p.linha('frente', [[-0.62, 0.585], [-0.3, 0.60], [0.3, 0.60], [0.62, 0.585]], 0.005);
}

function pinturaPolicia(p, md, sup) {
  const azul = ['#0a1d4d', Pincel.mat(0.2, 0.7, 0.5)], am = ['#ffb300', Pincel.mat(0.25, 0.3, 0.5)], letra = Pincel.mat(0.3, 0, 0.5);
  // capô, porta-malas e baixo das portas azul-marinho; faixa amarela na cintura
  p.forma('lados', [[-2.5, 0.10], [2.5, 0.10], [2.5, 0.40], [1.0, 0.44], [-0.9, 0.52], [-2.5, 0.50]], ...azul);
  p.forma('lados', [[-2.5, 0.50], [-0.9, 0.52], [1.0, 0.44], [2.5, 0.40], [2.5, 0.445], [1.0, 0.485], [-0.9, 0.565], [-2.5, 0.545]], ...am);
  p.texto('lados', 0.18, 0.70, 0.17, 'POLÍCIA', '#0a1d4d', letra); p.texto('lados', 1.75, 0.79, 0.10, '190', '#0a1d4d', letra);
  p.forma('topo', [[-2.5, 1.1], [-1.12, 1.1], [-1.12, -1.1], [-2.5, -1.1]], ...azul); p.forma('topo', [[1.8, 1.1], [2.5, 1.1], [2.5, -1.1], [1.8, -1.1]], ...azul);
  p.texto('topo', -1.62, 0, 0.22, 'POLÍCIA', '#eef1f6', letra, 900, Math.PI / 2);
  p.forma('frente', [[-1.1, 0.1], [1.1, 0.1], [1.1, 0.92], [-1.1, 0.92]], ...azul); p.forma('tras', [[-1.1, 0.1], [1.1, 0.1], [1.1, 1.0], [-1.1, 1.0]], ...azul); p.forma('tras', [[-1.0, 0.55], [1.0, 0.55], [1.0, 0.60], [-1.0, 0.60]], ...am); p.texto('tras', 0, 0.90, 0.085, 'POLÍCIA', '#eef1f6', letra);
  portas(p, md, sup, false); vidros(p, md, sup); aberturas(p, 'policia');
  p.forma('tras', [[-0.8, 0.16], [0.8, 0.16], [0.74, 0.40], [-0.74, 0.40]], ...PLASTICO, 0.03); placa(p, 0.725, 'POL-0190');
}

function pinturaComum(p, md, sup, nome) {
  const suv = nome === 'suv', yT = md.lanternaY; portas(p, md, sup, false); vidros(p, md, sup); aberturas(p, nome);
  if (suv) { p.forma('tras', [[-0.80, 1.14], [0.80, 1.14], [0.66, 1.56], [-0.66, 1.56]], ...PRETO, 0.05); p.forma('tras', [[-0.75, 1.17], [0.75, 1.17], [0.62, 1.53], [-0.62, 1.53]], ...VIDRO, 0.05); p.forma('lados', [[-2.4, 0.1], [2.4, 0.1], [2.4, 0.36], [-2.4, 0.36]], ...PLASTICO); p.forma('frente', [[-1, 0.1], [1, 0.1], [1, 0.30], [-1, 0.30]], ...PLASTICO); }
  p.forma('tras', [[-1, 0.1], [1, 0.1], [1, suv ? 0.46 : 0.34], [-1, suv ? 0.46 : 0.34]], ...PLASTICO); p.forma('tras', [[-0.38, yT + 0.03], [0.38, yT + 0.03], [0.38, yT + 0.050], [-0.38, yT + 0.050]], '#8d9097', Pincel.mat(0.25, 1, 0)); placa(p, yT - 0.16, 'QRS-7G89');
}

// Ônibus e caminhão: caixas arredondadas, com janelas desenhadas (no ônibus elas acendem quando anoitece).
function blocao(m, proj, w, h, d, r, x, y, z) {
  const S = [], ret = (k, zz) => { const o = [], a = w / 2, b = h / 2; const q = [[0, -b], [a - r, -b], [a, -b + r], [a, b - r], [a - r, b], [0, b]]; const dens = []; for (let i = 0; i < q.length - 1; i++) { const n = i === 2 ? 3 : 1; for (let t = 0; t < n; t++) dens.push([mix(q[i][0], q[i + 1][0], t / n), mix(q[i][1], q[i + 1][1], t / n)]); } dens.push(q[5]); for (const [px, py] of dens) o.push([px * k, y + py * k]); return espelhar(o, zz); };
  S.push(ret(0.001, z - d / 2), ret(0.96, z - d / 2), ret(1, z - d / 2 + 0.06), ret(1, z), ret(1, z + d / 2 - 0.06), ret(0.96, z + d / 2), ret(0.001, z + d / 2));
  m.por(casca(S, proj, null), [1, 1, 1], [-1, 0, 0, 0]);
}

function onibus() {
  const L = 12, H = 3.15, m = new Malha(), proj = projecao(L + 0.4, H, 0.25, 2.6), p = new Pincel(1024, proj);
  blocao(m, proj, 2.5, 2.75, L, 0.16, 0, 1.75, 0);
  m.por(caixa(1.7, 0.25, 3.0, 0.05), [0.6, 0.6, 0.62], [0, 0, 0.5, 0], M4(0, 3.22, 1));
  const luz = ['#ffd9a0', Pincel.mat(0.1, 0, 0)];
  p.forma('lados', [[-6.2, 0.3], [6.2, 0.3], [6.2, 1.0], [-6.2, 1.25]], '#f4b400', Pincel.mat(0.4, 0.1, 0)); p.forma('lados', [[-6.2, 1.25], [6.2, 1.0], [6.2, 1.12], [-6.2, 1.4]], '#1565c0', Pincel.mat(0.4, 0.1, 0));
  p.forma('lados', [[-5.8, 1.55], [5.7, 1.55], [5.7, 2.62], [-5.8, 2.62]], ...VIDRO, 0.08);
  p.forma('tras', [[-1.05, 1.75], [1.05, 1.75], [1.05, 2.6], [-1.05, 2.6]], ...VIDRO, 0.08); p.forma('tras', [[-1.2, 0.3], [1.2, 0.3], [1.2, 1.25], [-1.2, 1.25]], '#f4b400', Pincel.mat(0.4, 0.1, 0)); p.forma('tras', [[-0.8, 0.6], [0.8, 0.6], [0.8, 1.1], [-0.8, 1.1]], ...FOSCO);
  for (let z = -5.8; z < 6; z += 1.45) p.risco('lados', [[z, 0.42], [z, 1.42]], 0.012); p.risco('lados', [[-6, 1.46], [6, 1.46]], 0.02, 1); // emendas da chapa
  p.texto('tras', 0, 1.5, 0.15, 'LINHA 12 · RETA', '#0d2b5c', Pincel.mat(0.4, 0, 0)); p.texto('lados', 1.2, 0.72, 0.42, 'EXPRESSO SERRA', '#0d2b5c', Pincel.mat(0.4, 0, 0));
  p.forma('frente', [[-1.1, 1.3], [1.1, 1.3], [1.1, 2.55], [-1.1, 2.55]], ...VIDRO, 0.08);
  for (let i = 0; i < 9; i++) for (const l of [1, -1]) { const g = new THREE.PlaneGeometry(1.08, 0.86); g.rotateY(l * Math.PI / 2); m.por(g, i % 4 === 2 ? [0.075, 0.085, 0.10] : [0.10, 0.084, 0.060], [0, 0, 0.1, BRILHO.janela], M4(l * 1.256, 2.1, -5.0 + i * 1.24)); }
  for (const l of [1, -1]) { m.por(caixa(0.16, 0.42, 0.03, 0.01), [1, 0.03, 0.02], [0, 0, 0.3, BRILHO.lanterna], M4(l * 1.08, 1.45, 6.01)); m.por(caixa(0.3, 0.16, 0.03, 0.01), [1, 0.95, 0.84], [0, 0, 0.3, BRILHO.farol], M4(l * 0.9, 0.85, -6.01)); }
  m.por(caixa(1.5, 0.24, 0.03, 0.01), [1, 0.55, 0.08], [0, 0, 0.3, BRILHO.desenho], M4(0, 2.88, 6.0));
  return { malha: m, pincel: p, H, L, luz };
}

function caminhao() {
  const L = 8.8, H = 3.5, m = new Malha(), proj = projecao(L + 0.4, H, 0.3, 2.6), p = new Pincel(1024, proj);
  blocao(m, proj, 2.4, 2.6, 6.3, 0.05, 0, 2.2, 1.2); blocao(m, proj, 2.3, 2.1, 1.9, 0.2, 0, 1.6, -3.35);
  m.por(caixa(2.0, 0.3, 8.4, 0.03), [0.02, 0.02, 0.02], [0, 0.2, 0.6, 0], M4(0, 0.7, 0.1));
  p.forma('lados', [[-1.9, 0.9], [4.4, 0.9], [4.4, 3.5], [-1.9, 3.5]], '#dfe3e8', Pincel.mat(0.5, 0.1, 0)); p.forma('tras', [[-1.25, 0.8], [1.25, 0.8], [1.25, 3.55], [-1.25, 3.55]], '#d3d7dc', Pincel.mat(0.5, 0.2, 0));
  for (let z = -1.75; z < 4.4; z += 0.26) p.risco('lados', [[z, 0.95], [z, 3.45]], 0.07, 1); // chapa ondulada do baú
  p.linha('tras', [[0, 0.9], [0, 3.5]], 0.03); for (const x of [-0.55, 0.55]) p.linha('tras', [[x, 0.9], [x, 3.5]], 0.025, '#8b9097', Pincel.mat(0.3, 1, 0));
  p.texto('tras', 0, 2.6, 0.34, 'FRUTAS', '#c22d1f', Pincel.mat(0.5, 0, 0)); p.texto('tras', 0, 2.15, 0.2, 'DA SERRA', '#1c6b3a', Pincel.mat(0.5, 0, 0)); p.texto('lados', 1.25, 2.35, 0.44, 'FRUTAS DA SERRA', '#c22d1f', Pincel.mat(0.5, 0, 0));
  for (let k = 0; k < 8; k++) p.forma('tras', [[-1.2 + k * 0.3, 0.92], [-1.05 + k * 0.3, 0.92], [-1.05 + k * 0.3, 1.0], [-1.2 + k * 0.3, 1.0]], '#d3151a', null);
  p.forma('lados', [[-4.2, 1.7], [-3.1, 1.7], [-3.1, 2.4], [-4.05, 2.4]], ...VIDRO, 0.06); p.forma('frente', [[-1.0, 1.55], [1.0, 1.55], [1.0, 2.45], [-1.0, 2.45]], ...VIDRO, 0.06);
  for (const l of [1, -1]) { m.por(caixa(0.34, 0.14, 0.04, 0.01), [1, 0.03, 0.02], [0, 0, 0.3, BRILHO.lanterna], M4(l * 0.95, 0.78, 4.38)); m.por(caixa(0.3, 0.16, 0.04, 0.01), [1, 0.95, 0.84], [0, 0, 0.3, BRILHO.farol], M4(l * 0.85, 0.95, -4.31)); }
  return { malha: m, pincel: p, H, L };
}

function tanque() { // caminhão-tanque de combustível: cabine, cilindro de aço e placas de perigo
  const L = 8.8, H = 3.5, m = new Malha(), proj = projecao(L + 0.4, H, 0.3, 2.6), p = new Pincel(1024, proj), aco = [0.86, 0.88, 0.90], am = [1, 0.95, 0.24, 0];
  blocao(m, proj, 2.3, 2.1, 1.9, 0.2, 0, 1.6, -3.35); m.por(caixa(2.0, 0.3, 8.4, 0.03), [0.02, 0.02, 0.02], [0, 0.2, 0.6, 0], M4(0, 0.7, 0.1));
  const perfil = [[0.001, -2.98], [0.55, -2.94], [0.92, -2.84], [1.11, -2.66], [1.15, -2.5], [1.15, 2.5], [1.11, 2.66], [0.92, 2.84], [0.55, 2.94], [0.001, 2.98]].map(([r, y]) => new THREE.Vector2(r, y));
  const corpo = new THREE.LatheGeometry(perfil, 36); corpo.rotateX(Math.PI / 2); m.por(corpo, aco, am, M4(0, 2.12, 1.36));
  for (const z of [-1.0, 0.4, 1.8, 3.2]) { const g = new THREE.TorusGeometry(1.155, 0.035, 8, 40); m.por(g, [0.5, 0.52, 0.55], [1, 0.9, 0.35, 0], M4(0, 2.12, z)); }
  m.por(caixa(0.7, 0.07, 5.2, 0.02), [0.3, 0.31, 0.33], [1, 0.6, 0.6, 0], M4(0, 3.28, 1.36)); for (const z of [-0.2, 1.4, 3.0]) { const g = new THREE.CylinderGeometry(0.26, 0.28, 0.16, 18); m.por(g, aco, am, M4(0, 3.36, z)); } // passarela e tampas
  blocao(m, proj, 2.36, 0.58, 4.2, 0.04, 0, 1.0, 1.0); blocao(m, proj, 2.1, 0.62, 0.08, 0.02, 0, 1.02, 4.4); // saias e placa de trás
  m.por(caixa(2.26, 2.06, 0.05, 0.02), [0.03, 0.03, 0.035], [0, 0.2, 0.6, 0], M4(0, 1.6, -2.39)); m.por(caixa(2.3, 0.52, 0.04, 0.01), [0.03, 0.03, 0.035], [0, 0.2, 0.6, 0], M4(0, 1.0, 3.1)); // tampas: a placa só aparece atrás
  p.forma('lados', [[-1.3, 0.6], [3.3, 0.6], [3.3, 1.4], [-1.3, 1.4]], '#e8590c', Pincel.mat(0.4, 0.1, 0)); p.forma('tras', [[-1.2, 0.6], [1.2, 0.6], [1.2, 1.4], [-1.2, 1.4]], '#e8590c', Pincel.mat(0.4, 0.1, 0));
  p.texto('lados', 1.0, 1.0, 0.34, 'COMBUSTÍVEL', '#111', Pincel.mat(0.5, 0, 0)); p.texto('tras', 0.24, 1.02, 0.165, 'INFLAMÁVEL', '#111', Pincel.mat(0.5, 0, 0), 900);
  p.forma('tras', [[-0.98, 1.02], [-0.76, 1.24], [-0.54, 1.02], [-0.76, 0.80]], '#d3151a', Pincel.mat(0.4, 0, 0)); p.forma('tras', [[-0.85, 0.94], [-0.80, 1.12], [-0.76, 1.03], [-0.72, 1.10], [-0.67, 0.94], [-0.76, 0.88]], '#fff', null);
  p.forma('lados', [[-4.2, 1.7], [-3.1, 1.7], [-3.1, 2.4], [-4.05, 2.4]], ...VIDRO, 0.06); p.forma('frente', [[-1.0, 1.55], [1.0, 1.55], [1.0, 2.45], [-1.0, 2.45]], ...VIDRO, 0.06); p.linha('lados', [[-3.05, 0.8], [-3.05, 2.5], [-4.2, 2.5]], 0.018);
  for (const l of [1, -1]) { m.por(caixa(0.34, 0.14, 0.04, 0.01), [1, 0.03, 0.02], [0, 0, 0.3, BRILHO.lanterna], M4(l * 0.9, 0.62, 4.45)); m.por(caixa(0.3, 0.16, 0.04, 0.01), [1, 0.95, 0.84], [0, 0, 0.3, BRILHO.farol], M4(l * 0.85, 0.95, -4.31)); }
  return { malha: m, pincel: p, H, L };
}

function tambor() { // tambor de aço com frisos; a faixa amarela devolve a luz do farol
  const m = new Malha(), verm = [0.62, 0.030, 0.018], tm = [0, 0.35, 0.34, 0], pts = [[0.001, 0.02], [0.27, 0.02], [0.292, 0.0], [0.292, 0.03]];
  for (let y = 0.05; y < 0.86; y += 0.018) pts.push([0.275 + (Math.abs(y - 0.31) < 0.03 || Math.abs(y - 0.60) < 0.03 ? 0.016 : 0) + 0.0011 * Math.sin(y * 90), y]); pts.push([0.292, 0.87], [0.292, 0.90], [0.27, 0.90], [0.262, 0.875], [0.001, 0.875]);
  m.por(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 24), verm, tm);
  const faixa = new THREE.CylinderGeometry(0.283, 0.283, 0.17, 24, 1, true); m.por(faixa, [0.60, 0.36, 0.02], [0, 0, 0.3, BRILHO.desenho], M4(0, 0.455, 0));
  for (let k = 0; k < 12; k++) { const g = new THREE.CylinderGeometry(0.291, 0.291, 0.17, 3, 1, true, (k / 12) * Math.PI * 2, Math.PI / 12), a = g.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) > 0) { const an = Math.atan2(a.getX(i), a.getZ(i)) + 0.35; a.setX(i, Math.sin(an) * 0.291); a.setZ(i, Math.cos(an) * 0.291); } m.por(g, [0.01, 0.01, 0.01], [0, 0, 0.5, 0], M4(0, 0.455, 0)); } // listras de perigo
  m.por(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10), [0.5, 0.5, 0.5], [0, 0.9, 0.3, 0], M4(0.14, 0.888, 0.05)); return { malha: m };
}

function cone() {
  const m = new Malha(), laranja = [0.95, 0.17, 0.012], r = (y) => 0.158 - (y - 0.035) * 0.182, anel = (a, b, cor, mat, e = 0) => m.por(new THREE.CylinderGeometry(r(b) + e, r(a) + e, b - a, 18, 1, true), cor, mat, M4(0, (a + b) / 2, 0));
  m.por(caixa(0.40, 0.035, 0.40, 0.01), [0.02, 0.02, 0.02], [0, 0, 0.7, 0], M4(0, 0.018, 0)); anel(0.035, 0.70, laranja, [0, 0, 0.42, 0]);
  for (const [a, b] of [[0.27, 0.37], [0.46, 0.57]]) anel(a, b, [0.62, 0.62, 0.60], [0, 0, 0.3, BRILHO.desenho], 0.004); m.por(new THREE.CylinderGeometry(r(0.7), r(0.7), 0.01, 12), [0.03, 0.02, 0.02], [0, 0, 0.6, 0], M4(0, 0.70, 0)); return { malha: m };
}

function cavalete() { // barreira de obra: duas tábuas listradas que devolvem a luz do farol e uma lâmpada em cima
  const m = new Malha(), lar = [0.62, 0.085, 0.004], bra = [0.42, 0.42, 0.41], aco = [0.5, 0.52, 0.55], am = [0, 0.8, 0.4, 0];
  for (const l of [1, -1]) for (const z of [0.20, -0.20]) m.por(caixa(0.05, 1.12, 0.04, 0.01), aco, am, M4(l * 0.62, 0.55, z * 0.55, -z * 0.9));
  for (const y of [0.50, 0.86]) for (const f of [1, -1]) { const z = f * (0.045 + (1.05 - y) * 0.20); m.por(caixa(1.5, 0.24, 0.025, 0.006), lar, [0, 0, 0.35, BRILHO.desenho], M4(0, y, z)); // listras brancas inclinadas
    for (let k = -3; k <= 3; k++) { const g = new THREE.BufferGeometry(), x = k * 0.21, a = 0.05, h = 0.115, t = 0.06; g.setAttribute('position', new THREE.Float32BufferAttribute([x - a - t, -h, 0, x + a - t, -h, 0, x + a + t, h, 0, x - a + t, h, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex(f > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); g.computeVertexNormals(); m.por(g, bra, [0, 0, 0.3, BRILHO.desenho], M4(0, y, z + f * 0.016)); } }
  m.por(caixa(0.12, 0.10, 0.08, 0.02), [0.03, 0.03, 0.03], [0, 0, 0.5, 0], M4(0, 1.03, 0)); m.por(new THREE.SphereGeometry(0.075, 14, 10), [1, 0.42, 0.03], [0, 0, 0.3, BRILHO.lanterna], M4(0, 1.14, 0)); return { malha: m };
}

function estilhaco() { // chapa amassada, ainda em brasa (o brilho apaga com o tempo)
  const m = new Malha(), g = new THREE.PlaneGeometry(0.62, 0.40, 5, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.35 * p.getX(i) ** 2 + 0.06 * Math.sin(p.getY(i) * 13 + p.getX(i) * 9)); g.computeVertexNormals();
  const v = g.clone(); v.index.array.reverse(); v.computeVertexNormals(); for (const q of [g, v]) m.por(q, [0.22, 0.20, 0.19], [1, 0.8, 0.5, BRILHO.disco]); return { malha: m };
}

/** Onde ficam as rodas de quem não tem modelo próprio: elas giram como as dos carros. */
export const RODAS_GRANDES = Object.fromEntries([['onibus', [-3.6, 3.4], 1.08], ['caminhao', [-3.1, 2.3, 3.3], 1.02], ['tanque', [-3.1, 2.3, 3.3], 1.02]].map(([n, eixos, x]) => [n, { eixos, roda: eixos.map(() => 0.48), larguraRoda: eixos.map(() => 0.30), bitola: eixos.map(() => x) }]));

// O reflexo da rua: nítido no verniz (e no vidro) e macio na tinta metálica.
const ESPELHO = `if (uPbr>.5) { vec3 v_=normalize(vOlho); float ce_=1.-.55*smoothstep(.5,.1,vMundo.y-alturaRua(vMundo.z)); vec3 p_=vec3(vMundo.x,vMundo.y-alturaRua(vMundo.z),vMundo.z);
  #ifdef USE_CLEARCOAT
    vec4 a_=ruaNoEspelho(p_,reflect(-v_,inverseTransformDirection(geometryClearcoatNormal,viewMatrix)),0.); clearcoatRadiance=min(mix(clearcoatRadiance,a_.rgb,a_.a)*ce_*vec3(.92,.80,.68),vec3(1.25,.95,.70)); // o verniz não estoura de branco contra o sol
  #endif
  if (vMat.x<-.5 && vern_>.3) { vec4 b_=ruaNoEspelho(p_,reflect(-v_,inverseTransformDirection(nonPerturbedNormal,viewMatrix)),1.); radiance=mix(radiance,b_.rgb,b_.a*.80)*ce_*1.7; } }`;
const TRECHO = {
  vPars: 'attribute vec3 aCor; attribute vec4 aMat; attribute vec3 iCor; attribute vec4 iLuz; varying vec3 vCor, vTinta; varying vec4 vMat, vLuz; varying vec2 vUvC;',
  vCorpo: 'vCor=aCor; vMat=aMat; vTinta=iCor; vLuz=iLuz; vUvC=uv;',
  fPars: 'uniform vec4 uPerto; uniform vec3 uTinta; uniform sampler2D tCor, tMat, tNor; varying vec3 vCor, vTinta; varying vec4 vMat, vLuz; varying vec2 vUvC;',
  fEspelho: '',
  fCor: `
    if (uPerto.w>.5) { float dp=distance(vMundo,uPerto.xyz); if (dp<3.7 && (dp-1.9)/1.8<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard; }
    float pint = 0., vern_ = 0., floco_ = 0.;
    if (vMat.x < -.5) { vec3 c = texture2D(tCor, vUvC).rgb, q = texture2D(tMat, vUvC).rgb; pint = clamp(q.b*2.-1.,0.,1.); vern_ = clamp(q.b*2.,0.,1.); diffuseColor.rgb = c + vTinta*pint; float k=vern_*uTinta.z; rug_ = mix(q.r, uTinta.x, k); met_ = mix(q.g, uTinta.y, k); floco_ = k*(1.-smoothstep(.0005,.0018,length(fwidth(vUvC)))); }
    else { pint = max(vMat.x,0.); vern_ = pint; diffuseColor.rgb = vCor*mix(vec3(1.), vTinta, pint); rug_ = vMat.z; met_ = vMat.y; }
    if (vLuz.x < 0.) { float n = texture2D(uRuido, vMundo.zy*.23+vMundo.x*.11).r; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012+.030*n), -vLuz.x*smoothstep(.15,.45,n+.25)); rug_ = mix(rug_,.88,-vLuz.x); met_ *= 1.+vLuz.x; vern_ *= 1.+vLuz.x; floco_ = 0.; } // queimado: fuligem fosca, sem verniz
    if (uPbr < .5) { rug_ = .8; met_ = 0.; }`,
  fNormal: 'if (vMat.x<-.5) { normal = relevo(normal, -vViewPosition, vUvC, (texture2D(tNor, vUvC, .4).xy*2.-1.)*(1.-.8*smoothstep(1.6,4.5,length(fwidth(vUvC))*1024.))); nonPerturbedNormal = normal; if (floco_>.01) normal = normalize(normal + (texture2D(uRuido, vUvC*30.).rgb-.5)*floco_*.16); }', // os flocos de metal ficam na tinta, embaixo do verniz liso
  fBrilho: `
    int tp = int(vMat.w+.5); if (vLuz.x<-.3) tp = 0; // o que queimou não acende mais
    if (tp==1) totalEmissiveRadiance += vCor*(1.5 + 11.*vLuz.x);
    else if (tp==2) totalEmissiveRadiance += vCor*vLuz.w*16.;
    else if (tp==3) totalEmissiveRadiance += vCor*(.12 + 34.*vLuz.y);
    else if (tp==4) totalEmissiveRadiance += vCor*(.12 + 40.*vLuz.z);
    else if (tp==5) totalEmissiveRadiance += vec3(1.,.22,.03)*vLuz.x*3.;
    else if (tp==6) totalEmissiveRadiance += vCor*1.5;
    else if (tp==7) totalEmissiveRadiance += vec3(.25,.5,1.)*max(0.,vLuz.y)*9.;
    else if (tp==8) totalEmissiveRadiance += vCor*(.10+16.*vLuz.z);
    else if (tp==9) totalEmissiveRadiance += vCor*14.*max(0.,1.-uSol*1.6);`,
  chave: 'carro',
};
/** Estragos do carro do jogador: frente, traseira, lado esquerdo e lado direito (0 a 1). */
export const DANOS = { uDanos: { value: new THREE.Vector4(0, 0, 0, 0) } };
const GLSL_DANO = /* glsl */`uniform vec4 uDanos; varying vec3 vPc; varying float vMeu; // os estragos são só do carro do jogador, que é sempre o primeiro da lista
  float ruidoD(vec3 p){ return sin(p.x*4.1+p.y*2.7)*sin(p.y*5.3+p.z*3.1)*.5+sin(p.z*7.7+p.x*6.1)*.3; }
  float danoEm(vec3 p){ return vMeu*max(max(uDanos.x*smoothstep(-1.1,-2.1,p.z),uDanos.y*smoothstep(1.2,2.1,p.z)),max(uDanos.z*smoothstep(-.45,-.85,p.x),uDanos.w*smoothstep(.45,.85,p.x))); }`;

export function materialCarro(texturas, verniz, dano = false, pronto = null) {
  const mat = pronto || (verniz ? new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.045 }) : new THREE.MeshStandardMaterial());
  mat.envMapIntensity = pronto?.transparent ? 0.85 : 1.1; (mat.defines ||= {}).SEM_PL0 = 1; // a luz da própria lanterna não vira um pontinho vermelho na lataria
  const COM = { ...TRECHO, fPars: `${TRECHO.fPars}\n${GLSL_TARDE}\n${GLSL_ESPELHO}`, fEspelho: ESPELHO }; // quem tem verniz reflete a rua
  const un = { uTinta: { value: new THREE.Vector3(mat.roughness, mat.metalness, pronto ? 1 : 0) }, tCor: { value: texturas?.[0] || null }, tMat: { value: texturas?.[1] || null }, tNor: { value: texturas?.[2] || null } };
  if (mat.transparent) return iluminar(mat, { ...COM, uniforms: un, chave: 'vidro-do-carro', fMat: 'material.clearcoat *= uPbr;', fFim: 'diffuseColor.a = vLuz.x<-.3 ? 1. : mix(vMat.x<-.1 ? .10 : opacity, vMat.x<-.1 ? .6 : .97, pow(1.-saturate(dot(normal, normalize(vViewPosition))), 3.));' }); // de frente dá para ver o piloto; de lado o vidro vira espelho
  if (!texturas) return iluminar(mat, { ...TRECHO, uniforms: un, chave: 'roda', vPars: `${TRECHO.vPars} varying vec3 vRoda, vEixo;`, vCorpo: `${TRECHO.vCorpo} vRoda=position; vEixo=mat3(instanceMatrix)*vec3(1.,0.,0.);`, fPars: `${TRECHO.fPars} varying vec3 vRoda, vEixo;`,
    fNormal: `{ float ra=length(vRoda.yz), fx=fwidth(vRoda.x); vec3 ex=normalize((viewMatrix*vec4(vEixo,0.)).xyz); // sulcos do pneu
      if (ra>.975) { float s=sin(vRoda.x*29.); normal=normalize(normal+ex*s*abs(s)*0.9*uNormal*(1.-smoothstep(.03,.10,fx))); diffuseColor.rgb*=1.-.55*uNormal*smoothstep(.55,.95,-cos(vRoda.x*29.)); } }` });
  if (dano) return iluminar(mat, { ...COM, uniforms: { ...un, ...DANOS }, chave: 'carro-dano', fMat: 'material.clearcoat *= uPbr*vern_*(1.-.8*arr_);', vPars: `${TRECHO.vPars} ${GLSL_DANO}`, fPars: `${COM.fPars} ${GLSL_DANO} float arr_=0.;`,
    vCorpo: `${TRECHO.vCorpo} vPc=position; vMeu=gl_InstanceID==0?1.:0.; { float d=danoEm(position); if (d>.02 && position.y>.2) { vec3 c=normalize(position-vec3(0.,.5,clamp(position.z,-1.4,1.4))); transformed -= c*d*(.045+.075*max(0.,ruidoD(position*1.3+2.))); } }`, // a lataria afunda onde bateu
    fCor: `${TRECHO.fCor.replace('uPerto.w>.5', 'uPerto.w>.5&&(uPerto.w<1.5||vMeu<.5)')} { float d=danoEm(vPc); if (d>.02) { // arranhões: a tinta sai e aparece o metal
      vec2 u=abs(vPc.x)>.72?vPc.zy:vec2(vPc.x,vPc.y+vPc.z*.6); float px=length(fwidth(u)), ma=texture2D(uRuido,u*.31+.3).r, r1=texture2D(uRuido,u*vec2(.07,.55)+.17).r, r2=texture2D(uRuido,u*vec2(.11,.42)+.61).g, r3=texture2D(uRuido,vec2(u.x*.33+u.y*.2,u.y*.5)+.8).b;
      float onde=smoothstep(.62-.30*d,.78-.30*d,ma), risco=max(max(1.-smoothstep(0.,.010+px*.5,abs(r1-.50)),1.-smoothstep(0.,.012+px*.5,abs(r2-.46))),.7*(1.-smoothstep(0.,.008+px*.5,abs(r3-.52))));
      arr_=risco*onde*min(1.,d*1.6); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.50,.52),arr_*.85); rug_=mix(rug_,.42,arr_); met_=mix(met_,.8,arr_);
      float su=smoothstep(.50,.78,texture2D(uRuido,u*.5+.05).g)*d*.5; diffuseColor.rgb*=1.-su; rug_=mix(rug_,.75,su); } }` });
  return iluminar(mat, { ...(verniz ? COM : TRECHO), uniforms: un, fMat: verniz ? 'material.clearcoat *= uPbr*vern_;' : '', chave: verniz ? 'carro-verniz' : 'carro' });
}

/** Muitos carros iguais numa chamada só de desenho (instanciamento). */
export class Frota {
  constructor(geo, mat, max) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.max = max;
    this.cor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); this.luz = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.cor.setUsage(THREE.DynamicDrawUsage); this.luz.setUsage(THREE.DynamicDrawUsage); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iCor', this.cor); geo.setAttribute('iLuz', this.luz); this.n = 0;
  }
  zerar() { this.n = 0; }
  por(m, cor, freio = 0, a = 0, b = 0, farol = 0) {
    if (this.n >= this.max) return; const i = this.n++;
    this.mesh.setMatrixAt(i, m); this.cor.setXYZ(i, cor.r, cor.g, cor.b); this.luz.setXYZW(i, freio, a, b, farol);
  }
  pronto() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.cor.needsUpdate = true; this.luz.needsUpdate = true; }
}

/** Frota com três desenhos do mesmo carro: detalhado de perto, simples de longe e simples para o reflexo da rua e o retrovisor.
 *  Camadas: 3 = só a câmera do jogo; 4 = só o reflexo e o retrovisor. */
export class FrotaNiveis extends Frota {
  constructor(geoLonge, mat, max, perto, longe) { super(geoLonge, mat, max); this.mesh.layers.set(4); this.perto = perto; this.longe = longe; perto.forEach((f) => f.mesh.layers.set(3)); longe.mesh.layers.set(3); this.olho = new THREE.Vector3(); this.raio = 34; }
  get partes() { return [...this.perto, this.longe]; }
  zerar() { super.zerar(); this.partes.forEach((f) => f.zerar()); }
  por(m, cor, ...l) { const i = this.n; super.por(m, cor, ...l); const e = m.elements, d = Math.hypot(e[12] - this.olho.x, e[14] - this.olho.z); if ((this.umPorCarro && i < this.umPorCarro) || d < this.raio) this.perto.forEach((f) => f.por(m, cor, ...l)); else this.longe.por(m, cor, ...l); }
  pronto() { super.pronto(); this.partes.forEach((f) => f.pronto()); }
}
/** A mesma geometria, com cores e luzes de outra frota. */
const irma = (g) => { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'aCor', 'aMat']) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); return o; };

/** modelos: o que veio de modelos/*.glb (src/modelo.js), por tipo de carro. Sem um deles, aquele carro é montado aqui mesmo, mais simples.
 *  Todos usam os mesmos materiais: a tinta metálica com verniz e o vidro escuro. */
export function criarFrotas(modelos = {}, tinta = null, vidro = null) {
  const F = {}, pintado = (tx, dano = false) => materialCarro(tx, true, dano, tinta ? tinta() : null);
  const fazer = (nome, tam, pintar, pecas, max) => {
    const md = MODELOS[nome], modelo = modelos[nome], proj = projecaoDe(nome), m = new Malha(), p = new Pincel(tam, proj), sup = lataria(modelo ? { ...md, passo: 0.2, div: null } : md, m, proj);
    pintar(p, md, sup); const tx = p.texturas();
    if (modelo) { const g = modelo.longe.geometria(); F[nome] = new FrotaNiveis(g, pintado(tx), max, [new Frota(modelo.perto.geometria(), pintado(tx, nome === 'esporte'), max), new Frota(modelo.vidros.geometria(), materialCarro(null, true, false, vidro()), max)], new Frota(irma(g), pintado(tx), max)); if (nome === 'esporte') F[nome].umPorCarro = 1; F[nome].perto[1].mesh.renderOrder = 2; }
    else { pecas(m, md, sup); F[nome] = new Frota(m.geometria(), pintado(tx, nome === 'esporte'), max); } F[nome].pinceis = p;
  };
  fazer('esporte', 2048, pinturaEsporte, pecasEsporte, 17); // o seu e os outros da corrida
  fazer('policia', 2048, pinturaPolicia, pecasPolicia, 14);
  for (const [n, q] of [['seda', 16], ['suv', 12]]) fazer(n, 1024, (p, md, s) => pinturaComum(p, md, s, n), (m, md, s) => pecasComum(m, md, s, n), q);
  for (const [n, f, q] of [['onibus', onibus, 6], ['caminhao', caminhao, 6], ['tanque', tanque, 2]]) { const o = f(); F[n] = new Frota(o.malha.geometria(), pintado(o.pincel.texturas()), q); F[n].pinceis = o.pincel; }
  // rodas: uma detalhada de perto e uma simples de longe; rodasE são as do carro de corrida, rodas são as dos outros
  const ferro = () => materialCarro(null, false), rodas = (modelo, max, um) => { const g = geometriaRoda(true), r = new FrotaNiveis(g, ferro(), max, [new Frota(modelo ? modelo.roda.geometria() : geometriaRoda(), ferro(), max)], new Frota(irma(g), ferro(), max)); r.umPorCarro = um; r.pincas = modelo?.pinca.i.length ? new Frota(modelo.pinca.geometria(), ferro(), max) : null; r.pincas?.mesh.layers.set(3); return r; };
  F.rodas = rodas(modelos.policia || modelos.seda || modelos.suv, 190, 0); F.rodasE = rodas(modelos.esporte, 68, 4); for (const [n, r] of [['pincas', F.rodas], ['pincasE', F.rodasE]]) if (r.pincas) F[n] = r.pincas;
  for (const [n, f, q] of [['tambor', tambor, 18], ['cone', cone, 54], ['cavalete', cavalete, 10], ['estilhaco', estilhaco, 60]]) F[n] = new Frota(f().malha.geometria(), materialCarro(null, false), q);
  return F;
}
export const CORES_TRANSITO = [0xd9dce0, 0x15171b, 0x8c9299, 0x6d1015, 0x123a6b, 0xe9b10a, 0x24433a, 0xb9bdc3, 0x3a2d26, 0xf2f3f4].map((c) => new THREE.Color(c));
