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
test('os quatro carros têm vidro, interior, 4 rodas, faróis e lanternas, e a lente deles é clara', () => {
  for (const c of ['carro', 'policia', 'seda', 'suv']) {
    const b = ler(`modelos/${c}.glb`), J = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), nomes = J.nodes.map((n) => n.name), mat = (n) => J.materials.find((q) => q.name === n);
    assert.equal(b.readUInt32LE(8), b.length, c); assert.equal(nomes.filter((n) => /^roda_/.test(n)).length, 4, c); for (const n of ['vidros', 'interior', 'lataria', 'lentes']) assert.ok(nomes.includes(n), `${c}: ${n}`); for (const n of ['lataria', 'vidros', 'lanterna', 'farol']) assert.ok(mat(n), `${c}: ${n}`);
    assert.ok(mat('lente_transparente').extras.tinta < 0, c); assert.ok(b.length < 1.3e6, `${c} pesado demais`);
  }
  // o jogo troca o material pela sua versão, mas guarda a marca da lente; sem ela, o farol e a lanterna somem atrás de um vidro escuro
  assert.match(ler('src/modelo.js').toString(), /o\.material = vidro\.clone\(\);[^}]*Object\.assign\(o\.material\.userData, de\.userData\)/);
});
