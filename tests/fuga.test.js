// As regras da fuga: a polícia que acelera com a distância, o toque, a explosão, o motor que perde força e a direção de prova.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarJogo, passo, tempoFinal, bandeira } from '../src/jogo.js';
import { velocidadeDaPolicia, tracado, distanciaDeFrear, velocidadeSegura } from '../src/ia.js';
import { centroDoBox, centroDaPonte, barreira, REPETE } from '../src/pista.js';
import { PISTA, MOTOR, BOX, PROVA, POLICIA, BARREIRA } from '../src/config.js';

const vazio = (op, s = 1) => { const j = criarJogo(s, { tempo: 'seco', ...op }); j.transito = []; j.policias = []; for (const k of ['proxDesafio', 'proxGalao', 'proxChicane', 'proxBloqueio', 'esperaViatura']) j[k] = 1e9; return j; };
const andar = (j, n, ent = {}) => { const ev = []; for (let i = 0; i < n && !j.fim; i++) { passo(j, 1 / 60, typeof ent === 'function' ? ent(j) : ent); ev.push(...j.eventos); j.eventos.length = 0; j.transito = j.transito.filter((c) => c.meu); } return ev; };
const carro = (j, ds, x, v) => { const c = { id: ++j.contaId, tipo: 'seda', cor: 0, s: j.s + ds, x, v, vx: 0, alvo: v, faixa: [-5.25, -1.75, 1.75, 5.25].reduce((m, f, i, F) => (Math.abs(f - x) < Math.abs(F[m] - x) ? i : m), 0), c: 2.25, l: 0.9, h: 1.4, ar: 0, vy: 0, arfa: 0, giro: 0, giroV: 0, batido: 0, solto: 0, fase: 0, meu: true }; j.transito.push(c); return c; };
const viatura = (j, ds, x, v) => { const p = { id: ++j.contaId, s: j.s + ds, x, v, vx: 0, giro: 0, giroV: 0, ar: 0, vy: 0, arfa: 0, fase: 0, fora: false, c: 2.35, l: 0.95, h: 1.4, modo: 'atras', tempo: 0, lado: 1, pensa: 0, plano: null, vacuo: false, freando: false }; j.policias.push(p); return p; };

test('quanto mais longe você foge, mais rápida fica a polícia', () => {
  let antes = 0; for (let m = 0; m < 13000; m += 500) { const v = velocidadeDaPolicia(m); assert.ok(v > antes); antes = v; } assert.ok(velocidadeDaPolicia(1e6) <= POLICIA.vMax);
  const j = vazio(); j.s = j.s0 + 990; j.v = 50; const km = andar(j, 30, { acel: true }).find((e) => e.tipo === 'km'); assert.ok(km && km.v > velocidadeDaPolicia(0), 'o jogo avisa a cada km');
});

test('se a polícia encostar, acabou; se passar perto sem encostar, não', () => {
  const a = vazio(); a.x = 0; a.v = 30; viatura(a, -5.2, 0, 45).modo = 'bote'; const ev = andar(a, 60); assert.equal(a.fim, true); assert.equal(a.motivo, 'policia'); assert.equal(ev.filter((e) => e.tipo === 'pego').length, 1);
  const b = vazio(); b.x = -3; b.v = 30; viatura(b, 0, 1, 30); passo(b, 1 / 60, {}); assert.equal(b.fim, false); assert.ok(b.maisPerto > 1);
});

test('a explosão pega quem está no fogo, mas só sacode quem está longe', () => {
  const lado = (ds, x) => { const j = vazio(); j.x = x; j.v = 20; j.tambores.push({ id: 900, s: j.s + ds, x: 0, giro: 0, pavio: 0.01 }); const ev = andar(j, 3); return [j.fim, j.motivo, ev.some((e) => e.tipo === 'sacudida')]; };
  assert.deepEqual(lado(3, 0).slice(0, 2), [true, 'explosao']); assert.equal(lado(6, 3)[0], false); assert.equal(lado(40, 0)[2], false);
});

test('bater num carro acima de 165 km/h tira 10% do motor; abaixo disso, não tira', () => {
  const bate = (kmh) => { const j = vazio(); j.x = 1.75; j.v = kmh / 3.6; carro(j, 5, 1.75, 5); const ev = andar(j, 20); assert.ok(ev.some((e) => e.tipo === 'batida'), `bateu a ${kmh}`); return j.forca; };
  assert.equal(bate(172), 0.9); assert.equal(bate(150), 1);
});

