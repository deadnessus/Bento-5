// Faz o modelo do carro e grava em modelos/carro.glb:   node ferramentas/fazer-carro.mjs
// O modelo é 100% nosso (nenhuma peça baixada). Cada peça e cada material tem nome, e é pelo nome que o jogo (src/modelo.js) sabe
// o que é lataria, vidro, lanterna e roda. Para usar outro carro, troque o arquivo modelos/carro.glb por um que tenha nomes parecidos.
import { writeFileSync } from 'node:fs';
import { register } from 'node:module';
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s,c,n){ return s==='three' ? { url: '${new URL('../vendor/three/three.module.min.js', import.meta.url)}', shortCircuit: true } : n(s,c); }`)}`);
const THREE = await import('three');
const { MODELOS, projecao, Malha, lataria, caixa, M4, pecasEsporte, faixaDeLuz, serie } = await import('../src/carros.js');

const md = MODELOS.esporte, comp = md.corpo.at(-1)[0] - md.corpo[0][0] + 0.16, topo = Math.max(...md.corpo.map((l) => l[7])) + 0.03, proj = projecao(comp, topo, md.y0);
// ---------- materiais (glTF): cor em luz linear, metal, aspereza, brilho próprio ----------
const MAT = {
  lataria: { cor: [1, 1, 1, 1], metal: 0.7, rug: 0.2, extras: { pintura: 'projetada' } }, vidros: { cor: [0.012, 0.016, 0.022, 0.55], metal: 0, rug: 0.04, vidro: true }, plastico_preto: { cor: [0.012, 0.012, 0.014, 1], metal: 0, rug: 0.5 }, carbono: { cor: [0.02, 0.02, 0.024, 1], metal: 0.25, rug: 0.3 },
  cromo: { cor: [0.75, 0.76, 0.78, 1], metal: 1, rug: 0.18 }, pintado: { cor: [1, 1, 1, 1], metal: 0.4, rug: 0.3, extras: { tinta: 1 } }, lanterna: { cor: [1, 0.02, 0.015, 1], metal: 0, rug: 0.25, luz: [1, 0.02, 0.015] }, farol: { cor: [0.92, 0.97, 1, 1], metal: 0, rug: 0.2, luz: [0.92, 0.97, 1] }, luz_de_re: { cor: [0.92, 0.96, 1, 1], metal: 0, rug: 0.3, luz: [0.3, 0.3, 0.3] },
  fogo_do_escapamento: { cor: [0.02, 0.018, 0.016, 1], metal: 0, rug: 0.9 }, painel_aceso: { cor: [0.10, 0.45, 0.75, 1], metal: 0, rug: 0.5, luz: [0.10, 0.45, 0.75] }, interior: { cor: [0.035, 0.034, 0.036, 1], metal: 0, rug: 0.85 }, banco: { cor: [0.24, 0.075, 0.035, 1], metal: 0, rug: 0.62 }, piloto: { cor: [0.05, 0.06, 0.09, 1], metal: 0, rug: 0.8 }, visor: { cor: [0.01, 0.012, 0.016, 1], metal: 0.5, rug: 0.08 },
  borracha: { cor: [0.014, 0.014, 0.015, 1], metal: 0, rug: 0.82 }, aro: { cor: [0.60, 0.61, 0.64, 1], metal: 0.95, rug: 0.24 }, aro_escuro: { cor: [0.05, 0.05, 0.055, 1], metal: 0.7, rug: 0.35 }, disco_de_freio: { cor: [0.35, 0.33, 0.32, 1], metal: 0.9, rug: 0.38 }, pinca_de_freio: { cor: [0.55, 0.02, 0.015, 1], metal: 0.1, rug: 0.35 },
};
// ---------- caderno de peças: { objeto: { material: Malha } } ----------
const obj = {}, em = (o, m) => ((obj[o] ||= {})[m] ||= new Malha()), por = (o, m, g, mat4) => em(o, m).por(g, [1, 1, 1], [0, 0, 0, 0], mat4);

