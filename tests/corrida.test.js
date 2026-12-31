import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPista, usarPista, curvatura, ilha, naPonte, noBox, rumo, montarCurva, curvar, TABELA, faixa, nFaixas, emBase, meia, altura, beiraDaIlha, vistaDeCima } from '../src/pista.js';
import { criarCorrida, passoCorrida, pilotar, sortearItem, usarItem, atingir, receberAcontecimento, receberCarro } from '../src/corrida.js';
import { criarJogo, passo } from '../src/jogo.js';
import { CORRIDA, PISTA } from '../src/config.js';

const andar = (j, seg, ent) => { for (let i = 0; i < seg * 60; i++) passoCorrida(j, 1 / 60, ent || { ...pilotar(j, j, 1 / 60) }); };
const largar = (j) => { while (j.largada > 0) passoCorrida(j, 1 / 60, {}); return j; };
const limpar = (j) => { for (const k of ['buracos', 'tambores', 'tanques', 'transito', 'caixas', 'galoes', 'cones']) j[k].length = 0; return j; };

test('a pista: um circuito de várias ruas que volta à largada, sem curva nem quarteirão em cima de ponte ou do box', () => {
  for (let s = 1; s < 60; s++) {
    const p = criarPista(s, 8); usarPista(p); assert.ok(p.ruas1.length === 4 && p.ilhas1.length >= 1 && p.curvas1.length >= 4); assert.equal(p.chegada, p.largada + p.volta * p.voltas);
    let pontes = 0, antes = false; for (let z = p.largada; z < p.largada + p.volta; z += 5) { const n = naPonte(z, 0); if (n && !antes) pontes++; antes = n; if (naPonte(z, 15) || noBox(z, 20)) assert.ok(Math.abs(curvatura(z)) < 2e-5 && ilha(z) === 0, `semente ${s}, ${z}`); }
    assert.equal(pontes, 4); assert.ok(Math.abs(curvatura(p.chegada)) < 2e-5 && ilha(p.chegada) === 0 && altura(p.chegada) === 0);
    const L = vistaDeCima(p), i = L[0], f = L[L.length - 1]; assert.ok(Math.hypot(i[0] - f[0], i[1] - f[1]) < 1, `semente ${s}: o circuito não fecha`); assert.ok(Math.abs(Math.abs(rumo(p.largada + p.volta) - rumo(p.largada)) - 2 * Math.PI) < 0.01);
    for (const z of [p.largada + 40, 1500, 3000]) for (const v of [1, 2]) { assert.ok(Math.abs(curvatura(z) - curvatura(z + v * p.volta)) < 1e-9); assert.equal(ilha(z), ilha(z + v * p.volta)); assert.equal(altura(z), altura(z + v * p.volta)); }
  }
  usarPista(null);
});

test('três voltas: cada uma com o seu tempo, e os desafios nos mesmos lugares', () => {
  const j = criarCorrida(3, { pilotos: 2 }), p = j.pista; assert.equal(p.voltas, 3); const um = j.caixas.filter((c) => c.s < p.largada + p.volta), dois = j.caixas.filter((c) => c.s >= p.largada + p.volta && c.s < p.largada + 2 * p.volta); assert.ok(um.length > 5); assert.deepEqual(um.map((c) => [c.s + p.volta, c.x]), dois.map((c) => [c.s, c.x]));
  const V = []; while (!j.chegou && j.t < 330) { passoCorrida(j, 1 / 60, pilotar(j, j, 1 / 60)); for (const e of j.eventos.splice(0)) if (e.tipo === 'volta') V.push(e); }
  assert.deepEqual(V.map((e) => e.n), [1, 2, 3]); assert.ok(Math.abs(V.reduce((a, e) => a + e.tempo, 0) - j.chegou) < 0.1); assert.equal(j.melhorVolta, Math.min(...V.map((e) => e.tempo)));
});

test('quanto mais pilotos, mais larga é a rua', () => {
  let antes = 0; for (let n = 4; n <= 16; n++) { const p = criarPista(3, n); assert.ok(p.HW > antes); antes = p.HW; assert.ok(p.w > 3 && p.w < 4.6); }
  const p = criarPista(3, 16); usarPista(p); assert.equal(nFaixas(), 8); assert.ok(meia(300) > 14); usarPista(null); assert.equal(meia(300), PISTA.meia); assert.equal(emBase(3.3, 10), 3.3);
});

