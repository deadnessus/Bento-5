// A corrida online sem internet: três aparelhos de mentira jogam a mesma corrida, com atraso, perda e gente que some.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarCorrida, passoCorrida, pilotar } from '../src/corrida.js';
import { usarPista } from '../src/pista.js';
import { Partida, conferir, fichaDoCarro, lerFicha } from '../src/partida.js';

const PARADO = { dir: 0, acel: false, freio: false, nitro: false };
function montar(n, pilotos = 6, semente = 11) {
  const nomes = Array.from({ length: n }, (_, i) => `p${i}`), prim = pilotos - n, fila = [];
  const A = nomes.map((nome, eu) => { const j = criarCorrida(semente, { pilotos, pessoas: nomes.map((q, k) => ({ id: prim + k, nome: q, cor: k })), eu: prim + eu, dono: eu === 0 }); j.rede = []; return { nome, j, p: new Partida(nomes, eu, prim, 0), ligado: true, avisos: [] }; });
  let agora = 0, r = 7; const sorte = () => (r = (r * 16807) % 2147483647) / 2147483647;
  return { A, fila, get agora() { return agora; }, andar(seg, atraso = 90, perde = 0.05) {
    for (let t = 0; t < seg; t += 1 / 30) { agora += 1000 / 30;
      for (let i = fila.length - 1; i >= 0; i--) if (fila[i].em <= agora) { const m = fila.splice(i, 1)[0]; if (m.para.ligado) { usarPista(m.para.j.pista); m.para.p.receber(m.para.j, m.de, m.d, agora); } }
      for (const a of A) { if (!a.ligado) continue; usarPista(a.j.pista); for (let k = 0; k < 2; k++) { const e = a.j.largada > 0 ? PARADO : { ...pilotar(a.j, a.j, 1 / 60) }; passoCorrida(a.j, 1 / 60, e); } a.avisos.push(...a.j.eventos); a.j.eventos.length = 0; const d = a.p.passo(a.j, 1 / 30, agora); if (d) for (const b of A) if (b !== a && sorte() > perde) fila.push({ em: agora + atraso * (0.6 + 0.8 * sorte()), de: a.nome, para: b, d: JSON.parse(JSON.stringify(d)) }); } } } };
}

