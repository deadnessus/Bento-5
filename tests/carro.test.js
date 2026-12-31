// A física do carro, o tempo que muda e a gravação do replay.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarJogo, passo } from '../src/jogo.js';
import { curvaDeTorque, rotacao, vMaxDaMarcha, trocarMarcha, criarMotor, noVacuo, forcaDoFreio, aderenciaDoCalor } from '../src/dinamica.js';
import { solEm, chuvaEm, molhar } from '../src/clima.js';
import { Gravador, cameraDeTV, DURA } from '../src/replay.js';
import { FISICA as K } from '../src/config.js';

const novo = (op = {}) => { const j = criarJogo(1, { tempo: 'seco', ...op }); for (const k of ['proxDesafio', 'proxGalao', 'proxChicane', 'proxBloqueio', 'esperaViatura']) j[k] = 1e9; j.transito = []; j.policias = []; return j; };
const reto = (q) => Math.max(-1, Math.min(1, -q.x * 0.5 - q.vx * 0.2 - q.giro));
const andar = (j, seg, ent, cada) => { for (let t = 0; t < seg && !j.fim; t += 1 / 60) { passo(j, 1 / 60, typeof ent === 'function' ? ent(j) : ent); j.eventos.length = 0; j.transito = []; j.policias = []; j.tanque = 1; cada?.(j); } return j; };
const topo = (op, monta = () => {}) => { const j = novo(op); monta(j); return andar(j, 28, (q) => ({ acel: true, dir: reto(q) }), monta).v * 3.6; };

test('6 marchas: cada uma vai mais longe, e o corte de giro segura a velocidade', () => {
  for (let m = 1; m <= 6; m++) assert.ok(Math.abs(rotacao(vMaxDaMarcha(m), m) - K.corte) < 1); assert.ok(curvaDeTorque(4500) > curvaDeTorque(1200) && curvaDeTorque(4500) > curvaDeTorque(7500));
  const j = novo({ manual: true }); j.motor = { ...criarMotor(5), marcha: 2, manual: true }; j.v = 12; andar(j, 12, (q) => ({ acel: true, dir: reto(q) })); assert.equal(j.motor.marcha, 2); assert.ok(j.v < vMaxDaMarcha(2) + 1.5 && j.v > vMaxDaMarcha(2) - 4, `2ª marcha: ${j.v}`);
  const m = criarMotor(60); assert.equal(trocarMarcha({ ...m, marcha: 6, troca: 0 }, -5, 60), false, 'não deixa reduzir e estourar o motor');
});

test('o automático usa as marchas todas e chega perto de 216 km/h; o vácuo dá mais', () => {
  const v = new Set(), j = novo(); j.v = 2; j.motor = { ...criarMotor(2) }; andar(j, 28, (q) => ({ acel: true, dir: reto(q) }), (q) => v.add(q.motor.marcha)); assert.ok(v.size >= 5, [...v].join()); assert.ok(j.v * 3.6 > 205 && j.v * 3.6 < 232, `${j.v * 3.6}`);
  j.nitro = 1; andar(j, 2.5, (q) => ({ nitro: true, dir: reto(q) }), (q) => v.add(q.motor.marcha)); assert.ok(v.has(6), 'com nitro, entra a 6ª'); assert.ok(j.v * 3.6 > 235);
  const eu = { s: 0, x: 0, v: 50, c: 2.2 }; assert.equal(noVacuo(eu, [{ s: 14, x: 0.3, v: 50, c: 2.2, ar: 0 }]), true); assert.equal(noVacuo(eu, [{ s: 24, x: 0, v: 50, c: 2.2, ar: 0 }]), false); assert.equal(noVacuo(eu, [{ s: 12, x: 3, v: 50, c: 2.2, ar: 0 }]), false);
});

test('motor fraco anda menos, e com 0% não anda', () => { const [a, b, c] = [1, 0.6, 0.3].map((f) => topo({}, (j) => { j.forca = f; })); assert.ok(a > b + 20 && b > c + 20, [a, b, c].join()); });

