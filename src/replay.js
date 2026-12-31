// O replay: guarda os últimos 30 segundos (onde cada carro estava, 30 vezes por segundo) e mostra de novo, visto por câmeras
// de TV paradas na beira da avenida. Arquivo puro: só guarda, mistura dois instantes e escolhe a câmera.
export const DURA = 30, PASSO = 1 / 30;
const CARROS = ['policias', 'transito'], SOLTOS = ['bloqueios', 'tambores', 'cones', 'tanques', 'buracos', 'galoes'];
const NUM = ['s', 'x', 'v', 'vx', 'giro', 'ar', 'arfa', 'esterco', 'deriva', 'trava', 'patina', 'vibra', 'molhado', 'chuva', 't', 'raspando', 'ladoRaspa', 'forca', 'molaY', 'rodando'];
const COPIA = ['id', 'tipo', 'cor', 'fase', 'c', 'l', 'h', 'fora', 'freando', 'acelerando', 'usandoNitro', 'queimada', 'queimado', 'fuligem', 'batido', 'helicoptero', 'solto', 'luz', 'tomba', 'y', 'r', 'fundo', 'estourou', 'k', 'lado', 'nivel', 'fim', 'motivo', 'estado'];
const tirar = (c) => { const o = {}; for (const k of NUM) if (c[k] !== undefined) o[k] = c[k]; for (const k of COPIA) if (c[k] !== undefined) o[k] = c[k]; return o; };

export class Gravador {
  constructor() { this.limpar(); }
  limpar() { this.q = []; this.i = 0; this.falta = 0; this.ev = []; }
  get dura() { return Math.max(0, (this.q.length - 1) * PASSO); }
  /** Chame a cada quadro; ele guarda só o que precisa. extra: coisas do desenho (mola, giro das rodas). */
  gravar(j, dt, eventos, extra) {
    if (eventos.length) this.ev.push(...eventos.map((e) => ({ ...e }))); this.falta -= dt; if (this.falta > 0) return; this.falta = Math.max(-PASSO, this.falta) + PASSO;
    const f = Object.assign(tirar(j), extra); f.susp = { p: j.susp.p, r: j.susp.r }; f.motor = { rpm: j.motor.rpm, turbo: j.motor.turbo, re: j.motor.re, marcha: j.motor.marcha }; f.danos = { ...j.danos }; f.rodas = [...j.rodas]; f.amassos = j.amassos.map((a) => ({ ...a })); f.amarela = j.amarela && { ...j.amarela }; f.trilho = j.trilho; f.fora = j.fora; f.eventos = this.ev; this.ev = [];
    for (const n of CARROS) f[n] = j[n].map(tirar); for (const n of SOLTOS) f[n] = j[n].map((c) => (c.carros ? { s: c.s, carros: c.carros.map(tirar) } : tirar(c))); f.chicanes = j.chicanes.map((q) => ({ filas: q.filas.map((k) => ({ s: k.s, lado: k.lado })) }));
    this.q.push(f); if (this.q.length > DURA / PASSO + 1) this.q.shift();
  }
  /** O instante t (segundos desde o começo do replay), no mesmo formato do jogo. */
  em(t) {
    const Q = this.q, k = Math.min(Q.length - 1, Math.max(0, t / PASSO)), i = Math.min(Q.length - 2, Math.floor(k)), a = Q[Math.max(0, i)], b = Q[Math.max(0, i + 1)] || a, w = Math.min(1, k - i), meio = (p, q) => { const o = { ...q }; for (const n of NUM) if (typeof p[n] === 'number' && typeof q[n] === 'number') o[n] = p[n] + (q[n] - p[n]) * w; return o; };
    const f = meio(a, b); f.susp = { p: a.susp.p + (b.susp.p - a.susp.p) * w, r: a.susp.r + (b.susp.r - a.susp.r) * w };
    for (const n of CARROS) { const m = new Map(a[n].map((c) => [c.id, c])); f[n] = b[n].map((c) => { const p = m.get(c.id); return p && Math.abs(p.s - c.s) < 12 ? meio(p, c) : { ...c }; }); }
    for (const n of ['cones', 'tanques']) f[n] = b[n].map((c, q) => { const p = a[n][q]; return p && Math.abs(p.s - c.s) < 6 ? { ...meio(p, c), y: (p.y || 0) + ((c.y || 0) - (p.y || 0)) * w, tomba: (p.tomba || 0) + ((c.tomba || 0) - (p.tomba || 0)) * w } : { ...c }; });
    return f;
  }
  /** Os acontecimentos entre dois instantes, para refazer faíscas, explosões e sons. */
  entre(t0, t1) { const r = []; for (let i = Math.floor(t0 / PASSO) + 1; i <= Math.floor(t1 / PASSO) && i < this.q.length; i++) r.push(...this.q[i].eventos); return r; }
}

// As câmeras de TV: uma a cada 105 m, em lugares e alturas que se alternam. x: lado; y: altura; solta: até onde acompanha depois que o carro passa.
const TV = [{ x: 8.3, y: 3.3, solta: 26 }, { x: -8.2, y: 5.8, solta: 46 }, { x: 0, y: 6.6, solta: 8 }, { x: -8.3, y: 2.7, solta: 26 }, { x: 8.2, y: 6.6, solta: 48 }, { x: -8.3, y: 3.9, solta: 34 }];
export const TV_CADA = 105;
/** Qual câmera mostra o carro que está em s. Devolve onde ela fica: { n, s, x, y }. */
export function cameraDeTV(s, antes) {
  if (antes && s < antes.s + antes.solta && s > antes.s - TV_CADA * 1.6) return antes; const n = Math.floor((s + 62) / TV_CADA) + 0, c = TV[((n % TV.length) + TV.length) % TV.length]; return { n, s: (n + 1) * TV_CADA - 12, ...c };
}
