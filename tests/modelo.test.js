// O arquivo do carro e os nomes que o jogo procura nele.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url));
test('o carro.glb tem as peças que o jogo procura, e a caixa de roda não é confundida com uma roda', () => {
  const b = ler('modelos/carro.glb'), J = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), nomes = J.nodes.map((n) => n.name), fonte = ler('src/modelo.js').toString(), pega = (n) => { const m = new RegExp(`${n} = /(.+?)/i[,;]`).exec(fonte); return new RegExp(m[1], 'i'); };
  assert.equal(b.toString('latin1', 0, 4), 'glTF'); assert.equal(b.readUInt32LE(8), b.length); const R = pega('RODA'); assert.deepEqual(nomes.filter((n) => R.test(n)).sort(), ['roda_frente_dir', 'roda_frente_esq', 'roda_tras_dir', 'roda_tras_esq']); assert.ok(nomes.includes('caixas_de_roda'));
  for (const n of ['wheel_FL', 'Tire.001', 'rim_back']) assert.ok(R.test(n), n); for (const n of ['wheel_arch', 'WheelWell', 'trim']) assert.ok(!R.test(n), n); for (const m of ['lataria', 'vidros', 'lanterna', 'farol']) assert.ok(J.materials.some((q) => q.name === m), m);
});
