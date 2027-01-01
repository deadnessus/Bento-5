// A cidade e a praia em volta da avenida: o chão tem de respeitar a rua, o canal e o mar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { chao, GLSL_CHAO, MAR, BEIRA, PRAIA } from '../src/relevo.js';
import { centroDaPonte, naOrla, usarPista } from '../src/pista.js';
import { PONTE, PISTA } from '../src/config.js';

const noCanal = (s, folga) => Math.abs(s - centroDaPonte(s)) < PONTE.canal + folga;
const S = Array.from({ length: 400 }, (_, i) => i * 9), P = [...new Set(S.map((s) => centroDaPonte(s)))], ler = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('embaixo da ponte o chão fica mais fundo que a água: o canal aparece dos dois lados', () => {
  usarPista(null); for (const c of P) for (const x of [-70, -30, -17, 17, 30, 120]) for (const d of [-PONTE.canal + 1, 0, PONTE.canal - 1]) assert.ok(chao(x, c + d) < MAR - 0.3, `x ${x}, ponte ${c}`);
});
test('a praia desce até o mar sem degrau, e só existe do lado esquerdo da avenida da praia', () => {
  usarPista(null); let areia = 0; for (const s of S) { if (noCanal(s, 3)) continue; if (!naOrla(s)) { assert.ok(Math.abs(chao(-40, s)) < 0.05); continue; } areia++;
    for (let x = -BEIRA; x > -PRAIA.fundo; x -= 1) assert.ok(Math.abs(chao(x, s) - chao(x - 1, s)) < 0.25, `x ${x}, s ${s}`); assert.ok(chao(-BEIRA, s) > -0.2 && chao(-PRAIA.agua + 4, s) > MAR && chao(-PRAIA.fundo, s) < MAR - 0.3); for (const x of [BEIRA, 40, 200]) assert.ok(Math.abs(chao(x, s)) < 0.05); }
  assert.ok(areia > 150);
});
test('a avenida alterna praia e centro, sempre no mesmo lugar', () => {
  const L = Array.from({ length: 24 }, (_, n) => naOrla((n + 0.5) * PISTA.trecho)); assert.equal(L.filter(Boolean).length, 14); for (let n = 0; n < 12; n++) assert.equal(L[n], L[n + 12]); assert.ok(L[0], 'a fuga começa na praia');
});
test('a altura da praia no desenho é a mesma das contas', () => { // traduz a função do shader para JavaScript e compara ponto por ponto
  usarPista(null); const js = GLSL_CHAO.replace('float chao(float x, float z)', 'function chao(x, z)').replace(/float a=/g, 'let a=').replace(/\babs\(/g, 'Math.abs(').replace(/\bmax\(/g, 'Math.max('), degrau = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const doShader = new Function('smoothstep', 'ateAPonte', 'naOrla', `${js}; return chao;`)(degrau, (z) => -z - centroDaPonte(-z), (z) => naOrla(-z)); for (const s of S) for (let x = -74; x < 60; x += 1.7) assert.ok(Math.abs(doShader(x, -s) - chao(x, s)) < 1e-3, `x ${x}, s ${s}`);
});
test('todas as texturas que o jogo carrega existem, e não sobrou nenhuma sem uso', () => {
  const pasta = new URL('../texturas/', import.meta.url), nomes = ler('main.js').match(/\['asfalto'[^\]]*\]/)[0].match(/'[\w*]+'/g).map((n) => n.slice(1, -1)), arquivos = nomes.flatMap((n) => (n.endsWith('*') ? [`${n.slice(0, -1)}-cor.jpg`] : [`${n}-cor.jpg`, `${n}-relevo.jpg`])); // com * a textura só tem cor
  for (const a of arquivos) assert.ok(existsSync(new URL(a, pasta)), a); assert.deepEqual(readdirSync(pasta).sort(), arquivos.sort());
});