test('a tabela das curvas: o carro fica no zero, olhando para a frente, e a rua não tem emenda', () => {
  const p = criarPista(2, 8); usarPista(p); const T = new Float32Array(TABELA.n * 4);
  for (const s of [500, 1111.3, 1900.7, 3480]) {
    const z0 = montarCurva(T, s, 400), c = curvar(T, z0, 0, -(s - 400)); assert.ok(Math.abs(c[0]) < 0.02 && Math.abs(c[1] + s - 400) < 0.02 && Math.abs(c[2]) < 0.002, `${s}: ${c}`);
    let a = null; for (let z = -(s - 400) + 250; z > -(s - 400) - 900; z -= 1) { const b = curvar(T, z0, 0, z); if (a) assert.ok(Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1]) - 1) < 0.01); a = b; }
    assert.ok(Math.abs(curvar(T, z0, 0, -(s - 400) - 600)[2] - (rumo(s + 600) - rumo(s))) < 0.02);
  }
  usarPista(null);
});

test('a corrida vai da largada à chegada, com até 16 pilotos, e ninguém é eliminado', () => {
  for (const [n, s] of [[2, 7], [8, 1], [16, 2]]) {
    const j = criarCorrida(s, { pilotos: n }); assert.equal(j.corredores.length, n); assert.equal(j.policias.length, 0);
    let t = 0; while (!j.encerrou && t < 330) { andar(j, 1); t++; for (const c of j.corredores) { assert.ok(isFinite(c.s + c.x + c.v)); assert.ok(Math.abs(c.x) < meia(c.s) + 1.2, `x ${c.x}`); } }
    assert.ok(j.encerrou); assert.ok(j.corredores.filter((c) => c.chegou).length >= n - 2); const L = j.ordem.filter((c) => c.chegou); for (let i = 1; i < L.length; i++) assert.ok(L[i].chegou >= L[i - 1].chegou); assert.ok(L[0].chegou > 150 && L[0].chegou < 260);
  }
});

test('ninguém anda antes do já, e a contagem é 3, 2, 1', () => {
  const j = criarCorrida(4, { pilotos: 4 }), s = j.corredores.map((c) => c.s), L = []; let t = 0;
  while (j.largada > 0) { passoCorrida(j, 1 / 60, { acel: true }); t += 1 / 60; for (const e of j.eventos.splice(0)) L.push(e.tipo === 'contagem' ? e.n : e.tipo); }
  assert.deepEqual(L.filter((e) => e !== 'marcha'), [3, 2, 1, 'ja']); assert.ok(Math.abs(t - CORRIDA.contagem) < 0.05); assert.ok(j.corredores.every((c, i) => c.s - s[i] < 1)); assert.ok(j.corredores.every((c) => c.s < j.pista.largada));
});

test('a caixa secreta dá um item, some e volta depois', () => {
  const j = limpar(largar(criarCorrida(1, { pilotos: 2 }))); j.caixas.push({ id: 0, s: j.s + 12, x: j.x, volta: 0 }); andar(j, 2.5, { acel: true, dir: 0 });
  assert.ok(j.caixas[0].volta > j.t); assert.ok(j.sorteio > 0 || j.item); andar(j, 1, { acel: true }); assert.ok(j.item);
  const k = { ...j, corredores: j.corredores }, conta = (lugar) => { let f = 0; for (let i = 0; i < 200; i++) if (['foguete', 'turbo'].includes(sortearItem(k, { lugar }, i / 200))) f++; return f; }; assert.ok(conta(2) > conta(1) * 3);
});

test('o foguete acerta o carro da frente, que roda e continua; o escudo segura', () => {
  for (const escudo of [0, 5]) {
    const j = limpar(largar(criarCorrida(1, { pilotos: 2 }))), r = j.corredores[0]; andar(j, 1, { acel: true }); Object.assign(r, { s: j.s + 60, x: j.x, v: 40, escudo, item: null }); j.v = 40; j.item = 'foguete'; j.eventos.length = 0; passoCorrida(j, 1 / 60, { acel: true, item: true });
    assert.equal(j.item, null); assert.equal(j.tiros[0].alvo, r.id); const E = []; for (let i = 0; i < 180; i++) { passoCorrida(j, 1 / 60, { acel: true }); E.push(...j.eventos.splice(0)); }
    if (escudo) assert.ok(E.some((e) => e.tipo === 'defendeu')); else assert.ok(E.some((e) => e.tipo === 'acertou' && e.fui)); const s = r.s; andar(j, 4); assert.ok(r.s > s + 60 && !r.tombo);
  }
});

