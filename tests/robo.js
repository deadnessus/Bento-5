// Um robô que joga: serve para medir se o jogo está fácil ou difícil demais. Ele usa o mesmo traçado das viaturas (src/ia.js).
import { passo } from '../src/jogo.js';
import { PISTA, BOX, CARRO } from '../src/config.js';
import { centroDoBox } from '../src/pista.js';
import { tracado } from '../src/ia.js';

export function robo(j, cuidado = 1) {
  const lim = (v) => Math.max(-1, Math.min(1, v));
  // vai ao box quando o carro está ruim ou o tanque baixo
  const m = centroDoBox(j.s + 60), d = m + 14 - j.s, precisa = j.box.feito !== m && (j.tanque < 0.4 || j.forca < 0.65) && d > -30 && d < 260;
  if (precisa) { if (j.box.dentro && d < 8) return { dir: 0, freio: j.v > 0.4 }; if (d < 170) { const dx = 6.0 - j.x, v = d > 30 ? Math.max(20, Math.sqrt(2 * 9 * d)) : 15; return { dir: lim(dx * 0.7), acel: j.v < v - 2, freio: j.v > v }; } }
  const ve = (o) => o.s - j.s < 150 * cuidado, C = [], bote = j.policias.find((p) => p.modo === 'bote' && !p.fora && p.s < j.s && p.s > j.s - 16 * cuidado);
  for (const c of j.transito) C.push({ s: c.s, x: c.x, v: c.v, c: c.c + 1, l: c.l + 0.1 });
  for (const p of j.policias) if (!p.fora && p.s > j.s - 7) C.push({ s: p.s, x: p.x, v: p.v, c: p.c + 2, l: p.l + 0.35 });
  for (const b of j.bloqueios) for (const c of b.carros) C.push({ s: c.s, x: c.x, v: 0, c: 4, l: c.l + 0.2 });
  for (const b of j.buracos) C.push({ s: b.s, x: b.x, v: 0, c: b.r + 1, l: b.r + 0.1 });
  for (const t of j.tambores) C.push({ s: t.s, x: t.x, v: 0, c: 2.5, l: 1.3 });
  for (const t of j.tanques) C.push({ s: t.s, x: t.x, v: 0, c: 7, l: 2.2 }, { s: t.s - 1.5, x: t.lado * 1.9, v: 0, c: 3, l: 2 });
  for (const q of j.chicanes) for (const f of q.filas) for (const x of [1.4, 3.8, 6.2]) C.push({ s: f.s - 3, x: f.lado * x, v: 0, c: 4, l: 1.5, mole: true });
  const g = j.galoes.find((o) => o.s > j.s + 8 && o.s < j.s + 110); let quer = g ? g.x : Math.abs(j.x) > 5.6 ? Math.sign(j.x) * 5.2 : j.x;
  if (!bote) j._foge = null; else if (j._foge === null || j._foge === undefined) { // escolhe o lado mais livre e vai até o fim
    const livre = (x) => Math.abs(x) < 7 ? C.filter((o) => o.s > j.s - 5 && o.s < j.s + 60 && Math.abs(o.x - x) < 2.4).length : 99; j._foge = livre(j.x - 4.8) < livre(j.x + 4.8) || (livre(j.x - 4.8) === livre(j.x + 4.8) && bote.x > j.x) ? j.x - 4.8 : j.x + 4.8;
  }
  if (bote) quer = j._foge;
  const eu = { s: j.s, x: j.x, v: j.v, c: CARRO.meioComp, l: CARRO.meiaLarg }, p = tracado(eu, Math.max(-6.9, Math.min(6.9, quer)), C.filter(ve), 18);
  const calma = j.amarela && j.s > j.amarela.ini - 30 && j.s < j.amarela.fim && j.transito.some((c) => c.s > j.s && c.s - j.s < 16 + (j.v - c.v) * 1.2), freia = (p.teto < j.v - 1 && (j.v > 14 || j.maisPerto > 40)) || (calma && j.maisPerto > 14);
  return { dir: lim((p.x - j.x) * 0.75 - j.vx * 0.05), acel: !freia && !calma, freio: freia, nitro: !freia && (j._turbo = j._turbo ? j.nitro > 0.02 : j.nitro > 0.9 || (j.maisPerto < 14 && j.nitro > 0.2)) };
}
export function jogar(j, piloto, max = 600) {
  const dt = 1 / 60; let n = 0;
  while (!j.fim && j.t < max) { passo(j, dt, piloto(j)); j.eventos.length = 0; if (++n > 1e6) break; }
  return j;
}
export { PISTA };
