// A forma da rua. A avenida é plana, menos nas pontes: a cada 6 trechos ela sobe, passa por cima de um canal e desce.
// Só contas: as regras (jogo.js), o cenário (mundo.js), as sombras e o shader (GLSL_PONTE, em materiais.js) usam a mesma curva.
import { PISTA, PONTE, ACOSTAMENTO, BOX, ILHA, CURVA, CORRIDA } from './config.js';
import { sorteador } from './sorte.js';

const C = PISTA.trecho, CADA = PONTE.cada * C, PRIMEIRA = PONTE.primeira * C + C / 2, MEIA = PONTE.topo + PONTE.rampa;

/** O meio da ponte mais próxima de s (sempre existe uma, mesmo que esteja longe). */
export const centroDaPonte = (s) => PRIMEIRA + Math.round((s - PRIMEIRA) / CADA) * CADA;
export const naOrla = (s) => (((Math.floor(s / PISTA.trecho) % 12) + 12) % 12) < 7; // a cada 12 trechos, 7 são na beira da praia; os outros, no centro, com prédios dos dois lados
export const trechoTemPonte = (n) => (((n - PONTE.primeira) % PONTE.cada) + PONTE.cada) % PONTE.cada === 0;
/** s está na ponte ou a menos de "folga" metros dela? */
export const naPonte = (s, folga = 0) => Math.abs(s - centroDaPonte(s)) < MEIA + folga;

/** Altura da rua, em metros. */
export function altura(s) {
  const t = Math.min(1, Math.max(0, (MEIA - Math.abs(s - centroDaPonte(s))) / PONTE.rampa));
  return PONTE.alt * t * t * (3 - 2 * t);
}
/** Inclinação: quantos metros sobe a cada metro que anda (negativa na descida). */
export function inclinacao(s) {
  const d = s - centroDaPonte(s), t = Math.min(1, Math.max(0, (MEIA - Math.abs(d)) / PONTE.rampa));
  return (-Math.sign(d) * PONTE.alt * 6 * t * (1 - t)) / PONTE.rampa;
}

/** O que tem fora da pista neste ponto: 'zebra', 'grama' ou 'brita'. */
const NOMES = { z: 'zebra', g: 'grama', b: 'brita' }, D = ACOSTAMENTO.desenho, B = ACOSTAMENTO.bloco;
export const blocoDe = (s) => ((Math.floor(s / B) % D.length) + D.length) % D.length;
export const acostamento = (s) => (naPonte(s, 8) || noBox(s, 12) ? 'zebra' : NOMES[D[blocoDe(s)]]);

/** O meio do box mais perto de s. O box fica sempre num trecho plano, longe da ponte. */
const boxes = () => P.box || BOX; // na corrida há um box por volta, logo depois da largada
export const centroDoBox = (s) => { const b = boxes(), cada = b.cada * C, um = b.primeira * C + C / 2; return um + Math.round((s - um) / cada) * cada; };
export const noBox = (s, folga = 0) => Math.abs(s - centroDoBox(s)) < BOX.meio + folga;
export const trechoTemBox = (n) => { const b = boxes(); return (((n - b.primeira) % b.cada) + b.cada) % b.cada === 0; };
/** A barreira da beira: pilhas de pneus onde o acostamento é de brita, guard-rail no resto. */
export const barreira = (s) => (acostamento(s) === 'brita' && !noBox(s, 12) ? 'pneus' : 'rail');
/** De quantos em quantos trechos a rua se repete igual: a fuga começa sempre no mesmo ponto do desenho. */
export const REPETE = 84;