test('os bots também atiram em você', () => { let eu = 0; for (const s of [1, 2, 3]) { const j = criarCorrida(s, { pilotos: 8 }); for (let i = 0; i < 60 * 150; i++) { passoCorrida(j, 1 / 60, { ...pilotar(j, j, 1 / 60) }); for (const e of j.eventos.splice(0)) if (e.tipo === 'acertou' && e.meu && e.dono > -1 && e.dono !== j.id) eu++; } } assert.ok(eu >= 1, `${eu}`); });

test('bater num carro a mais de 165 tira 10% do motor; no zero, o guincho devolve o carro', () => {
  const j = limpar(largar(criarCorrida(1, { pilotos: 2 }))); andar(j, 1, { acel: true }); j.v = 55; j.transito.push({ id: 999, tipo: 'seda', faixa: 0, ini: 0, s: j.s + 10, x: j.x, v: 18, solta: true, vx: 0, giro: 0, giroV: 0, ar: 0, vy: 0, batido: 0, c: 2.2, l: 0.92, h: 1.4 }); andar(j, 1, { acel: true }); assert.ok(Math.abs(j.forca - 0.9) < 1e-6);
  j.forca = 0; j.transito.length = 0; andar(j, CORRIDA.guincho + 0.5, { acel: true }); assert.ok(Math.abs(j.forca - CORRIDA.devolve) < 1e-6); const s = j.s; andar(j, 3, { acel: true }); assert.ok(j.s > s + 30);
});

test('dois aparelhos com a mesma semente veem as mesmas ruas, o mesmo trânsito e os mesmos golpes', () => {
  const P = [{ id: 0, nome: 'A', cor: 1 }, { id: 1, nome: 'B', cor: 2 }], a = criarCorrida(9, { pilotos: 5, pessoas: P, eu: 0, dono: true }), pistaA = a.pista, b = criarCorrida(9, { pilotos: 5, pessoas: P, eu: 1, dono: false }); a.rede = []; b.rede = [];
  assert.deepEqual(a.buracos.map((q) => [q.s, q.x]), b.buracos.map((q) => [q.s, q.x])); assert.deepEqual(a.transito.map((q) => [q.ini, q.faixa, q.tipo]), b.transito.map((q) => [q.ini, q.faixa, q.tipo])); assert.deepEqual(pistaA.curvas, b.pista.curvas);
  assert.deepEqual(a.corredores.map((c) => c.remoto), [false, true, false, false, false]); assert.deepEqual(b.corredores.map((c) => c.remoto), [true, false, true, true, true]);
  const manda = (de, para) => { for (const c of de.corredores) if (!c.remoto) receberCarro(para, para.corredores[c.id], { s: c.s, x: c.x, v: c.v, vx: c.vx, giro: c.giro, ar: c.ar, forca: c.forca, nitro: c.usandoNitro, acel: c.acelerando, freando: c.freando, tombo: c.tombo ? 1 : 0 }); for (const e of de.rede.splice(0)) receberAcontecimento(para, e); };
  for (let i = 0; i < 60 * 40; i++) { passoCorrida(a, 1 / 60, { ...pilotar(a, a, 1 / 60) }); passoCorrida(b, 1 / 60, { ...pilotar(b, b, 1 / 60) }); if (i % 6 === 0) { manda(a, b); manda(b, a); } }
  for (let i = 0; i < 5; i++) assert.ok(Math.abs(a.corredores[i].s - b.corredores[i].s) < 14, `${i}: ${a.corredores[i].s} ${b.corredores[i].s}`); assert.ok(Math.abs(a.t - b.t) < 0.02);
});

test('a fuga continua na avenida reta depois de uma corrida', () => { criarCorrida(1, { pilotos: 16 }); usarPista(null); const j = criarJogo(5); for (let i = 0; i < 300; i++) passo(j, 1 / 60, { acel: true, dir: 0 }); assert.ok(j.s > 100 && Math.abs(j.x - 1.75) < 0.6); assert.equal(curvatura(1500), 0); assert.equal(beiraDaIlha(1500), 0); });