test('dez batidas zeram o motor: o carro para, não anda mais e a polícia chega', () => {
  const j = vazio(); let vMax = [];
  for (let n = 0; n < 10; n++) { j.motor.troca = 0; andar(j, 60 * 9, (q) => ({ acel: true, dir: Math.max(-1, Math.min(1, -(q.x - 1.75) * 0.6 - q.vx * 0.2 - q.giro)) })); vMax.push(j.v); j.x = 1.75; j.vx = 0; j.giro = 0; j.giroV = 0; const antes = j.forca; carro(j, 5, 1.75, Math.max(0, j.v - 25)); andar(j, 15, { acel: true }); assert.ok(Math.abs(antes - j.forca - MOTOR.perde) < 1e-9, `batida ${n + 1}: ${antes} -> ${j.forca} a ${(j.v * 3.6) | 0}`); j.transito = []; j.tanque = 1; }
  assert.equal(j.forca, 0); for (let i = 1; i < vMax.length; i++) assert.ok(vMax[i] < vMax[i - 1] + 0.5, vMax.map((v) => (v * 3.6) | 0).join());
  andar(j, 60 * 20, { acel: true, nitro: true }); assert.ok(Math.abs(j.v) < 0.3, `parado: ${j.v}`); viatura(j, -40, j.x, 30); andar(j, 60 * 12, { acel: true }); assert.equal(j.motivo, 'motor');
});

test('o box conserta tudo e esconde você; entrar rápido demais custa tempo', () => {
  const para = (v) => { const j = vazio(); const m = centroDoBox(j.s + 3000); j.s = m - 20; j.s0 = j.s - 2000; j.x = 6; j.v = v; j.forca = 0.4; j.gasto = 0.6; j.tanque = 0.1; j.danos.frente = 0.8; const ev = andar(j, 60 * 8, (q) => ({ freio: q.v > 0.3 })); return [j, ev]; };
  const [a, ea] = para(15); assert.ok(ea.some((e) => e.tipo === 'boxPronto')); assert.equal(a.forca, 1); assert.equal(a.danos.frente, 0); assert.ok(a.gasto < 0.05 && a.tanque > 0.95); assert.ok(ea.some((e) => e.tipo === 'escondido')); assert.equal(a.pena, 0);
  const [b, eb] = para(BOX.limite + 6); assert.ok(eb.some((e) => e.tipo === 'pena' && e.porque === 'box')); assert.equal(b.pena, PROVA.box);
});

test('na bandeira amarela, ultrapassar custa tempo uma vez só; fora dela, não', () => {
  const passa = (amarela) => { const j = vazio(); j.x = -1.75; j.v = 40; if (amarela) bandeira(j, j.s + 60); for (const d of [12, 30]) carro(j, d, 5.25, 12); andar(j, 90, { acel: true }); return j.pena; };
  assert.equal(passa(true), PROVA.amarela); assert.equal(passa(false), 0);
});

test('o tempo que vale desconta as penalidades e nunca fica negativo', () => { const j = vazio(); j.t = 40; j.pena = 8; assert.equal(tempoFinal(j), 32); j.pena = 99; assert.equal(tempoFinal(j), 0); });

test('a barreira cede, amassa e não devolve o carro nem o prende', () => {
  for (const lado of [-1, 1]) { const j = vazio(); j.x = lado * 6; j.v = 40; let longe = 0, volta = 0; andar(j, 90, (q) => { longe = Math.max(longe, Math.abs(q.x)); volta = Math.max(volta, -q.vx * lado); return { acel: true, dir: lado }; });
    assert.ok(longe > PISTA.meia + 0.03, 'afundou'); assert.ok(longe <= PISTA.meia + BARREIRA.fundo[barreira(j.s)] + 0.61); assert.ok(volta < 3, `voltou a ${volta}`); assert.ok(j.amassos.length > 0); assert.ok(j.v > 12, 'não grudou');
    andar(j, 80, { acel: true, dir: -lado }); assert.ok(Math.abs(j.x) < 6.4, `saiu da barreira: ${j.x}`); }
});

test('a IA freia antes e desvia para o lado livre', () => {
  assert.ok(Math.abs(distanciaDeFrear(40, 0, 20) - 40) < 1e-9); assert.equal(distanciaDeFrear(10, 20, 20), 0); assert.ok(Math.abs(velocidadeSegura(distanciaDeFrear(40, 12, 9), 12, 9) - 40) < 1e-6);
  const eu = { s: 0, x: 0, v: 50, c: 2.2, l: 0.96 }, muro = [-5.25, -1.75, 1.75].map((x) => ({ s: 60, x, v: 0, c: 2.3, l: 0.95 })), p = tracado(eu, 0, muro, 18); assert.ok(p.x > 3.6, `foi para ${p.x}`);
  const fechado = tracado(eu, 0, [...muro, { s: 60, x: 5.25, v: 0, c: 2.3, l: 0.95 }], 18); assert.ok(fechado.teto < 50, 'rua fechada: freia');
});

test('o cenário se repete a cada volta de trechos, com pontes e boxes separados', () => {
  const L = PISTA.trecho * REPETE; for (let s = 100; s < L; s += 397) { assert.equal(barreira(s), barreira(s + L)); assert.ok(Math.abs(centroDaPonte(s) + L - centroDaPonte(s + L)) < 1e-6); assert.ok(Math.abs(centroDoBox(s) + L - centroDoBox(s + L)) < 1e-6); assert.ok(Math.abs(centroDoBox(s) - centroDaPonte(centroDoBox(s))) > BOX.meio + 95); }
});