test('a ficha de um carro vai e volta igual', () => {
  const j = criarCorrida(3, { pilotos: 4 }), c = j.corredores[1]; Object.assign(c, { s: 1234.56, x: -3.21, v: 51.2, vx: 1.5, giro: -0.123, ar: 0.4, forca: 0.83, usandoNitro: true, tombo: { tipo: 'capota', lado: -1 } });
  const f = lerFicha(fichaDoCarro(c), 0); assert.equal(f.id, 1); assert.ok(Math.abs(f.s - 1234.6) < 0.06 && Math.abs(f.x + 3.21) < 0.006 && Math.abs(f.v - 51.2) < 0.06); assert.equal(f.nitro, true); assert.equal(f.tombo, 2); assert.equal(f.lado, -1);
});
test('só passam listas de números do tamanho certo', () => {
  const ok = [0, 0, 100, 1, 5, 1, 1, 1, 1, 1, 1, 1, 0]; assert.ok(conferir(ok)); assert.ok(conferir([...ok, 1, 1, 5, 1, 1, 1, 1]));
  for (const ruim of [null, 'oi', [0, 0, 1], [...ok, 1], [0, 0, 100, 99], ok.map((v, i) => (i === 5 ? 'x' : v)), ok.map((v, i) => (i === 5 ? NaN : v)), ok.map((v, i) => (i === 5 ? 1e12 : v)), Array(500).fill(0)]) assert.equal(conferir(ruim), false);
});
test('três aparelhos veem a mesma corrida: a rua, os bots e os carros dos outros', () => {
  const T = montar(3); assert.deepEqual(T.A[0].j.buracos.map((b) => b.s), T.A[2].j.buracos.map((b) => b.s)); assert.deepEqual(T.A[0].j.caixas.map((b) => b.x), T.A[1].j.caixas.map((b) => b.x));
  T.andar(4.5); assert.ok(T.A.every((a) => a.j.largada <= 0), 'todos largaram'); T.andar(25); const [a, b, c] = T.A.map((q) => q.j);
  for (const o of [b, c]) { assert.ok(Math.abs(o.t - a.t) < 0.3, `relógio ${o.t - a.t}`); for (let i = 0; i < 6; i++) { const d = o.corredores[i].s - a.corredores[i].s; assert.ok(Math.abs(d) < 14, `carro ${i}: ${d.toFixed(1)} m`); } }
  assert.ok(a.corredores.slice(0, 3).every((q) => q.bot && !q.remoto)); assert.ok(b.corredores.slice(0, 3).every((q) => q.bot && q.remoto)); assert.ok(b.corredores[3].remoto && !b.corredores[3].bot && b.corredores[4] === b);
});
test('o maestro some: outro assume os bots e um bot assume o carro dele; quando volta, ele retoma o carro mais à frente', () => {
  const T = montar(3); T.andar(12); const [A, B, C] = T.A, s0 = A.j.s, bots0 = B.j.corredores.slice(0, 3).map((c) => c.s); A.ligado = false; T.andar(11);
  assert.equal(B.p.maestro, 1); assert.equal(C.p.maestro, 1); assert.ok(B.j.corredores.slice(0, 3).every((c) => !c.remoto)); B.j.corredores.slice(0, 3).forEach((c, i) => assert.ok(c.s > bots0[i] + 60, `o bot ${i} continuou`)); assert.ok(B.avisos.some((e) => e.tipo === 'saiu')); assert.ok(B.j.corredores[3].bot && B.j.corredores[3].s > s0 + 20, 'um bot dirige o carro de quem saiu');
  const dele = B.j.corredores[3].s; A.ligado = true; T.andar(3); assert.equal(A.p.maestro, 1); assert.ok(A.j.corredores.slice(0, 3).every((c) => c.remoto)); assert.ok(A.j.s > dele - 5, `voltou em ${A.j.s.toFixed(0)}, o bot tinha levado até ${dele.toFixed(0)}`); assert.ok(!B.j.corredores[3].bot); assert.ok(Math.abs(A.j.t - B.j.t) < 0.4);
});
test('um tiro de um aparelho acerta o carro do outro, e todos ficam sabendo', () => {
  const T = montar(2, 2, 5); T.andar(9, 60, 0); const [A, B] = T.A; A.j.s = 900; A.j.x = 1.75; B.j.s = 930; B.j.x = 1.75; A.j.v = B.j.v = 30; T.andar(0.6, 60, 0); A.avisos.length = B.avisos.length = 0; A.j.item = 'foguete'; B.j.escudo = 0; B.j.imune = B.j.fantasma = 0;
  usarPista(A.j.pista); passoCorrida(A.j, 1 / 60, { ...PARADO, acel: true, item: true }); A.avisos.push(...A.j.eventos); A.j.eventos.length = 0; T.andar(3, 60, 0);
  assert.ok(B.avisos.some((e) => e.tipo === 'acertou' && e.meu && e.dono === 0), 'quem levou o golpe sentiu'); assert.ok(A.avisos.some((e) => e.tipo === 'acertou' && e.fui), 'quem atirou ficou sabendo');
});
test('todos cruzam a chegada e o placar é igual em todos os aparelhos', () => {
  const T = montar(2, 3, 9); T.andar(6); for (const a of T.A) a.j.volta = 3; const fim = T.A[0].j.pista.chegada; T.A.forEach((a, i) => { a.j.s = fim - 260 - i * 60; for (const c of a.j.corredores) if (c.bot && !c.remoto) c.s = fim - 420; }); T.andar(24);
  const L = T.A.map((a) => a.j.ordem.map((c) => [c.id, Math.round(c.chegou)])); assert.ok(L[0].every((q) => q[1] > 0), JSON.stringify(L)); assert.deepEqual(L[0].map((q) => q[0]), L[1].map((q) => q[0])); L[0].forEach((q, i) => assert.ok(Math.abs(q[1] - L[1][i][1]) <= 1));
});
test('com 16 carros e muitos tiros, o que vai pela rede continua pequeno', () => {
  const T = montar(2, 16, 4), a = T.A[0]; T.andar(6); for (const c of a.j.corredores) Object.assign(c, { s: 10812.3, x: -12.34, v: 77.7, vx: -11.2, giro: -0.456, forca: 0.87 }); for (let i = 0; i < 40; i++) a.j.rede.push([5, 15, 108123, -1234, 14, 3]); for (let i = 0; i < 16; i++) a.j.rede.push([7, i, 0, 0, 24123, 0]);
  a.p.falta = 0; const d = a.p.passo(a.j, 1, T.agora), n = JSON.stringify(d).length; assert.ok(conferir(d)); assert.ok(d.length <= 420, String(d.length)); assert.ok(n < 2900, `${n} letras`);
});