// ---------- qual pista está em uso: a avenida reta da fuga ou as ruas da corrida ----------
// s: metros andados pela rua; x: metros para o lado (o zero é o meio da rua). Na corrida a rua fica mais larga (E), faz curvas
// e, em alguns lugares, um quarteirão no meio (a "ilha") separa duas ruas lado a lado.
const FUGA = { corrida: false, volta: 0, E: 0, HW: 7, porLado: 2, w: 3.5, ilhas: [], curvas: [], ruas: null, rumo: null };
let P = FUGA;
export const usarPista = (p) => { P = p || FUGA; };
export const pista = () => P;
/** O mesmo lugar da pista na primeira volta: na corrida tudo se repete a cada volta. */
const naVolta = (s) => { const L = P.volta; return L ? s - Math.floor((s - P.largada) / L) * L : s; };
const liso = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** Metade da largura do quarteirão que separa as duas ruas (0 onde a rua é uma só). */
export function ilha(s) { if (!P.volta) return 0; s = naVolta(s); for (const i of P.ilhas1) if (s > i.ini && s < i.fim) return i.meia * liso(Math.min(s - i.ini, i.fim - s) / ILHA.rampa); return 0; }
/** Quanto a rua daqui é mais larga, de cada lado, que a da fuga. */
export const largo = (s) => P.E + ilha(s);
/** Até onde o centro do carro pode ir antes de encostar na barreira de fora, e na do quarteirão do meio. */
export const meia = (s) => PISTA.meia + P.E + ilha(s);
export const beiraDaIlha = (s) => { const i = ilha(s); return i > 0 ? Math.min(i * 4, i + 1.26) : 0; };
/** O ponto x como se a rua fosse a da fuga: 0 no meio, 7,24 na linha branca da beira. */
export function emBase(x, s) { if (P === FUGA) return x; const a = Math.max(0, Math.abs(x) - ilha(s)), h = P.HW + 0.24; return (x < 0 ? -1 : 1) * (a < h ? (a * 7.24) / h : a - h + 7.24); }
export const nFaixas = () => P.porLado * 2;
/** Meia largura da rua e quantas faixas ela ganha com esse tanto de pilotos: de 4 a 8 faixas. */
const meiaPara = (pilotos) => 7 + ((Math.min(16, Math.max(4, pilotos)) - 4) * 7) / 12;
export const larguraPara = (pilotos) => 2 * Math.max(2, Math.round(meiaPara(pilotos) / 3.7));
/** O meio da faixa i (0 é a da esquerda). */
export function faixa(i, s) { const n = P.porLado, d = i >= n; return (d ? 1 : -1) * (ilha(s) + ((d ? i - n : n - 1 - i) + 0.5) * P.w); }
/** Para onde a faixa aponta quando a rua se abre: metros para o lado a cada metro que anda. */
export const rumoDaFaixa = (x, s) => (P.ilhas.length ? (x < 0 ? -1 : 1) * (ilha(s + 1) - ilha(s - 1)) * 0.5 : 0);
/** A curva daqui: 1/raio, positiva para a direita. */
export function curvatura(s) { if (!P.volta) return 0; s = naVolta(s); for (const c of P.curvas1) if (s > c.a && s < c.b) return c.k * liso(Math.min(s - c.a, c.b - s) / CURVA.rampa); return 0; }
/** Onde fica a lâmpada do poste: na rua larga o braço dele é mais comprido. */
export const posteX = (s) => 7.3 + 0.62 * P.E + ilha(s);
/** Para onde a rua aponta (radianos para a direita), somando todas as curvas desde o começo. */
export function rumo(s) { const R = P.rumo; if (!R) return 0; const k = Math.min(R.length - 1.001, Math.max(0, s / CURVA.passo)), i = Math.floor(k); return R[i] + (R[i + 1] - R[i]) * (k - i); }
/** Quantos metros da linha do meio o carro anda a cada metro que roda: por dentro da curva o caminho é mais curto. */
export const atalho = (x, s) => (P.curvas.length ? 1 / Math.max(0.6, 1 - curvatura(s) * x) : 1);
export const ruaEm = (s) => (P.ruas ? P.ruas.find((r) => s < r.fim) || P.ruas[P.ruas.length - 1] : null);

