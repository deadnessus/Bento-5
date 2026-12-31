// Faz os modelos dos carros e grava em modelos/:   node ferramentas/fazer-carro.mjs   (ou só um: ... esporte)
//   carro.glb (o seu e os da corrida), policia.glb, seda.glb e suv.glb
// Os modelos são 100% nossos (nenhuma peça baixada). Cada peça e cada material tem nome, e é pelo nome que o jogo (src/modelo.js) sabe
// o que é lataria, vidro, lanterna e roda. Para usar outro carro, troque o arquivo por um que tenha nomes parecidos.
import { writeFileSync } from 'node:fs';
import { register } from 'node:module';
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s,c,n){ return s==='three' ? { url: '${new URL('../vendor/three/three.module.min.js', import.meta.url)}', shortCircuit: true } : n(s,c); }`)}`);
const THREE = await import('three');
const { MODELOS, RECORTES, dentroDe, arred, projecaoDe, Malha, lataria, caixa, M4, pecasEsporte, pecasPolicia, pecasComum, fitaDeLuz, esticar } = await import('../src/carros.js');

// ---------- materiais (glTF): cor em luz linear, metal, aspereza, brilho próprio ----------
const liso = (cor, metal, rug, mais = {}) => ({ cor: [...cor, 1], metal, rug, ...mais }), acesa = (cor, rug = 0.3) => liso(cor, 0, rug, { luz: cor });
const MAT = {
  lataria: liso([1, 1, 1], 0.7, 0.2, { extras: { pintura: 'projetada' } }), pintado: liso([1, 1, 1], 0.7, 0.2, { extras: { tinta: 1 } }),
  vidros: { cor: [0.012, 0.016, 0.022, 0.55], metal: 0, rug: 0.04, vidro: true }, lente_transparente: { cor: [0.05, 0.05, 0.055, 0.12], metal: 0, rug: 0.03, vidro: true, extras: { tinta: -0.3 } },
  plastico_preto: liso([0.014, 0.014, 0.016], 0, 0.5), preto_brilhante: liso([0.010, 0.010, 0.012], 0, 0.12), nicho: liso([0.016, 0.016, 0.019], 0.2, 0.35), nicho_vermelho: liso([0.085, 0.006, 0.006], 0, 0.30), cromo: liso([0.52, 0.53, 0.55], 1, 0.22), cano: liso([0.42, 0.40, 0.38], 1, 0.28),
  lanterna: acesa([1, 0.035, 0.020], 0.25), refletor: liso([0.42, 0.44, 0.48], 0.6, 0.25), farol: acesa([0.92, 0.97, 1], 0.2), luz_de_re: acesa([0.26, 0.27, 0.29]), refletor_vermelho: liso([0.20, 0.008, 0.006], 0, 0.22), espelho: liso([0.22, 0.23, 0.25], 1, 0.08), giroflex_vermelho: acesa([1, 0.02, 0.03], 0.15), giroflex_azul: acesa([0.03, 0.13, 1], 0.15),
  fogo_do_escapamento: liso([0.02, 0.018, 0.016], 0, 0.9), painel_aceso: acesa([0.05, 0.10, 0.13], 0.5), interior: liso([0.030, 0.029, 0.031], 0, 0.85), banco: liso([0.050, 0.046, 0.046], 0, 0.62), piloto: liso([0.05, 0.06, 0.09], 0, 0.8), pele: liso([0.45, 0.24, 0.15], 0, 0.6), cabelo: liso([0.02, 0.014, 0.010], 0, 0.7), visor: liso([0.01, 0.012, 0.016], 0.5, 0.08),
  borracha: liso([0.014, 0.014, 0.015], 0, 0.82), aro: liso([0.17, 0.17, 0.18], 0.85, 0.34), aro_polido: liso([0.36, 0.36, 0.38], 0.9, 0.28), aro_escuro: liso([0.035, 0.035, 0.040], 0.7, 0.38), disco_de_freio: liso([0.35, 0.33, 0.32], 0.9, 0.38), pinca_de_freio: liso([0.55, 0.02, 0.015], 0.1, 0.35), pinca_cinza: liso([0.16, 0.16, 0.17], 0.5, 0.45),
};
const BRILHA = { 1: 'lanterna', 2: 'farol', 3: 'giroflex_vermelho', 4: 'giroflex_azul', 7: 'fogo_do_escapamento', 8: 'luz_de_re' };
const NOME = { lanterna: 'lanternas', farol: 'farois', giroflex_vermelho: 'giroflex', giroflex_azul: 'giroflex', fogo_do_escapamento: 'escapamento', luz_de_re: 'luzes_de_re' };