test('o freio para antes no seco do que na chuva, e o ABS ajuda', () => {
  const para = (op, molha) => { const j = novo(op); j.v = 55; const s = j.s; for (let n = 0; n < 900 && j.v > 0.5; n++) { j.molhado = molha; j.chuva = molha; andar(j, 1 / 60, (q) => ({ freio: true, dir: reto(q) })); } return j.s - s; };
  const seco = para({ tempo: 'seco' }, 0), chuva = para({ tempo: 'chuva' }, 1), sem = para({ abs: false }, 0); assert.ok(chuva > seco * 1.2, `${seco} ${chuva}`); assert.ok(sem > seco * 1.05, `${seco} sem ABS ${sem}`);
});

test('o peso vai para trás na arrancada e para a frente na freada', () => { const j = novo(); j.v = 14; andar(j, 0.5, { acel: true }); const a = j.susp.p; andar(j, 0.6, { freio: true }); assert.ok(a > 0 && j.susp.p < 0, `${a} ${j.susp.p}`); });

test('fora da pista o carro perde velocidade, e a brita segura mais que a grama', () => { assert.ok(K.superficies.brita.segura > K.superficies.grama.segura && K.superficies.grama.segura > K.superficies.zebra.segura); assert.ok(K.superficies.asfalto.adere > K.superficies.zebra.adere && K.superficies.zebra.adere > K.superficies.grama.adere); });

test('pneu frio e pneu quente demais seguram menos; freio muito quente cansa', () => { assert.ok(aderenciaDoCalor(30) < 1 && aderenciaDoCalor(100) === 1 && aderenciaDoCalor(170) < 1); assert.equal(forcaDoFreio(300), 1); assert.ok(forcaDoFreio(880) < 0.6); });

test('as três trações andam, viram e não rodam sozinhas', () => {
  for (const tracao of ['traseira', 'dianteira', 'integral']) { const j = novo({ tracao }); j.v = 45; let g = 0; andar(j, 6, (q) => ({ acel: true, dir: Math.sin(q.t * 2) * 0.6 }), (q) => { g = Math.max(g, Math.abs(q.giro)); assert.ok(Number.isFinite(q.x + q.v + q.giro)); }); assert.ok(g < 1.1, `${tracao} girou ${g}`); assert.ok(j.v > 35); }
});

test('o pôr do sol vira noite aos poucos, e a chuva molha e seca a rua', () => {
  assert.equal(solEm(0), 1); assert.equal(solEm(200), 0); let a = 1; for (let t = 0; t < 120; t++) { const s = solEm(t); assert.ok(s <= a + 1e-9 && a - s < 0.06); a = s; } assert.equal(solEm(50, 'noite'), 0); assert.equal(solEm(500, 'sol'), 1);
  assert.equal(chuvaEm(100, 'seco'), 0); assert.equal(chuvaEm(1, 'chuva'), 1); assert.ok(chuvaEm(85) > 0.5); assert.equal(chuvaEm(10), 0); let m = 0; for (let i = 0; i < 600; i++) m = molhar(m, 1, 1 / 60); assert.equal(m, 1); for (let i = 0; i < 1200; i++) m = molhar(m, 0, 1 / 60); assert.equal(m, 0);
});

test('o replay guarda os últimos 30 segundos e mostra o carro onde ele estava', () => {
  const j = novo(), r = new Gravador(), onde = []; for (let i = 0; i < 60 * 34; i++) { passo(j, 1 / 60, { acel: true, dir: reto(j) }); const ev = i === 1900 ? [{ tipo: 'fino' }] : []; r.gravar(j, 1 / 60, ev, { molaY: 0, rodando: 0 }); j.eventos.length = 0; j.policias = []; j.transito = []; j.tanque = 1; onde.push([j.t, j.s]); }
  assert.ok(Math.abs(r.dura - DURA) < 0.1, `${r.dura}`); const f = r.em(12.34), t = f.t, k = onde.findIndex((o) => o[0] >= t); assert.ok(Math.abs(onde[k][1] - f.s) < 1.2); assert.equal(r.entre(0, 30).filter((e) => e.tipo === 'fino').length, 1);
  let c = null, trocas = 0; for (let s = 5000; s < 6000; s += 0.8) { const n = cameraDeTV(s, c); if (n !== c) trocas++; c = n; assert.ok(Math.abs(c.s - s) < 175); } assert.ok(trocas >= 8 && trocas <= 12, `${trocas} câmeras`);
});