// ---------- cortar a lataria: f(ponto) > 0 é o que sai ----------
const arred = (r, ...d) => { let k = Math.min(...d); const p = d.filter((x) => x < r).sort((a, b) => a - b); if (p.length > 1 && k > -r) k = Math.min(k, r - Math.hypot(r - p[0], r - p[1])); return k; }; // cantos arredondados
function cortar(geo, f) {
  const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, L = [[], []]; const v = (i) => ({ p: [P.getX(i), P.getY(i), P.getZ(i)], n: [N.getX(i), N.getY(i), N.getZ(i)], u: [U.getX(i), U.getY(i)] });
  const entre = (a, b) => { const m = (t) => ({ p: a.p.map((x, k) => x + (b.p[k] - x) * t), n: a.n.map((x, k) => x + (b.n[k] - x) * t), u: a.u.map((x, k) => x + (b.u[k] - x) * t) }); let lo = 0, hi = 1; const s = a.f > 0; for (let k = 0; k < 14; k++) { const t = (lo + hi) / 2; if ((f(m(t)) > 0) === s) lo = t; else hi = t; } return { ...m((lo + hi) / 2), f: 0 }; };
  const I = geo.index.array; for (let t = 0; t < I.length; t += 3) {
    const T = [v(I[t]), v(I[t + 1]), v(I[t + 2])]; T.forEach((q) => { q.f = f(q); }); const s = T.map((q) => q.f > 0), n = s.filter(Boolean).length; if (n === 0 || n === 3) { L[n ? 1 : 0].push(...T); continue; }
    const k = s.findIndex((q) => q === (n === 1)), a = T[k], b = T[(k + 1) % 3], c = T[(k + 2) % 3], ab = entre(a, b), ac = entre(a, c), so = n === 1 ? 1 : 0; L[so].push(a, ab, ac); L[1 - so].push(ab, b, c, ab, c, ac);
  }
  return L.map((V) => { // junta de novo os pontos repetidos
    const m = new Map(), o = { p: [], n: [], u: [], i: [] }; for (const q of V) { const h = [...q.p, ...q.n, ...q.u].map((x) => Math.round(x * 2e4)).join(); let k = m.get(h); if (k === undefined) { k = o.p.length / 3; m.set(h, k); o.p.push(...q.p); o.n.push(...q.n); o.u.push(...q.u); } o.i.push(k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setIndex(o.i); return g; });
}
const mover = (g, d, vira) => { const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { P.setXYZ(i, P.getX(i) + N.getX(i) * d, P.getY(i) + N.getY(i) * d, P.getZ(i) + N.getZ(i) * d); if (vira) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); } if (vira) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } } return g; };

// ---------- a casca do carro ----------
const partes = [], sup = lataria(md, { por: (g) => partes.push(g) }, proj), corpo = partes[0], cabine = partes.at(-1), { K } = sup;
const ye = (z) => K[3](z) - Math.min(0.055, (K[3](z) - K[2](z)) * 0.35 + 0.008), nosLados = (u) => u[1] < 0.474, noTopo = (u) => u[1] >= 0.474 && u[1] < 0.816, [ja, jb] = md.janela;
const vao = ({ p: [x, y, z], u }) => {
  if (nosLados(u)) { const d = arred(0.05, z - ja, jb - z, y - K[2](z) - 0.030, ye(z) - 0.030 - y); return Math.min(d, Math.max(...md.coluna.map((c) => 0.045 - Math.abs(z - c - (y - K[2](z)) * 0.06))) * -1); }
  if (noTopo(u)) return Math.max(...[md.vidroFrente, md.vidroTras].map(([a, b]) => arred(0.09, z - a - 0.03, b - 0.03 - z, K[1](z) - 0.055 - Math.abs(x)))); return -1; };
const [semVidro, vidro] = cortar(cabine, vao), [casco] = cortar(corpo, ({ p: [x, y, z], u }) => (noTopo(u) && y > 0.6 ? arred(0.1, 0.70 - Math.abs(x), z + 0.70, 1.0 - z) : -1));
por('lataria', 'lataria', casco); por('lataria', 'lataria', semVidro); partes.slice(1, -1).forEach((g) => por('caixas_de_roda', 'plastico_preto', g));
for (const e of [0, 1]) for (const l of [1, -1]) por('caixas_de_roda', 'plastico_preto', new THREE.CircleGeometry(md.arco + 0.03, 24), M4(l * 0.515, md.roda[e], md.eixos[e], 0, l * Math.PI / 2, 0)); // fundo da caixa de roda
por('interior', 'interior', mover(semVidro.clone(), -0.014, true)); por('vidros', 'vidros', mover(vidro, -0.007));
{ // moldura fina e preta em volta de cada vidro: um cordão que segue o corte
  const g = semVidro, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index.array, conta = new Map(), ch = (i) => [P.getX(i), P.getY(i), P.getZ(i)].map((x) => Math.round(x * 2e4)).join(); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3], A = ch(a), B = ch(b), h = A < B ? `${A}|${B}` : `${B}|${A}`; conta.set(h, conta.has(h) ? null : [a, b]); }
  const p = [], n = [], i = []; for (const q of conta.values()) { if (!q || q.some((k) => Math.abs(vao({ p: [P.getX(k), P.getY(k), P.getZ(k)], u: [U.getX(k), U.getY(k)] })) > 2e-3)) continue; const b = p.length / 3; for (const k of q) { const x = [P.getX(k), P.getY(k), P.getZ(k)], m = [N.getX(k), N.getY(k), N.getZ(k)]; for (const d of [0.003, -0.02]) { p.push(...x.map((c, e) => c + m[e] * d)); n.push(...m); } } i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setIndex(i); por('moldura_dos_vidros', 'plastico_preto', o);
}