// ---------- cortar a lataria: f(ponto) > 0 é o que sai ----------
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


/** As arestas da beirada de um pedaço cortado (as que só têm um triângulo) que passam em cima do corte. */
function beirada(g, f) {
  const P = g.attributes.position, U = g.attributes.uv, I = g.index.array, conta = new Map(), ch = (i) => [P.getX(i), P.getY(i), P.getZ(i)].map((x) => Math.round(x * 2e4)).join();
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3], A = ch(a), B = ch(b), h = A < B ? `${A}|${B}` : `${B}|${A}`; conta.set(h, conta.has(h) ? null : [a, b]); }
  return [...conta.values()].filter((q) => q && q.every((k) => Math.abs(f({ p: [P.getX(k), P.getY(k), P.getZ(k)], u: [U.getX(k), U.getY(k)] })) < 2e-3));
}
/** Onde a reta paralela ao eixo z, no ponto (x, y), encontra a lataria: devolve o ponto mais para fora e a normal. */
function achador(geo) {
  const P = geo.attributes.position, N = geo.attributes.normal, I = geo.index.array, T = []; for (let i = 0; i < I.length; i += 3) { const k = [I[i], I[i + 1], I[i + 2]], X = k.map((q) => P.getX(q)), Y = k.map((q) => P.getY(q)); T.push([Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y), k]); }
  const um = (x, y, s) => { let m = null; for (const [a, b, c, d, [i, j, k]] of T) { if (x < a || x > b || y < c || y > d) continue; const x1 = P.getX(i), y1 = P.getY(i), x2 = P.getX(j), y2 = P.getY(j), x3 = P.getX(k), y3 = P.getY(k), D = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3); if (Math.abs(D) < 1e-12) continue; const u = ((y2 - y3) * (x - x3) + (x3 - x2) * (y - y3)) / D, v = ((y3 - y1) * (x - x3) + (x1 - x3) * (y - y3)) / D, w = 1 - u - v; if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue; const z = u * P.getZ(i) + v * P.getZ(j) + w * P.getZ(k); if (!m || z * s > m.p[2] * s) m = { p: [x, y, z], n: [0, 1, 2].map((c) => u * N.array[i * 3 + c] + v * N.array[j * 3 + c] + w * N.array[k * 3 + c]) }; } return m; };
  return (x, y, frente) => { let q = x; for (let i = 0; i < 80; i++, q *= 0.994) { const r = um(q, y, frente ? -1 : 1); if (r) return r; } return null; };
}

const bola = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b), tubo = (A, B, r, s = 8) => { const a = new THREE.Vector3(...A), b = new THREE.Vector3(...B), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), s); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a.add(b).multiplyScalar(0.5)); return g; };
/** Corpo arredondado feito de fatias ao longo de x: [x, y, z, meia altura, meio comprimento]. */
function fatias(L, n = 20, e = 0.62) {
  const p = [], i = []; L.forEach(([x, y, z, h, d], k) => { for (let a = 0; a < n; a++) { const t = (a / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); p.push(x, y + Math.sign(s) * Math.abs(s) ** e * h, z + Math.sign(c) * Math.abs(c) ** e * d); if (k < L.length - 1) { const q = k * n + a, r = k * n + (a + 1) % n; i.push(q, q + n, r, r, q + n, r + n); } } });
  const vira = L.at(-1)[0] > L[0][0]; if (!vira) for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); return g;
}