const NOMES_DE_RUA = ['Avenida Beira-Mar', 'Rua do Farol', 'Avenida Central', 'Rua dos Letreiros', 'Rua da Estação', 'Avenida do Sol', 'Rua do Mercado', 'Avenida das Palmeiras', 'Rua do Porto', 'Avenida da Lua', 'Rua dos Ipês'];
const PARES = [['Rua das Caixas', 'Rua do Atalho'], ['Rua do Canal', 'Rua do Museu'], ['Rua da Feira', 'Rua do Cinema'], ['Rua do Coreto', 'Rua da Praça'], ['Rua do Circo', 'Rua da Banda']];

/**
 * Monta o circuito da corrida: uma volta em torno da cidade, com o mar do lado de fora, que termina de novo na largada.
 * A volta tem duas metades com as mesmas curvas; cada uma gira meia-volta, e por isso o fim encaixa certinho no começo.
 * A mesma semente e o mesmo número de pilotos dão sempre a mesma pista, em qualquer aparelho.
 */
export function criarPista(semente, pilotos = 8) {
  const r = sorteador(semente * 31 + 7), HW = meiaPara(pilotos), porLado = larguraPara(pilotos) / 2; // de 4 a 8 faixas: cada piloto a mais alarga a rua
  const V = CORRIDA.volta * C, M = V / 2, l0 = CORRIDA.largada, F = MEIA + 26, G = CURVA.rampa; // M: o tamanho de meia volta
  const p = { corrida: true, semente, pilotos, volta: V, voltas: CORRIDA.voltas, E: HW - 7, HW, porLado, w: HW / porLado, ilhas1: [], curvas1: [], ilhas: [], curvas: [], ruas: [], largada: l0, chegada: l0 + V * CORRIDA.voltas, box: { cada: CORRIDA.volta, primeira: CORRIDA.box } };
  const entre = (a, b) => a + (b - a) * r(), comp = (ang, raio) => Math.abs(ang) * raio + G, meiaVolta = []; const curva = (a, ang, raio) => { const b = a + comp(ang, raio); meiaVolta.push({ a, b, k: Math.sign(ang) / raio }); return b; };
  // 1ª rua depois da largada: a curva grande. Pode ser uma só, duas seguidas ou um "S" que abre para o mar e volta para dentro
  const a1 = PRIMEIRA + F, livre = CADA - 2 * F, tipo = ['uma', 'duas', 's'][Math.floor(r() * 3)], menor = tipo === 's' ? entre(0.70, 0.84) : entre(0.45, 0.84), falta = Math.PI - menor; let fundo = 0;
  if (tipo === 'uma') { const raio = fundo = Math.min(entre(180, 215), (livre - G - 8) / falta); curva(a1 + (livre - comp(falta, raio)) * r(), falta, raio); }
  else if (tipo === 'duas') { const q = falta * entre(0.42, 0.58), ra = entre(150, 215), rb = Math.min(entre(150, 240), (livre - comp(q, ra) - 40 - G) / (falta - q)); const sobra = livre - comp(q, ra) - comp(falta - q, rb) - 24; const b = curva(a1 + sobra * 0.3 * r(), q, ra); curva(b + 24 + sobra * 0.6 * r(), falta - q, rb); }
  else { const abre = entre(0.36, 0.50), ra = entre(150, 175), rb = Math.min(entre(148, 170), (livre - comp(abre, ra) - 30 - G) / (falta + abre)); const b = curva(a1, -abre, ra); curva(b + 26, falta + abre, rb); }
  // a outra rua da metade: uma curva mais aberta e, depois, a reta (a da largada e, do outro lado do circuito, a do quarteirão dividido)
  { const ini = PRIMEIRA - CADA + F, fim = l0 - 85, raio = Math.min(entre(200, 330), (fim - ini - G) / menor); curva(ini + (fim - ini - comp(menor, raio)) * r() * 0.6, menor, raio); }
  for (const c of meiaVolta) for (const d of [0, M, V]) { const q = { a: c.a + d, b: c.b + d, k: c.k }; p.curvas1.push(q); } // d = V: a curva que fica antes da largada, vista do fim da volta
  p.curvas1 = p.curvas1.filter((c) => c.b > l0 && c.a < l0 + V).sort((a, b) => a.a - b.a);
  // onde um quarteirão no meio separa duas ruas: sempre na reta de trás e, quando a curva grande é uma só, também em volta dela
  const par = Math.floor(r() * PARES.length), dividir = (a, b, k) => { const c = Math.min(b - a, entre(ILHA.comp[0], ILHA.comp[1])), ini = a + (b - a - c) * r(); p.ilhas1.push({ ini, fim: ini + c, meia: ILHA.meia, ruas: PARES[(par + k) % PARES.length], bom: r() < 0.5 ? -1 : 1 }); };
  dividir(PRIMEIRA + CADA + F - 14, PRIMEIRA + 2 * CADA - F + 14, 0); if (fundo > 178) dividir(PRIMEIRA + 2 * CADA + F - 14, PRIMEIRA + 3 * CADA - F + 14, 1);
  // as ruas: uma nova depois de cada ponte
  const nome = Math.floor(r() * (NOMES_DE_RUA.length - 1)), pe = PRIMEIRA - MEIA - 20, ruas1 = [0, 1, 2, 3].map((k) => ({ nome: k ? NOMES_DE_RUA[1 + ((nome + k * 3) % (NOMES_DE_RUA.length - 1))] : NOMES_DE_RUA[0], ini: pe + (k - 1) * CADA, fim: pe + k * CADA }));
  for (let v = -1; v <= p.voltas + 1; v++) { const d = v * V; for (const c of p.curvas1) if (c.a < l0 + V - 1 && c.a >= l0) p.curvas.push({ a: c.a + d, b: c.b + d, k: c.k }); for (const i of p.ilhas1) p.ilhas.push({ ...i, qual: p.ilhas1.indexOf(i), ini: i.ini + d, fim: i.fim + d }); ruas1.forEach((q, k) => p.ruas.push({ nome: q.nome, qual: k, ini: q.ini + d, fim: q.fim + d })); }
  p.ruas1 = ruas1; const total = Math.ceil((p.chegada + 2400) / CURVA.passo), R = p.rumo = new Float32Array(total + 2), antesP = P; P = p; for (let i = 0; i <= total; i++) R[i + 1] = R[i] + curvatura((i + 0.5) * CURVA.passo) * CURVA.passo; P = antesP; return p;
}