// ---------- por dentro ----------
const bola = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b), tubo = (A, B, r, s = 8) => { const a = new THREE.Vector3(...A), b = new THREE.Vector3(...B), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), s); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a.add(b).multiplyScalar(0.5)); return g; };
por('interior', 'interior', caixa(1.44, 0.04, 1.95, 0.01), M4(0, 0.28, 0.18)); for (const l of [1, -1]) { por('interior', 'interior', caixa(0.06, 0.60, 1.9, 0.02), M4(l * 0.76, 0.56, 0.16)); por('interior', 'banco', caixa(0.035, 0.10, 0.62, 0.015), M4(l * 0.725, 0.70, 0.05)); }
por('interior', 'interior', caixa(1.46, 0.20, 0.40, 0.05), M4(0, 0.77, -0.52)); por('interior', 'interior', caixa(1.40, 0.45, 0.06, 0.02), M4(0, 0.50, -0.70)); por('interior', 'interior', caixa(0.42, 0.10, 0.20, 0.04), M4(-0.37, 0.89, -0.44)); por('interior', 'interior', caixa(1.40, 0.62, 0.06, 0.02), M4(0, 0.56, 0.86, 0.2)); por('interior', 'interior', caixa(1.32, 0.05, 0.86, 0.02), M4(0, 0.86, 1.26, 0.08)); por('interior', 'interior', caixa(0.20, 0.20, 0.95, 0.04), M4(0, 0.42, 0.06));
por('interior', 'painel_aceso', caixa(0.27, 0.045, 0.008, 0.003), M4(-0.37, 0.895, -0.338, -0.25)); por('interior', 'painel_aceso', caixa(0.24, 0.11, 0.008, 0.003), M4(0.03, 0.83, -0.312, -0.2));
for (const x of [-0.37, 0.37]) { por('interior', 'banco', caixa(0.46, 0.13, 0.50, 0.05), M4(x, 0.40, 0.14, 0.1)); por('interior', 'banco', caixa(0.42, 0.62, 0.12, 0.05), M4(x, 0.74, 0.50, 0.24)); por('interior', 'banco', caixa(0.24, 0.17, 0.09, 0.04), M4(x, 1.07, 0.575, 0.2)); for (const l of [1, -1]) por('interior', 'interior', caixa(0.07, 0.52, 0.18, 0.03), M4(x + l * 0.215, 0.70, 0.44, 0.24)); }
{ const v = new THREE.TorusGeometry(0.165, 0.017, 8, 28); por('interior', 'plastico_preto', v, M4(-0.37, 0.80, -0.16, -0.42)); por('interior', 'plastico_preto', caixa(0.30, 0.035, 0.02, 0.008), M4(-0.37, 0.80, -0.16, -0.42)); por('interior', 'plastico_preto', tubo([-0.37, 0.80, -0.16], [-0.37, 0.76, -0.42], 0.025)); }
// o piloto, de capacete da cor do carro
por('interior', 'pintado', bola(0.128, 20, 14), M4(-0.37, 1.035, 0.33, 0, 0, 0, 0.94, 1.04, 1.08)); { const g = new THREE.SphereGeometry(0.131, 16, 6, Math.PI * 1.10, Math.PI * 0.8, Math.PI * 0.36, Math.PI * 0.22); por('interior', 'visor', g, M4(-0.37, 1.035, 0.327, 0, 0, 0, 0.95, 1.04, 1.08)); }
por('interior', 'piloto', caixa(0.40, 0.44, 0.22, 0.09), M4(-0.37, 0.70, 0.37, 0.2)); for (const l of [1, -1]) { por('interior', 'piloto', tubo([-0.37 + l * 0.19, 0.86, 0.36], [-0.37 + l * 0.25, 0.68, 0.10], 0.052)); por('interior', 'piloto', tubo([-0.37 + l * 0.25, 0.68, 0.10], [-0.37 + l * 0.145, 0.83, -0.12], 0.042)); por('interior', 'plastico_preto', bola(0.045, 8, 6), M4(-0.37 + l * 0.15, 0.835, -0.14)); }

