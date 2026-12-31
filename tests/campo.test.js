// O campo em volta da pista: o relevo tem de respeitar a rua, o rio e a ponte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { monte, RIO, BEIRA, FIM_CURVA } from '../src/relevo.js';
import { altura, centroDaPonte, usarPista } from '../src/pista.js';
import { criarCorrida } from '../src/corrida.js';
import { PONTE } from '../src/config.js';

const S = Array.from({ length: 400 }, (_, i) => i * 9), P = [...new Set(S.map((s) => centroDaPonte(s)))];

test('embaixo da ponte o chão fica mais fundo que a água: o rio aparece dos dois lados', () => {
  usarPista(null); for (const c of P) for (const x of [-300, -120, -60, -30, -17, 17, 30, 60, 120, 300]) for (const d of [-9, 0, 9]) assert.ok(monte(x, c + d) < RIO - 0.3, `x ${x}, ponte ${c}`);
});
test('na beira da pista o chão acompanha a rua e nunca sobe por cima dela', () => {
  usarPista(null); for (const s of S) { if (Math.abs(s - centroDaPonte(s)) < PONTE.canal + 24) continue; const h = monte(BEIRA, s) - altura(s); assert.ok(Math.abs(h) < 0.01, `s ${s}: ${h}`); assert.ok(monte(17, s) <= altura(s) + 0.3); }
});
test('longe da pista há morros, e o chão não tem degrau', () => {
  usarPista(null); let alto = 0; for (const s of S) for (let x = 16; x < 480; x += 4) { const h = monte(x, s); alto = Math.max(alto, h); assert.ok(Math.abs(monte(x + 1, s) - h) < 0.9, `x ${x}, s ${s}`); } assert.ok(alto > 12 && alto < 45, `morro de ${alto.toFixed(1)} m`);
});
test('na corrida o relevo termina baixo, para uma parte da pista não cobrir a outra nas curvas', () => {
  criarCorrida(3, { pilotos: 8 }); for (const s of S) assert.ok(monte(FIM_CURVA, s) < 0.05); usarPista(null);
});
test('todas as texturas que o jogo carrega existem, e não sobrou nenhuma sem uso', async () => {
  const { readdirSync } = await import('node:fs'), pasta = new URL('../texturas/', import.meta.url), main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), nomes = main.match(/\['asfalto'[^\]]*\]/)[0].match(/'(\w+)'/g).map((n) => n.slice(1, -1));
  for (const n of nomes) for (const t of ['cor', 'relevo']) assert.ok(existsSync(new URL(`${n}-${t}.jpg`, pasta)), `${n}-${t}.jpg`);
  assert.deepEqual(readdirSync(pasta).sort(), nomes.flatMap((n) => [`${n}-cor.jpg`, `${n}-relevo.jpg`]).sort());
});
