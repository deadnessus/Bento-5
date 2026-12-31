// Um robô que joga: serve para medir se o jogo está fácil ou difícil demais.
import { passo } from '../src/jogo.js';
import { PISTA } from '../src/config.js';
export function robo(j, cuidado = 1) {
  let melhor = j.x, nota = -1e9;
  for (let x = -6.8; x <= 6.8; x += 0.85) {
    let n = -Math.abs(x - j.x) * 0.25 - Math.abs(x) * 0.05;
    for (const c of j.transito) {
      const d = c.s - j.s; if (d < -6 || d > 110 * cuidado) continue;
      const folga = Math.abs(c.x - x) - c.l - 1.0;
      if (folga < 0.35) n -= 60 / (4 + Math.max(0, d) * 0.12);
    }
    for (const b of j.bloqueios) { const d = b.s - j.s; if (d > -4 && d < 260 && Math.abs(b.centro - x) > (b.livres === 2 ? 2.2 : 0.9)) n -= 14; }
    for (const b of j.buracos) { const d = b.s - j.s; if (d > -3 && d < 130 * cuidado && Math.abs(b.x - x) < b.r + 1.0) n -= 50 / (4 + Math.max(0, d) * 0.12); }
    for (const t of j.tambores) { const d = t.s - j.s; if (d > -3 && d < 130 * cuidado && Math.abs(t.x - x) < 1.7) n -= 55 / (4 + Math.max(0, d) * 0.12); }
    for (const t of j.tanques) { const d = t.s - j.s; if (d > -6 && d < 260 && x * t.lado > -0.3) n -= 14; }
    for (const p of j.policias) if (!p.fora && Math.abs(p.s - j.s) < 6 && Math.abs(p.x - x) < 2) n -= 3;
    for (const g of j.galoes) { const d = g.s - j.s; if (d > 0 && d < 120 && Math.abs(g.x - x) < 1.2) n += 2; }
    if (n > nota) { nota = n; melhor = x; }
  }
  const dx = melhor - j.x;
  return { dir: Math.max(-1, Math.min(1, dx * 0.9)), acel: true, freio: false, nitro: j.nitro > 0.15 && (j.emVolta > 0 && j.cerco > 0.25 || j.nitro > 0.95) };
}
export function jogar(j, piloto, max = 600) {
  const dt = 1 / 60; let n = 0;
  while (!j.fim && j.t < max) { passo(j, dt, piloto(j)); j.eventos.length = 0; if (++n > 1e6) break; }
  return j;
}
export { PISTA };
