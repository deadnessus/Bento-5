// A altura do chão em volta da avenida: a praia, que desce até o mar, e o canal embaixo das pontes. A mesma conta vale aqui (para
// colocar palmeiras, quiosques e barcos) e dentro da placa de vídeo (para desenhar o chão e as sombras em cima dele).
import { centroDaPonte, naOrla } from './pista.js';
import { PONTE } from './config.js';

const f = (v) => v.toFixed(4), degrau = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const MAR = -0.72;      // a altura da água
export const BEIRA = 15.2;     // onde o calçadão acaba
export const PRAIA = { desce: 27, agua: 43, fundo: 74 }; // metros a partir do meio da rua: onde a areia começa a descer, onde encontra a água e onde o chão acaba

/** Altura do chão. x: metros para o lado (negativo é o lado do mar), fora da avenida; s: distância na rua. */
export function chao(x, s) {
  if (Math.abs(s - centroDaPonte(s)) < PONTE.canal) return -2.4; if (x > 0 || !naOrla(s)) return 0.02;
  const a = -x; return 0.05 + 0.30 * degrau(15.6, 17.6, a) * (1 - degrau(19.4, 22.5, a)) - Math.max(0, a - PRAIA.desce) * 0.048;
}
/** A mesma conta, para os shaders. Precisa de GLSL_PONTE e de GLSL_LUGAR. */
export const GLSL_CHAO = /* glsl */`
float chao(float x, float z){ if (abs(ateAPonte(z))<${f(PONTE.canal)}) return -2.4; if (x>0. || !naOrla(z)) return .02; float a=-x; return .05+.30*smoothstep(15.6,17.6,a)*(1.-smoothstep(19.4,22.5,a))-max(0.,a-${f(PRAIA.desce)})*.048; }
`;
