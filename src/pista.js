// A forma da rua. A avenida é plana, menos nas pontes: a cada 6 trechos ela sobe, passa por cima de um canal e desce.
// Só contas: as regras (jogo.js), o cenário (mundo.js), as sombras e o shader (GLSL_PONTE, em materiais.js) usam a mesma curva.
import { PISTA, PONTE, ACOSTAMENTO, BOX } from './config.js';

const C = PISTA.trecho, CADA = PONTE.cada * C, PRIMEIRA = PONTE.primeira * C + C / 2, MEIA = PONTE.topo + PONTE.rampa;

/** O meio da ponte mais próxima de s (sempre existe uma, mesmo que esteja longe). */
export const centroDaPonte = (s) => PRIMEIRA + Math.round((s - PRIMEIRA) / CADA) * CADA;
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
const BC = BOX.cada * C, B1 = BOX.primeira * C + C / 2;
export const centroDoBox = (s) => B1 + Math.round((s - B1) / BC) * BC;
export const noBox = (s, folga = 0) => Math.abs(s - centroDoBox(s)) < BOX.meio + folga;
export const trechoTemBox = (n) => (((n - BOX.primeira) % BOX.cada) + BOX.cada) % BOX.cada === 0;
/** A barreira da beira: pilhas de pneus onde o acostamento é de brita, guard-rail no resto. */
export const barreira = (s) => (acostamento(s) === 'brita' && !noBox(s, 12) ? 'pneus' : 'rail');
/** De quantos em quantos trechos a rua se repete igual: a fuga começa sempre no mesmo ponto do desenho. */
export const REPETE = 84;

/** A mesma curva para os shaders. uPonteZ: o meio da ponte mais perto e o da seguinte, na cena (z = -s). */
const f = (v) => v.toFixed(3);
export const GLSL_PONTE = /* glsl */`
uniform vec2 uPonteZ;
float ateAPonte(float z){ float a=z-uPonteZ.x, b=z-uPonteZ.y; return abs(a)<abs(b)?a:b; }
float alturaRua(float z){ float t=clamp((${f(MEIA)}-abs(ateAPonte(z)))/${f(PONTE.rampa)},0.,1.); return ${f(PONTE.alt)}*t*t*(3.-2.*t); }
float ladeiraRua(float z){ float d=ateAPonte(z), t=clamp((${f(MEIA)}-abs(d))/${f(PONTE.rampa)},0.,1.); return -sign(d)*${f((PONTE.alt * 6) / PONTE.rampa)}*t*(1.-t); } // quanto sobe a cada metro para +z
`;
