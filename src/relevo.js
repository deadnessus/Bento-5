// O relevo do campo: morros baixos perto da pista, morros altos longe, o rio embaixo das pontes e o aterro das ladeiras. Só contas.
import { altura, centroDaPonte, pista } from './pista.js';
import { PISTA } from './config.js';

const C = PISTA.trecho, f = (v) => v.toFixed(4);
const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// A mesma conta em JavaScript (para plantar as árvores) e no shader (para desenhar o chão). Ela se repete a cada 12 trechos.
// [altura, voltas em 1728 m, diferença entre os dois lados da pista, quanto muda ao se afastar]
const VOLTA = 12 * C, PERTO = [[1.9, 5, 2.1, 0.021], [1.2, 11, 4.4, -0.034], [0.5, 23, 1.3, 0.06]], LONGE = [[9, 3, 2.6, 0.008], [6, 7, 1.1, -0.013]];
export const RIO = -0.72; // altura da água
export const BEIRA = 15.2, FIM_CURVA = 118; // até onde a grama acompanha a altura da pista; e onde o relevo acaba nas pistas com curva
/** Altura do chão a x metros do meio da pista (na medida da rua de 4 faixas) e s metros de caminho. */
export function monte(x, s) {
  const a = Math.abs(x), L = x < 0 ? 1 : 0, p = (2 * Math.PI * s) / VOLTA, soma = (O) => O.reduce((t, [h, k, q, m]) => t + h * Math.sin(k * p + q * L + m * a), 0), d = Math.abs(s - centroDaPonte(s));
  let h = suave(17, 72, a) * Math.max(0.3, 2.6 + soma(PERTO)) + suave(110, 330, a) * (17 + soma(LONGE));
  if (pista().corrida) h = mix(h, -1.25, suave(104, FIM_CURVA, a));
  h = mix(h, -2.1, 1 - suave(17.5, 31, d + 3.2 * Math.sin(a * 0.05 + L * 2) * suave(15, 40, a)));
  return Math.max(h, mix(-9, altura(s) - Math.max(0, a - BEIRA) * 0.55, suave(20, 40, d))); // o aterro da ladeira, que some na margem do rio
}
const somaGL = (O) => O.map(([h, k, q, m]) => `${f(h)}*sin(${f(k)}*p+${f(q)}*L+${f(m)}*a)`).join('+');
export const GLSL_MONTE = /* glsl */`
float monte(float x, float z){
  float a=abs(x), L=x<0.?1.:0., p=6.2831853*(uLugar.y*${f(C)}-z)/${f(VOLTA)}, d=abs(ateAPonte(z));
  float h=smoothstep(17.,72.,a)*max(.3,2.6+${somaGL(PERTO)})+smoothstep(110.,330.,a)*(17.+${somaGL(LONGE)});
  if (uCurvaI.y>.5) h=mix(h,-1.25,smoothstep(104.,${f(FIM_CURVA)},a));
  h=mix(h,-2.1,1.-smoothstep(17.5,31.,d+3.2*sin(a*.05+L*2.)*smoothstep(15.,40.,a)));
  return max(h,mix(-9.,alturaRua(z)-max(0.,a-${f(BEIRA)})*.55,smoothstep(20.,40.,d)));
}`;