// ---------- por fora: as peças que o jogo já tinha, separadas por material, e outras novas ----------
const perto = (a, b) => a.every((x, i) => Math.abs(x - b[i]) < 1e-3), DE = { 1: 'lanterna', 2: 'farol', 7: 'fogo_do_escapamento', 8: 'luz_de_re' };
const pecas = { por: (g, cor, m, mat4) => por(DE[m[3]] ? { lanterna: 'lanternas', farol: 'farois', fogo_do_escapamento: 'escapamento', luz_de_re: 'luzes_de_re' }[DE[m[3]]] : 'acabamento', DE[m[3]] || (m[1] > 0.9 ? 'cromo' : m[0] > 0.5 ? 'pintado' : perto(cor, [0.02, 0.02, 0.024]) ? 'carbono' : 'plastico_preto'), g, mat4) }; pecasEsporte(pecas, md, sup, true);
for (const l of [1, -1]) {
  // retrovisor de verdade: concha pintada, espelho e haste
  por('retrovisores', 'pintado', bola(0.1, 16, 10), M4(l * 0.985, 0.955, -0.50, 0, l * 0.14, l * 0.06, 1.08, 0.62, 0.66)); por('retrovisores', 'cromo', new THREE.CircleGeometry(0.074, 18), M4(l * 0.978, 0.955, -0.437, 0, l * 0.14, 0, 1.1, 0.62, 1)); por('retrovisores', 'plastico_preto', tubo([l * 0.80, 0.86, -0.53], [l * 0.95, 0.925, -0.50], 0.017));
  // faróis: canhões redondos com aro, dentro do nicho preto
  for (const [x, y, r] of [[0.545, 0.527, 0.028], [0.645, 0.535, 0.030], [0.745, 0.545, 0.028]]) { const z = sup.pontaEm(x, y, true); por('farois', 'farol', bola(r, 12, 8), M4(l * x, y, z + 0.004, 0, 0, 0, 1, 1, 0.5)); por('acabamento', 'cromo', new THREE.TorusGeometry(r + 0.006, 0.006, 6, 18), M4(l * x, y, z - 0.004, 0, l * 0.3, 0)); }
  // limpadores, maçanetas e o defletor da frente
  por('acabamento', 'plastico_preto', tubo([l * 0.10, 0.842, -0.875], [l * 0.10 + 0.40, 0.915, -0.735], 0.008, 5)); por('acabamento', 'carbono', caixa(0.012, 0.09, 0.20, 0.004), M4(l * 0.72, 0.205, -2.12, 0, l * 0.3, 0)); por('acabamento', 'carbono', caixa(0.05, 0.012, 1.7, 0.004), M4(l * 0.965, 0.138, -0.02)); por('acabamento', 'carbono', caixa(0.018, 0.06, 0.34, 0.006), M4(l * 1.0, 0.70, 0.98, 0, -l * 0.10, 0));
}
por('acabamento', 'plastico_preto', new THREE.ConeGeometry(0.035, 0.09, 4), M4(0, 1.255, 0.62, 0.5, 0, 0, 0.5, 1, 1.6)); // antena barbatana
faixaDeLuz({ por: (g) => por('lanternas', 'lanterna', g) }, sup, serie(-0.80, 0.80, 36), (x) => 0.762 - 0.02 * (x / 0.86) ** 2, 0.010, 0.013, false, [1, 1, 1], 1); // segunda linha de LED, mais fina

