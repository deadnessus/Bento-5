// Pontes, buracos, tambores e caminhão-tanque. Rode com: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarJogo, passo } from '../src/jogo.js';
import { altura, centroDaPonte, inclinacao, naPonte } from '../src/pista.js';
import { PISTA, PONTE, DESAFIO } from '../src/config.js';
import { robo } from './robo.js';

const sementes = Array.from({ length: 20 }, (_, i) => i + 1), P = centroDaPonte(5000);
const vazio = (s = 1) => { const j = criarJogo(s); j.transito = []; j.policias = []; j.proxDesafio = 1e9; j.proxGalao = 1e9; return j; };
const andar = (j, n, ent = {}) => { const ev = []; for (let i = 0; i < n && !j.fim; i++) { passo(j, 1 / 60, ent); ev.push(...j.eventos); j.eventos.length = 0; j.transito = []; j.policias = []; } return ev; };

test('a ponte sobe e desce sem degrau, e a inclinação é mesmo a da subida', () => {
  let topo = 0; for (let s = P - 150; s < P + 150; s += 0.5) { const a = altura(s), b = altura(s + 0.5); assert.ok(Math.abs(b - a) < 0.09, `degrau em ${s}`); assert.ok(Math.abs((b - a) / 0.5 - inclinacao(s + 0.25)) < 0.002, `inclinação em ${s}`); topo = Math.max(topo, a); }
  assert.equal(topo, PONTE.alt); assert.equal(altura(P - 150), 0); assert.equal(altura(P + 150), 0); assert.ok(Math.abs(inclinacao(P)) < 1e-9);
});

test('rápido, o carro salta no fim da subida e ganha nitro; devagar, ele só passa', () => {
  const a = vazio(); a.s = P - 95; a.v = 70; a.nitro = 0.2; const ea = andar(a, 260, { acel: true }), salto = ea.find((e) => e.tipo === 'salto'); assert.ok(salto && salto.tempo > 0.6 && salto.tempo < 2.5, JSON.stringify(salto)); assert.ok(a.nitro > 0.3); assert.ok(ea.some((e) => e.tipo === 'pouso')); assert.equal(a.ar, 0);
  const b = vazio(); b.s = P - 95; b.v = 22; let maior = 0; for (let i = 0; i < 400; i++) { b.v = 22; andar(b, 1); maior = Math.max(maior, b.ar); } assert.ok(maior < 0.05, `voou ${maior}`); assert.ok(b.s > P);
});

test('buraco e tambor atrapalham no chão, mas quem está no ar passa por cima', () => {
  const buraco = (ar) => { const j = vazio(); j.x = 0; j.v = 50; j.ar = ar; j.buracos.push({ id: 900, s: j.s + 5, x: 0, r: 1.3, fundo: 0.4, sem: 0, ja: new Set() }); return andar(j, 12).some((e) => e.tipo === 'buraco'); };
  assert.equal(buraco(0), true); assert.equal(buraco(2.5), false);
  const tambor = (ar) => { const j = vazio(); j.x = 0; j.v = 50; j.ar = ar; j.tambores.push({ id: 900, s: j.s + 5, x: 0, giro: 0, pavio: 0 }); return andar(j, 12).some((e) => e.tipo === 'explosao'); };
  assert.equal(tambor(0), true); assert.equal(tambor(2.5), false);
});

test('um tambor acende os vizinhos, e a explosão tira a viatura da corrida', () => {
  const j = vazio(); j.v = 45; j.x = 0; for (let i = 0; i < 3; i++) j.tambores.push({ id: 900 + i, s: j.s + 60 + i * 0.5, x: 0, giro: 0, pavio: i ? 0 : 0.05 });
  assert.equal(andar(j, 40).filter((e) => e.tipo === 'explosao').length, 3); assert.equal(j.tambores.length, 0);
  const k = criarJogo(2); k.transito = []; k.proxDesafio = 1e9; k.x = -5; k.v = 30; const p = k.policias[0]; p.s = k.s - 8; p.x = 5; k.tambores.push({ id: 900, s: p.s + 1, x: 5, giro: 0, pavio: 0 }); passo(k, 1 / 60, { acel: true }); assert.equal(p.queimada, true); assert.equal(p.fora > 0 || p.fora === true, true);
});

test('os desafios nunca ficam na ponte nem em cima de um bloqueio, e sempre sobra por onde passar', () => {
  const vistos = { buraco: 0, tambor: 0, tanque: 0 }, L = 1.05; // meia largura do carro com folga
  for (const sem of sementes) { const j = criarJogo(sem), ja = new Set(); while (!j.fim && j.t < 220) {
    passo(j, 1 / 60, robo(j)); j.eventos.length = 0;
    for (const [n, l] of [['buraco', j.buracos], ['tambor', j.tambores], ['tanque', j.tanques]]) for (const d of l) { if (ja.has(d.id)) continue; ja.add(d.id); vistos[n]++;
      assert.ok(!naPonte(d.s, 20), `${n} na ponte`); assert.ok(!j.bloqueios.some((b) => Math.abs(b.s - d.s) < 60), `${n} no bloqueio`); assert.ok(Math.abs(d.x) < PISTA.meia);
      const perto = [...j.buracos.map((b) => [b.s, b.x, b.r]), ...j.tambores.map((t) => [t.s, t.x, 0.35]), ...j.tanques.map((t) => [t.s, t.x, t.l + 0.6])].filter(([s]) => Math.abs(s - d.s) < 12); let livre = false; for (let x = -6.9; x <= 6.9 && !livre; x += 0.1) livre = perto.every(([, px, r]) => Math.abs(px - x) > r + L); assert.ok(livre, `${n} fecha a rua (semente ${sem})`); }
  } }
  assert.ok(vistos.buraco > 20 && vistos.tambor > 20 && vistos.tanque > 5, JSON.stringify(vistos));
});

test('o caminhão-tanque avisa o lado certo e estoura longe de quem joga', () => {
  const j = vazio(); j.v = 60; j.x = -5; j.tanques.push({ id: 900, s: j.s + 320, x: 5.35, giro: 0, lado: 1, c: 4.4, l: 1.35, h: 3.3, v: 0, estourou: false, avisou: false, bateu: false });
  const ev = []; let d = 0; while (!d) { ev.push(...andar(j, 1, { acel: true })); if (ev.some((e) => e.tipo === 'explosao')) d = j.tanques[0].s - j.s; } assert.equal(ev.find((e) => e.tipo === 'tanque').lado, -1); assert.ok(d > DESAFIO.estouraA - 3, `estourou a ${d} m`); assert.ok(!ev.some((e) => e.tipo === 'sacudida'));
  assert.equal(j.buracos.length, 1); assert.ok(j.buracos[0].x > 0, 'a cratera fica do lado do caminhão');
});
