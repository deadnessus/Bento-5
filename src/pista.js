// A forma da rua. A avenida é plana, menos nas pontes: a cada 9 trechos ela sobe, passa por cima de um canal e desce.
// Só contas: as regras (jogo.js), o cenário (mundo.js), as sombras e o shader (GLSL_PONTE, em materiais.js) usam a mesma curva.
import { PISTA, PONTE } from './config.js';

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

/** A mesma curva para os shaders. uPonteZ: onde fica o meio da ponte na cena (z = -s). */
const f = (v) => v.toFixed(3);
export const GLSL_PONTE = /* glsl */`
uniform float uPonteZ;
float alturaRua(float z){ float t=clamp((${f(MEIA)}-abs(z-uPonteZ))/${f(PONTE.rampa)},0.,1.); return ${f(PONTE.alt)}*t*t*(3.-2.*t); }
float ladeiraRua(float z){ float d=z-uPonteZ, t=clamp((${f(MEIA)}-abs(d))/${f(PONTE.rampa)},0.,1.); return -sign(d)*${f((PONTE.alt * 6) / PONTE.rampa)}*t*(1.-t); } // quanto sobe a cada metro para +z
`;