const CARROS = {
  esporte: { arquivo: 'carro', pecas: pecasEsporte, dy: 0.075, dz: 0.02, piloto: 'capacete' },
  policia: { arquivo: 'policia', pecas: pecasPolicia, dy: 0.175, dz: -0.05, piloto: 'policial', atras: true },
  seda: { arquivo: 'seda', pecas: (m, md, s) => pecasComum(m, md, s, 'seda'), dy: 0.175, dz: -0.05, piloto: 'gente', atras: true },
  suv: { arquivo: 'suv', pecas: (m, md, s) => pecasComum(m, md, s, 'suv'), dy: 0.335, dz: -0.02, piloto: 'gente', atras: true },
};

function fazer(nome) {
  const C = CARROS[nome], md = MODELOS[nome], proj = projecaoDe(nome), heroi = nome === 'esporte';
  const obj = {}, por = (o, m, g, mat4) => ((obj[o] ||= {})[m] ||= new Malha()).por(g, [1, 1, 1], [0, 0, 0, 0], mat4); // caderno de peças: { objeto: { material: Malha } }

  // ---------- a casca do carro ----------
  const partes = [], sup = lataria(md, { por: (g) => partes.push(g) }, proj), cabine = partes.at(-1), { K } = sup; let casco = partes[0];
  const nosLados = (u) => u[1] < 0.474, noTopo = (u) => u[1] >= 0.474 && u[1] < 0.816, [ja, jb] = md.janela, ye = (z) => K[3](z) - Math.min(0.055, (K[3](z) - K[2](z)) * 0.35 + 0.008);
  const vao = ({ p: [x, y, z], u }) => { // janelas
    if (nosLados(u)) return Math.min(arred(0.05, z - ja, jb - z, y - K[2](z) - 0.030, ye(z) - 0.030 - y), Math.max(...md.coluna.map((c) => 0.032 - Math.abs(z - c - (y - K[2](z)) * 0.10))) * -1);
    if (noTopo(u)) return Math.max(...[md.vidroFrente, md.vidroTras].map(([a, b], q) => arred(q ? 0.17 : 0.09, z - a - 0.03, b - 0.03 - z, K[1](z) - 0.055 - Math.abs(x)))); return nome === 'suv' && z > 1 ? arred(0.06, 0.64 - Math.abs(x) - (y - 1.17) * 0.35, y - 1.17, 1.53 - y) : -1; };
  const [semVidro, vidro] = cortar(cabine, vao), z0 = md.cabine[0][0], z1 = md.cabine.at(-1)[0]; sup.ponto = achador(casco); // o ponto exato da lataria, para encostar as luzes
  casco = cortar(casco, ({ p: [x, y, z], u }) => (noTopo(u) && y > 0.6 ? arred(0.1, 0.68 - Math.abs(x), z - z0 - 0.24, z1 - 0.70 - z) : -1))[0]; // o buraco embaixo da cabine
  // aberturas: a chapa sai, o fundo fica lá dentro e as paredes ligam os dois
  const FUNDO = { grade: 'lataria', placa: 'lataria', friso: 'preto_brilhante', difusor: 'plastico_preto', farol: 'nicho', lanterna: 'nicho_vermelho' };
  for (const r of RECORTES[nome]) {
    const d = dentroDe(r.pts, r.raio), s = r.face === 'frente' ? -1 : 1, f = ({ p: [x, y, z], n }) => { const ax = r.dois ? Math.abs(x) : x; if (r.face === 'lados') return Math.min(d(z, y), Math.abs(x) - 0.6); if (r.face === 'topo') return Math.min(d(z, ax), y - 0.6); return Math.min(d(ax, y), r.corte ? r.corte(y, z) : z * s - 1.62); };
    const [fica, sai] = cortar(casco, f); if (!sai.index.count) { console.warn('abertura vazia', nome, r); continue; } casco = fica;
    const P = sai.attributes.position, N = sai.attributes.normal, U = sai.attributes.uv, dentro = sai.clone(), D = dentro.attributes.position, porNormal = r.tipo === 'farol' || r.tipo === 'lanterna';
    for (let i = 0; i < P.count; i++) { const v = porNormal ? [N.getX(i), N.getY(i), N.getZ(i)] : r.face === 'lados' ? [Math.sign(P.getX(i)), 0, 0] : r.face === 'topo' ? [0, 1, 0] : [0, 0, s]; D.setXYZ(i, P.getX(i) - v[0] * r.fundo, P.getY(i) - v[1] * r.fundo, P.getZ(i) - v[2] * r.fundo); }
    const material = FUNDO[r.tipo]; por(material === 'lataria' ? 'lataria' : 'aberturas', material, dentro);
    const p = [], n = [], u = [], ind = [], A = new THREE.Vector3(), B = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3(), meio = [1, -1].map((l) => { let c = [0, 0, 0, 0]; for (let i = 0; i < P.count; i++) if (!r.dois && r.face !== 'lados' || Math.sign(P.getX(i)) === l) c = [c[0] + P.getX(i), c[1] + P.getY(i), c[2] + P.getZ(i), c[3] + 1]; return new THREE.Vector3(...c.slice(0, 3)).divideScalar(c[3] || 1); });
    if (r.tipo !== 'placa') for (const [a, b] of beirada(sai, f)) { A.fromBufferAttribute(P, a); B.fromBufferAttribute(P, b); E.fromBufferAttribute(D, a); H.crossVectors(B.clone().sub(A), E.clone().sub(A)).normalize(); const c = meio[A.x > 0 ? 0 : 1].clone().sub(A), k = H.dot(c) > 0; if (!k) H.negate(); const q = p.length / 3; for (const [G, i] of [[P, a], [P, b], [D, a], [D, b]]) { p.push(G.getX(i), G.getY(i), G.getZ(i)); n.push(H.x, H.y, H.z); u.push(U.getX(i), U.getY(i)); } ind.push(...(k ? [q, q + 1, q + 2, q + 1, q + 3, q + 2] : [q, q + 2, q + 1, q + 1, q + 2, q + 3])); }
    const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); w.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); w.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); w.setIndex(ind); if (ind.length) por('aberturas', r.tipo === 'lanterna' || r.tipo === 'farol' ? 'preto_brilhante' : 'plastico_preto', w);
    if (porNormal) por('lentes', 'lente_transparente', mover(sai, -0.002)); // a lente de vidro fica rente à lataria
  }
  if (heroi) { // o para-choque de trás e o lábio da frente são pretos embaixo: a borda sobe perto dos escapamentos e desce na lateral
    const sv = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const tras = (x) => 0.392 + 0.100 * sv(0.36, 0.47, x) - 0.310 * sv(0.655, 0.90, x), [clara, escura] = cortar(casco, ({ p: [x, y, z] }) => Math.max(Math.min(tras(Math.abs(x)) - y, (z - 1.72) * 0.5), Math.min(0.196 + 0.03 * sv(0.3, 0.8, Math.abs(x)) - y, (-1.80 - z) * 0.5)));
    casco = clara; por('acabamento', 'plastico_preto', escura);
  }
  por('lataria', 'lataria', casco); por('lataria', 'lataria', semVidro); partes.slice(1, -1).forEach((g) => por('caixas_de_roda', 'plastico_preto', g));
  for (const e of [0, 1]) for (const l of [1, -1]) por('caixas_de_roda', 'plastico_preto', new THREE.CircleGeometry(md.arco + 0.03, 24), M4(l * 0.505, md.roda[e], md.eixos[e], 0, l * Math.PI / 2, 0)); // fundo da caixa de roda
  por('interior', 'interior', mover(semVidro.clone(), -0.014, true)); por('vidros', 'vidros', mover(vidro, -0.006));
  { // moldura fina e preta em volta de cada vidro: um cordão que segue o corte
    const P = semVidro.attributes.position, N = semVidro.attributes.normal, p = [], n = [], i = []; for (const q of beirada(semVidro, vao)) { const b = p.length / 3; for (const k of q) { const x = [P.getX(k), P.getY(k), P.getZ(k)], m = [N.getX(k), N.getY(k), N.getZ(k)]; for (const d of [0.003, -0.02]) { p.push(...x.map((c, e) => c + m[e] * d)); n.push(...m); } } i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setIndex(i); por('moldura_dos_vidros', 'plastico_preto', o);
  }

  // ---------- por dentro (as medidas são as do cupê; nos outros, tudo sobe junto) ----------
  const { dy, dz } = C, por0 = (m, g, mat4 = M4()) => por('interior', m, g, M4(0, dy, dz).multiply(mat4)), v0 = -0.37, comp = z1 - z0;
  por('interior', 'interior', caixa(1.40, 0.04, comp * 0.86, 0.01), M4(0, 0.27, (z0 + z1) / 2 + 0.05)); for (const l of [1, -1]) { por('interior', 'interior', caixa(0.05, 0.50 + dy, comp * 0.66, 0.02), M4(l * 0.735, 0.27 + (0.50 + dy) / 2, (z0 + z1) / 2 - 0.12)); por0('banco', caixa(0.03, 0.09, 0.56, 0.012), M4(l * 0.700, 0.68, 0.05)); }
  por0('interior', caixa(1.42, 0.17, 0.40, 0.05), M4(0, 0.745, -0.52)); por0('interior', caixa(1.38, 0.45, 0.06, 0.02), M4(0, 0.48, -0.70)); por0('interior', caixa(0.40, 0.09, 0.20, 0.04), M4(v0, 0.845, -0.44)); por0('interior', caixa(0.20, 0.20, 0.95, 0.04), M4(0, 0.40, 0.06));
  por('interior', 'interior', caixa(1.34, 0.50 + dy, 0.06, 0.02), M4(0, 0.27 + (0.50 + dy) / 2, z1 - 0.72, 0.2)); por('interior', 'interior', caixa(1.26, 0.04, 0.72, 0.02), M4(0, K[2](z1 - 0.5) - 0.10, z1 - 0.46, 0.04)); // divisória e prateleira de trás
  por0('painel_aceso', caixa(0.25, 0.04, 0.008, 0.003), M4(v0, 0.852, -0.338, -0.25)); por0('painel_aceso', caixa(0.22, 0.10, 0.008, 0.003), M4(0.03, 0.80, -0.312, -0.2));
  const banco = (x, z) => { por0('banco', caixa(0.46, 0.13, 0.50, 0.05), M4(x, 0.38, z - 0.36, 0.1)); por0('banco', caixa(0.42, 0.60, 0.12, 0.05), M4(x, 0.71, z, 0.24)); por0('banco', caixa(0.23, 0.16, 0.09, 0.04), M4(x, 1.025, z + 0.075, 0.2)); if (heroi) for (const l of [1, -1]) por0('interior', caixa(0.07, 0.50, 0.18, 0.03), M4(x + l * 0.215, 0.67, z - 0.06, 0.24)); };
  banco(v0, 0.50); banco(-v0, 0.50); if (C.atras) { por0('banco', caixa(1.22, 0.14, 0.48, 0.05), M4(0, 0.38, 1.02, 0.08)); por0('banco', caixa(1.22, 0.56, 0.12, 0.05), M4(0, 0.68, 1.28, 0.24)); }
  por0('plastico_preto', new THREE.TorusGeometry(0.165, 0.017, 8, heroi ? 28 : 18), M4(v0, 0.775, -0.16, -0.42)); por0('plastico_preto', caixa(0.30, 0.035, 0.02, 0.008), M4(v0, 0.775, -0.16, -0.42)); por0('plastico_preto', tubo([v0, 0.775, -0.16], [v0, 0.735, -0.42], 0.025));
  if (C.piloto === 'capacete') { por0('pintado', bola(0.122, 20, 14), M4(v0, 0.985, 0.33, 0, 0, 0, 0.94, 1.02, 1.08)); por0('visor', new THREE.SphereGeometry(0.125, 16, 6, Math.PI * 1.10, Math.PI * 0.8, Math.PI * 0.36, Math.PI * 0.22), M4(v0, 0.985, 0.327, 0, 0, 0, 0.95, 1.02, 1.08)); }
  else { por0('pele', bola(0.098, 14, 10), M4(v0, 0.985, 0.31, 0, 0, 0, 0.88, 1.12, 1)); por0('cabelo', new THREE.SphereGeometry(0.106, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.46), M4(v0, 1.0, 0.322, 0.25, 0, 0, 0.92, 1.05, 1.02)); if (C.piloto === 'policial') { por0('piloto', new THREE.CylinderGeometry(0.115, 0.102, 0.06, 16), M4(v0, 1.075, 0.32)); por0('preto_brilhante', caixa(0.17, 0.012, 0.09, 0.005), M4(v0, 1.045, 0.215, 0.2)); } }
  por0('piloto', caixa(0.40, 0.42, 0.22, 0.09), M4(v0, 0.665, 0.37, 0.2)); for (const l of [1, -1]) { por0('piloto', tubo([v0 + l * 0.19, 0.82, 0.36], [v0 + l * 0.25, 0.65, 0.10], 0.052)); por0('piloto', tubo([v0 + l * 0.25, 0.65, 0.10], [v0 + l * 0.145, 0.80, -0.12], 0.042)); por0(heroi ? 'plastico_preto' : 'pele', bola(0.043, 8, 6), M4(v0 + l * 0.15, 0.81, -0.14)); }

  // ---------- por fora ----------
  const pecas = { por: (g, cor, m, mat4) => { const q = BRILHA[m[3]] || (cor[0] > 0.1 && cor[1] < 0.02 ? 'refletor_vermelho' : m[0] > 0.5 ? 'pintado' : m[1] > 0.9 ? 'cromo' : m[1] > 0.5 ? (cor[0] > 0.2 ? 'refletor' : 'cano') : m[2] < 0.2 ? 'preto_brilhante' : 'plastico_preto'); por(NOME[q] || 'acabamento', q, g, mat4); } };
  C.pecas(pecas, md, sup);
  const ze = md.janela[0] + 0.07, wx = K[0](ze), ym = K[2](ze); for (const l of [1, -1]) { // retrovisores: concha preta, espelho e pé na porta
    const e = heroi ? 1 : 1.08; por('retrovisores', 'preto_brilhante', fatias([[0.10, 0.040, 0.01, 0.002, 0.002], [0.10, 0.040, 0.01, 0.034, 0.038], [0.125, 0.044, 0.005, 0.055, 0.058], [0.17, 0.050, 0, 0.066, 0.066], [0.235, 0.054, 0.004, 0.064, 0.060], [0.280, 0.054, 0.014, 0.052, 0.046], [0.302, 0.052, 0.024, 0.030, 0.026], [0.306, 0.052, 0.026, 0.002, 0.002]].map(([x, y, z, h, d]) => [l * (wx + x * e - 0.02), ym + 0.045 + y * e, ze + z, h * e, d * e])));
    por('retrovisores', 'espelho', fatias([[-0.078, 0, 0.0, 0.001, 0.0015], [-0.074, 0, 0, 0.036, 0.0015], [0, 0, 0, 0.049, 0.0015], [0.066, 0, 0, 0.040, 0.0015], [0.071, 0, 0, 0.001, 0.0015]].map(([x, y, z, h, d]) => [l * (wx + 0.185 * e + x), ym + 0.045 + 0.050 * e, ze + 0.064 * e + z, h, d]), 20, 0.7)); por('retrovisores', 'preto_brilhante', caixa(0.13, 0.026, 0.060, 0.012), M4(l * (wx + 0.045), ym + 0.045, ze + 0.005, 0, 0, l * 0.42));
  }
  const zp = md.vidroFrente[0]; for (const x of [-0.38, 0.16]) por('acabamento', 'plastico_preto', tubo([x, sup.ponto && K[3](zp + 0.02) + 0.006, zp + 0.02], [x + 0.46, K[3](zp + 0.14) + 0.006, zp + 0.14], 0.008, 5)); // limpadores
  if (heroi) por('acabamento', 'pintado', new THREE.ConeGeometry(0.066, 0.092, 4, 2).rotateY(Math.PI / 4), M4(0, K[3](0.66) + 0.028, 0.66, 0.34, 0, 0, 0.72, 1, 1.75)); else if (nome !== 'policia') por('acabamento', 'preto_brilhante', new THREE.ConeGeometry(0.04, 0.07, 4, 1).rotateY(Math.PI / 4), M4(0, K[3](z1 - 0.75) + 0.02, z1 - 0.75, 0.42, 0, 0, 0.6, 1, 1.9)); // antena barbatana

  // ---------- roda: pneu com ombro redondo, aro de raios duplos, porca e disco ----------
  { const V = (L) => L.map(([r, x]) => new THREE.Vector2(r, x)), torno = (L, s = heroi ? 44 : 32) => { const g = new THREE.LatheGeometry(V(L), s); g.rotateZ(-Math.PI / 2); return g; };
    por('roda', 'borracha', torno([[0.745, -0.5], [0.82, -0.515], [0.90, -0.50], [0.965, -0.455], [0.992, -0.38], [1, -0.2], [1, 0.2], [0.992, 0.38], [0.965, 0.455], [0.90, 0.50], [0.82, 0.515], [0.765, 0.50]]));
    por('roda', 'aro_polido', torno([[0.775, 0.500], [0.765, 0.520], [0.735, 0.520], [0.720, 0.49]])); por('roda', 'aro', torno([[0.720, 0.49], [0.700, 0.40], [0.695, 0.34]])); por('roda', 'aro_escuro', torno([[0.695, 0.34], [0.66, 0.05], [0.66, -0.42]]));
    const N = heroi ? 5 : 5, pares = heroi ? [-1, 1] : [-1, 1]; for (let k = 0; k < N; k++) for (const s of pares) { const f = new THREE.Shape(); if (heroi) { f.moveTo(0.10, s * 0.012); f.lineTo(0.42, s * 0.060); f.lineTo(0.725, s * 0.150); f.lineTo(0.725, s * 0.225); f.lineTo(0.40, s * 0.112); f.lineTo(0.12, s * 0.075); } else { f.moveTo(0.10, s * 0.02); f.lineTo(0.725, s * 0.045); f.lineTo(0.725, s * 0.175); f.lineTo(0.36, s * 0.13); f.lineTo(0.12, s * 0.115); } f.closePath();
      const g = new THREE.ExtrudeGeometry(f, { depth: 0.10, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.010, bevelSegments: 1 }), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + 0.22 + 0.17 * Math.max(0, (P.getX(i) - 0.1) / 0.62) ** 1.7); g.computeVertexNormals(); g.rotateZ((k / N) * Math.PI * 2); g.rotateY(Math.PI / 2); por('roda', heroi ? 'aro' : 'aro_polido', g); }
    const c = new THREE.CylinderGeometry(0.085, 0.15, 0.14, 20); c.rotateZ(-Math.PI / 2); por('roda', heroi ? 'aro' : 'aro_polido', c, M4(0.31)); const t = new THREE.CylinderGeometry(0.065, 0.075, 0.03, 16); t.rotateZ(-Math.PI / 2); por('roda', 'preto_brilhante', t, M4(0.39)); for (let k = 0; k < 5; k++) { const a = ((k + 0.5) / 5) * Math.PI * 2, q = new THREE.CylinderGeometry(0.018, 0.018, 0.05, 6); q.rotateZ(-Math.PI / 2); por('roda', 'aro_escuro', q, M4(0.335, Math.cos(a) * 0.125, Math.sin(a) * 0.125)); }
    const d = new THREE.CylinderGeometry(0.60, 0.60, 0.07, 32); d.rotateZ(-Math.PI / 2); por('roda', 'disco_de_freio', d, M4(0.04)); const e = new THREE.CylinderGeometry(0.27, 0.27, 0.14, 20); e.rotateZ(-Math.PI / 2); por('roda', 'aro_escuro', e, M4(0.06));
    por('pinca', 'pinca_cinza', new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(), a = 0.5; s.absarc(0, 0, 0.64, -a, a); s.absarc(0, 0, 0.44, a, -a, true); return s; })(), { depth: 0.20, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -0.04).rotateY(Math.PI / 2)); }

  // ---------- o carro de longe (poucos triângulos): também aparece no reflexo da rua e no retrovisor ----------
  { const l = [], md2 = { ...md, passo: 0.13, div: null }, s2 = lataria(md2, { por: (g) => l.push(g) }, proj); l.forEach((g, i) => por('carro_longe', i === 0 || i === l.length - 1 ? 'lataria' : 'plastico_preto', g));
    for (const r of RECORTES[nome]) if (r.tipo === 'lanterna' || r.tipo === 'farol') { const X = r.pts.map((p) => p[0]), Y = r.pts.map((p) => p[1]), a = Math.min(...X) + 0.03, b = Math.min(Math.max(...X), 0.88) - 0.03, fr = r.tipo === 'farol', m = (x) => { const e = r.pts.map((p, i) => [p, r.pts[(i + 1) % r.pts.length]]).filter(([p, q]) => (p[0] - x) * (q[0] - x) <= 0 && p[0] !== q[0]).map(([p, q]) => p[1] + (q[1] - p[1]) * ((x - p[0]) / (q[0] - p[0]))); return [Math.min(...e), Math.max(...e)]; }; for (const s of [1, -1]) for (const k of fr ? [0.30] : [0.24, 0.80]) por('carro_longe', r.tipo, fitaDeLuz(s2, [0, 0.33, 0.66, 1].map((t) => { const x = a + (b - a) * t, [y0, y1] = m(x); return [s * x, y0 + (y1 - y0) * k]; }), fr ? 0.014 : 0.012, -0.004, fr)); void Y; }
    for (const s of [1, -1]) por('carro_longe', 'preto_brilhante', caixa(0.2, 0.12, 0.12, 0.03), M4(s * (wx + 0.17), ym + 0.095, ze)); if (heroi) for (const s of [1, -1]) por('carro_longe', 'cromo', new THREE.CylinderGeometry(0.055, 0.055, 0.1, 8), M4(s * 0.585, 0.335, 2.15, Math.PI / 2));
    if (nome === 'policia') pecasPolicia({ por: (g, cor, m, mat4) => { const q = BRILHA[m[3]]; if (/giroflex/.test(q)) por('carro_longe', q, g, mat4); } }, md, s2); }
  if (md.fino) for (const [o, m] of Object.entries(obj)) if (o !== 'roda' && o !== 'pinca') for (const g of Object.values(m)) for (let i = 0; i < g.p.length; i += 3) { g.p[i] *= md.fino; g.n[i] /= md.fino; const y = esticar(md, g.p[i + 1]); if (y !== g.p[i + 1]) { g.p[i + 1] = y; g.n[i + 1] /= md.alto; } } // o carro inteiro fica um pouco mais estreito e mais alto
  gravar(C.arquivo, md, obj);
}