/** O circuito visto de cima, para o mapa: pontos [x, y, s] de 32 em 32 metros, numa volta que começa na largada. */
export function vistaDeCima(p) {
  const L = [], h = 8; let x = 0, y = 0; for (let s = p.largada, i = 0; s <= p.largada + p.volta + 0.01; s += h, i++) { if (i % 4 === 0) L.push([x, y, s]); const a = rumo(s + h / 2); x += Math.sin(a) * h; y += Math.cos(a) * h; } return L;
}

/**
 * A tabela que entorta o cenário: o carro fica parado no zero, olhando para a frente, e a rua vira em volta dele.
 * Cada linha: x, z, direção e curva, de 8 em 8 metros. Devolve o z da cena onde ela começa.
 */
export const TABELA = { n: 176, atras: 40 };
export function montarCurva(T, s, base) {
  const h = CURVA.passo, ic = Math.floor(s / h), i0 = ic - TABELA.atras, d0 = s - ic * h; let k = curvatura((ic + 0.5) * h), th = -k * d0, m = th + (k * d0) / 2, x = -Math.sin(m) * d0, z = -(s - base) + Math.cos(m) * d0;
  const por = (i, x_, z_, t_, k_) => { const o = (i - i0) * 4; T[o] = x_; T[o + 1] = z_; T[o + 2] = t_; T[o + 3] = k_; }; const X = x, Z = z, TH = th;
  for (let i = ic; i < i0 + TABELA.n; i++) { k = curvatura((i + 0.5) * h); por(i, x, z, th, k); const q = th + (k * h) / 2; x += Math.sin(q) * h; z -= Math.cos(q) * h; th += k * h; }
  x = X; z = Z; th = TH; for (let i = ic - 1; i >= i0; i--) { k = curvatura((i + 0.5) * h); th -= k * h; const q = th + (k * h) / 2; x -= Math.sin(q) * h; z += Math.cos(q) * h; por(i, x, z, th, k); }
  return -(i0 * h - base);
}
/** O mesmo que o shader faz, para um ponto só. Devolve [x, z, direção]. */
export function curvar(T, zIni, x, z) { const d = Math.min(TABELA.n - 1.001, Math.max(0, (zIni - z) / CURVA.passo)), o = Math.floor(d) * 4, r = (zIni - z) - Math.floor(d) * CURVA.passo, th = T[o + 2] + T[o + 3] * r, m = T[o + 2] + (T[o + 3] * r) / 2; return [T[o] + Math.sin(m) * r + Math.cos(th) * x, T[o + 1] - Math.cos(m) * r + Math.sin(th) * x, th]; }

