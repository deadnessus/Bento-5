// O mapa de sombras: as contas dos postes, que o shader e o JavaScript precisam fazer igual.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LUZ_POSTE, POSTE, referencia, posteNaVista, casaDoPoste } from '../src/luzes.js';

test('a luz do poste alcança o chão e o mapa pega a rua inteira', () => {
  assert.ok(LUZ_POSTE.longe > POSTE.y, 'o chão fica antes do fim do mapa');
  assert.ok(LUZ_POSTE.tan * POSTE.y > POSTE.x + 8.7, 'vai de mureta a mureta');
});

test('cada poste à vista tem a sua casa no mapa, sem repetir, e fica nela enquanto a câmera anda', () => {
  for (const postes of [3, 4, 6]) for (const sentido of [1, -1]) {
    const onde = new Map();
    for (let z = 40; z > -160; z -= 1.3) {
      const ref = referencia(z, sentido), casas = new Set();
      for (let i = 0; i < postes; i++) {
        const m = posteNaVista(ref, sentido, i), d = ref - sentido * m, c = casaDoPoste(m, postes);
        assert.ok(d >= 0 && d < postes, 'o shader aceita o poste'); casas.add(c);
        if (onde.has(m)) assert.equal(onde.get(m), c); onde.set(m, c);
      }
      assert.equal(casas.size, postes);
    }
  }
});