// ---------- roda: pneu com ombro redondo, aro côncavo de 10 raios, porca e disco furado ----------
function roda(o) {
  const V = (L) => L.map(([r, x]) => new THREE.Vector2(r, x)), torno = (L, s = 40) => { const g = new THREE.LatheGeometry(V(L), s); g.rotateZ(-Math.PI / 2); return g; };
  por(o, 'borracha', torno([[0.70, -0.5], [0.80, -0.515], [0.90, -0.50], [0.965, -0.455], [0.992, -0.38], [1, -0.2], [1, 0.2], [0.992, 0.38], [0.965, 0.455], [0.90, 0.50], [0.80, 0.515], [0.72, 0.50]]));
  por(o, 'aro', torno([[0.735, 0.505], [0.715, 0.515], [0.695, 0.50], [0.67, 0.43], [0.655, 0.36]])); por(o, 'aro_escuro', torno([[0.655, 0.36], [0.62, 0.05], [0.62, -0.42]]));
  for (let k = 0; k < 10; k++) { const s = new THREE.Shape(); s.moveTo(0.09, -0.030); s.lineTo(0.40, -0.026); s.lineTo(0.69, -0.050); s.lineTo(0.69, 0.050); s.lineTo(0.40, 0.026); s.lineTo(0.09, 0.030); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.10, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.012, bevelSegments: 1 }); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + 0.20 + 0.20 * Math.max(0, (P.getX(i) - 0.1) / 0.59) ** 1.6); g.computeVertexNormals(); g.rotateZ((k / 10) * Math.PI * 2 + (k % 2 ? -0.09 : 0.09)); g.rotateY(Math.PI / 2); por(o, 'aro', g); }
  const c = new THREE.CylinderGeometry(0.11, 0.135, 0.14, 6); c.rotateZ(-Math.PI / 2); por(o, 'pintado', c, M4(0.32)); const d = new THREE.CylinderGeometry(0.57, 0.57, 0.07, 32); d.rotateZ(-Math.PI / 2); por(o, 'disco_de_freio', d, M4(0.04)); const e = new THREE.CylinderGeometry(0.27, 0.27, 0.16, 20); e.rotateZ(-Math.PI / 2); por(o, 'aro_escuro', e, M4(0.06));
}
roda('roda'); { por('pinca', 'pinca_de_freio', new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(), a = 0.5; s.absarc(0, 0, 0.61, -a, a); s.absarc(0, 0, 0.42, a, -a, true); return s; })(), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -0.04).rotateY(Math.PI / 2)); }

// ---------- o carro de longe (poucos triângulos): também aparece no reflexo da rua e no retrovisor ----------
const mdl = { ...md, passo: 0.12 }; { const l = []; const s2 = lataria(mdl, { por: (g) => l.push(g) }, proj); l.forEach((g, i) => por('carro_longe', i === 0 || i === l.length - 1 ? 'lataria' : 'plastico_preto', g));
  const lz = (m, xs, y, alt, frente) => faixaDeLuz({ por: (g) => por('carro_longe', m, g) }, s2, xs, y, alt, 0.016, frente, [1, 1, 1], 1); lz('lanterna', serie(-0.86, 0.86, 12), (x) => 0.80 - 0.03 * (x / 0.86) ** 2, 0.036, false); for (const s of [1, -1]) { lz('lanterna', serie(s * 0.60, s * 0.86, 3), () => 0.715, 0.018, false); lz('farol', serie(s * 0.46, s * 0.86, 5), (x) => 0.565 + 0.03 * ((Math.abs(x) - 0.46) / 0.4), 0.03, true); por('carro_longe', 'pintado', caixa(0.2, 0.11, 0.1, 0.03), M4(s * 0.97, 0.95, -0.5)); por('carro_longe', 'plastico_preto', caixa(0.03, 0.22, 0.2, 0.008), M4(s * 0.6, 1.05, 2.04, -0.2)); por('carro_longe', 'cromo', new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), M4(s * 0.16, 0.40, 2.30, Math.PI / 2, 0, 0, 2, 1, 1)); }
  por('carro_longe', 'carbono', caixa(1.74, 0.03, 0.26, 0.01), M4(0, 1.165, 2.1)); por('carro_longe', 'plastico_preto', caixa(1.44, 0.05, 0.36, 0.01), M4(0, 0.255, 2.06, -0.30)); }

