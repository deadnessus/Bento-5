// A tela não pode ficar preta nem tremer sozinha (pedidos do dono em 31/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const ler = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url)).toString();
test('mudar o tamanho da tela só acontece no começo do desenho, no mesmo quadro', () => {
  const r = ler('render.js'); assert.equal(r.match(/\.setSize\(pw, ph, false\)/g).length, 1); assert.match(r, /tamanho\(w, h, dpr\) \{ this\.w = w; this\.h = h; this\.dpr = dpr; this\.mudou = true; \}/); assert.match(r, /desenhar\(cam, op = \{\}\) \{\s*if \(this\.mudou\) this\.aplicarTamanho\(\);/);
});
test('as qualidades mais leves ficam prontas na abertura', () => { assert.match(ler('main.js'), /R\.aquecer\(cam/); assert.match(ler('main.js'), /await efeitosProntos/); });
test('nada de ar quente nem de câmera tremendo na pista lisa', () => { assert.doesNotMatch(ler('render.js'), /uCalor|uOnda/); assert.match(ler('main.js'), /const q = tremor \* tremor \* 0\.35 \+ \(j\.ar > 0\.1 \? 0 : j\.vibra \* 0\.032\);/); });
test('nenhum comentário de linha do desenho engole código (foi assim que as gotas da chuva sumiram)', () => {
  for (const f of ['render.js', 'mundo.js', 'materiais.js', 'cenario.js', 'cidade.js', 'plantas.js']) for (const l of ler(f).split('\n')) { const c = l.replace(/https?:\/\//g, '').split(/\s\/\/\s/)[1]; if (c) assert.doesNotMatch(c, /;\s*(if \(|vec\d |float )/, `${f}: ${l.slice(0, 90)}`); }
});