/** A mesma curva para os shaders. uPonteZ: o meio da ponte mais perto e o da seguinte, na cena (z = -s). */
const f = (v) => v.toFixed(3);
export const GLSL_PONTE = /* glsl */`
uniform vec2 uPonteZ, uCurvaI; uniform vec4 uLarg, uIlhaZ[2]; uniform highp sampler2D uCurva;
float ateAPonte(float z){ float a=z-uPonteZ.x, b=z-uPonteZ.y; return abs(a)<abs(b)?a:b; }
float alturaRua(float z){ float t=clamp((${f(MEIA)}-abs(ateAPonte(z)))/${f(PONTE.rampa)},0.,1.); return ${f(PONTE.alt)}*t*t*(3.-2.*t); }
float ladeiraRua(float z){ float d=ateAPonte(z), t=clamp((${f(MEIA)}-abs(d))/${f(PONTE.rampa)},0.,1.); return -sign(d)*${f((PONTE.alt * 6) / PONTE.rampa)}*t*(1.-t); } // quanto sobe a cada metro para +z
// o quarteirão no meio da rua (uIlhaZ: z do meio, meio comprimento, meia largura) e quanto a rua é mais larga (uLarg: extra, meia rua, faixa, faixas por lado)
float ilha(float z){ float r=0.; for (int i=0;i<2;i++) { float t=clamp((uIlhaZ[i].y-abs(z-uIlhaZ[i].x))/${f(ILHA.rampa)},0.,1.); r=max(r,uIlhaZ[i].z*t*t*(3.-2.*t)); } return r; }
float largo(float z){ return uLarg.x+ilha(z); }
float posteX(float z){ return 7.3+.62*uLarg.x+ilha(z); }
// leva o cenário da rua de 4 faixas para a largura daqui. x acima de 500: já está no lugar certo (coisas em cima do quarteirão)
vec3 alargar(vec3 p){ if (p.x>500.) return vec3(p.x-1000.,p.yz); float a=abs(p.x); p.x=(p.x<0.?-1.:1.)*(a+ilha(p.z)+uLarg.x*min(1.,a/3.8)); return p; }
// entorta a rua nas curvas. As contas de luz e sombra são feitas antes, na rua reta
vec3 curvarT(vec3 p, out float th){ th=0.; if (uCurvaI.y<.5) return p; float d=uCurvaI.x-p.z, i=clamp(floor(d/${f(CURVA.passo)}),0.,${f(TABELA.n - 1)}), r=d-i*${f(CURVA.passo)}; vec4 t=texelFetch(uCurva,ivec2(int(i),0),0); th=t.z+t.w*r; float m=t.z+t.w*r*.5; return vec3(t.x+sin(m)*r+cos(th)*p.x, p.y, t.y-cos(m)*r+sin(th)*p.x); }
vec3 curvar(vec3 p){ float th; return curvarT(p,th); }
`;