// ---------- gravar em glTF binário ----------
const J = { asset: { version: '2.0', generator: 'Reta Final: ferramentas/fazer-carro.mjs' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'carro', children: [], extras: { frente: '-z', unidade: 'metro' } }], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] }, nomes = Object.keys(MAT), pedacos = []; let tam = 0;
for (const n of nomes) { const m = MAT[n]; J.materials.push({ name: n, pbrMetallicRoughness: { baseColorFactor: m.cor, metallicFactor: m.metal, roughnessFactor: m.rug }, ...(m.luz ? { emissiveFactor: m.luz } : {}), ...(m.vidro ? { alphaMode: 'BLEND' } : {}), ...(m.extras ? { extras: m.extras } : {}) }); }
const guardar = (arr, alvo, passo) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), falta = (4 - (b.length % 4)) % 4; J.bufferViews.push({ buffer: 0, byteOffset: tam, byteLength: b.length, target: alvo, ...(passo ? { byteStride: passo } : {}) }); pedacos.push(b, Buffer.alloc(falta)); tam += b.length + falta; return J.bufferViews.length - 1; };
const acessor = (o) => { J.accessors.push(o); return J.accessors.length - 1; };
function malha(nome, mats) {
  const primitives = Object.entries(mats).map(([mat, m]) => { const n = m.p.length / 3, mi = [Infinity, Infinity, Infinity], ma = [-Infinity, -Infinity, -Infinity]; m.p.forEach((x, i) => { mi[i % 3] = Math.min(mi[i % 3], Math.fround(x)); ma[i % 3] = Math.max(ma[i % 3], Math.fround(x)); });
    const N = new Int16Array(n * 4); for (let i = 0; i < n; i++) { const L = Math.hypot(m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) N[i * 4 + k] = Math.round((m.n[i * 3 + k] / L) * 32767); }
    const at = { POSITION: acessor({ bufferView: guardar(new Float32Array(m.p), 34962), componentType: 5126, count: n, type: 'VEC3', min: mi, max: ma }), NORMAL: acessor({ bufferView: guardar(N, 34962, 8), componentType: 5122, normalized: true, count: n, type: 'VEC3' }) }; if (MAT[mat].extras?.pintura) at.TEXCOORD_0 = acessor({ bufferView: guardar(Uint16Array.from(m.uv, (x) => Math.round(Math.min(1, Math.max(0, x)) * 65535)), 34962), componentType: 5123, normalized: true, count: n, type: 'VEC2' });
    return { attributes: at, indices: acessor({ bufferView: guardar(n > 65535 ? new Uint32Array(m.i) : new Uint16Array(m.i), 34963), componentType: n > 65535 ? 5125 : 5123, count: m.i.length, type: 'SCALAR' }), material: nomes.indexOf(mat) }; });
  J.meshes.push({ name: nome, primitives }); return J.meshes.length - 1;
}
const no = (o) => { J.nodes.push(o); J.nodes[0].children.push(J.nodes.length - 1); };
for (const [n, m] of Object.entries(obj)) if (n !== 'roda' && n !== 'pinca') no({ name: n, mesh: malha(n, m), ...(n === 'carro_longe' ? { extras: { longe: true } } : {}) });
const mr = malha('roda', obj.roda), mp = malha('pinca', obj.pinca); md.eixos.forEach((z, e) => { for (const [lado, s] of [['dir', 1], ['esq', -1]]) { const n = `${e ? 'tras' : 'frente'}_${lado}`, t = { translation: [s * md.bitola[e], md.roda[e], z], scale: [md.larguraRoda[e], md.roda[e], md.roda[e]], ...(s < 0 ? { rotation: [0, 1, 0, 0] } : {}) }; no({ name: `roda_${n}`, mesh: mr, ...t }); no({ name: `pinca_${n}`, mesh: mp, ...t }); } });
J.buffers.push({ byteLength: tam }); let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]); const bin = Buffer.concat(pedacos), cab = Buffer.alloc(12), c1 = Buffer.alloc(8), c2 = Buffer.alloc(8); cab.write('glTF', 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(28 + js.length + bin.length, 8); c1.writeUInt32LE(js.length, 0); c1.write('JSON', 4); c2.writeUInt32LE(bin.length, 0); c2.writeUInt32LE(0x004e4942, 4);
writeFileSync(new URL('../modelos/carro.glb', import.meta.url), Buffer.concat([cab, c1, js, c2, bin]));
const conta = (o) => Object.values(o).reduce((a, m) => a + m.i.length / 3, 0); for (const n in obj) console.log(n.padEnd(20), conta(obj[n]), 'triângulos'); console.log('modelos/carro.glb', ((28 + js.length + bin.length) / 1024).toFixed(0), 'KB');
