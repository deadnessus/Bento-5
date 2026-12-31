// O céu e o tempo durante a fuga. Só contas: as regras usam "molhado" (o pneu segura 30% menos) e o desenho usa o resto.
import { CLIMA as K } from './config.js';
const rampa = (t, a, b) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

export const CEUS = { ciclo: 'Muda sozinho', sol: 'Pôr do sol', noite: 'Noite' };
export const TEMPOS = { ciclo: 'Muda sozinho', seco: 'Sem chuva', chuva: 'Chuva' };

/** 1: o sol está baixo no horizonte; 0: noite fechada. */
export const solEm = (t, ceu = 'ciclo') => (ceu === 'sol' ? 1 : ceu === 'noite' ? 0 : 1 - rampa(t, K.solAte, K.noiteEm));
/** Quanto chove agora, de 0 a 1. */
export function chuvaEm(t, tempo = 'ciclo') {
  if (tempo === 'chuva') return 1; if (tempo === 'seco' || t < K.chuvaEm) return 0;
  const q = (t - K.chuvaEm) % (K.chuvaDura + K.secaDura); return Math.min(rampa(q, 0, K.muda), 1 - rampa(q, K.chuvaDura, K.chuvaDura + K.muda));
}
/** O asfalto molha depressa e seca devagar. */
export const molhar = (antes, chuva, dt) => (chuva > antes ? Math.min(chuva, antes + dt / K.molha) : Math.max(chuva, antes - dt / K.enxuga));
