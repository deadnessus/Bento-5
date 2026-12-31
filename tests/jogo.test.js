// Regras do jogo, sem navegador. Rode com: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarJogo, nivelDe, passo, partesDoTempo, textoDoTempo } from '../src/jogo.js';
import { CARRO, PISTA } from '../src/config.js';
import { jogar, robo } from './robo.js';

const meio = (l) => [...l].sort((a, b) => a - b)[l.length >> 1], sementes = Array.from({ length: 24 }, (_, i) => i + 1);

test('o tempo aparece como minuto:segundo,décimo', () => {
  assert.equal(textoDoTempo(0), '0:00,0'); assert.equal(textoDoTempo(9.96), '0:09,9'); assert.equal(textoDoTempo(65.37), '1:05,3'); assert.equal(textoDoTempo(600.05), '10:00,0');
  assert.deepEqual(Object.keys(partesDoTempo(1)), ['min', 'seg', 'dec']);
});

test('a perseguição sobe de nível com a distância', () => { assert.deepEqual([0, 1399, 1400, 3000, 5000, 8000, 99999].map(nivelDe), [1, 1, 2, 3, 4, 5, 5]); });

test('acelerar anda mais rápido, soltar perde velocidade e o carro nunca passa do limite', () => {
  const j = criarJogo(3); j.transito = []; const v0 = j.v; for (let i = 0; i < 60; i++) passo(j, 1 / 60, { dir: 0, acel: true }); assert.ok(j.v > v0 + 5);
  const v1 = j.v; for (let i = 0; i < 30; i++) passo(j, 1 / 60, { dir: 0 }); assert.ok(j.v < v1);
  const k = criarJogo(4); let topo = 0; for (let i = 0; i < 3000 && !k.fim; i++) { passo(k, 1 / 60, { ...robo(k), nitro: true }); topo = Math.max(topo, k.v); k.eventos.length = 0; } assert.ok(topo <= CARRO.vNitro + 0.5);
});

test('quem fica parado é pego logo', () => { for (const s of sementes) { const j = jogar(criarJogo(s), () => ({})); assert.equal(j.fim, true); assert.ok(j.t > 3 && j.t < 12, `semente ${s}: ${j.t}`); } });

test('desviar vale mais do que só acelerar, e a corrida sempre termina', () => {
  const bom = sementes.map((s) => jogar(criarJogo(s), (j) => robo(j))), reto = sementes.map((s) => jogar(criarJogo(s), () => ({ acel: true })));
  for (const j of [...bom, ...reto]) assert.equal(j.fim, true);
  const a = meio(bom.map((j) => j.t)), b = meio(reto.map((j) => j.t)); assert.ok(a > 60 && a < 200, `robô bom: ${a}`); assert.ok(b < a / 2, `só acelerando: ${b}`);
});

test('a rua nunca fica fechada: todo bloqueio tem uma passagem, e o aviso aponta para ela', () => {
  let vistos = 0;
  for (const s of sementes) { const j = criarJogo(s); while (!j.fim && j.t < 300) {
    passo(j, 1 / 60, robo(j)); assert.ok(Number.isFinite(j.s + j.x + j.v + j.giro + j.motor.rpm)); assert.ok(Math.abs(j.x) <= PISTA.meia + 0.61);
    for (const e of j.eventos) if (e.tipo === 'bloqueio') { vistos++; const b = j.bloqueios.find((q) => q.avisou && q.s > j.s && q.s - j.s < 331); assert.ok(b); assert.ok(b.carros.every((c) => Math.abs(c.x - b.centro) > 2.6), 'viatura no meio da passagem'); if (e.lado) assert.equal(Math.sign(b.centro - j.x), e.lado); }
    j.eventos.length = 0; } }
  assert.ok(vistos > 10, `bloqueios vistos: ${vistos}`);
});

test('o trânsito não forma parede nas 4 faixas', () => {
  let paredes = 0, quadros = 0;
  for (const s of sementes.slice(0, 12)) { const j = criarJogo(s); let n = 0; while (!j.fim && j.t < 200) { passo(j, 1 / 60, robo(j)); j.eventos.length = 0; if (++n % 15) continue; quadros++; const C = j.transito.filter((c) => c.s > j.s + 10 && c.s < j.s + 160); if (C.some((a) => new Set(C.filter((c) => Math.abs(c.s - a.s) < 8).map((c) => Math.round((c.x + 5.25) / 3.5))).size > 3)) paredes++; } }
  assert.ok(paredes / quadros < 0.01, `${paredes} de ${quadros}`);
});

test('a mesma semente dá a mesma corrida, e o tempo para quando a polícia pega', () => {
  const a = jogar(criarJogo(7), (j) => robo(j)), b = jogar(criarJogo(7), (j) => robo(j)); assert.equal(a.t, b.t); assert.equal(a.s, b.s);
  const t = a.t; passo(a, 1, { acel: true }); assert.equal(a.t, t);
});