// ---------- gravar em glTF binário ----------
function gravar(arquivo, md, obj) {
  const usados = new Set(Object.values(obj).flatMap((o) => Object.keys(o))), nomes = Object.keys(MAT).filter((n) => usados.has(n)), pedacos = []; let tam = 0;
  const J = { asset: { version: '2.0', generator: 'Reta Final: ferramentas/fazer-carro.mjs' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'carro', children: [], extras: { frente: '-z', unidade: 'metro' } }], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] };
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
  writeFileSync(new URL(`../modelos/${arquivo}.glb`, import.meta.url), Buffer.concat([cab, c1, js, c2, bin]));
  const conta = (o) => Object.values(o).reduce((a, m) => a + m.i.length / 3, 0), { roda, pinca, carro_longe: longe, ...perto } = obj; console.log(`modelos/${arquivo}.glb`, `${((28 + js.length + bin.length) / 1024).toFixed(0)} KB`, '| perto', Object.values(perto).reduce((a, o) => a + conta(o), 0), '| longe', conta(longe), '| roda', conta(roda) + conta(pinca)); if (process.env.TUDO) for (const n in obj) console.log('  ', n.padEnd(20), conta(obj[n]));
}

for (const n of process.argv[2] ? [process.argv[2]] : Object.keys(CARROS)) fazer(n);
